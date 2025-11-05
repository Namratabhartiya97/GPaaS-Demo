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
import csv
import io
import json
from typing import Any, Dict, List, Optional
from datetime import datetime, timedelta

# Load environment variables from .env file
from dotenv import load_dotenv
load_dotenv()

# AWS SDK for CloudWatch metrics
try:
    import boto3
    from botocore.exceptions import ClientError, NoCredentialsError
    AWS_AVAILABLE = True
except ImportError:
    AWS_AVAILABLE = False

from fastapi import Body, FastAPI, HTTPException
from fastapi.responses import StreamingResponse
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
    company_name: Optional[str] = None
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


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "healthy", "service": "query"}


@app.get("/infrastructure")
async def get_infrastructure_metrics():
    """
    Get AWS infrastructure metrics to showcase cloud-native capabilities.
    Returns ECS task counts, CPU/Memory utilization, ALB metrics, and auto-scaling status.
    """
    if not AWS_AVAILABLE:
        # Return mock data for local development
        return {
            "timestamp": datetime.utcnow().isoformat(),
            "environment": "local",
            "region": "local-dev",
            "cluster": "local-dev-cluster",
            "microservices": {
                "count": 3,
                "services": {
                    "query-service": {"running": 1, "desired": 1, "status": "healthy"},
                    "ingestion-service": {"running": 1, "desired": 1, "status": "healthy"},
                    "frontend": {"running": 1, "desired": 1, "status": "healthy"}
                }
            },
            "ecs_tasks": {
                "total_running": 3,
                "total_desired": 3,
                "status": "healthy"
            },
            "cpu_utilization": {
                "average_percent": 15.5,
                "status": "normal"
            },
            "memory_utilization": {
                "average_percent": 22.3,
                "status": "normal"
            },
            "alb_metrics": {
                "request_count_last_5min": 150,
                "requests_per_minute": 30.0
            },
            "auto_scaling": {
                "enabled": True,
                "active": False,
                "cpu_threshold": 70,
                "min_tasks": 1,
                "max_tasks": 10
            },
            "cloud_native_features": {
                "multi_az": True,
                "fault_tolerant": True,
                "serverless_containers": True,
                "load_balanced": True,
                "auto_scaling": True,
                "cloud_provider": "AWS"
            }
        }
    
    try:
        region = os.getenv("AWS_REGION", "us-east-1")
        cluster_name = "gpaas-platform-cluster"
        
        # Initialize AWS clients
        cloudwatch = boto3.client('cloudwatch', region_name=region)
        ecs = boto3.client('ecs', region_name=region)
        
        # Calculate time range for metrics (last 5 minutes)
        end_time = datetime.utcnow()
        start_time = end_time - timedelta(minutes=5)
        
        # Get ECS service information
        services_response = ecs.list_services(cluster=cluster_name)
        service_arns = services_response.get('serviceArns', [])
        
        # Describe services to get task counts
        services_detail = {}
        total_running_tasks = 0
        total_desired_tasks = 0
        
        if service_arns:
            services_info = ecs.describe_services(
                cluster=cluster_name,
                services=service_arns
            )
            
            for service in services_info.get('services', []):
                service_name = service['serviceName']
                running_count = service['runningCount']
                desired_count = service['desiredCount']
                
                services_detail[service_name] = {
                    "running": running_count,
                    "desired": desired_count,
                    "status": "healthy" if running_count == desired_count else "scaling"
                }
                
                total_running_tasks += running_count
                total_desired_tasks += desired_count
        
        # Get CPU utilization metrics from CloudWatch
        cpu_metrics = []
        memory_metrics = []
        
        for service_name in services_detail.keys():
            try:
                # CPU Utilization
                cpu_response = cloudwatch.get_metric_statistics(
                    Namespace='AWS/ECS',
                    MetricName='CPUUtilization',
                    Dimensions=[
                        {'Name': 'ServiceName', 'Value': service_name},
                        {'Name': 'ClusterName', 'Value': cluster_name}
                    ],
                    StartTime=start_time,
                    EndTime=end_time,
                    Period=300,  # 5 minutes
                    Statistics=['Average']
                )
                
                if cpu_response['Datapoints']:
                    avg_cpu = sum(dp['Average'] for dp in cpu_response['Datapoints']) / len(cpu_response['Datapoints'])
                    cpu_metrics.append(avg_cpu)
                
                # Memory Utilization
                memory_response = cloudwatch.get_metric_statistics(
                    Namespace='AWS/ECS',
                    MetricName='MemoryUtilization',
                    Dimensions=[
                        {'Name': 'ServiceName', 'Value': service_name},
                        {'Name': 'ClusterName', 'Value': cluster_name}
                    ],
                    StartTime=start_time,
                    EndTime=end_time,
                    Period=300,
                    Statistics=['Average']
                )
                
                if memory_response['Datapoints']:
                    avg_memory = sum(dp['Average'] for dp in memory_response['Datapoints']) / len(memory_response['Datapoints'])
                    memory_metrics.append(avg_memory)
                    
            except Exception as e:
                print(f"Error fetching metrics for {service_name}: {str(e)}")
                continue
        
        # Calculate average CPU and Memory across all services
        avg_cpu_utilization = sum(cpu_metrics) / len(cpu_metrics) if cpu_metrics else 0
        avg_memory_utilization = sum(memory_metrics) / len(memory_metrics) if memory_metrics else 0
        
        # Get ALB request count
        alb_request_count = 0
        try:
            alb_response = cloudwatch.get_metric_statistics(
                Namespace='AWS/ApplicationELB',
                MetricName='RequestCount',
                Dimensions=[
                    {'Name': 'LoadBalancer', 'Value': 'app/gpaas-platform-alb/*'}
                ],
                StartTime=start_time,
                EndTime=end_time,
                Period=300,
                Statistics=['Sum']
            )
            
            if alb_response['Datapoints']:
                alb_request_count = sum(dp['Sum'] for dp in alb_response['Datapoints'])
        except Exception as e:
            print(f"Error fetching ALB metrics: {str(e)}")
        
        # Check auto-scaling status
        auto_scaling_active = any(
            svc['running'] != svc['desired'] 
            for svc in services_detail.values()
        )
        
        return {
            "timestamp": datetime.utcnow().isoformat(),
            "environment": "production",
            "region": region,
            "cluster": cluster_name,
            "microservices": {
                "count": len(services_detail),
                "services": services_detail
            },
            "ecs_tasks": {
                "total_running": total_running_tasks,
                "total_desired": total_desired_tasks,
                "status": "healthy" if total_running_tasks == total_desired_tasks else "scaling"
            },
            "cpu_utilization": {
                "average_percent": round(avg_cpu_utilization, 2),
                "status": "normal" if avg_cpu_utilization < 70 else "high"
            },
            "memory_utilization": {
                "average_percent": round(avg_memory_utilization, 2),
                "status": "normal" if avg_memory_utilization < 70 else "high"
            },
            "alb_metrics": {
                "request_count_last_5min": int(alb_request_count),
                "requests_per_minute": round(alb_request_count / 5, 2) if alb_request_count > 0 else 0
            },
            "auto_scaling": {
                "enabled": True,
                "active": auto_scaling_active,
                "cpu_threshold": 70,
                "min_tasks": 1,
                "max_tasks": 10
            },
            "cloud_native_features": {
                "multi_az": True,
                "fault_tolerant": True,
                "serverless_containers": True,
                "load_balanced": True,
                "auto_scaling": True,
                "cloud_provider": "AWS"
            }
        }
        
    except NoCredentialsError:
        return {
            "error": "AWS credentials not found",
            "environment": "local",
            "message": "Running outside AWS environment or credentials not configured"
        }
    except ClientError as e:
        return {
            "error": f"AWS API error: {str(e)}",
            "environment": "error",
            "message": str(e)
        }
    except Exception as e:
        return {
            "error": f"Unexpected error: {str(e)}",
            "environment": "error",
            "message": str(e)
        }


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
    
    # Get static dataset definitions to merge company names and other metadata
    from backend.common import datasets as ds
    static_datasets = {d['id']: d for d in ds.get_datasets()}
    
    datasets = []
    for namespace, stats in real_stats['namespaces'].items():
        # Start with dynamic Pinecone data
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
        
        # Merge with static dataset if it exists (to get company_name, etc.)
        if namespace in static_datasets:
            static_data = static_datasets[namespace]
            dataset['title'] = static_data.get('title', dataset['title'])
            dataset['company_name'] = static_data.get('company_name')
            dataset['category'] = static_data.get('category', dataset['category'])
        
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


