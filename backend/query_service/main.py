"""Query service API for the GPaaS demo.

This FastAPI application exposes endpoints to list datasets and workflows and
execute AI workflows.  It uses Pinecone for vector storage and OpenAI or
Amazon Bedrock for embeddings and LLM responses.  The service does not
rely on LangChain; instead it orchestrates retrieval and generation
manually.

Key endpoints:

* ``GET /datasets`` – return all available datasets and their metadata.
* ``GET /datasets/{dataset_id}`` – return a single dataset by ID.
* ``GET /datasets/{dataset_id}/workflows`` – return the workflows for a
  dataset.
* ``POST /workflows/{dataset_id}/{workflow_id}`` – run a workflow.  The
  request body should include a ``question`` string.  The response
  contains the answer, sources and agent chain.
* ``POST /summarize_document`` – summarise a document by dataset and
  document ID.
* ``POST /generate_sql`` – generate an SQL query from a natural language
  description.
"""

from __future__ import annotations

import os
from typing import Any, Dict, List, Optional
from datetime import datetime

# Load environment variables from .env file
from dotenv import load_dotenv
load_dotenv()

from fastapi import Body, FastAPI, HTTPException
from pydantic import BaseModel
from starlette.middleware.cors import CORSMiddleware

from ..common import datasets as ds
from ..common.embeddings import (
    embed_texts,
    generate_rag_answer,
    summarize_document,
    generate_sql as _generate_sql,
)
from ..common.agents import WorkflowOrchestrator

# Pinecone integration
try:
    from pinecone import Pinecone
    PINECONE_AVAILABLE = True
except ImportError:
    PINECONE_AVAILABLE = False


class DatasetInfo(BaseModel):
    id: str
    title: str
    category: str
    vector_db: str
    namespace: str
    dimension: int
    vectors: int
    updated: str


class WorkflowInfo(BaseModel):
    id: str
    title: str
    description: str
    agents: List[str]


class WorkflowRunRequest(BaseModel):
    question: str
    top_k: Optional[int] = 3


class Source(BaseModel):
    snippet: str
    citation: str
    namespace: Optional[str] = None
    document_id: Optional[str] = None
    chunk_id: Optional[str] = None
    score: Optional[float] = None
    metadata: Optional[Dict[str, Any]] = None


class WorkflowRunResponse(BaseModel):
    answer: str
    sources: List[Source]
    agents: List[str]


class SummarizeDocumentRequest(BaseModel):
    dataset_id: str
    doc_id: str


class SummarizeDocumentResponse(BaseModel):
    summary: str


class SQLGeneratorRequest(BaseModel):
    query: str


class SQLGeneratorResponse(BaseModel):
    sql: str


app = FastAPI(title="GPaaS Query Service")

# Enable CORS for frontend dev server
origins = ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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


def get_real_dataset_stats():
    """Get real statistics from Pinecone index."""
    pc = get_pinecone_client()
    if not pc:
        return None
    
    try:
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        index = pc.Index(index_name)
        stats = index.describe_index_stats()
        
        # Get namespaces and their vector counts
        namespaces = {}
        if hasattr(stats, 'namespaces') and stats.namespaces:
            for ns_name, ns_info in stats.namespaces.items():
                namespaces[ns_name] = {
                    'vector_count': ns_info.vector_count if hasattr(ns_info, 'vector_count') else 0
                }
        
        return {
            'total_vector_count': stats.total_vector_count if hasattr(stats, 'total_vector_count') else 0,
            'dimension': stats.dimension if hasattr(stats, 'dimension') else 1536,
            'namespaces': namespaces,
            'index_fullness': stats.index_fullness if hasattr(stats, 'index_fullness') else 0.0
        }
    except Exception as e:
        print(f"Error getting Pinecone stats: {e}")
        return None


