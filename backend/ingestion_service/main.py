"""
Ingestion service API for the GPaaS demo.

This FastAPI application exposes a single endpoint for ingesting data into
Pinecone. It can ingest SEC filings and academic research publications
by downloading documents, splitting them into chunks, embedding them 
with OpenAI/Bedrock models, and upserting the embeddings into Pinecone.

The SEC ingestion now uses `sec_edgar_downloader` for robust,
compliant, and accurate fetching of 10-K filings.
"""

from dotenv import load_dotenv
load_dotenv()

import os
import re
import shutil
import hashlib
import logging
from pathlib import Path
from typing import List, Dict, Any

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from bs4 import BeautifulSoup
from sec_edgar_downloader import Downloader

# Import embedding and Pinecone functionality
from backend.common.embeddings import embed_texts

try:
    from pinecone import Pinecone
    PINECONE_AVAILABLE = True
except ImportError:
    PINECONE_AVAILABLE = False

try:
    import httpx
    HTTPX_AVAILABLE = True
except ImportError:
    HTTPX_AVAILABLE = False


# ---------------------------------------------------------------------
# MODELS
# ---------------------------------------------------------------------

class IngestRequest(BaseModel):
    ticker: str | None = Field(None, description="Ticker symbol for SEC filings")
    forms: list[str] | None = Field(None, description="List of form types to download, e.g., ['10-K']")
    after_date: str | None = Field(None, description="ISO date to filter filings after")
    before_date: str | None = Field(None, description="ISO date to filter filings before")
    research_keywords: list[str] | None = Field(None, description="Keywords for academic research publications")
    research_categories: list[str] | None = Field(None, description="Categories for research papers (e.g., 'finance', 'economics')")


class IngestResponse(BaseModel):
    status: str
    detail: str
    documents_processed: int = 0
    vectors_upserted: int = 0
    document_titles: List[str] = []
    namespace: str = ""
    embedding_dimension: int = 0
    embedding_model: str = ""


# ---------------------------------------------------------------------
# HELPERS
# ---------------------------------------------------------------------

def get_pinecone_client():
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


