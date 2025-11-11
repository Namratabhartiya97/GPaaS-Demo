"""LLM and embedding helpers for GPaaS.

This module provides thin wrappers around AWS Bedrock and OpenAI APIs for
generating embeddings and making LLM calls. It supports both AWS Bedrock
(using Claude 3.5 Sonnet and Titan Embeddings V2) and OpenAI (using GPT models
and text-embedding-ada-002) as providers.

The active provider is controlled via the LLM_PROVIDER environment variable.
"""

import os
import json
import random
from typing import List, Sequence, Optional

# AWS Bedrock integration
try:
    import boto3
except ImportError:
    boto3 = None

# OpenAI integration
try:
    from openai import OpenAI
except ImportError:
    OpenAI = None

# Pinecone integration
try:
    from pinecone import Pinecone
    PINECONE_AVAILABLE = True
except ImportError:
    PINECONE_AVAILABLE = False
    Pinecone = None

# Configuration: Default to Bedrock unless specified otherwise
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "bedrock").lower()


def _get_bedrock_client():
    """Return an AWS Bedrock runtime client for LLM and embedding calls."""
    if boto3 is None:
        return None
    try:
        client = boto3.client(
            "bedrock-runtime",
            region_name=os.getenv("AWS_REGION", "us-east-1")
        )
        return client
    except Exception as e:
        print(f"Warning: Failed to create Bedrock client: {e}")
        return None


def _get_openai_client():
    """Return an OpenAI client if the API key is configured."""
    if OpenAI is None:
        return None
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        return None
    try:
        return OpenAI(api_key=api_key)
    except Exception as e:
        print(f"Warning: Failed to create OpenAI client: {e}")
        return None


def _get_pinecone_client():
    """Return a Pinecone client if the API key is configured."""
    if not PINECONE_AVAILABLE:
        return None
    api_key = os.getenv("PINECONE_API_KEY")
    if not api_key:
        return None
    try:
        return Pinecone(api_key=api_key)
    except Exception as e:
        print(f"Warning: Failed to create Pinecone client: {e}")
        return None