def enhance_datasets_with_real_data():
    """Enhance stub dataset data with real Pinecone statistics."""
    stub_datasets = ds.get_datasets()
    real_stats = get_real_dataset_stats()
    
    if not real_stats:
        # Return original stub data if Pinecone not available
        return stub_datasets
    
    enhanced_datasets = []
    for dataset in stub_datasets:
        enhanced = dataset.copy()
        namespace = dataset.get('namespace', '')
        
        # Update with real data if namespace exists in Pinecone
        if namespace in real_stats['namespaces']:
            enhanced['vectors'] = real_stats['namespaces'][namespace]['vector_count']
            enhanced['dimension'] = real_stats['dimension']
            enhanced['updated'] = datetime.now().strftime('%Y-%m-%d')
            enhanced['pinecone_connected'] = True
        else:
            enhanced['pinecone_connected'] = False
            
        enhanced_datasets.append(enhanced)
    
    return enhanced_datasets


@app.get("/datasets", response_model=List[DatasetInfo])
def list_datasets() -> List[DatasetInfo]:
    """Return all real Pinecone namespaces as datasets."""
    real_datasets = get_real_pinecone_namespaces()
    return [DatasetInfo(**d) for d in real_datasets]


def get_real_pinecone_namespaces():
    """Get all real namespaces from Pinecone as dataset objects."""
    real_stats = get_real_dataset_stats()
    
    if not real_stats or not real_stats.get('namespaces'):
        return []
    
    datasets = []
    for namespace, stats in real_stats['namespaces'].items():
        # Create a clean dataset from the namespace
        dataset = {
            "id": namespace,
            "title": _format_namespace_title(namespace),
            "category": _categorize_namespace(namespace),
            "vector_db": "Pinecone",
            "namespace": namespace,
            "dimension": real_stats.get('dimension', 1536),
            "vectors": stats.get('vector_count', 0),
            "updated": datetime.now().strftime('%Y-%m-%d'),
            "pinecone_connected": True,
            "workflows": _get_default_workflows_for_namespace(namespace)
        }
        datasets.append(dataset)
    
    return datasets


def _format_namespace_title(namespace: str) -> str:
    """Convert namespace to human-readable title."""
    # Convert snake_case to Title Case
    return namespace.replace('_', ' ').title()


def _categorize_namespace(namespace: str) -> str:
    """Categorize namespace based on its name."""
    if 'sec_filings' in namespace or 'edgar' in namespace:
        return "SEC Filings"
    elif 'research' in namespace or 'papers' in namespace:
        return "Research Papers"
    elif 'financial' in namespace:
        return "Financial Data"
    else:
        return "General Data"


def _get_default_workflows_for_namespace(namespace: str) -> list:
    """Get appropriate workflows for a namespace."""
    if 'sec_filings' in namespace or 'edgar' in namespace:
        return [
            {
                "id": "financial_analysis",
                "title": "Financial Analysis",
                "description": "Analyze financial metrics and performance from SEC filings",
                "agents": ["Retrieval Agent", "Analysis Agent", "Summary Agent"]
            },
            {
                "id": "risk_assessment", 
                "title": "Risk Assessment",
                "description": "Identify and categorize business risks from filings",
                "agents": ["Document Parser", "Risk Analyzer", "Report Generator"]
            }
        ]
    elif 'research' in namespace:
        return [
            {
                "id": "research_synthesis",
                "title": "Research Synthesis",
                "description": "Synthesize academic research papers and extract key insights",
                "agents": ["Paper Retriever", "Content Analyzer", "Trend Synthesizer", "Insight Generator"]
            }
        ]
    else:
        return [
            {
                "id": "document_qa",
                "title": "Document Q&A",
                "description": "Ask questions about documents in this namespace",
                "agents": ["Retrieval Agent", "QA Agent", "Response Generator"]
            }
        ]


@app.get("/datasets/{dataset_id}", response_model=DatasetInfo)
def get_dataset(dataset_id: str) -> DatasetInfo:
    enhanced_datasets = enhance_datasets_with_real_data()
    for d in enhanced_datasets:
        if d["id"] == dataset_id:
            return DatasetInfo(**d)
    raise HTTPException(status_code=404, detail="Dataset not found")


@app.get("/datasets/{dataset_id}/workflows", response_model=List[WorkflowInfo])
def list_workflows(dataset_id: str) -> List[WorkflowInfo]:
    d = ds.get_dataset(dataset_id)
    if d is None:
        raise HTTPException(status_code=404, detail="Dataset not found")
    return [WorkflowInfo(**w) for w in d.get("workflows", [])]