def clean_html(html_content: str) -> str:
    """
    Comprehensive cleaning of SEC filing HTML/XML content:
    - Extract ONLY the main filing document (TYPE: 10-K or 10-Q), skip exhibits
    - Skip EDGAR submission headers (before <DOCUMENT> tags)
    - Parse with BeautifulSoup for robust HTML/XML handling
    - Remove script, style, metadata, and XBRL elements
    - Filter out non-informative lines but preserve substantive content
    - Extract meaningful text content for semantic search
    
    Args:
        html_content: Raw HTML/XML content from SEC filing
        
    Returns:
        Clean text content suitable for semantic search
    """
    from bs4 import BeautifulSoup
    import re
    
    if not html_content or len(html_content) < 100:
        return ""
    
    # CRITICAL: Extract ONLY the main filing document (10-K or 10-Q), skip exhibits
    # SEC filings have multiple <DOCUMENT> sections with format:
    #   <DOCUMENT>
    #   <TYPE>10-K or 10-Q  <-- WANT THIS ONE (no closing tag!)
    #   <SEQUENCE>1
    #   ... content ...
    #   </DOCUMENT>
    #   <DOCUMENT>
    #   <TYPE>EX-21        <-- SKIP (Subsidiaries list)
    #   ... exhibits ...
    # Note: SEC format doesn't use </TYPE>, just newline after value
    
    main_doc_start = None
    main_doc_end = None
    main_filing_type = None
    
    # Find all <DOCUMENT> sections and their TYPE values
    # Pattern: <TYPE> followed by value until newline
    doc_pattern = r'<DOCUMENT>.*?<TYPE>([^\n<]+)'
    doc_matches = re.finditer(doc_pattern, html_content, re.IGNORECASE | re.DOTALL)
    
    doc_types_found = []
    for match in doc_matches:
        doc_type = match.group(1).strip().upper()  # Get type and normalize
        doc_types_found.append(doc_type)
        
        # Accept both 10-K (annual) and 10-Q (quarterly) filings
        if doc_type in ['10-K', '10-Q']:
            # Found the main filing document
            main_filing_type = doc_type
            main_doc_start = match.start()
            # Find where this document ends (next <DOCUMENT> tag)
            next_doc = html_content.find('<DOCUMENT>', match.end())
            
            if next_doc != -1:
                main_doc_end = next_doc
            else:
                # Last document, find </DOCUMENT>
                end_doc = html_content.find('</DOCUMENT>', match.end())
                main_doc_end = end_doc if end_doc != -1 else len(html_content)
            
            break
    
    if main_doc_start is not None:
        original_len = len(html_content)
        html_content = html_content[main_doc_start:main_doc_end]
        exhibits_skipped = len([t for t in doc_types_found if t.startswith('EX-')])
        print(f"[HTML Cleaning] Extracted main {main_filing_type} document, skipped {exhibits_skipped} exhibits")
        print(f"[HTML Cleaning] Size reduction: {original_len:,} → {len(html_content):,} chars ({len(html_content)/original_len*100:.1f}% kept)")
    else:
        # Debug: show what document types we found
        if doc_types_found:
            print(f"[HTML Cleaning] Warning: TYPE tags found: {doc_types_found[:5]}, but no '10-K' or '10-Q' - using fallback")
        else:
            print(f"[HTML Cleaning] Warning: No TYPE tags found - using fallback")
            
        # Fallback: just skip to first <DOCUMENT> tag if TYPE not found
        document_start = html_content.find('<DOCUMENT>')
        if document_start != -1:
            html_content = html_content[document_start:]
            print(f"[HTML Cleaning] Skipped EDGAR header (fallback method)")
    
    # Parse HTML/XML - use 'lxml' for better performance with large documents
    try:
        soup = BeautifulSoup(html_content, 'lxml')
    except:
        soup = BeautifulSoup(html_content, 'html.parser')
    
    # 1. Remove ONLY truly unwanted tags (scripts, styles, metadata)
    unwanted_tags = ['script', 'style', 'head', 'meta', 'link']
    for tag in unwanted_tags:
        for element in soup.find_all(tag):
            element.decompose()
    
    # 2. Remove XBRL namespace tags (ix:*, xbrl:*) but KEEP their text content
    for element in soup.find_all():
        if ':' in element.name:  # Namespaced tags like ix:nonfraction
            element.unwrap()  # Remove tag but keep content
    
    # 3. Extract ALL text - be VERY permissive
    text = soup.get_text(separator='\n', strip=False)
    
    # 4. MINIMAL filtering - only remove truly garbage lines
    lines = text.split('\n')
    clean_lines = []
    
    for line in lines:
        line = line.strip()
        
        # Skip only EMPTY lines
        if not line:
            continue
        
        # Skip ONLY pure technical declarations (xmlns, xsi declarations)
        if line.startswith(('xmlns:', 'xsi:', 'xbrl:', '<?xml')):
            continue
        
        # Skip Base64 encoded data (very long alphanumeric strings - 150+ chars)
        if len(line) > 150 and re.match(r'^[A-Za-z0-9+/=]+$', line):
            continue
        
        # Skip excessive decoration (30+ repeated characters)
        if re.search(r'(.)\1{30,}', line):
            continue
        
        # KEEP EVERYTHING ELSE - including numbers, tables, short lines, etc.
        clean_lines.append(line)
    
    # 5. Join clean lines
    clean_text = '\n'.join(clean_lines)
    
    # DEBUG: If output is suspiciously small, show what we got
    if len(clean_text) < 1000:
        print(f"[HTML Cleaning] WARNING: Only {len(clean_text)} chars after cleaning!")
        print(f"[HTML Cleaning] Output preview: {clean_text[:200]}")
        print(f"[HTML Cleaning] Total lines kept: {len(clean_lines)}")
    
    # 6. Final cleanup
    # Remove multiple consecutive blank lines
    clean_text = re.sub(r'\n{3,}', '\n\n', clean_text)
    
    # Remove any remaining HTML entities
    clean_text = re.sub(r'&[a-zA-Z]+;', ' ', clean_text)
    clean_text = re.sub(r'&#\d+;', ' ', clean_text)
    
    # Normalize spaces
    clean_text = re.sub(r'[ \t]+', ' ', clean_text)
    
    print(f"[HTML Cleaning] Input: {len(html_content)} chars → Output: {len(clean_text)} chars ({len(clean_lines)} lines)")
    
    return clean_text.strip()