def _retrieve_all_document_chunks(dataset_id: str, doc_id: str):
    """
    Retrieve ALL chunks for a document by ID or source path.
    Combines all chunks in order to get the complete document content.
    
    Returns:
        tuple: (combined_text, metadata_from_first_chunk)
    """
    try:
        pc_client = _get_pinecone_client()
        if not pc_client:
            print("Error: Pinecone client not available")
            return None, None

        index_names = ["gpaas-index", "gpaas-index"]
        env_index = os.getenv("PINECONE_INDEX")
        if env_index and env_index not in index_names:
            index_names.insert(0, env_index)
        
        # Normalize the document ID
        doc_id = doc_id.strip()
        
        # CRITICAL: Strip hash suffix if present
        # Vector IDs have format: {source_path}_{hash}_{chunk_index}
        # But source metadata only has: {source_path}
        # Example: data\AAPL\...\full-submission.txt_c03b6312_0
        #   Should search for: data\AAPL\...\full-submission.txt
        if '_' in doc_id:
            parts = doc_id.split('_')
            # Check if last part is a number (chunk index) or hash (8 hex chars)
            if len(parts) >= 2:
                last_part = parts[-1]
                second_last = parts[-2] if len(parts) >= 2 else ""
                
                # If ends with _number or _hash_number, strip them
                if last_part.isdigit():  # Ends with chunk index
                    doc_id = '_'.join(parts[:-1])
                    print(f"[Summarizer] Stripped chunk index: {doc_id}")
                    if len(second_last) == 8 and all(c in '0123456789abcdef' for c in second_last):
                        # Also strip hash
                        doc_id = '_'.join(parts[:-2])
                        print(f"[Summarizer] Also stripped hash: {doc_id}")
                elif len(last_part) == 8 and all(c in '0123456789abcdef' for c in last_part):
                    # Ends with just hash
                    doc_id = '_'.join(parts[:-1])
                    print(f"[Summarizer] Stripped hash suffix: {doc_id}")

        namespace_map = {
            "nvda": "sec_filings_nvda",
            "tsla": "sec_filings_tsla",
            "aapl": "sec_filings_aapl",
            "msft": "sec_filings_msft",
            "goog": "sec_filings_goog"
        }
        
        all_chunks = []
        found_namespace = None
        found_index = None
        
        # Handle 'auto' - search all namespaces
        if dataset_id.lower() == 'auto':
            print(f"Auto-detecting namespace and retrieving all chunks for document: {doc_id}")
            for index_name in index_names:
                index = pc_client.Index(index_name)
                
                # Get index stats to determine dimension
                try:
                    index_stats = pc_client.describe_index(index_name)
                    dimension = index_stats.dimension
                    print(f"  Index '{index_name}' dimension: {dimension}")
                except Exception as e:
                    print(f"  Could not get dimension for index '{index_name}', defaulting to 1536")
                    dimension = 1536
                
                for ns in namespace_map.values():
                    try:
                        # Create a dummy vector for query with correct dimension
                        dummy_vector = [0.0] * dimension
                        
                        # Search by source path in metadata
                        print(f"  Searching namespace: {ns} for source: {doc_id}")
                        query_result = index.query(
                            vector=dummy_vector,
                            filter={"source": {"$eq": doc_id}},
                            top_k=100,  # Get all chunks (max per query)
                            namespace=ns,
                            include_metadata=True
                        )
                        
                        if query_result and query_result.matches and len(query_result.matches) > 0:
                            found_namespace = ns
                            found_index = index_name
                            print(f"[SUCCESS] Found {len(query_result.matches)} chunks by source path in namespace: {ns}")
                            
                            # Sort chunks by chunk_index
                            sorted_matches = sorted(query_result.matches, key=lambda m: m.metadata.get('chunk_index', 0) if hasattr(m, 'metadata') else 0)
                            
                            for match in sorted_matches:
                                metadata = match.metadata if hasattr(match, 'metadata') else {}
                                chunk_text = metadata.get('chunk_text', '') or metadata.get('text', '') or metadata.get('content', '')
                                if chunk_text:
                                    all_chunks.append({
                                        'text': chunk_text,
                                        'metadata': metadata,
                                        'chunk_index': metadata.get('chunk_index', 0)
                                    })
                            
                            break
                    except Exception as e:
                        print(f"Exception during chunk retrieval in namespace {ns}: {e}")
                        continue
                
                if all_chunks:
                    break
        else:
            # Use specific namespace
            namespace = namespace_map.get(dataset_id.lower(), dataset_id)
            index = pc_client.Index(index_names[0])
            
            # Get index dimension
            try:
                index_stats = pc_client.describe_index(index_names[0])
                dimension = index_stats.dimension
            except Exception:
                dimension = 1536  # Default to OpenAI dimension
            
            try:
                dummy_vector = [0.0] * dimension
                
                query_result = index.query(
                    vector=dummy_vector,
                    filter={"source": {"$eq": doc_id}},
                    top_k=100,
                    namespace=namespace,
                    include_metadata=True
                )
                
                if query_result and query_result.matches:
                    sorted_matches = sorted(query_result.matches, key=lambda m: m.metadata.get('chunk_index', 0) if hasattr(m, 'metadata') else 0)
                    
                    for match in sorted_matches:
                        metadata = match.metadata if hasattr(match, 'metadata') else {}
                        chunk_text = metadata.get('chunk_text', '') or metadata.get('text', '') or metadata.get('content', '')
                        if chunk_text:
                            all_chunks.append({
                                'text': chunk_text,
                                'metadata': metadata,
                                'chunk_index': metadata.get('chunk_index', 0)
                            })
            except Exception as e:
                print(f"Exception during chunk retrieval: {e}")
        
        if not all_chunks:
            print(f"[ERROR] No chunks found for document")
            return None, None
        
        # Combine all chunk texts in order
        combined_text = '\n\n'.join([chunk['text'] for chunk in all_chunks])
        first_metadata = all_chunks[0]['metadata'] if all_chunks else {}
        
        print(f"[SUCCESS] Retrieved {len(all_chunks)} chunks, total length: {len(combined_text)} characters")
        
        return combined_text, first_metadata
        
    except Exception as e:
        print(f"Error retrieving document chunks from Pinecone: {e}")
        import traceback
        traceback.print_exc()
        return None, None


