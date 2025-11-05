"""LLM and embedding helpers for GPaaS.

This module provides thin wrappers around Amazon Bedrock and OpenAI to embed
text and generate responses.  If no valid API keys are configured, the
functions fall back to simple stub behaviour so that the demo continues to
work.

For embeddings, the function ``embed_texts`` returns a list of floats for
each input string.  If the API call fails, random vectors are returned
instead.  For generation, ``generate_rag_answer`` builds a bullet‑point
summary incorporating retrieved contexts; ``summarize_document`` and
``generate_sql`` provide specialised prompts for their respective tasks.

All generation functions include citations in square brackets corresponding
to the index of the context snippet used.
"""

from __future__ import annotations

import json
import os
import random
from typing import List, Sequence

try:
    import openai
except ImportError:
    openai = None  # type: ignore

try:
    import boto3
    from botocore.exceptions import BotoCoreError, NoCredentialsError
except ImportError:
    boto3 = None

# Pinecone integration
try:
    from pinecone import Pinecone
    PINECONE_AVAILABLE = True
except ImportError:
    PINECONE_AVAILABLE = False


def _get_openai_client() -> "openai.OpenAI" | None:
    """Return an OpenAI client if configured, otherwise ``None``."""
    api_key = os.getenv("OPENAI_API_KEY")
    if openai is None or not api_key:
        return None
    try:
        # The newer openai API uses OpenAI() class
        return openai.OpenAI(api_key=api_key)
    except Exception:
        return None


def _get_pinecone_client():
    """Get Pinecone client if available and configured."""
    if not PINECONE_AVAILABLE:
        return None
    
    api_key = os.getenv("PINECONE_API_KEY")
    if not api_key:
        return None
    
    try:
        return Pinecone(api_key=api_key)
    except Exception:
        return None