def chunk_text(text: str, chunk_size: int = 4000, overlap: int = 800, max_chunks: int = 500) -> List[str]:
    """Split long text into overlapping chunks for embedding.

    Optimized for SEC filings with larger chunks (4000 chars ~1000 tokens) and 
    substantial overlap (800 chars ~200 tokens) to preserve context across boundaries.
    
    Strategy:
    1. Split by double newlines (paragraphs/sections)
    2. Create overlapping windows to ensure context continuity
    3. Preserve semantic boundaries where possible
    
    Args:
        text: Document text to chunk
        chunk_size: Target chunk size in characters (default 4000 for Cohere 1024-dim)
        overlap: Overlap between chunks in characters (default 800 for context preservation)
        max_chunks: Maximum number of chunks to create (default 500, enough for 300-page 10-K)
    
    Returns:
        List of text chunks with overlap
    """
    import re
    from backend.common.preprocessing import preprocess_document
    
    # Preprocess text before chunking
    text = preprocess_document(text)
    
    # Split by paragraphs first to respect semantic boundaries
    paragraphs = re.split(r'\n\n+', text)
    
    chunks = []
    current_chunk = ""
    
    for para in paragraphs:
        # If adding this paragraph would exceed chunk_size, save current chunk
        if len(current_chunk) + len(para) > chunk_size and current_chunk:
            chunks.append(current_chunk.strip())
            # Start new chunk with overlap from previous chunk
            if len(current_chunk) > overlap:
                current_chunk = current_chunk[-overlap:] + "\n\n" + para
            else:
                current_chunk = para
            
            if len(chunks) >= max_chunks:
                break
        else:
            # Add paragraph to current chunk
            if current_chunk:
                current_chunk += "\n\n" + para
            else:
                current_chunk = para
    
    # Add the last chunk
    if current_chunk and len(chunks) < max_chunks:
        chunks.append(current_chunk.strip())
    
    # If we still have very large chunks, split them by sentences
    final_chunks = []
    for chunk in chunks:
        if len(chunk) > chunk_size * 1.5:  # If chunk is 50% larger than target
            # Split by sentences
            sentences = re.split(r'(?<=[.!?])\s+', chunk)
            sub_chunk = ""
            for sent in sentences:
                if len(sub_chunk) + len(sent) > chunk_size and sub_chunk:
                    final_chunks.append(sub_chunk.strip())
                    # Add overlap
                    if len(sub_chunk) > overlap:
                        sub_chunk = sub_chunk[-overlap:] + " " + sent
                    else:
                        sub_chunk = sent
                else:
                    sub_chunk += " " + sent if sub_chunk else sent
            if sub_chunk:
                final_chunks.append(sub_chunk.strip())
        else:
            final_chunks.append(chunk)
    
    print(f"[Chunking] Created {len(final_chunks)} chunks (avg size: {sum(len(c) for c in final_chunks) / len(final_chunks):.0f} chars)")
    return final_chunks[:max_chunks]


def generate_document_id(content: str, source: str) -> str:
    """Generate a short unique document ID based on content hash."""
    content_hash = hashlib.md5(content.encode()).hexdigest()[:8]
    return f"{source}_{content_hash}"


# ---------------------------------------------------------------------
# FETCHING: SEC EDGAR via Downloader
# ---------------------------------------------------------------------

def fetch_sec_filings(ticker: str, forms: List[str], after_date: str = None, before_date: str = None) -> List[Dict[str, Any]]:
    """
    Fetch SEC filings using `sec_edgar_downloader`.

    Downloads filings to a temporary directory, cleans and parses them
    into text documents, and returns a list of structured entries
    (title, content, metadata).
    """
    company_name = os.getenv("COMPANY_NAME", "GPaaS Demo")
    company_email = os.getenv("COMPANY_EMAIL", "example@example.com")

    base_dir = Path("data") / ticker
    base_dir.mkdir(parents=True, exist_ok=True)

    try:
        dl = Downloader(company_name, company_email, str(base_dir))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Downloader initialization failed: {e}")

    documents = []

    for form in forms:
        try:
            args = {}
            if after_date:
                args["after"] = after_date
            if before_date:
                args["before"] = before_date

            dl.get(form, ticker, **args)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to download {form} filings: {e}")

    filings_root = base_dir / "sec-edgar-filings"
    if not filings_root.exists():
        raise HTTPException(
            status_code=404,
            detail=f"No SEC filings found for ticker {ticker}. Check date range or form type."
        )

    for path in filings_root.rglob("*"):
        if path.is_file() and path.suffix.lower() in {".txt", ".htm", ".html"}:
            try:
                with open(path, "r", encoding="utf-8", errors="ignore") as f:
                    raw = f.read()
                cleaned = clean_html(raw)
                
                # Only add if cleaning produced meaningful content
                if cleaned and len(cleaned) > 100:  # At least 100 chars of content
                    documents.append({
                        "title": f"{ticker} {form} Filing",
                        "content": cleaned,
                        "metadata": {
                            "ticker": ticker,
                            "form_type": form,
                            "source": str(path),
                            "source_type": "SEC_EDGAR"
                        }
                    })
                else:
                    print(f"Skipped {path}: insufficient content after cleaning ({len(cleaned) if cleaned else 0} chars)")
            except Exception as e:
                print(f"Failed to process {path}: {e}")

    # Cleanup
    try:
        shutil.rmtree(filings_root)
    except Exception:
        pass

    return documents