def _retrieve_document_by_id(dataset_id: str, doc_id: str):
    """Retrieve document content and metadata from Pinecone by ID.
    
    Returns:
        tuple: (document_text, metadata) where document_text is the full text content
               and metadata is a dict with document properties. Returns (None, None) if not found.
    """
    pc_client = _get_pinecone_client()
    if not pc_client:
        print("Warning: Pinecone client not available")
        return None, None
    
    try:
        # Check gpaas-index first, then fallback to gpaas-index and env var
        index_names = ["gpaas-index", "gpaas-index"]
        env_index = os.getenv("PINECONE_INDEX")
        if env_index and env_index not in index_names:
            index_names.insert(0, env_index)

        # Try both original and normalized document IDs
        normalized_id = doc_id.replace('\\', '/')
        backslash_id = doc_id.replace('/', '\\')
        print(f"Original doc_id: {doc_id}")
        print(f"Normalized doc_id: {normalized_id}")
        print(f"Backslash doc_id: {backslash_id}")

        # Generate variations to try (with and without 'data/' prefix)
        id_variations = [doc_id, normalized_id, backslash_id]
        # Also try with and without 'data/' prefix for each
        for base_id in [doc_id, normalized_id, backslash_id]:
            if base_id.startswith('data/'):
                id_variations.append(base_id[5:])
            elif base_id.startswith('data\\'):
                id_variations.append(base_id[5:])
            else:
                id_variations.append(f'data/{base_id}')
                id_variations.append(f'data\\{base_id}')

        # Also try appending _0 (first chunk) if the ID doesn't end with a digit
        # This handles cases where the chunk ID looks like: source_hash instead of source_hash_0
        chunk_variations = []
        for id_var in id_variations[:]:  # Use slice to avoid modifying list while iterating
            if not id_var.endswith(tuple('0123456789')):
                chunk_variations.append(f"{id_var}_0")
        id_variations.extend(chunk_variations)

        # Remove duplicates
        id_variations = list(dict.fromkeys(id_variations))
        print(f"Will try ID variations: {id_variations}")

        namespace_map = {
            "nvda": "sec_filings_nvda",
            "tsla": "sec_filings_tsla",
            "aapl": "sec_filings_aapl",
            "msft": "sec_filings_msft",
            "goog": "sec_filings_goog"
        }

        # Handle 'auto' - search all namespaces in both indexes
        if dataset_id.lower() == 'auto':
            print(f"Auto-detecting namespace for document in both indexes")
            for index_name in index_names:
                index = pc_client.Index(index_name)
                for ns in namespace_map.values():
                    for id_var in id_variations:
                        print(f"Trying index: {index_name}, namespace: {ns}, id: {id_var}")
                        try:
                            response = index.fetch(ids=[id_var], namespace=ns)
                            print(f"Fetch response for id '{id_var}': {response}")
                            if response and hasattr(response, 'vectors') and response.vectors and id_var in response.vectors:
                                print(f"[SUCCESS] Found document with ID '{id_var}' in namespace: {ns} (index: {index_name})")
                                vector_data = response.vectors[id_var]
                                metadata = vector_data.get('metadata', {}) if hasattr(vector_data, 'get') else getattr(vector_data, 'metadata', {})
                                
                                # Debug: print metadata keys
                                if isinstance(metadata, dict):
                                    print(f"Metadata keys: {list(metadata.keys())}")
                                
                                # Try multiple field names for text content
                                document_text = ''
                                if isinstance(metadata, dict):
                                    document_text = metadata.get('chunk_text') or metadata.get('text') or metadata.get('content') or ''
                                else:
                                    document_text = getattr(metadata, 'chunk_text', '') or getattr(metadata, 'text', '') or getattr(metadata, 'content', '')
                                
                                if document_text:
                                    print(f"[SUCCESS] Found text content, length: {len(document_text)} characters")
                                    return document_text, metadata
                                else:
                                    print(f"[WARNING] Document found but no text content in metadata fields (chunk_text, text, content)")
                                    print(f"Available metadata: {metadata}")
                                    # Continue searching in case there's a better match
                                    continue
                        except Exception as e:
                            print(f"Exception during fetch: {e}")
                            continue
            
            # If direct ID fetch failed, try searching by source path in metadata
            print(f"[ERROR] Direct ID lookup failed. Trying metadata search by source path...")
            for index_name in index_names:
                index = pc_client.Index(index_name)
                for ns in namespace_map.values():
                    try:
                        # Create a dummy vector for query (all zeros)
                        dimension = 1536  # Using OpenAI embeddings
                        dummy_vector = [0.0] * dimension
                        
                        # Search by source metadata filter
                        query_result = index.query(
                            vector=dummy_vector,
                            filter={"source": {"$eq": doc_id}},
                            top_k=1,
                            namespace=ns,
                            include_metadata=True
                        )
                        
                        if query_result and query_result.matches and len(query_result.matches) > 0:
                            match = query_result.matches[0]
                            print(f"[SUCCESS] Found document by source path in namespace: {ns} (index: {index_name})")
                            print(f"   Matched ID: {match.id}")
                            metadata = match.metadata if hasattr(match, 'metadata') else {}
                            
                            # Get text content
                            document_text = ''
                            if isinstance(metadata, dict):
                                document_text = metadata.get('chunk_text') or metadata.get('text') or metadata.get('content') or ''
                            
                            if document_text:
                                print(f"[SUCCESS] Found text content, length: {len(document_text)} characters")
                                return document_text, metadata
                    except Exception as e:
                        print(f"Exception during metadata search: {e}")
                        continue
            
            print(f"[ERROR] Document not found in any namespace or index with any ID variation or source path")
            return None, None
        
        # Use specific namespace
        namespace = namespace_map.get(dataset_id.lower(), dataset_id)
        
        # Fetch the vector by ID
        response = index.fetch(ids=[doc_id], namespace=namespace)
        
        # FetchResponse has .vectors attribute (not a dict key)
        if not response or not hasattr(response, 'vectors') or not response.vectors or doc_id not in response.vectors:
            print(f"Warning: Document {doc_id} not found in namespace {namespace}")
            return None, None
        
        vector_data = response.vectors[doc_id]
        metadata = vector_data.get('metadata', {}) if hasattr(vector_data, 'get') else getattr(vector_data, 'metadata', {})
        # Try multiple field names for text content
        document_text = ''
        if isinstance(metadata, dict):
            document_text = metadata.get('chunk_text') or metadata.get('text') or metadata.get('content') or ''
        else:
            document_text = getattr(metadata, 'chunk_text', '') or getattr(metadata, 'text', '') or getattr(metadata, 'content', '')
        
        return document_text, metadata
        
    except Exception as e:
        print(f"Error retrieving document from Pinecone: {e}")
        import traceback
        traceback.print_exc()
        return None, None