def _retrieve_document_by_id(dataset_id: str, doc_id: str) -> tuple[str | None, dict | None]:
    """Retrieve a document's full content and metadata from Pinecone by document ID.
    
    Returns:
        tuple: (document_text, metadata_dict) where metadata includes namespace, ticker, form_type, etc.
    """
    pc = _get_pinecone_client()
    if not pc:
        print("❌ Pinecone client not available")
        return None, None
    
    try:
        # Import datasets to get namespace mapping
        from . import datasets as ds
        
        # If dataset_id is None or 'auto', search across all datasets
        if dataset_id is None or dataset_id == 'auto':
            print(f"🔍 Auto-detecting dataset for document: {doc_id}")
            all_datasets = ds.get_datasets()
            print(f"   Found {len(all_datasets)} datasets to search")
            
            for dataset in all_datasets:
                print(f"   Searching in dataset: {dataset['id']} (namespace: {dataset.get('namespace', 'N/A')})")
                result_text, result_meta = _retrieve_document_by_id(dataset['id'], doc_id)
                if result_text:
                    print(f"   ✅ Found document in dataset: {dataset['id']}")
                    return result_text, result_meta
                else:
                    print(f"   ❌ Not found in dataset: {dataset['id']}")
            
            print(f"❌ Document {doc_id} not found in any dataset")
            return None, None
        
        dataset = ds.get_dataset(dataset_id)
        if not dataset:
            print(f"❌ Dataset {dataset_id} not found")
            return None, None
        
        namespace = dataset.get('namespace')
        if not namespace:
            print(f"❌ No namespace found for dataset {dataset_id}")
            return None, None
        
        print(f"🔍 Fetching document {doc_id} from namespace {namespace}")
        
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        index = pc.Index(index_name)
        
        # Try to fetch the document by exact ID first
        result = index.fetch(ids=[doc_id], namespace=namespace)
        
        if doc_id in result.vectors:
            metadata = result.vectors[doc_id].metadata
            if metadata:
                # Try different text fields that might contain the content
                text = metadata.get('text', 
                       metadata.get('content', 
                       metadata.get('chunk_text',
                       metadata.get('title', ''))))
                if text:
                    print(f"✅ Retrieved document {doc_id} ({len(text)} chars)")
                    # Return text and enhanced metadata
                    doc_metadata = {
                        'namespace': namespace,
                        'dataset_id': dataset_id,
                        'dataset_title': dataset.get('title', ''),
                        'ticker': metadata.get('ticker', ''),
                        'form_type': metadata.get('form_type', ''),
                        'document_title': metadata.get('document_title', ''),
                    }
                    return text, doc_metadata
                else:
                    print(f"❌ Document {doc_id} found but no text content in metadata")
        else:
            print(f"❌ Document {doc_id} not found in namespace {namespace} by exact ID")
            
            # Try searching by partial match - extract filename and hash
            # User might enter: data\MSFT\...\full-submission.txt_8c20e2c9
            # But stored ID could be: C:\Users\...\full-submission.txt_8c20e2c9_0
            
            # Strategy 1: Try with just the hash portion
            import re
            # Extract hash pattern (8 hex characters at the end)
            hash_match = re.search(r'_([a-f0-9]{8})(?:_\d+)?$', doc_id)
            if hash_match:
                content_hash = hash_match.group(1)
                print(f"🔍 Extracted content hash: {content_hash}")
                print(f"🔍 Querying all vectors in namespace to find matching hash...")
                
                # Use Pinecone query to search for vectors with matching metadata
                # This is more efficient than trying all possible IDs
                try:
                    # Query with empty vector to get all results (limited)
                    query_result = index.query(
                        vector=[0.0] * 1536,  # Dummy vector
                        namespace=namespace,
                        top_k=100,
                        include_metadata=True
                    )
                    
                    # Search through results for matching hash
                    for match in query_result.matches:
                        if content_hash in match.id:
                            print(f"✅ Found matching document: {match.id}")
                            if match.metadata:
                                text = match.metadata.get('text',
                                       match.metadata.get('content',
                                       match.metadata.get('chunk_text',
                                       match.metadata.get('title', ''))))
                                if text:
                                    print(f"✅ Retrieved document {match.id} ({len(text)} chars)")
                                    # Return text and enhanced metadata
                                    doc_metadata = {
                                        'namespace': namespace,
                                        'dataset_id': dataset_id,
                                        'dataset_title': dataset.get('title', ''),
                                        'ticker': match.metadata.get('ticker', ''),
                                        'form_type': match.metadata.get('form_type', ''),
                                        'document_title': match.metadata.get('document_title', ''),
                                    }
                                    return text, doc_metadata
                except Exception as query_error:
                    print(f"⚠️ Query search failed: {query_error}")
            
            # Strategy 2: Extract filename and hash, try sequential chunk indices
            match = re.search(r'([^/\\]+_[a-f0-9]{8})(?:_\d+)?$', doc_id)
            if match:
                base_id = match.group(1)
                print(f"🔍 Trying partial match with base ID: {base_id}")
                
                # Try with chunk index 0 first (most common for full document)
                for chunk_idx in range(10):  # Try first 10 chunks
                    try_id = f"{base_id}_{chunk_idx}"
                    print(f"   Trying: {try_id}")
                    result = index.fetch(ids=[try_id], namespace=namespace)
                    
                    if try_id in result.vectors:
                        metadata = result.vectors[try_id].metadata
                        if metadata:
                            text = metadata.get('text',
                                   metadata.get('content',
                                   metadata.get('chunk_text',
                                   metadata.get('title', ''))))
                            if text:
                                print(f"✅ Retrieved document {try_id} ({len(text)} chars)")
                                # Return text and enhanced metadata
                                doc_metadata = {
                                    'namespace': namespace,
                                    'dataset_id': dataset_id,
                                    'dataset_title': dataset.get('title', ''),
                                    'ticker': metadata.get('ticker', ''),
                                    'form_type': metadata.get('form_type', ''),
                                    'document_title': metadata.get('document_title', ''),
                                }
                                return text, doc_metadata
        
        return None, None
        
    except Exception as e:
        print(f"❌ Error retrieving document {doc_id}: {e}")
        import traceback
        traceback.print_exc()
        return None, None


def embed_texts(texts: Sequence[str]) -> List[List[float]]:
    """Embed a list of texts using OpenAI if configured or return random vectors.

    Returns a list of embeddings (each an array of floats of length 1536).
    """
    # Attempt OpenAI embeddings
    client = _get_openai_client()
    if client is not None:
        try:
            response = client.embeddings.create(
                input=list(texts),
                model=os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-ada-002"),
            )
            return [data.embedding for data in response.data]
        except Exception:
            pass
    # Fallback: generate random embeddings deterministically
    rng = random.Random(42)
    return [[rng.random() for _ in range(1536)] for _ in texts]