def _retrieve_contexts(dataset_id: str, question: str, top_k: int) -> List[str]:
    """Retrieve the most relevant context strings from Pinecone."""
    pc = get_pinecone_client()
    if not pc:
        print("Pinecone client not available, returning stub contexts")
        return [
            "Operating expenses increased 13% driven by investments in AI",
            "Gross margin percentage increased due to higher‑margin businesses",
            "Revenue increased 7% driven by growth in cloud and productivity services",
        ][: top_k]
    
    try:
        # Get dataset to find the namespace
        dataset = ds.get_dataset(dataset_id)
        if not dataset:
            print(f"Dataset {dataset_id} not found")
            return ["Error: Dataset not found"]
        
        namespace = dataset.get('namespace')
        if not namespace:
            print(f"No namespace found for dataset {dataset_id}")
            return ["Error: No namespace configured for this dataset"]
        
        # Embed the question
        from ..common.embeddings import embed_texts
        embeddings = embed_texts([question])
        if not embeddings or not embeddings[0]:
            print("Failed to generate embeddings for question")
            return ["Error: Could not embed question"]
        
        question_vector = embeddings[0]
        
        # Query Pinecone
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        index = pc.Index(index_name)
        
        # Perform vector search
        results = index.query(
            vector=question_vector,
            top_k=top_k,
            namespace=namespace,
            include_metadata=True
        )
        
        # Extract text content from matches
        contexts = []
        for match in results.matches:
            if match.metadata:
                # Try different text fields that might contain the content
                text = match.metadata.get('text', 
                       match.metadata.get('content', 
                       match.metadata.get('chunk_text',
                       str(match.metadata))))
                contexts.append(text)
            else:
                contexts.append(f"Document ID: {match.id}")
        
        if not contexts:
            return ["No relevant documents found in the vector database"]
        
        return contexts
        
    except Exception as e:
        print(f"Error retrieving contexts: {e}")
        return [f"Error: Could not process your query. Please try again. ({str(e)})"]


def _retrieve_detailed_contexts(dataset_id: str, question: str, top_k: int) -> List[Dict[str, Any]]:
    """Retrieve detailed context information from Pinecone including metadata."""
    pc = get_pinecone_client()
    if not pc:
        print("Pinecone client not available, returning stub contexts")
        return [
            {
                "text": "Operating expenses increased 13% driven by investments in AI",
                "document_id": "stub_doc_1",
                "score": 0.95,
                "namespace": dataset_id,
                "metadata": {"title": "Q3 Earnings Report", "section": "Financial Highlights"}
            },
            {
                "text": "Gross margin percentage increased due to higher‑margin businesses",
                "document_id": "stub_doc_2", 
                "score": 0.92,
                "namespace": dataset_id,
                "metadata": {"title": "Q3 Earnings Report", "section": "Performance Metrics"}
            }
        ][:top_k]
    
    try:
        # Get dataset to find the namespace
        dataset = ds.get_dataset(dataset_id)
        if not dataset:
            return [{"text": "Error: Dataset not found", "document_id": "error", "score": 0, "namespace": "", "metadata": {}}]
        
        namespace = dataset.get('namespace')
        if not namespace:
            return [{"text": "Error: No namespace configured", "document_id": "error", "score": 0, "namespace": "", "metadata": {}}]
        
        # Embed the question
        from ..common.embeddings import embed_texts
        embeddings = embed_texts([question])
        if not embeddings or not embeddings[0]:
            return [{"text": "Error: Could not embed question", "document_id": "error", "score": 0, "namespace": namespace, "metadata": {}}]
        
        question_vector = embeddings[0]
        
        # Query Pinecone
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        index = pc.Index(index_name)
        
        # Perform vector search
        results = index.query(
            vector=question_vector,
            top_k=top_k,
            namespace=namespace,
            include_metadata=True
        )
        
        # Extract detailed information from matches
        detailed_contexts = []
        for match in results.matches:
            text_content = ""
            if match.metadata:
                text_content = match.metadata.get('text', 
                              match.metadata.get('content', 
                              match.metadata.get('chunk_text',
                              str(match.metadata))))
            else:
                text_content = f"Document ID: {match.id}"
            
            # Extract document info from ID if possible
            doc_parts = match.id.split('_')
            chunk_id = doc_parts[-1] if len(doc_parts) > 1 else match.id
            doc_id = '_'.join(doc_parts[:-1]) if len(doc_parts) > 1 else match.id
            
            context_info = {
                "text": text_content,
                "document_id": doc_id,
                "chunk_id": chunk_id,
                "score": round(match.score, 4),
                "namespace": namespace,
                "metadata": match.metadata or {}
            }
            detailed_contexts.append(context_info)
        
        if not detailed_contexts:
            return [{"text": "No relevant documents found", "document_id": "none", "score": 0, "namespace": namespace, "metadata": {}}]
        
        return detailed_contexts
        
    except Exception as e:
        print(f"Error retrieving detailed contexts: {e}")
        return [{"text": f"Error: {str(e)}", "document_id": "error", "score": 0, "namespace": "", "metadata": {}}]