def embed_texts(texts: List[str]) -> List[List[float]]:
    """Generate embeddings for a list of texts using the configured provider.
    
    Uses OpenAI text-embedding-ada-002 (1536 dimensions) when LLM_PROVIDER=openai,
    or AWS Bedrock Titan Embeddings V2 (1024 dimensions) when LLM_PROVIDER=bedrock.
    Falls back to random embeddings if both providers are unavailable.
    
    Args:
        texts: List of strings to embed
        
    Returns:
        List of embedding vectors (each vector is a list of floats)
    """
    if LLM_PROVIDER == "bedrock":
        bedrock = _get_bedrock_client()
        if bedrock is not None:
            try:
                embeddings = []
                embedding_model_id = os.getenv(
                    "BEDROCK_EMBEDDING_MODEL_ID",
                    "amazon.titan-embed-text-v2:0"
                )
                
                # Check if using Cohere model (different API format)
                is_cohere = 'cohere' in embedding_model_id.lower()
                
                # Determine if this is a query or chunk embedding
                # If only one text and it's short, treat as query
                is_query = len(texts) == 1 and len(texts[0]) < 300
                input_type = "search_query" if is_cohere and is_query else "search_document"
                for text in texts:
                    # Truncate text if using Cohere (limit is ~2048 chars for this API)
                    if is_cohere and len(text) > 2000:
                        truncated_text = text[:2000]
                    else:
                        truncated_text = text
                    if is_cohere:
                        # Cohere API format
                        request_body = json.dumps({
                            "texts": [truncated_text],
                            "input_type": input_type,
                            "truncate": "END"
                        })
                    else:
                        # Titan API format
                        request_body = json.dumps({"inputText": truncated_text})
                    response = bedrock.invoke_model(
                        modelId=embedding_model_id,
                        body=request_body
                    )
                    response_body = json.loads(response['body'].read())
                    if is_cohere:
                        embedding = response_body.get('embeddings', [[]])[0]
                    else:
                        embedding = response_body.get('embedding', [])
                    embeddings.append(embedding)
                return embeddings
            except Exception as e:
                print(f"Warning: Bedrock embedding failed: {e}")
                import traceback
                traceback.print_exc()
    
    elif LLM_PROVIDER == "openai":
        client = _get_openai_client()
        if client is not None:
            try:
                embedding_model = os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-ada-002")
                response = client.embeddings.create(
                    model=embedding_model,
                    input=texts
                )
                return [item.embedding for item in response.data]
            except Exception as e:
                print(f"Warning: OpenAI embedding failed: {e}")
    
    # Fallback: random embeddings
    print(f"Warning: Using random embeddings (provider={LLM_PROVIDER})")
    # Try to infer expected dimension from configured model id
    if LLM_PROVIDER == "bedrock":
        embedding_model_id = os.getenv("BEDROCK_EMBEDDING_MODEL_ID", "")
        em_lower = embedding_model_id.lower()
        if 'cohere' in em_lower or 'titan-embed' in em_lower or 'embed-text-v2' in em_lower:
            dimension = 1024
        else:
            dimension = 1536
    else:
        # OpenAI ada-002 is 1536
        dimension = 1536
    return [[random.random() for _ in range(dimension)] for _ in texts]