# ---------------------------------------------------------------------
# FETCHING: Research papers (unchanged)
# ---------------------------------------------------------------------

async def fetch_research_papers(keywords: List[str], categories: List[str]) -> List[Dict[str, Any]]:
    """Fetch academic research papers from arXiv API (unchanged)."""
    if not HTTPX_AVAILABLE:
        raise Exception("httpx not available")

    documents = []
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            search_terms = []
            if keywords:
                keyword_query = ' OR '.join([f'all:"{kw.strip()}"' for kw in keywords])
                search_terms.append(f'({keyword_query})')
            category_mapping = {
                'finance': ['q-fin.*', 'econ.*'],
                'economics': ['econ.*', 'q-fin.*'],
                'computer science': ['cs.*'],
                'mathematics': ['math.*', 'stat.*'],
                'statistics': ['stat.*', 'math.ST']
            }
            arxiv_categories = []
            for cat in categories:
                arxiv_categories.extend(category_mapping.get(cat.lower(), []))
            if arxiv_categories:
                cat_query = ' OR '.join([f'cat:{c}' for c in arxiv_categories])
                search_terms.append(f'({cat_query})')

            query = ' AND '.join(search_terms) if search_terms else 'cat:q-fin.*'
            params = {'search_query': query, 'max_results': 10, 'sortBy': 'submittedDate', 'sortOrder': 'descending'}
            response = await client.get("https://export.arxiv.org/api/query", params=params)
            response.raise_for_status()

            import xml.etree.ElementTree as ET
            root = ET.fromstring(response.content)
            ns = {'atom': 'http://www.w3.org/2005/Atom'}
            for entry in root.findall('atom:entry', ns):
                title = entry.findtext('atom:title', namespaces=ns, default="Untitled").strip()
                abstract = entry.findtext('atom:summary', namespaces=ns, default="").strip()
                documents.append({
                    "title": title,
                    "content": f"{title}\n\n{abstract}",
                    "metadata": {"source": "ARXIV", "keywords": keywords, "categories": categories}
                })
    except Exception as e:
        raise Exception(f"arXiv API error: {e}")

    return documents


# ---------------------------------------------------------------------
# MAIN APP
# ---------------------------------------------------------------------

app = FastAPI(title="GPaaS Ingestion Service (Updated SEC Downloader)")


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "healthy", "service": "ingestion"}