@app.post(
    "/workflows/{dataset_id}/{workflow_id}",
    response_model=WorkflowRunResponse,
    summary="Run a workflow on a dataset",
)
def run_workflow(dataset_id: str, workflow_id: str, req: WorkflowRunRequest) -> WorkflowRunResponse:
    d = ds.get_dataset(dataset_id)
    if d is None:
        raise HTTPException(status_code=404, detail="Dataset not found")
    wf = next((w for w in d.get("workflows", []) if w["id"] == workflow_id), None)
    if wf is None:
        raise HTTPException(status_code=404, detail="Workflow not found")

    # Use real agent orchestration
    pc = get_pinecone_client()
    if not pc:
        # Fallback to old implementation if Pinecone not available
        detailed_contexts = _retrieve_detailed_contexts(dataset_id, req.question, req.top_k or 3)
        contexts = [ctx["text"] for ctx in detailed_contexts]
        answer = generate_rag_answer(req.question, contexts)
        sources: List[Source] = []
        for idx, ctx_info in enumerate(detailed_contexts, start=1):
            doc_id = ctx_info.get("document_id", "unknown")
            namespace = ctx_info.get("namespace", "unknown")
            chunk_id = ctx_info.get("chunk_id", "")
            score = ctx_info.get("score", 0)
            
            citation_text = f"Document: {doc_id}"
            if chunk_id and chunk_id != doc_id:
                citation_text += f" (Chunk: {chunk_id})"
            citation_text += f" | Namespace: {namespace} | Relevance: {score:.3f}"
            
            sources.append(Source(
                snippet=ctx_info["text"][:500] + "..." if len(ctx_info["text"]) > 500 else ctx_info["text"],
                citation=citation_text,
                namespace=namespace,
                document_id=doc_id,
                chunk_id=chunk_id,
                score=score,
                metadata=ctx_info.get("metadata", {})
            ))
        return WorkflowRunResponse(answer=answer, sources=sources, agents=wf["agents"])
    
    # Use real agent workflow
    try:
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        orchestrator = WorkflowOrchestrator(pc, index_name)
        
        # Prepare initial context
        context = {
            "question": req.question,
            "namespace": d.get("namespace"),
            "top_k": req.top_k or 5,
            "dataset_id": dataset_id,
            "workflow_id": workflow_id
        }
        
        # Run the workflow with real agents
        result_context = orchestrator.run_workflow(workflow_id, context)
        
        # Check for errors
        if result_context.get("error"):
            raise HTTPException(status_code=500, detail=result_context["error"])
        
        # Extract results
        answer = result_context.get("answer", "No answer generated")
        sources_data = result_context.get("sources", [])
        agent_names = [agent_info["agent"] for agent_info in result_context.get("agent_execution", [])]
        
        # Convert sources to Source objects
        sources = [
            Source(
                snippet=src.get("snippet", ""),
                citation=src.get("citation", ""),
                namespace=src.get("namespace"),
                document_id=src.get("document_id"),
                chunk_id=src.get("chunk_id"),
                score=src.get("score"),
                metadata=src.get("metadata", {})
            )
            for src in sources_data
        ]
        
        return WorkflowRunResponse(
            answer=answer, 
            sources=sources, 
            agents=agent_names if agent_names else wf["agents"]
        )
        
    except Exception as e:
        print(f"Agent workflow error: {e}")
        import traceback
        traceback.print_exc()
        # Fallback to basic implementation
        detailed_contexts = _retrieve_detailed_contexts(dataset_id, req.question, req.top_k or 3)
        contexts = [ctx["text"] for ctx in detailed_contexts]
        answer = generate_rag_answer(req.question, contexts)
        sources: List[Source] = []
        for ctx_info in detailed_contexts:
            doc_id = ctx_info.get("document_id", "unknown")
            namespace = ctx_info.get("namespace", "unknown")
            chunk_id = ctx_info.get("chunk_id", "")
            score = ctx_info.get("score", 0)
            
            citation_text = f"Document: {doc_id}"
            if chunk_id and chunk_id != doc_id:
                citation_text += f" (Chunk: {chunk_id})"
            citation_text += f" | Namespace: {namespace} | Relevance: {score:.3f}"
            
            sources.append(Source(
                snippet=ctx_info["text"][:500] + "..." if len(ctx_info["text"]) > 500 else ctx_info["text"],
                citation=citation_text,
                namespace=namespace,
                document_id=doc_id,
                chunk_id=chunk_id,
                score=score,
                metadata=ctx_info.get("metadata", {})
            ))
        return WorkflowRunResponse(answer=answer, sources=sources, agents=wf["agents"])