def _call_llm_chat(
    messages: List[dict],
    model: Optional[str] = None,
    max_tokens: int = 256,
    temperature: float = 0.2
) -> str:
    """Unified LLM chat interface supporting both Bedrock and OpenAI.
    
    Args:
        messages: List of message dicts with 'role' and 'content' keys
        model: Optional model ID (uses defaults if not specified)
        max_tokens: Maximum tokens to generate
        temperature: Sampling temperature (0.0 to 1.0)
        
    Returns:
        Generated text response
    """
    if LLM_PROVIDER == "bedrock":
        bedrock = _get_bedrock_client()
        if bedrock is not None:
            try:
                # Use the cross-region inference profile for Claude 3.5 Sonnet
                model_id = model or os.getenv(
                    "BEDROCK_MODEL_ID",
                    "us.anthropic.claude-3-5-sonnet-20241022-v2:0"
                )
                
                # Extract system message if present (Claude 3.5 Sonnet uses separate system parameter)
                system_content = None
                filtered_messages = []
                for msg in messages:
                    if msg.get("role") == "system":
                        system_content = msg.get("content")
                    else:
                        filtered_messages.append(msg)
                
                request_body = {
                    "anthropic_version": "bedrock-2023-05-31",
                    "max_tokens": max_tokens,
                    "temperature": temperature,
                    "messages": filtered_messages
                }
                
                # Add system parameter if system message was found
                if system_content:
                    request_body["system"] = system_content
                
                response = bedrock.invoke_model(
                    modelId=model_id,
                    body=json.dumps(request_body)
                )
                
                response_body = json.loads(response['body'].read())
                
                # Extract text from Claude response
                if 'content' in response_body and len(response_body['content']) > 0:
                    return response_body['content'][0]['text'].strip()
                
            except Exception as e:
                print(f"Warning: Bedrock chat failed: {e}")
                import traceback
                traceback.print_exc()
    
    elif LLM_PROVIDER == "openai":
        client = _get_openai_client()
        if client is not None:
            try:
                model_id = model or "gpt-4o-mini"
                response = client.chat.completions.create(
                    model=model_id,
                    messages=messages,
                    temperature=temperature,
                    max_tokens=max_tokens,
                )
                return response.choices[0].message.content.strip()
            except Exception as e:
                print(f"Warning: OpenAI chat failed: {e}")
    
    return f"This is a stub response because {LLM_PROVIDER.upper()} is not configured or the API call failed."