@app.post("/ingest", response_model=IngestResponse)
async def ingest(req: IngestRequest) -> IngestResponse:
    """Ingest SEC or Research data into Pinecone. Uses Bedrock by default, falls back to OpenAI if needed."""
    pc = get_pinecone_client()
    if not pc:
        return IngestResponse(status="error", detail="Pinecone client not available.")

    try:
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        try:
            index_stats = pc.describe_index(index_name)
            index = pc.Index(index_name)
        except Exception:
            return IngestResponse(
                status="error",
                detail=f"Pinecone index '{index_name}' not found."
            )

        # Determine embedding configuration - try Bedrock first, fallback to OpenAI
        embedding_model = ""
        embedding_dimension = 0
        use_bedrock = False
        
        # Try Bedrock first
        llm_provider = os.getenv("LLM_PROVIDER", "bedrock")
        bedrock_model = os.getenv("BEDROCK_EMBEDDING_MODEL_ID")
        openai_key = os.getenv("OPENAI_API_KEY")
        
        if llm_provider == "bedrock" and bedrock_model:
            # Use Bedrock models via Bedrock; infer embedding dimension from model id
            embedding_model = bedrock_model
            em_lower = embedding_model.lower()
            # Cohere embed v3 and Titan embed v2 are 1024-dim; OpenAI defaults to 1536
            if 'cohere' in em_lower or 'titan-embed' in em_lower or 'embed-text-v2' in em_lower or 'embed' in em_lower and 'v2' in em_lower:
                embedding_dimension = 1024
            else:
                embedding_dimension = 1536
            use_bedrock = True
            print(f"Using Bedrock embeddings: {embedding_model} ({embedding_dimension}D)")
        elif openai_key:
            # Fallback to OpenAI
            embedding_model = os.getenv("OPENAI_EMBEDDING_MODEL", "text-embedding-ada-002")
            embedding_dimension = 1536
            use_bedrock = False
            print(f"Falling back to OpenAI embeddings: {embedding_model} ({embedding_dimension}D)")
        else:
            return IngestResponse(
                status="error",
                detail="No embedding provider configured. Set BEDROCK_EMBEDDING_MODEL_ID or OPENAI_API_KEY."
            )

        namespace = ""
        data_type = ""
        documents = []

        if req.ticker and req.forms:
            documents = fetch_sec_filings(req.ticker, req.forms, req.after_date, req.before_date)
            namespace = f"sec_filings_{req.ticker.lower()}"
            data_type = "SEC Filings"
        # Removed research papers ingestion for speed and relevance
        else:
            return IngestResponse(status="error", detail="No ingestion parameters specified.")

        if not documents:
            return IngestResponse(
                status="success", 
                detail="No documents found.",
                namespace=namespace,
                embedding_dimension=embedding_dimension,
                embedding_model=embedding_model
            )

        total_vectors = 0
        document_titles = []
        
        print(f"Ingesting into namespace: {namespace}")
        print(f"Using embedding model: {embedding_model} ({embedding_dimension} dimensions)")
        
        for doc_idx, doc in enumerate(documents):
            print(f"[Ingest] Processing document {doc_idx+1}/{len(documents)}: {doc['title']}")
            document_titles.append(doc["title"])
            chunks = chunk_text(doc["content"])
            print(f"[Ingest] Split into {len(chunks)} chunks.")

            # Generate embeddings with configured model
            print(f"[Ingest] Generating embeddings for {len(chunks)} chunks...")
            embeddings = embed_texts(chunks)
            print(f"[Ingest] Embeddings generated.")

            # Verify embedding dimension matches expected
            if embeddings and len(embeddings[0]) != embedding_dimension:
                print(f"Warning: Expected {embedding_dimension}-dim embeddings, got {len(embeddings[0])}-dim")

            vectors = []
            for i, (chunk, emb) in enumerate(zip(chunks, embeddings)):
                vector_id = f"{generate_document_id(doc['content'], doc['metadata']['source'])}_{i}"
                metadata = {
                    **doc["metadata"],
                    "chunk_index": i,
                    "chunk_text": chunk[:1000],
                    "document_title": doc["title"],
                    "namespace": namespace,
                    "data_type": data_type,
                    "embedding_model": embedding_model,
                    "embedding_dimension": embedding_dimension,
                    "form_type": doc["metadata"].get("form_type") or "",
                    "item_section": doc["metadata"].get("item_section") or "",
                    "year": doc["metadata"].get("year") or "",
                    "ticker": doc["metadata"].get("ticker") or ""
                }
                # Remove any metadata fields with None/null values
                metadata = {k: (v if v is not None else "") for k, v in metadata.items()}
                vectors.append({"id": vector_id, "values": emb, "metadata": metadata})

            batch_size = 100
            for i in range(0, len(vectors), batch_size):
                batch = vectors[i:i+batch_size]
                print(f"[Ingest] Upserting batch {i//batch_size+1} ({len(batch)} vectors) to Pinecone...")
                index.upsert(vectors=batch, namespace=namespace)
                total_vectors += len(batch)
            print(f"[Ingest] Finished document {doc_idx+1}/{len(documents)}: {doc['title']}")

        return IngestResponse(
            status="success",
            detail=f"Ingested {len(documents)} {data_type} into '{namespace}' using {embedding_model}",
            documents_processed=len(documents),
            vectors_upserted=total_vectors,
            document_titles=document_titles,
            namespace=namespace,
            embedding_dimension=embedding_dimension,
            embedding_model=embedding_model
        )

    except Exception as e:
        return IngestResponse(status="error", detail=f"Ingestion failed: {e}")