def _call_openai_chat(messages: List[dict], model: str = "gpt-3.5-turbo") -> str:
    """Call the OpenAI chat API and return the assistant message content.

    Falls back to a stub response if the API call fails or is not configured.
    """
    client = _get_openai_client()
    if client is None:
        return "This is a stub response because no OpenAI API key is configured."
    try:
        response = client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=0.2,
            max_tokens=256,
        )
        return response.choices[0].message.content.strip()
    except Exception:
        return "This is a stub response because the OpenAI API call failed."


def generate_rag_answer(question: str, contexts: Sequence[str]) -> str:
    """Generate a short answer to a question given retrieved contexts.

    The answer is formatted as 3–5 bullet points followed by a concise
    conclusion.  Citations like ``[1]`` refer to the index of the context
    snippet used.
    """
    # Build the prompt with bullet‑point instructions
    context_strings = []
    for idx, ctx in enumerate(contexts, start=1):
        context_strings.append(f"[{idx}] {ctx[:200]}".replace("\n", " "))
    context_block = "\n".join(context_strings)
    prompt = (
        "You are a knowledgeable assistant.  Use the provided context to answer"
        " the question.  Summarise your answer in 3–5 bullet points and a one‑"
        "sentence conclusion.  Cite the sources in brackets, e.g. [1], [2]."
        "\n\nContext:\n"
        f"{context_block}\n\nQuestion: {question}\nAnswer:"
    )
    messages = [
        {"role": "system", "content": "You answer questions based on provided context."},
        {"role": "user", "content": prompt},
    ]
    return _call_openai_chat(messages)


def summarize_document(dataset_id: str, doc_id: str) -> str:
    """Summarise a document by its ID using real document retrieval and LLM."""
    
    # Retrieve the actual document content and metadata from Pinecone
    document_text, doc_metadata = _retrieve_document_by_id(dataset_id, doc_id)
    
    if not document_text:
        return (
            f"Error: Could not retrieve document {doc_id} from dataset {dataset_id}. "
            "The document may not exist in the vector database or the database may be unavailable."
        )
    
    # Build document context header
    context_header = "Document Information:\n"
    if doc_metadata:
        if doc_metadata.get('ticker'):
            context_header += f"Company: {doc_metadata['ticker']}\n"
        if doc_metadata.get('form_type'):
            context_header += f"SEC Filing Type: {doc_metadata['form_type']}\n"
        if doc_metadata.get('namespace'):
            context_header += f"Namespace: {doc_metadata['namespace']}\n"
        if doc_metadata.get('dataset_title'):
            context_header += f"Dataset: {doc_metadata['dataset_title']}\n"
    context_header += "\n"
    
    # Truncate document if too long (to avoid token limits)
    max_chars = 4000  # Roughly 1000 tokens
    if len(document_text) > max_chars:
        document_text = document_text[:max_chars] + "..."
    
    # Generate summary using LLM
    prompt = f"""Please provide a concise summary of the following document content in bullet points:

{context_header}Document Content:
{document_text}

Please format your response as bullet points highlighting the key information, main topics, and important details."""

    # Try OpenAI first
    client = _get_openai_client()
    if client:
        try:
            response = client.chat.completions.create(
                model=os.getenv("OPENAI_MODEL", "gpt-4-turbo-preview"),
                messages=[{"role": "user", "content": prompt}],
                max_tokens=500,
                temperature=0.3
            )
            summary_text = response.choices[0].message.content.strip()
            # Prepend document info to the summary
            return f"{context_header}{summary_text}"
        except Exception as e:
            print(f"OpenAI API error: {e}")
    
    # Fallback to Bedrock if OpenAI fails
    if boto3 is not None:
        try:
            bedrock = boto3.client("bedrock-runtime", region_name=os.getenv("AWS_REGION", "us-east-1"))
            model_id = os.getenv("BEDROCK_MODEL_ID", "anthropic.claude-3-5-sonnet-20241022-v2:0")
            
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


def generate_sql(query: str) -> str:
    """Generate an SQL SELECT statement from a natural language description.

    This function uses the OpenAI API to convert a plain‑English request
    into an SQL query.  If no API key is configured, a simple stub
    statement is returned.
    """
    prompt = (
        "You are a helpful assistant who writes SQL queries.  Generate an SQL"
        " SELECT statement based on the following description.  Only produce"
        " the SQL code without explanation.\n\nDescription: "
        f"{query}\n\nSQL:"
    )
    messages = [
        {"role": "system", "content": "You translate natural language into SQL."},
        {"role": "user", "content": prompt},
    ]
    return _call_openai_chat(messages)