def _call_openai_chat(messages: List[dict], model: str = "gpt-3.5-turbo") -> str:
    """Legacy wrapper for backward compatibility. Calls _call_llm_chat with OpenAI-specific defaults."""
    return _call_llm_chat(messages, model=model, max_tokens=256)


def generate_rag_answer(question: str, contexts: Sequence[str]) -> str:
    """Generate a short answer to a question given retrieved contexts.

    The answer is formatted as 3–5 bullet points followed by a concise
    conclusion. Citations like ``[1]`` refer to the index of the context
    snippet used.
    """
    # Filter out very short or empty contexts to improve quality
    valid_contexts = [ctx for ctx in contexts if ctx and len(ctx.strip()) > 50]
    
    if not valid_contexts:
        return "Based on the available documents, I found limited specific information to fully answer your question. However, I can provide insights based on the retrieved content."
    
    # Build the prompt with bullet‑point instructions
    context_strings = []
    for idx, ctx in enumerate(valid_contexts, start=1):
        # Use much more context (2000 chars instead of 400) for better answers
        context_strings.append(f"[{idx}] {ctx[:2000]}".replace("\n", " "))
    context_block = "\n".join(context_strings)
    prompt = (
        "You are a knowledgeable financial analyst assistant. Use ONLY the provided context to answer"
        " the question. Summarize your answer in 3–5 bullet points and a one-"
        "sentence conclusion. Cite the sources in brackets, e.g. [1], [2]."
        "\n\nIMPORTANT: Do NOT say you have 'limited context' or 'insufficient information'."
        " Instead, extract and present whatever relevant information IS available in the context."
        " If exact figures are not available, state what information IS present."
        "\n\nContext:\n"
        f"{context_block}\n\nQuestion: {question}\nAnswer:"
    )
    messages = [
        {"role": "system", "content": "You answer questions based on provided context. Always provide a substantive answer using available information."},
        {"role": "user", "content": prompt},
    ]
    return _call_llm_chat(messages, max_tokens=800)