class ExportRequest(BaseModel):
    """Request body for exporting results"""
    format: str  # 'csv', 'json', or 'txt'
    data: Dict[str, Any]  # The result data to export
    filename: Optional[str] = None


@app.post("/export")
async def export_results(request: ExportRequest):
    """
    Export query results in various formats (CSV, JSON, TXT).
    Supports exporting workflow results, tool outputs, and summaries.
    """
    export_format = request.format.lower()
    data = request.data
    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    
    # Generate filename
    if request.filename:
        base_filename = request.filename
    else:
        base_filename = f"gpaas_export_{timestamp}"
    
    try:
        if export_format == "json":
            # Export as JSON
            json_str = json.dumps(data, indent=2, ensure_ascii=False)
            filename = f"{base_filename}.json"
            
            return StreamingResponse(
                io.BytesIO(json_str.encode('utf-8')),
                media_type="application/json",
                headers={
                    "Content-Disposition": f"attachment; filename={filename}"
                }
            )
        
        elif export_format == "csv":
            # Export as CSV
            output = io.StringIO()
            
            # Determine structure based on data type
            if "answer" in data and "sources" in data:
                # Workflow result export
                writer = csv.writer(output)
                writer.writerow(["Export Type", "GPaaS Workflow Result"])
                writer.writerow(["Timestamp", timestamp])
                writer.writerow(["Question", data.get("question", "N/A")])
                writer.writerow([])
                writer.writerow(["Answer"])
                writer.writerow([data.get("answer", "")])
                writer.writerow([])
                writer.writerow(["Sources"])
                writer.writerow(["Document ID", "Chunk ID", "Score", "Snippet"])
                
                for source in data.get("sources", []):
                    writer.writerow([
                        source.get("document_id", ""),
                        source.get("chunk_id", ""),
                        source.get("score", ""),
                        source.get("snippet", "")
                    ])
            
            elif "summary" in data:
                # Summary export
                writer = csv.writer(output)
                writer.writerow(["Export Type", "Document Summary"])
                writer.writerow(["Timestamp", timestamp])
                writer.writerow(["Dataset", data.get("dataset_id", "N/A")])
                writer.writerow(["Document ID", data.get("doc_id", "N/A")])
                writer.writerow([])
                writer.writerow(["Summary"])
                writer.writerow([data.get("summary", "")])
            
            elif "sql" in data:
                # SQL export
                writer = csv.writer(output)
                writer.writerow(["Export Type", "Generated SQL"])
                writer.writerow(["Timestamp", timestamp])
                writer.writerow(["Query", data.get("query", "N/A")])
                writer.writerow([])
                writer.writerow(["Generated SQL"])
                writer.writerow([data.get("sql", "")])
            
            else:
                # Generic key-value export
                writer = csv.writer(output)
                writer.writerow(["Key", "Value"])
                for key, value in data.items():
                    if isinstance(value, (list, dict)):
                        value = json.dumps(value)
                    writer.writerow([key, value])
            
            csv_data = output.getvalue()
            filename = f"{base_filename}.csv"
            
            return StreamingResponse(
                io.BytesIO(csv_data.encode('utf-8')),
                media_type="text/csv",
                headers={
                    "Content-Disposition": f"attachment; filename={filename}"
                }
            )
        
        elif export_format == "txt":
            # Export as plain text
            output = io.StringIO()
            output.write("=" * 80 + "\n")
            output.write("GPaaS Platform Export\n")
            output.write(f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}\n")
            output.write("=" * 80 + "\n\n")
            
            if "answer" in data and "sources" in data:
                # Workflow result
                output.write(f"QUESTION:\n{data.get('question', 'N/A')}\n\n")
                output.write(f"ANSWER:\n{data.get('answer', '')}\n\n")
                output.write("=" * 80 + "\n")
                output.write("SOURCES:\n")
                output.write("=" * 80 + "\n\n")
                
                for i, source in enumerate(data.get("sources", []), 1):
                    output.write(f"Source {i}:\n")
                    output.write(f"  Document ID: {source.get('document_id', 'N/A')}\n")
                    output.write(f"  Chunk ID: {source.get('chunk_id', 'N/A')}\n")
                    output.write(f"  Relevance Score: {source.get('score', 'N/A')}\n")
                    output.write(f"  Snippet: {source.get('snippet', '')}\n\n")
            
            elif "summary" in data:
                # Summary
                output.write(f"DATASET: {data.get('dataset_id', 'N/A')}\n")
                output.write(f"DOCUMENT ID: {data.get('doc_id', 'N/A')}\n\n")
                output.write(f"SUMMARY:\n{data.get('summary', '')}\n")
            
            elif "sql" in data:
                # SQL
                output.write(f"NATURAL LANGUAGE QUERY:\n{data.get('query', 'N/A')}\n\n")
                output.write(f"GENERATED SQL:\n{data.get('sql', '')}\n")
            
            else:
                # Generic output
                for key, value in data.items():
                    output.write(f"{key.upper()}:\n")
                    if isinstance(value, (list, dict)):
                        output.write(json.dumps(value, indent=2))
                    else:
                        output.write(str(value))
                    output.write("\n\n")
            
            output.write("=" * 80 + "\n")
            output.write("End of Export\n")
            output.write("=" * 80 + "\n")
            
            txt_data = output.getvalue()
            filename = f"{base_filename}.txt"
            
            return StreamingResponse(
                io.BytesIO(txt_data.encode('utf-8')),
                media_type="text/plain",
                headers={
                    "Content-Disposition": f"attachment; filename={filename}"
                }
            )
        
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported export format: {export_format}")
    
    except Exception as e:
        print(f"Export error: {e}")
        raise HTTPException(status_code=500, detail=f"Export failed: {str(e)}")

