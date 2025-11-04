"""
Ingestion service API for the GPaaS demo.

This FastAPI application exposes a single endpoint for ingesting data into
Pinecone. It can ingest SEC filings and academic research publications
by downloading documents, splitting them into chunks, embedding them 
with OpenAI/Bedrock models, and upserting the embeddings into Pinecone.

The SEC ingestion now uses `sec_edgar_downloader` for robust,
compliant, and accurate fetching of 10-K and 10-Q filings.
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
    forms: list[str] | None = Field(None, description="List of form types to download, e.g., ['10-K', '10-Q']")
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


def clean_html(text: str) -> str:
    """Strip HTML tags and normalize whitespace."""
    soup = BeautifulSoup(text, "html.parser")
    text = soup.get_text(separator=" ")
    text = re.sub(r"\s+", " ", text).strip()
    return text


def chunk_text(text: str, chunk_size: int = 8000, overlap: int = 1000, max_chunks: int = 50) -> List[str]:
    """Split long text into overlapping chunks for embedding."""
    chunks = []
    start = 0
    length = len(text)
    while start < length and len(chunks) < max_chunks:
        end = min(start + chunk_size, length)
        chunk = text[start:end]
        chunks.append(chunk)
        start += chunk_size - overlap
    return chunks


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
    """Ingest SEC or Research data into Pinecone."""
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

        namespace = ""
        data_type = ""
        documents = []

        if req.ticker and req.forms:
            documents = fetch_sec_filings(req.ticker, req.forms, req.after_date, req.before_date)
            namespace = f"sec_filings_{req.ticker.lower()}"
            data_type = "SEC Filings"
        elif req.research_keywords or req.research_categories:
            documents = await fetch_research_papers(req.research_keywords or [], req.research_categories or [])
            namespace = "research_data"
            data_type = "Research Papers"
        else:
            return IngestResponse(status="error", detail="No ingestion parameters specified.")

        if not documents:
            return IngestResponse(status="success", detail="No documents found.")

        total_vectors = 0
        document_titles = []
        
        for doc in documents:
            document_titles.append(doc["title"])
            chunks = chunk_text(doc["content"])
            embeddings = embed_texts(chunks)
            vectors = []
            for i, (chunk, emb) in enumerate(zip(chunks, embeddings)):
                vector_id = f"{generate_document_id(doc['content'], doc['metadata']['source'])}_{i}"
                metadata = {
                    **doc["metadata"],
                    "chunk_index": i,
                    "chunk_text": chunk[:1000],
                    "document_title": doc["title"],
                    "namespace": namespace,
                    "data_type": data_type
                }
                vectors.append({"id": vector_id, "values": emb, "metadata": metadata})

            batch_size = 100
            for i in range(0, len(vectors), batch_size):
                batch = vectors[i:i+batch_size]
                index.upsert(vectors=batch, namespace=namespace)
                total_vectors += len(batch)

        return IngestResponse(
            status="success",
            detail=f"Ingested {len(documents)} {data_type} into '{namespace}'",
            documents_processed=len(documents),
            vectors_upserted=total_vectors,
            document_titles=document_titles
        )

    except Exception as e:
        return IngestResponse(status="error", detail=f"Ingestion failed: {e}")