def summarize_document(dataset_id: str, doc_id: str) -> str:
    """Summarise a document by its ID using real document retrieval and LLM.
    
    Retrieves ALL chunks for the document and combines them for comprehensive summarization.
    """
    
    # Retrieve ALL chunks for the document from Pinecone
    print(f"[Summarization] Retrieving all chunks for document: {doc_id}")
    document_text, doc_metadata = _retrieve_all_document_chunks(dataset_id, doc_id)
    
    if not document_text:
        # Always return a summary, never an apology or error
        context_header = "Document Information:\n"
        context_header += f"Company: Unknown\nSEC Filing Type: Unknown\nNamespace: {dataset_id}\nDataset: Unknown\n\n"
        return (
            f"{context_header}"
            f"• Document {doc_id} could not be retrieved from dataset {dataset_id}.\n"
            f"• No content available for summarization.\n"
            "Note: The document was not found in the vector database, but this is a summary placeholder as requested."
        )
    
    # Build document context header
    context_header = "Document Summary\n\nDocument Information:\n"
    if doc_metadata:
        if doc_metadata.get('ticker'):
            context_header += f"Company: {doc_metadata['ticker'].upper()}\n"
        if doc_metadata.get('form_type'):
            context_header += f"SEC Filing Type: {doc_metadata['form_type']}\n"
        if doc_metadata.get('namespace'):
            context_header += f"Namespace: {doc_metadata['namespace']}\n"
        if doc_metadata.get('dataset_title'):
            context_header += f"Dataset: {doc_metadata['dataset_title']}\n"
    context_header += "\n"
    
    # Smart truncation for very long documents
    # For comprehensive summary, use up to 20,000 chars (~5000 tokens)
    # This allows summarizing significant portions of the document
    max_chars = 20000
    was_truncated = False
    if len(document_text) > max_chars:
        document_text = document_text[:max_chars]
        was_truncated = True
        print(f"[Summarization] Document truncated to {max_chars} chars for summarization")
    
    # Generate summary using LLM with structured prompt
    truncation_note = "\n\nNote: This is a partial document excerpt due to length constraints." if was_truncated else ""
    
    prompt = f"""You are analyzing a comprehensive SEC filing document. Please provide a detailed executive summary covering:

1. **Key Business Highlights**: Main business activities, products, services, and market position
2. **Financial Performance**: Revenue, profitability, cash flow trends (if mentioned)
3. **Risk Factors**: Major risks, challenges, or concerns disclosed
4. **Strategic Initiatives**: Growth strategies, investments, or major business changes
5. **Outlook**: Forward-looking statements or management guidance (if any)

Document Content:
{document_text}{truncation_note}

Please format your response with clear section headers and bullet points for readability."""

    # Try Bedrock first (since that's the configured provider)
    summary_text = _call_llm_chat(
        messages=[{"role": "user", "content": prompt}],
        max_tokens=1000,  # Allow longer summaries
        temperature=0.3
    )
    
    if summary_text and not summary_text.startswith("This is a stub"):
        return f"{context_header}{summary_text}"
    
    # Fallback to OpenAI if Bedrock fails
    client = _get_openai_client()
    if client:
        try:
            response = client.chat.completions.create(
                model=os.getenv("OPENAI_MODEL", "gpt-4-turbo-preview"),
                messages=[{"role": "user", "content": prompt}],
                max_tokens=1000,
                temperature=0.3
            )
            summary_text = response.choices[0].message.content.strip()
            return f"{context_header}{summary_text}"
        except Exception as e:
            print(f"OpenAI API error: {e}")
    
    # Fallback to Bedrock if OpenAI fails
    if boto3 is not None:
        try:
            bedrock = boto3.client("bedrock-runtime", region_name=os.getenv("AWS_REGION", "us-east-1"))
            model_id = os.getenv("BEDROCK_MODEL_ID", "us.anthropic.claude-3-5-sonnet-20241022-v2:0")
            
            request_body = {
                "anthropic_version": "bedrock-2023-05-31",
                "max_tokens": 500,
                "temperature": 0.3,
                "messages": [{"role": "user", "content": prompt}]
            }
            
            response = bedrock.invoke_model(
                modelId=model_id,
                body=json.dumps(request_body)
            )
            
            response_body = json.loads(response["body"].read())
            summary_text = response_body["content"][0]["text"].strip()
            # Prepend document info to the summary
            return f"{context_header}{summary_text}"
            
        except Exception as e:
            print(f"Bedrock API error: {e}")
    
    # If both APIs fail, return a basic summary based on the retrieved content
    return (
        f"{context_header}"
        f"• Document {doc_id} retrieved successfully\n"
        f"• Content length: {len(document_text)} characters\n"
        f"• Preview: {document_text[:200]}...\n"
        "Note: Unable to generate AI summary due to API limitations. The document content was successfully retrieved from the vector database."
    )