@app.post("/summarize_document", response_model=SummarizeDocumentResponse)
def summarize(req: SummarizeDocumentRequest) -> SummarizeDocumentResponse:
    summary = summarize_document(req.dataset_id, req.doc_id)
    return SummarizeDocumentResponse(summary=summary)


@app.post("/generate_sql", response_model=SQLGeneratorResponse)
def sql_generator(req: SQLGeneratorRequest) -> SQLGeneratorResponse:
    sql = _generate_sql(req.query)
    return SQLGeneratorResponse(sql=sql)


class DocumentInfo(BaseModel):
    id: str
    metadata: Dict[str, Any]


class NamespaceDocsResponse(BaseModel):
    namespace: str
    total_vectors: int
    sample_documents: List[DocumentInfo]


@app.get("/datasets/{dataset_id}/documents", response_model=NamespaceDocsResponse)
def get_dataset_documents(dataset_id: str) -> NamespaceDocsResponse:
    """Get sample document IDs and metadata from a dataset's Pinecone namespace."""
    dataset = ds.get_dataset(dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    namespace = dataset.get('namespace', '')
    if not namespace:
        raise HTTPException(status_code=400, detail="Dataset has no namespace")
    
    pc = get_pinecone_client()
    if not pc:
        raise HTTPException(status_code=503, detail="Pinecone not available")
    
    try:
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        index = pc.Index(index_name)
        
        # Get namespace stats
        stats = index.describe_index_stats()
        namespace_stats = stats.namespaces.get(namespace, {})
        total_vectors = getattr(namespace_stats, 'vector_count', 0) if namespace_stats else 0
        
        # Query for sample documents (using empty vector to get any random results)
        # This is a hack to get document IDs without knowing specific vectors
        dummy_vector = [0.0] * 1536  # 1536-dimensional zero vector
        
        query_response = index.query(
            namespace=namespace,
            vector=dummy_vector,
            top_k=min(10, total_vectors),  # Get up to 10 sample documents
            include_metadata=True
        )
        
        sample_docs = []
        for match in query_response.matches:
            doc_info = DocumentInfo(
                id=match.id,
                metadata=match.metadata or {}
            )
            sample_docs.append(doc_info)
        
        return NamespaceDocsResponse(
            namespace=namespace,
            total_vectors=total_vectors,
            sample_documents=sample_docs
        )
        
    except Exception as e:
        print(f"Error querying Pinecone for documents: {e}")
        raise HTTPException(status_code=500, detail=f"Error querying documents: {str(e)}")
