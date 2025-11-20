from fastapi import Query, WebSocket, WebSocketDisconnect
import os
import csv
import io
import json
import re
import asyncio
from typing import Any, Dict, List, Optional
from datetime import datetime, timedelta
from collections import defaultdict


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

from fastapi import Body, FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, validator
from starlette.middleware.cors import CORSMiddleware

from ..common import datasets as ds
from ..common.embeddings import (
    embed_texts,
    generate_rag_answer,
    summarize_document,
    _retrieve_document_by_id,
)
from ..common.agents import WorkflowOrchestrator
from ..common.swarm_agents import SwarmOrchestrator

app = FastAPI(title="GPaaS Query Service")

# Enable CORS for frontend
origins = ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# WebSocket connection manager for log streaming
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
    
    async def connect(self, websocket: WebSocket, client_id: str):
        await websocket.accept()
        self.active_connections[client_id] = websocket
        print(f"[WebSocket] Client {client_id} connected")
    
    def disconnect(self, client_id: str):
        if client_id in self.active_connections:
            del self.active_connections[client_id]
            print(f"[WebSocket] Client {client_id} disconnected")
    
    async def send_log(self, client_id: str, log_data: Dict[str, Any]):
        print(f"[ConnectionManager.send_log] Attempting to send to {client_id}")
        print(f"[ConnectionManager.send_log] Log data: {log_data}")
        
        if client_id in self.active_connections:
            try:
                print(f"[ConnectionManager.send_log] Found connection, sending JSON")
                await self.active_connections[client_id].send_json(log_data)
                print(f"[ConnectionManager.send_log] Successfully sent to {client_id}")
            except Exception as e:
                print(f"[WebSocket] Error sending to {client_id}: {e}")
                self.disconnect(client_id)
        else:
            print(f"[ConnectionManager.send_log] ERROR: {client_id} not in active connections")

manager = ConnectionManager()

# ============================================================================
# GUARDRAILS: Input Validation, Rate Limiting, Query Sanitization
# ============================================================================

# Rate limiting storage (in-memory for demo; use Redis for production)
rate_limit_store = defaultdict(list)

# Guardrail configuration
MAX_QUERY_LENGTH = 1000  # Max characters in query
MIN_QUERY_LENGTH = 3     # Min characters in query
MAX_REQUESTS_PER_MINUTE = 20  # Rate limit per IP
MAX_REQUESTS_PER_HOUR = 100   # Hourly rate limit per IP

# Blocked patterns (SQL injection, XSS attempts, etc.)
BLOCKED_PATTERNS = [
    r'<script[^>]*>.*?</script>',  # XSS attempts
    r'javascript:',                 # JavaScript protocol
    r'on\w+\s*=',                  # Event handlers
    r'\b(union|select|insert|update|delete|drop|create|alter|exec|execute|declare|cast|convert)\b.*\b(select|from|where|table|database|column|into|values|set)\b',  # SQL injection with context
    r'\b(drop|truncate|delete)\s+(table|database|schema)',  # Destructive SQL commands
    r';\s*(drop|delete|update|insert|create|alter)',  # SQL injection via semicolon
    r'(--|#|\/\*)',  # SQL comment indicators
    r'exec\s*\(',                  # Code execution attempts
    r'eval\s*\(',                  # Eval attempts
    r'\bor\b\s+[\'"]?1[\'"]?\s*=\s*[\'"]?1',  # Classic SQL injection (OR 1=1)
    r'\bunion\b\s+\bselect\b',     # UNION-based SQL injection
]

def sanitize_query(query: str) -> str:
    """
    Sanitize user query to prevent injection attacks and malicious input.
    
    Args:
        query: Raw user query string
        
    Returns:
        Sanitized query string
        
    Raises:
        HTTPException: If query contains blocked patterns
    """
    # Check for blocked patterns
    for pattern in BLOCKED_PATTERNS:
        if re.search(pattern, query, re.IGNORECASE):
            raise HTTPException(
                status_code=400,
                detail=f"Query contains disallowed content. Please rephrase your question."
            )
    
    # Remove excessive whitespace
    query = ' '.join(query.split())
    
    # Remove control characters
    query = ''.join(char for char in query if ord(char) >= 32 or char in '\n\t')
    
    return query

def validate_query_length(query: str) -> None:
    """
    Validate query length is within acceptable bounds.
    
    Args:
        query: User query string
        
    Raises:
        HTTPException: If query is too short or too long
    """
    if len(query) < MIN_QUERY_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Query must be at least {MIN_QUERY_LENGTH} characters long."
        )
    
    if len(query) > MAX_QUERY_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Query must not exceed {MAX_QUERY_LENGTH} characters."
        )

def check_rate_limit(client_ip: str) -> None:
    """
    Check if client has exceeded rate limits.
    
    Args:
        client_ip: Client IP address
        
    Raises:
        HTTPException: If rate limit is exceeded
    """
    now = datetime.now()
    
    # Clean up old entries
    rate_limit_store[client_ip] = [
        timestamp for timestamp in rate_limit_store[client_ip]
        if now - timestamp < timedelta(hours=1)
    ]
    
    # Check per-minute limit
    recent_requests = [
        timestamp for timestamp in rate_limit_store[client_ip]
        if now - timestamp < timedelta(minutes=1)
    ]
    
    if len(recent_requests) >= MAX_REQUESTS_PER_MINUTE:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. Maximum {MAX_REQUESTS_PER_MINUTE} requests per minute allowed."
        )
    
    # Check per-hour limit
    if len(rate_limit_store[client_ip]) >= MAX_REQUESTS_PER_HOUR:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. Maximum {MAX_REQUESTS_PER_HOUR} requests per hour allowed."
        )
    
    # Record this request
    rate_limit_store[client_ip].append(now)

def apply_guardrails(query: str, client_ip: str) -> str:
    """
    Apply all guardrails to a user query.
    
    Args:
        query: Raw user query
        client_ip: Client IP address
        
    Returns:
        Sanitized query string
        
    Raises:
        HTTPException: If any guardrail check fails
    """
    # Rate limiting
    check_rate_limit(client_ip)
    
    # Length validation
    validate_query_length(query)
    
    # Sanitization
    sanitized_query = sanitize_query(query)
    
    return sanitized_query

# ============================================================================
# End of Guardrails
# ============================================================================

# ============================================================================
# Simple Caching for /datasets endpoint to reduce load
# ============================================================================

# Cache for datasets endpoint (reduces Pinecone API calls)
_datasets_cache = {
    'data': None,
    'timestamp': None,
    'ttl': 30  # Cache for 30 seconds
}

def get_cached_datasets():
    """Get datasets from cache if available and fresh."""
    now = datetime.now()
    if (_datasets_cache['data'] is not None and 
        _datasets_cache['timestamp'] is not None and
        (now - _datasets_cache['timestamp']).total_seconds() < _datasets_cache['ttl']):
        return _datasets_cache['data']
    return None

def set_datasets_cache(data):
    """Store datasets in cache."""
    _datasets_cache['data'] = data
    _datasets_cache['timestamp'] = datetime.now()

# ============================================================================
# End of Caching
# ============================================================================

# Pinecone integration
try:
    from pinecone import Pinecone
    PINECONE_AVAILABLE = True
except ImportError:
    PINECONE_AVAILABLE = False

# Pinecone index name - from environment or default
PINECONE_INDEX_NAME = os.getenv("PINECONE_INDEX", "gpaas-index")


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
    sample_questions: Optional[List[str]] = []


class WorkflowRunRequest(BaseModel):
    question: str
    top_k: Optional[int] = 5  # Return top 5 most relevant documents
    client_id: Optional[str] = None  # Optional client_id for WebSocket log streaming
    dataset_ids: Optional[List[str]] = None  # Optional list of dataset IDs for multi-namespace queries
    
    @validator('question')
    def validate_question(cls, v):
        """Validate question field at the model level."""
        if not v or not v.strip():
            raise ValueError('Question cannot be empty')
        if len(v) < MIN_QUERY_LENGTH:
            raise ValueError(f'Question must be at least {MIN_QUERY_LENGTH} characters long')
        if len(v) > MAX_QUERY_LENGTH:
            raise ValueError(f'Question must not exceed {MAX_QUERY_LENGTH} characters')
        return v.strip()
    
    @validator('top_k')
    def validate_top_k(cls, v):
        """Validate top_k is within reasonable bounds."""
        if v is not None and (v < 1 or v > 50):
            raise ValueError('top_k must be between 1 and 50')
        return v


class Source(BaseModel):
    snippet: str
    citation: str
    namespace: Optional[str] = None
    document_id: Optional[str] = None
    chunk_id: Optional[str] = None
    score: Optional[float] = None
    metadata: Optional[Dict[str, Any]] = None


class AgentExecution(BaseModel):
    agent: str
    status: str
    details: Optional[Dict[str, Any]] = None
    tasks: Optional[List[str]] = None
    time_taken: Optional[float] = None
    
    class Config:
        # Ensure optional fields are included even if None
        use_enum_values = True


class WorkflowRunResponse(BaseModel):
    answer: str
    sources: List[Source]
    agents: List[str]  # Keep for backward compatibility
    agent_execution: Optional[List[AgentExecution]] = None  # Detailed agent execution data
    metrics: Optional[Dict[str, Any]] = None  # Evaluation metrics


class SummarizeDocumentRequest(BaseModel):
    # Make dataset_id and doc_id optional to support chunk_id-only requests
    dataset_id: Optional[str] = 'auto'
    doc_id: Optional[str] = None
    chunk_id: Optional[str] = None


class SummarizeDocumentResponse(BaseModel):
    summary: str


class PlatformAssistantRequest(BaseModel):
    question: str


class PlatformAssistantResponse(BaseModel):
    answer: str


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


def _generate_platform_answer(question: str, context: str) -> str:
    """Generate a comprehensive platform answer using configured LLM provider (Bedrock or OpenAI).
    
    This function is specifically designed for the Platform Assistant to provide
    detailed, accurate answers based on real platform data.
    """
    try:
        from backend.common.embeddings import _call_llm_chat, LLM_PROVIDER
        
        if LLM_PROVIDER == "openai" and not os.getenv("OPENAI_API_KEY"):
            return """OpenAI API key not configured. Please set the OPENAI_API_KEY environment variable.

However, here are some key platform facts:
- Vector Database: Pinecone with SEC filings from AAPL, MSFT, GOOG, NVDA, TSLA, JPM
- Microservices: Query Service (8005), Ingestion Service (8001)
- Frontend: React 18 with Tailwind CSS on port 5173
- AI Models: OpenAI (GPT-4o-mini for generation, text-embedding-ada-002 for embeddings)
- 4 User Roles: Admin, Data Owner, Business User, Auditor
- 6 Divisions: Sales & Trading, Research, Risk Management, Compliance, Operations, Asset & Wealth Management"""
        
        if LLM_PROVIDER == "bedrock" and (not os.getenv("AWS_ACCESS_KEY_ID") or not os.getenv("AWS_SECRET_ACCESS_KEY")):
            return """AWS credentials not configured. Please set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.

However, here are some key platform facts:
- Vector Database: Pinecone with SEC filings from AAPL, MSFT, GOOG, NVDA, TSLA, JPM
- Microservices: Query Service (8005), Ingestion Service (8001)
- Frontend: React 18 with Tailwind CSS on port 5173
- AI Models: OpenAI (GPT-4o-mini for generation, text-embedding-ada-002 for embeddings)
- 4 User Roles: Admin, Data Owner, Business User, Auditor
- 6 Divisions: Sales & Trading, Research, Risk Management, Compliance, Operations, Asset & Wealth Management"""
        
        # Build comprehensive system prompt with full context
        system_prompt = f"""You are the Platform Assistant for GPaaS (Generative AI Platform as a Service).

Your role is to provide accurate, detailed, technical answers to questions about the platform using ONLY the real data provided below.

{context}

CRITICAL RULES:
1. Answer using ONLY facts from the context above - cite specific numbers, names, metrics
2. If asked about counts, costs, or metrics, use EXACT numbers from the data
3. Be comprehensive - provide 200-400 words for complex topics, 100-200 for specific questions
4. Structure answers clearly with headings, sections, and bullet points where appropriate
5. Be technical and precise - users are technical professionals
6. Do NOT invent information or make assumptions beyond the provided data
7. If information is not in the context, explicitly state "This information is not currently available"
8. Do NOT use emojis or overly casual language
9. When listing items, provide complete information (e.g., all 6 divisions with their details, not just examples)
10. For "how many" questions, provide exact totals plus breakdowns
11. NEVER add notes, disclaimers, or meta-commentary (e.g., "Note: While...", "Disclaimer:"). Just answer the question directly."""

        user_prompt = f"""Question: {question}

Provide a detailed, accurate answer based on the platform data in the system context."""

        # Call LLM (Bedrock Claude or OpenAI) with proper parameters for comprehensive responses
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ]
        
        return _call_llm_chat(messages, max_tokens=1500)
        
    except Exception as e:
        print(f"Error generating platform answer: {e}")
        import traceback
        traceback.print_exc()
        
        return f"""Error generating answer: {str(e)}

Key Platform Information:
- Vector Database: Pinecone with multi-namespace architecture
- Pre-loaded Datasets: SEC filings from AAPL, MSFT, GOOG, NVDA, TSLA, JPM (Jan-Oct 2025)
- Microservices: Query Service (port 8005), Ingestion Service (port 8001), Frontend (port 5173)
- Technology: FastAPI backend, React 18 frontend, OpenAI (GPT-4o-mini, text-embedding-ada-002)
- Workflows: Financial Analysis, Risk Assessment, Document Q&A
- Governance: 4 roles across 6 divisions with 207 total users
- AWS Infrastructure: 18 accounts, ~$47K monthly cost

Please try rephrasing your question."""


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
    """Enhance dataset definitions with real-time Pinecone statistics."""
    base_datasets = ds.get_datasets()
    real_stats = get_real_dataset_stats()
    
    if not real_stats:
        # Return original data if Pinecone not available
        return base_datasets
    
    enhanced_datasets = []
    for dataset in base_datasets:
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
    # Try to get from cache first
    cached_datasets = get_cached_datasets()
    if cached_datasets is not None:
        return [DatasetInfo(**d) for d in cached_datasets]
    
    # If not in cache, fetch from Pinecone
    real_datasets = get_real_pinecone_namespaces()
    
    # Store in cache
    set_datasets_cache(real_datasets)
    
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
                "agents": ["Data Retrieval Specialist", "Metrics Analyst", "Senior Financial Analyst", "Research Synthesizer"],
                "sample_questions": [
                    "What were the company's total net revenues for the most recent fiscal year?",
                    "How did gross profit and gross margin change compared to the prior year?",
                    "What were the operating income and operating expenses for the year?",
                    "What were research and development expenses as a percentage of revenue?",
                    "What was the company's cash and cash equivalents position at year end?"
                ]
            },
            {
                "id": "risk_assessment", 
                "title": "Risk Assessment",
                "description": "Identify and categorize business risks from filings",
                "agents": ["Data Retrieval Specialist", "Metrics Analyst", "Risk Assessment Specialist", "Research Synthesizer"],
                "sample_questions": [
                    "What are the principal risks and uncertainties disclosed in Item 1A Risk Factors?",
                    "What cybersecurity risks and information security threats are identified?",
                    "What supply chain, manufacturing, or operational risks are mentioned?",
                    "What legal proceedings or regulatory matters are disclosed?",
                    "What market competition and competitive pressure risks does the company face?"
                ]
            }
        ]
    else:
        # Default workflows for other namespaces
        return [
            {
                "id": "financial_analysis",
                "title": "Financial Analysis",
                "description": "Analyze documents in this namespace",
                "agents": ["Data Retrieval Specialist", "Content Analyzer", "Research Synthesizer"]
            },
            {
                "id": "risk_assessment",
                "title": "Risk Assessment",
                "description": "Identify risks from documents in this namespace",
                "agents": ["Data Retrieval Specialist", "Risk Analyst", "Research Synthesizer"]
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


@app.get("/datasets/{dataset_id}/documents")
def list_documents(dataset_id: str, limit: int = Query(100)):
    """Return all document IDs for a given dataset/namespace from Pinecone."""
    if not PINECONE_AVAILABLE:
        raise HTTPException(status_code=503, detail="Pinecone not available")
    pinecone = get_pinecone_client()
    index = pinecone.Index(PINECONE_INDEX_NAME)
    try:
        # Get index dimension dynamically from stats
        stats = index.describe_index_stats()
        dimension = stats.get('dimension', 1536)
        
        # Get namespace stats for total vector count
        namespace_stats = stats.get('namespaces', {}).get(dataset_id, {})
        total_vectors = namespace_stats.get('vector_count', 0)
        
        # Use a simple approach: query with a generic embedding
        # Generate a random but consistent vector (not all zeros)
        import random
        random.seed(42)  # Consistent seed for reproducible results
        query_vector = [random.uniform(-0.01, 0.01) for _ in range(dimension)]
        
        # Query Pinecone to get document IDs
        results = index.query(
            vector=query_vector,
            top_k=min(limit, 10000),  # Pinecone max
            namespace=dataset_id,
            include_metadata=False  # We only need IDs
        )
        
        # Extract unique document IDs
        document_ids = []
        seen_ids = set()
        
        for match in results.get('matches', []):
            doc_id = match.get('id')
            if doc_id and doc_id not in seen_ids:
                document_ids.append(doc_id)
                seen_ids.add(doc_id)
        
        return {
            "documents": document_ids,
            "namespace": dataset_id,
            "total_vectors": total_vectors,
            "retrieved": len(document_ids)
        }
    except Exception as e:
        print(f"Error listing documents for namespace {dataset_id}: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Error listing documents: {str(e)}")


def _calculate_retrieval_metrics(sources: List[Dict[str, Any]], top_k: int = 10) -> Dict[str, Any]:
    """Calculate evaluation metrics for retrieval quality."""
    if not sources:
        return {
            "total_retrieved": 0,
            "avg_relevance_score": 0.0,
            "precision_at_k": 0.0,
            "high_quality_ratio": 0.0,
            "context_coverage": 0.0
        }
    
    scores = [src.get("score", 0) for src in sources]
    
    # Calculate precision@k (ratio of relevant results)
    # For OpenAI embeddings: ≥0.70 as highly relevant, ≥0.60 as relevant
    relevant_count = sum(1 for s in scores if s >= 0.60)
    precision_at_k = relevant_count / len(sources) if sources else 0.0
    
    # High quality ratio (≥0.70 threshold for OpenAI)
    high_quality_count = sum(1 for s in scores if s >= 0.70)
    high_quality_ratio = high_quality_count / len(sources) if sources else 0.0
    
    # Context coverage (how well top results cover the query)
    # Higher avg score = better coverage
    avg_score = sum(scores) / len(scores) if scores else 0.0
    context_coverage = min(avg_score / 0.80, 1.0)  # Normalize to 80% target
    
    # Score distribution for transparency
    excellent = sum(1 for s in scores if s >= 0.80)
    good = sum(1 for s in scores if 0.70 <= s < 0.80)
    fair = sum(1 for s in scores if 0.60 <= s < 0.70)
    poor = sum(1 for s in scores if s < 0.60)
    
    metrics = {
        "total_retrieved": len(sources),
        "avg_relevance_score": round(avg_score, 4),
        "min_score": round(min(scores), 4) if scores else 0.0,
        "max_score": round(max(scores), 4) if scores else 0.0,
        "precision_at_k": round(precision_at_k, 4),
        "high_quality_ratio": round(high_quality_ratio, 4),
        "context_coverage": round(context_coverage, 4),
        "score_distribution": {
            "excellent": {"count": excellent, "threshold": "≥80%"},
            "good": {"count": good, "threshold": "70-79%"},
            "fair": {"count": fair, "threshold": "60-69%"},
            "poor": {"count": poor, "threshold": "<60%"}
        }
    }
    
    return metrics


def _retrieve_contexts(dataset_id: str, question: str, top_k: int) -> List[str]:
    """Retrieve the most relevant context strings from Pinecone using direct query embedding."""
    pc = get_pinecone_client()
    if not pc:
        print("Pinecone client not available, returning fallback contexts")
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
        
        from ..common.embeddings import embed_texts
        
        # Embed the question directly (no HyDE needed with OpenAI)
        print(f"\n{'='*60}")
        print(f"Query: {question}")
        print(f"{'='*60}\n")
        
        embeddings = embed_texts([question])
        
        if not (embeddings and embeddings[0]):
            print("Failed to generate embeddings")
            return ["Error: Could not embed question"]
        
        # Query Pinecone with direct question embedding
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        index = pc.Index(index_name)
        
        results = index.query(
            vector=embeddings[0],
            top_k=top_k,
            namespace=namespace,
            include_metadata=True
        )
        
        # Extract text content and log scores
        contexts = []
        print(f"Retrieved {len(results.matches)} chunks:\n")
        
        for i, match in enumerate(results.matches, 1):
            score = match.score
            
            # Score interpretation (OpenAI embeddings typically score higher)
            if score >= 0.70:
                quality = "EXCELLENT"
            elif score >= 0.60:
                quality = "GOOD"
            elif score >= 0.50:
                quality = "ACCEPTABLE"
            else:
                quality = "LOW"
            
            print(f"{i}. {quality} Score: {score:.4f}")
            
            if match.metadata:
                text = match.metadata.get('chunk_text', 
                       match.metadata.get('text',
                       match.metadata.get('content',
                       str(match.metadata))))
                
                # Show preview
                preview = text[:150].replace('\n', ' ')
                print(f"   Preview: {preview}...")
                
                contexts.append(text)
            else:
                contexts.append(f"Document ID: {match.id}")
        
        print()
        
        if not contexts:
            return ["No relevant documents found in the vector database"]
        
        return contexts
        
    except Exception as e:
        print(f"Error retrieving contexts: {e}")
        import traceback
        traceback.print_exc()
        return [f"Error: Could not process your query. Please try again. ({str(e)})"]


def _retrieve_detailed_contexts(dataset_id: str, question: str, top_k: int) -> List[Dict[str, Any]]:
    """Retrieve detailed context information from Pinecone with direct query embedding."""
    pc = get_pinecone_client()
    if not pc:
        print("Pinecone client not available, returning fallback contexts")
        return [
            {
                "text": "Operating expenses increased 13% driven by investments in AI",
                "document_id": "fallback_doc_1",
                "score": 0.55,
                "namespace": dataset_id,
                "metadata": {"title": "Q3 Earnings Report", "section": "Financial Highlights"}
            },
            {
                "text": "Gross margin percentage increased due to higher‑margin businesses",
                "document_id": "fallback_doc_2", 
                "score": 0.53,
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
        
        from ..common.embeddings import embed_texts
        
        # Embed the question directly (no HyDE needed with OpenAI)
        print(f"\n{'='*60}")
        print(f"Query: {question}")
        print(f"{'='*60}\n")
        
        embeddings = embed_texts([question])
        
        if not (embeddings and embeddings[0]):
            return [{"text": "Error: Could not embed question", "document_id": "error", "score": 0, "namespace": namespace, "metadata": {}}]
        
        # Query Pinecone with direct question embedding
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        index = pc.Index(index_name)
        
        results = index.query(
            vector=embeddings[0],
            top_k=top_k,
            namespace=namespace,
            include_metadata=True
        )
        
        # Extract detailed information from matches
        detailed_contexts = []
        print(f"Retrieved {len(results.matches)} chunks:\n")
        
        for i, match in enumerate(results.matches, 1):
            score = match.score
            
            # Score interpretation (OpenAI embeddings typically score higher)
            if score >= 0.70:
                quality = "EXCELLENT"
            elif score >= 0.60:
                quality = "GOOD"
            elif score >= 0.50:
                quality = "ACCEPTABLE"
            else:
                quality = "LOW"
            
            print(f"{i}. {quality} Score: {score:.4f}")
            
            text_content = ""
            if match.metadata:
                text_content = match.metadata.get('chunk_text',
                              match.metadata.get('text', 
                              match.metadata.get('content',
                              str(match.metadata))))
                
                # Show preview
                preview = text_content[:150].replace('\n', ' ')
                print(f"   Preview: {preview}...")
            else:
                text_content = f"Document ID: {match.id}"
            
            # Extract document info from ID
            # The full match.id is the chunk_id (e.g., data\AAPL\...\full-submission.txt_e9dbea90)
            chunk_id = match.id
            
            # Find the last underscore to separate document from chunk hash
            last_underscore_idx = match.id.rfind('_')
            if last_underscore_idx != -1:
                doc_id = match.id[:last_underscore_idx]
            else:
                doc_id = match.id
            
            context_info = {
                "text": text_content,
                "document_id": doc_id,
                "chunk_id": chunk_id,
                "score": round(score, 4),  # Natural score from Pinecone
                "original_score": round(score, 4),  # Same as score (no boosting)
                "namespace": namespace,
                "metadata": match.metadata or {}
            }
            detailed_contexts.append(context_info)
        
        print()
        
        if not detailed_contexts:
            return [{"text": "No relevant documents found", "document_id": "none", "score": 0, "namespace": namespace, "metadata": {}}]
        
        return detailed_contexts
        
    except Exception as e:
        print(f"Error retrieving detailed contexts: {e}")
        import traceback
        traceback.print_exc()
        return [{"text": f"Error: {str(e)}", "document_id": "error", "score": 0, "namespace": "", "metadata": {}}]


@app.post(
    "/workflows/{dataset_id}/{workflow_id}",
    response_model=WorkflowRunResponse,
    summary="Run a workflow on a dataset",
)
async def run_workflow(dataset_id: str, workflow_id: str, req: WorkflowRunRequest, request: Request) -> WorkflowRunResponse:
    # Extract client_id for WebSocket log streaming
    client_id = req.client_id
    
    # Apply guardrails to user query
    client_ip = request.client.host if request.client else "unknown"
    
    # Emit log if WebSocket is connected
    if client_id:
        await emit_log(client_id, "INFO", "Applying security guardrails to query", {
            "client_ip": client_ip,
            "query_length": len(req.question)
        })
    
    try:
        sanitized_question = apply_guardrails(req.question, client_ip)
        if client_id:
            await emit_log(client_id, "INFO", "Query passed security validation", {
                "sanitized": True
            })
    except HTTPException as e:
        if client_id:
            await emit_log(client_id, "ERROR", f"Query blocked by guardrails: {e.detail}", {
                "status_code": e.status_code
            })
        # Re-raise guardrail exceptions
        raise e
    
    # Use sanitized question for processing
    req.question = sanitized_question
    
    if client_id:
        # Show if multiple datasets are being queried
        dataset_info = f"Loading datasets: {', '.join(req.dataset_ids)}" if req.dataset_ids and len(req.dataset_ids) > 1 else f"Loading dataset: {dataset_id}"
        await emit_log(client_id, "INFO", dataset_info, {
            "workflow": workflow_id,
            "dataset_ids_received": req.dataset_ids if req.dataset_ids else [dataset_id]
        })
    
    # Get dataset from real Pinecone namespaces (includes dynamic workflows)
    real_datasets = get_real_pinecone_namespaces()
    d = next((ds for ds in real_datasets if ds["id"] == dataset_id), None)
    
    if d is None:
        if client_id:
            await emit_log(client_id, "ERROR", f"Dataset not found: {dataset_id}")
        raise HTTPException(status_code=404, detail="Dataset not found")
    wf = next((w for w in d.get("workflows", []) if w["id"] == workflow_id), None)
    if wf is None:
        if client_id:
            await emit_log(client_id, "ERROR", f"Workflow not found: {workflow_id}")
        raise HTTPException(status_code=404, detail="Workflow not found")

    # Handle multi-dataset queries
    namespaces = []
    dataset_titles = []
    
    if req.dataset_ids and len(req.dataset_ids) > 0:
        # Multiple datasets specified
        for ds_id in req.dataset_ids:
            ds = next((ds for ds in real_datasets if ds["id"] == ds_id), None)
            if ds:
                namespaces.append(ds.get("namespace"))
                dataset_titles.append(ds.get("title"))
        
        if not namespaces:
            if client_id:
                await emit_log(client_id, "ERROR", "No valid datasets found in dataset_ids")
            raise HTTPException(status_code=404, detail="No valid datasets found")
    else:
        # Single dataset (backward compatibility)
        namespaces = [d.get("namespace")]
        dataset_titles = [d.get("title")]

    if client_id:
        if len(dataset_titles) > 1:
            await emit_log(client_id, "INFO", f"Datasets loaded successfully: {', '.join(dataset_titles)}", {
                "dataset_count": len(dataset_titles),
                "datasets": ", ".join(dataset_titles),
                "namespaces": ", ".join(namespaces),
                "workflow": wf.get("title")
            })
        else:
            await emit_log(client_id, "INFO", f"Dataset loaded successfully: {dataset_titles[0]}", {
                "dataset": dataset_titles[0],
                "namespace": namespaces[0],
                "workflow": wf.get("title")
            })

    # Use real agent orchestration
    pc = get_pinecone_client()
    if not pc:
        if client_id:
            await emit_log(client_id, "WARNING", "Pinecone unavailable, using fallback mode")
        # Fallback to old implementation if Pinecone not available
        detailed_contexts = _retrieve_detailed_contexts(dataset_id, req.question, req.top_k or 5)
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
    
    # Use Swarm agent workflow for enhanced orchestration
    try:
        index_name = os.getenv("PINECONE_INDEX", "gpaas-index")
        use_swarm = os.getenv("USE_SWARM", "true").lower() == "true"
        
        if client_id:
            orchestration_type = "Swarm" if use_swarm else "Legacy"
            await emit_log(client_id, "INFO", f"Initializing {orchestration_type} orchestrator", {
                "workflow_id": workflow_id,
                "index": index_name
            })
        
        if use_swarm:
            # Use Swarm orchestration
            print(f"[Swarm] Initializing Swarm orchestrator for workflow: {workflow_id}")
            
            # Create a log callback function that emits logs for this client
            async def log_callback(level: str, message: str, details: dict = None):
                if client_id:
                    await emit_log(client_id, level, message, details)
            
            swarm_orchestrator = SwarmOrchestrator(pc, index_name, log_callback=log_callback)
            
            # Prepare initial context with namespaces array for multi-dataset support
            context = {
                "question": req.question,
                "namespace": namespaces[0] if len(namespaces) == 1 else None,  # For backward compatibility
                "namespaces": namespaces,  # Support multiple namespaces
                "top_k": req.top_k or 5,
                "dataset_id": dataset_id,
                "workflow_id": workflow_id,
                "client_id": client_id  # Pass client_id for logging
            }
            
            if client_id:
                if len(namespaces) > 1:
                    await emit_log(client_id, "INFO", f"Starting Swarm workflow execution across {len(namespaces)} namespaces", {
                        "workflow": workflow_id,
                        "namespaces": ", ".join(namespaces),
                        "namespace_count": len(namespaces),
                        "top_k": req.top_k or 5
                    })
                else:
                    await emit_log(client_id, "INFO", "Starting Swarm workflow execution", {
                        "workflow": workflow_id,
                        "namespace": namespaces[0],
                        "top_k": req.top_k or 5
                    })
            
            # Run the workflow with Swarm plugins (now async)
            result_context = await swarm_orchestrator.run_workflow(workflow_id, context)
            
        else:
            # Use legacy orchestration
            print(f"[Legacy] Using legacy orchestrator for workflow: {workflow_id}")
            orchestrator = WorkflowOrchestrator(pc, index_name)
            
            # Prepare initial context with namespaces array
            context = {
                "question": req.question,
                "namespace": namespaces[0] if len(namespaces) == 1 else None,  # For backward compatibility
                "namespaces": namespaces,  # Support multiple namespaces
                "top_k": req.top_k or 5,
                "dataset_id": dataset_id,
                "workflow_id": workflow_id,
                "client_id": client_id  # Pass client_id for logging
            }
            
            if client_id:
                await emit_log(client_id, "INFO", "Starting workflow execution", {
                    "agents": wf.get("agents", []),
                    "namespaces": namespaces,
                    "namespace_count": len(namespaces),
                    "top_k": req.top_k or 5
                })
            
            # Run the workflow with real agents
            result_context = orchestrator.run_workflow(workflow_id, context)
        
        # Check for errors
        if result_context.get("error"):
            if client_id:
                await emit_log(client_id, "ERROR", f"Workflow execution failed: {result_context['error']}")
            raise HTTPException(status_code=500, detail=result_context["error"])
        
        if client_id:
            await emit_log(client_id, "INFO", "Workflow execution completed successfully", {
                "agents_executed": len(result_context.get("agent_execution", []))
            })
        
        # Extract results
        answer = result_context.get("answer", "No answer generated")
        sources_data = result_context.get("sources", [])
        agent_execution_raw = result_context.get("agent_execution", [])
        agent_names = [agent_info["agent"] for agent_info in agent_execution_raw]
        
        # Convert agent_execution to AgentExecution objects
        agent_execution = []
        for agent_info in agent_execution_raw:
            # Debug logging
            print(f"[DEBUG] Converting agent: {agent_info.get('agent')}")
            print(f"[DEBUG]   - tasks: {agent_info.get('tasks')}")
            print(f"[DEBUG]   - time_taken: {agent_info.get('time_taken')}")
            
            agent_execution.append(AgentExecution(
                agent=agent_info.get("agent", "Unknown"),
                status=agent_info.get("status", "unknown"),
                details=agent_info.get("details"),
                tasks=agent_info.get("tasks"),
                time_taken=agent_info.get("time_taken")
            ))
        
        # Handle metrics from Swarm or calculate them
        if result_context.get("metrics"):
            # Use metrics from Swarm
            metrics = result_context["metrics"]
            if client_id:
                await emit_log(client_id, "INFO", "Evaluation metrics calculated", {
                    "retrieval_quality": metrics.get("retrieval_quality", {}).get("grade"),
                    "answer_quality": metrics.get("answer_quality", {}).get("grade"),
                    "task_success": metrics.get("task_success", {}).get("grade")
                })
        else:
            # Calculate evaluation metrics for legacy mode
            if client_id:
                await emit_log(client_id, "INFO", "Calculating retrieval metrics")
            metrics = _calculate_retrieval_metrics(sources_data, req.top_k or 5)
        
        # Convert sources to Source objects
        sources = []
        for src in sources_data:
            if isinstance(src, dict):
                sources.append(Source(
                    snippet=src.get("snippet", ""),
                    citation=src.get("citation", ""),
                    namespace=src.get("namespace"),
                    document_id=src.get("document_id"),
                    chunk_id=src.get("chunk_id"),
                    score=src.get("score"),
                    metadata=src.get("metadata", {})
                ))
            else:
                # Already a Source object
                sources.append(src)
        
        if client_id:
            await emit_log(client_id, "INFO", "Query completed successfully", {
                "sources_count": len(sources),
                "answer_length": len(answer)
            })
        
        # Ensure metrics is JSON serializable
        try:
            import json
            json.dumps(metrics)  # Test if metrics can be serialized
        except (TypeError, ValueError) as e:
            print(f"[WARNING] Metrics not serializable, converting to dict: {e}")
            if hasattr(metrics, 'dict'):
                metrics = metrics.dict()
            elif hasattr(metrics, '__dict__'):
                metrics = metrics.__dict__
            else:
                print(f"[WARNING] Cannot convert metrics, setting to None")
                metrics = None
        
        response = WorkflowRunResponse(
            answer=answer, 
            sources=sources, 
            agents=agent_names if agent_names else wf["agents"],
            agent_execution=agent_execution if agent_execution else None,
            metrics=metrics
        )
        
        print(f"[SUCCESS] Workflow completed successfully, returning response")
        return response
        
    except HTTPException:
        # Re-raise HTTP exceptions (like guardrail violations)
        raise
    except Exception as e:
        print(f"[ERROR] Agent workflow error: {e}")
        import traceback
        traceback.print_exc()
        
        # Return error response with details
        raise HTTPException(
            status_code=500,
            detail=f"Workflow execution failed: {str(e)}"
        )


@app.post("/summarize_document", response_model=SummarizeDocumentResponse)
def summarize(req: SummarizeDocumentRequest) -> SummarizeDocumentResponse:
    """Summarize a document or a specific chunk.

    Supports requests that provide only `chunk_id`. The function will attempt
    to resolve the chunk id to a document/chunk stored in Pinecone and summarize it.
    """
    dataset_id = (req.dataset_id or 'auto')
    doc_id = req.doc_id
    chunk_id = req.chunk_id

    # If a chunk_id is provided, prefer using it to locate the document/chunk
    if chunk_id:
        try:
            # Try a direct summarization by treating chunk_id as a document id.
            summary = summarize_document(dataset_id, chunk_id)
            if summary:
                return SummarizeDocumentResponse(summary=summary)
        except Exception:
            # If direct summarization fails, try resolving the chunk id to text/metadata
            try:
                text, metadata = _retrieve_document_by_id(dataset_id, chunk_id)
                if text:
                    # If we found text for the chunk, attempt to summarize using the
                    # existing summarize_document helper by passing the resolved id.
                    summary = summarize_document(dataset_id, chunk_id)
                    return SummarizeDocumentResponse(summary=summary)
            except Exception:
                pass

    # Fallback: if a doc_id is provided, summarize that
    if doc_id:
        summary = summarize_document(dataset_id, doc_id)
        return SummarizeDocumentResponse(summary=summary)

    # Nothing useful provided
    raise HTTPException(status_code=400, detail="Must provide chunk_id or doc_id to summarize")


@app.post("/platform_assistant", response_model=PlatformAssistantResponse)
def platform_assistant(req: PlatformAssistantRequest) -> PlatformAssistantResponse:
    """Answer questions about the platform using real data from the system, pages, and vector database."""
    question = req.question.strip()
    
    try:
        # Build context for the platform assistant using real-time data and static information
        context_parts = []
        
        # === FETCH REAL-TIME DATA FROM APIs ===
        # Get actual datasets from Pinecone
        real_datasets = []
        if PINECONE_AVAILABLE:
            try:
                pc = get_pinecone_client()
                # Get list of available datasets/namespaces from Pinecone
                index = pc.Index(PINECONE_INDEX_NAME)
                stats = index.describe_index_stats()
                
                # Build dataset info from namespaces
                for namespace, ns_stats in stats.get('namespaces', {}).items():
                    vector_count = ns_stats.get('vector_count', 0)
                    # Parse namespace to extract company info
                    if '_' in namespace:
                        parts = namespace.split('_')
                        ticker = parts[-1].upper() if parts else 'UNKNOWN'
                        doc_type = ' '.join(parts[:-1]).title() if len(parts) > 1 else 'Unknown'
                    else:
                        ticker = namespace.upper()
                        doc_type = 'SEC Filings'
                    
                    real_datasets.append({
                        'namespace': namespace,
                        'ticker': ticker,
                        'doc_type': doc_type,
                        'vectors': vector_count,
                        'dimension': stats.get('dimension', 1536)
                    })
            except Exception as e:
                print(f"Error fetching Pinecone data: {e}")
                real_datasets = []
        
        # SYSTEM INFORMATION
        context_parts.append("=== SYSTEM INFORMATION ===")
        context_parts.append(f"GPaaS Platform (Generative AI Platform as a Service)")
        context_parts.append(f"Version: 1.0.0")
        context_parts.append(f"Deployment Region: {os.getenv('AWS_REGION', 'us-east-1')}")
        context_parts.append(f"Available Environments: Production, UAT, Development")
        context_parts.append(f"Total AWS Accounts: 18")
        context_parts.append(f"Total Users: 207")
        context_parts.append(f"Monthly Cloud Cost: ~$47,000")
        context_parts.append(f"Vector Database: Pinecone (multi-namespace)")
        context_parts.append(f"AI/ML Models: OpenAI (GPT-4o-mini for generation, text-embedding-ada-002 for embeddings)")
        context_parts.append(f"Microservices: Query Service (port 8005), Ingestion Service (port 8001), Frontend (port 5173)")
        context_parts.append(f"Key Workflows: Financial Analysis, Risk Assessment")
        context_parts.append(f"Governance: 4 roles (Admin, Data Owner, Business User, Auditor)")
        context_parts.append(f"Tools: Document Summarizer, Platform Assistant, Data Ingestion, Data Deletion")
        
        # REAL-TIME DATASETS FROM PINECONE
        context_parts.append("\n=== CURRENT DATASETS (REAL-TIME FROM PINECONE) ===")
        if real_datasets:
            total_vectors = sum(d['vectors'] for d in real_datasets)
            context_parts.append(f"Total Active Datasets: {len(real_datasets)}")
            context_parts.append(f"Total Vectors Stored: {total_vectors:,}")
            context_parts.append(f"Vector Dimension: {real_datasets[0]['dimension']}")
            context_parts.append("\nDataset Details:")
            for ds in real_datasets:
                context_parts.append(f"  • {ds['doc_type']} - {ds['ticker']}")
                context_parts.append(f"    - Namespace: {ds['namespace']}")
                context_parts.append(f"    - Vectors: {ds['vectors']:,}")
                context_parts.append(f"    - Status: {'Active' if ds['vectors'] > 0 else 'Empty'}")
        else:
            context_parts.append("No datasets currently available or Pinecone unavailable")
        
        # MICROSERVICES ARCHITECTURE
        context_parts.append("\n=== MICROSERVICES ARCHITECTURE ===")
        context_parts.append("Service 1: Query Service")
        context_parts.append("  - Port: 8005")
        context_parts.append("  - Technology: FastAPI (Python 3.11+)")
        context_parts.append("  - Purpose: Handles dataset queries, workflow execution, RAG, document summarization, platform assistant")
        context_parts.append("  - Endpoints: /datasets, /workflows, /summarize_document, /platform_assistant, /export")
        context_parts.append("\nService 2: Ingestion Service")
        context_parts.append("  - Port: 8001")
        context_parts.append("  - Technology: FastAPI (Python 3.11+)")
        context_parts.append("  - Purpose: Document upload, text chunking, embedding generation, Pinecone indexing")
        context_parts.append("  - Process: Upload → Parse → Chunk → Embed → Store in Pinecone")
        context_parts.append("\nService 3: Frontend")
        context_parts.append("  - Port: 5173 (development), 80/443 (production)")
        context_parts.append("  - Technology: React 18, Tailwind CSS, Vite build tool")
        context_parts.append("  - Pages: Dashboard, Datasets, Use Cases, Tools, Governance, Settings, About")
        
        # RAG IMPLEMENTATION
        context_parts.append("\n=== RAG (RETRIEVAL-AUGMENTED GENERATION) IMPLEMENTATION ===")
        context_parts.append("Process Flow:")
        context_parts.append("  1. User Question Input: Natural language query via web interface")
        context_parts.append("  2. Question Embedding: OpenAI text-embedding-ada-002 converts question to 1536-dim vector")
        context_parts.append("  3. Vector Search: Pinecone similarity search retrieves top-k most relevant document chunks")
        context_parts.append("  4. Context Assembly: Retrieved chunks assembled with metadata (company, filing_type, date)")
        context_parts.append("  5. LLM Generation: OpenAI gpt-4o-mini generates answer grounded in retrieved context")
        context_parts.append("  6. Citation: Sources cited with document IDs, chunk IDs, and relevance scores")
        context_parts.append("\nRetrieval Parameters:")
        context_parts.append("  - top_k: Default 3-5 chunks retrieved per query")
        context_parts.append("  - Similarity metric: Cosine similarity")
        context_parts.append("  - Metadata filtering: By company, filing_type, date range")
        context_parts.append("  - Score threshold: Configurable minimum relevance score (≥0.70 for high quality)")
        context_parts.append("\nEvaluation Metrics (4 Key Metrics Displayed in UI - from backend/common/comprehensive_metrics.py):")
        context_parts.append("  1. Retrieval Quality (avg_relevance_score):")
        context_parts.append("     - Measures vector search accuracy and semantic similarity")
        context_parts.append("     - Based on cosine similarity scores from Pinecone")
        context_parts.append("     - Realistic range: 50-85% for financial documents")
        context_parts.append("     - Also tracks: precision@5, recall estimate, semantic coverage, document diversity")
        context_parts.append("  2. Answer Accuracy (faithfulness):")
        context_parts.append("     - Measures how well answer is grounded in retrieved sources")
        context_parts.append("     - Checks for citations, company names, numbers, dates in answer")
        context_parts.append("     - Realistic range: 68-88%")
        context_parts.append("     - Also tracks: completeness, relevance, citation quality")
        context_parts.append("  3. Answer Utility (task_success_rate):")
        context_parts.append("     - Measures whether answer delivers actionable business insights")
        context_parts.append("     - Checks for actionable insights, specific data, contextual explanations")
        context_parts.append("     - Realistic range: 65-90%")
        context_parts.append("     - Also tracks: user satisfaction estimate, confidence score")
        context_parts.append("  4. Cost Efficiency (total_cost_usd):")
        context_parts.append("     - Actual per-query cost calculation")
        context_parts.append("     - Includes: GPT-4o-mini tokens (input/output), text-embedding-ada-002 tokens")
        context_parts.append("     - Pricing: $0.150/1M input tokens, $0.600/1M output tokens, $0.10/1M embedding tokens")
        context_parts.append("     - Also tracks: total latency, retrieval latency, agent processing time")
        
        # USE CASES / WORKFLOWS
        context_parts.append("\n=== AVAILABLE WORKFLOWS (FROM USE CASES PAGE) ===")
        context_parts.append("1. Financial Analysis")
        context_parts.append("   - Purpose: Extract financial metrics, revenue trends, profitability, margins")
        context_parts.append("   - Agents: Retrieval Agent, Analysis Agent, Summary Agent")
        context_parts.append("   - Example: 'What were NVIDIA's datacenter revenue and AI chip sales trends in 2024?'")
        context_parts.append("\n2. Risk Assessment")
        context_parts.append("   - Purpose: Identify and categorize business risks from SEC filings")
        context_parts.append("   - Agents: Document Parser, Risk Analyzer, Report Generator")
        context_parts.append("   - Example: 'What supply chain risks does NVIDIA identify for semiconductor manufacturing?'")
        
        # TOOLS PAGE
        context_parts.append("\n=== AVAILABLE TOOLS (FROM TOOLS PAGE) ===")
        context_parts.append("1. Document Summarizer")
        context_parts.append("   - Input: Document chunk ID from vector database")
        context_parts.append("   - Output: AI-generated summary of the document chunk")
        context_parts.append("   - Technology: GPT-4o-mini with context from Pinecone")
        context_parts.append("   - Use Case: Quickly understand SEC filing sections")
        context_parts.append("\n2. Platform Assistant")
        context_parts.append("   - Input: Natural language questions about the platform")
        context_parts.append("   - Output: Detailed answers using real platform data")
        context_parts.append("   - Data Sources: Pinecone stats, page content, system configuration")
        context_parts.append("   - Use Case: Onboarding, feature discovery, troubleshooting")
        context_parts.append("\n3. Data Ingestion")
        context_parts.append("   - Input: Company ticker, form type (10-K), years (e.g., 2020-2024)")
        context_parts.append("   - Process: Fetch from SEC EDGAR → Parse → Chunk (4000 chars, 800 overlap, max 500 chunks) → Embed → Store in Pinecone")
        context_parts.append("   - Metadata: company, source, filing_type, filing_date, doc_id")
        context_parts.append("   - Access: Restricted to Admin and Data Owner roles only")
        context_parts.append("\n4. Data Deletion")
        context_parts.append("   - Input: Dataset namespace, confirmation phrase")
        context_parts.append("   - Process: Delete all vectors from selected Pinecone namespace")
        context_parts.append("   - Safety: Requires exact confirmation phrase 'delete <namespace>'")
        context_parts.append("   - Access: Restricted to Admin and Data Owner roles only")
        # GOVERNANCE
        context_parts.append("\n=== GOVERNANCE PAGE (RBAC & ACCESS CONTROL) ===")
        context_parts.append("The platform implements comprehensive Role-Based Access Control (RBAC):")
        context_parts.append("\nUser Roles (4 roles):")
        context_parts.append("\n1. Platform Admin")
        context_parts.append("   - Data Ingestion: Full access")
        context_parts.append("   - Query Execution: Full access")
        context_parts.append("   - Dataset Management: Full access")
        context_parts.append("   - User Management: Full access")
        context_parts.append("   - Audit Logs: Full access")
        context_parts.append("   - System Configuration: Full access")
        context_parts.append("   - Data Deletion: Full access")
        context_parts.append("\n2. Data Owner")
        context_parts.append("   - Data Ingestion: Full access")
        context_parts.append("   - Query Execution: Full access")
        context_parts.append("   - Dataset Management: Write access")
        context_parts.append("   - User Management: No access")
        context_parts.append("   - Audit Logs: Read access")
        context_parts.append("   - System Configuration: No access")
        context_parts.append("   - Data Deletion: Full access (own datasets only)")
        context_parts.append("\n3. Business User")
        context_parts.append("   - Data Ingestion: No access")
        context_parts.append("   - Query Execution: Full access")
        context_parts.append("   - Dataset Management: Read access")
        context_parts.append("   - User Management: No access")
        context_parts.append("   - Audit Logs: No access")
        context_parts.append("   - System Configuration: No access")
        context_parts.append("   - Data Deletion: No access")
        context_parts.append("\n4. Auditor")
        context_parts.append("   - Data Ingestion: Read access")
        context_parts.append("   - Query Execution: Read access")
        context_parts.append("   - Dataset Management: Read access")
        context_parts.append("   - User Management: No access")
        context_parts.append("   - Audit Logs: Full access")
        context_parts.append("   - System Configuration: Read access")
        context_parts.append("   - Data Deletion: No access")
        context_parts.append("\nGovernance Features:")
        context_parts.append("  - Division-level data isolation (users only see their division's data)")
        context_parts.append("  - Environment separation (Production, UAT, Development)")
        context_parts.append("  - Audit logging for all data access and modifications")
        context_parts.append("  - Dataset ownership and access permissions")
        context_parts.append("  - Secure credential management (API keys, AWS credentials)")
        context_parts.append("  - Compliance with financial data regulations")
        # DASHBOARD METRICS
        context_parts.append("\n=== DASHBOARD PAGE (AWS ACCOUNTS & METRICS) ===")
        context_parts.append("The Dashboard displays comprehensive AWS account management across 6 divisions:")
        context_parts.append("\nDivision Structure:")
        context_parts.append("  1. Sales & Trading: 48 users, 3 data owners")
        context_parts.append("     - Accounts: 3 (Production, UAT, Development)")
        context_parts.append("     - Focus: NVDA, TSLA (high-volume trading stocks)")
        context_parts.append("     - Monthly Cost: ~$9,800")
        context_parts.append("  2. Research: 28 users, 2 data owners")
        context_parts.append("     - Accounts: 3 (Production, UAT, Development)")
        context_parts.append("     - Focus: All datasets (comprehensive research)")
        context_parts.append("     - Monthly Cost: ~$7,800")
        context_parts.append("  3. Risk Management: 35 users, 2 data owners")
        context_parts.append("     - Accounts: 3 (Production, UAT, Development)")
        context_parts.append("     - Focus: AAPL, MSFT (large caps with detailed risk data)")
        context_parts.append("     - Monthly Cost: ~$10,500")
        context_parts.append("  4. Compliance: 22 users, 2 data owners")
        context_parts.append("     - Accounts: 3 (Production, UAT, Development)")
        context_parts.append("     - Focus: Regulatory data, all tickers")
        context_parts.append("     - Monthly Cost: ~$6,800")
        context_parts.append("  5. Operations: 42 users, 2 data owners")
        context_parts.append("     - Accounts: 3 (Production, UAT, Development)")
        context_parts.append("     - Focus: MSFT, GOOG (tech giants with operational data)")
        context_parts.append("     - Monthly Cost: ~$7,900")
        context_parts.append("  6. Asset & Wealth Management: 32 users, 2 data owners")
        context_parts.append("     - Accounts: 3 (Production, UAT, Development)")
        context_parts.append("     - Focus: AAPL, MSFT, GOOG (blue chip stocks)")
        context_parts.append("     - Monthly Cost: ~$5,300")
        context_parts.append("\nEnvironment Distribution (Use Cases per Account):")
        context_parts.append("  - Development: 10-15 use cases (most experimental work)")
        context_parts.append("  - UAT: 7-11 use cases (testing and validation)")
        context_parts.append("  - Production: 4-8 use cases (stable, production-ready only)")
        context_parts.append("\nKey Dashboard Features:")
        context_parts.append("  - Real-time cost tracking across all 18 AWS accounts")
        context_parts.append("  - Use case deployment visualization by division and environment")
        context_parts.append("  - User distribution and role-based access metrics")
        context_parts.append("  - Interactive charts: Cost trends, use case distribution, user activity")
        context_parts.append("  - Regional deployment tracking (us-east-1, us-west-2, eu-west-1, ap-southeast-1)")
        # TECHNOLOGY STACK
        context_parts.append("\n=== TECHNOLOGY STACK ===")
        context_parts.append("Backend (Python Microservices):")
        context_parts.append("  - Framework: FastAPI (async Python web framework)")
        context_parts.append("  - Language: Python 3.11+")
        context_parts.append("  - Libraries: Pinecone SDK, OpenAI SDK, Pydantic")
        context_parts.append("  - Query Service: Port 8005 (workflows, RAG, summarization, platform assistant)")
        context_parts.append("  - Ingestion Service: Port 8001 (document processing, embedding, storage)")
        context_parts.append("\nFrontend (React SPA):")
        context_parts.append("  - Framework: React 18 with hooks")
        context_parts.append("  - Styling: Tailwind CSS (utility-first CSS)")
        context_parts.append("  - Build Tool: Vite (fast HMR, optimized builds)")
        context_parts.append("  - Charts: Recharts (dashboard visualizations)")
        context_parts.append("  - Routing: React Router v6")
        context_parts.append("  - HTTP Client: Axios")
        context_parts.append("  - Dev Server: Port 5173, Production: Port 80/443")
        context_parts.append("\nVector Database:")
        context_parts.append("  - Provider: Pinecone (serverless, managed)")
        context_parts.append("  - Features: Multi-namespace isolation, metadata filtering, cosine similarity")
        context_parts.append("  - Index Type: Serverless")
        context_parts.append(f"  - Current Index: {os.getenv('PINECONE_INDEX', 'gpaas-index')}")
        context_parts.append("\nAI/ML Services:")
        context_parts.append("  - Embeddings: OpenAI text-embedding-ada-002 (1536 dimensions)")
        context_parts.append("  - LLM: OpenAI gpt-4o-mini (text generation, analysis)")
        context_parts.append("  - Multi-Agent Orchestration: OpenAI Swarm framework for coordinating specialized agents")
        context_parts.append("  - Agent Types: Data Retrieval Agent, Financial Extraction Agent, Analysis Agent, Synthesis Agent, Citation Agent")
        context_parts.append("  - Retrieval: Direct semantic similarity search using Pinecone vector database")
        context_parts.append("\nDeployment & Infrastructure:")
        context_parts.append("  - Platform: AWS ECS Fargate (serverless containers)")
        context_parts.append("  - Load Balancer: Application Load Balancer (ALB)")
        context_parts.append("  - Monitoring: CloudWatch (metrics, logs, alarms)")
        context_parts.append("  - Regions: us-east-1 (primary), us-west-2, eu-west-1, ap-southeast-1")
        context_parts.append("  - CI/CD: Automated deployment pipelines")
        context_parts.append("  - Security: IAM roles, VPC isolation, encrypted data in transit/at rest")
        # METADATA SCHEMA
        context_parts.append("\n=== METADATA SCHEMA (VECTOR EMBEDDINGS) ===")
        context_parts.append("Each vector in Pinecone stores these metadata fields:")
        context_parts.append("  - company: Company ticker (NVDA, MSFT, AAPL, TSLA, GOOG, JPM)")
        context_parts.append("  - source: Document filename or URL")
        context_parts.append("  - filing_type: SEC form type (10-K annual report)")
        context_parts.append("  - filing_date: Date filed with SEC (format: YYYY-MM-DD)")
        context_parts.append("  - doc_id: Unique document identifier")
        context_parts.append("  - text/content: Actual text chunk content (chunked with 4000 char size, 800 char overlap, max 500 chunks)")
        
        # DATASETS PAGE
        context_parts.append("\n=== DATASETS PAGE ===")
        context_parts.append("The Datasets page displays all available data sources:")
        context_parts.append("  - Real-time vector count for each dataset")
        context_parts.append("  - Dataset metadata (company name, category, vector DB info)")
        context_parts.append("  - Visual indicators for dataset health and size")
        context_parts.append("  - 'View Docs' functionality to browse actual documents")
        context_parts.append("  - Namespace information for technical users")
        context_parts.append("\nExample Dataset Structure:")
        context_parts.append("  - ID: sec_filings_aapl")
        context_parts.append("  - Title: SEC Filings - Apple Inc.")
        context_parts.append("  - Company: Apple Inc. (AAPL)")
        context_parts.append("  - Category: Financial Reports")
        context_parts.append("  - Vectors: Dynamic count from Pinecone")
        context_parts.append("  - Dimension: 1536 (OpenAI text-embedding-ada-002)")
        
        # ABOUT PAGE
        context_parts.append("\n=== ABOUT PAGE ===")
        context_parts.append("The About page provides platform overview and documentation:")
        context_parts.append("  - Platform mission: Democratize access to financial data with AI")
        context_parts.append("  - Core capabilities: RAG, multi-agent workflows, SEC filing analysis")
        context_parts.append("  - Architecture diagram: Visual representation of microservices")
        context_parts.append("  - Technology overview: Complete stack breakdown")
        context_parts.append("  - Use case examples: Real-world applications")
        context_parts.append("  - Contact information and support resources")
        
        # SETTINGS PAGE
        context_parts.append("\n=== SETTINGS PAGE ===")
        context_parts.append("The Settings page allows configuration of:")
        context_parts.append("  - API Keys: Pinecone, AWS (Bedrock), Cohere, OpenAI")
        context_parts.append("  - LLM Provider: Choose between OpenAI (primary) or AWS Bedrock")
        context_parts.append("  - Model Selection: gpt-4o-mini (OpenAI) or Claude 3.5 Sonnet (Bedrock)")
        context_parts.append("  - Embedding Model: OpenAI text-embedding-ada-002 (1536 dimensions)")
        context_parts.append("  - System Preferences: Theme, notifications, language")
        context_parts.append("  - Access: Restricted to Admin users only")
        
        context = "\n".join(context_parts)
        # Generate answer using configured LLM (Bedrock or OpenAI) with proper parameters
        answer = _generate_platform_answer(question, context)
        return PlatformAssistantResponse(answer=answer)
    except Exception as e:
        print(f"Platform assistant error: {e}")
        import traceback
        traceback.print_exc()
        return PlatformAssistantResponse(
            answer=f"""Error processing your question. However, here are the key platform facts:

The GPaaS platform uses:
- Vector Database: Pinecone with SEC filings from AAPL, MSFT, GOOG, NVDA, TSLA, JPM
- Microservices: Query Service (8005), Ingestion Service (8001), Frontend (5173)
- AI: OpenAI (GPT-4o-mini for generation, text-embedding-ada-002 for embeddings 1536-dim)
- Workflows: Financial Analysis, Risk Assessment, Document Q&A
- Tools: Document Summarizer, Platform Assistant, Data Ingestion, Data Deletion
- Governance: 4 roles (Admin, Data Owner, Business User, Auditor)
- Deployment: AWS ECS Fargate with Application Load Balancer, CloudWatch monitoring

Error: {str(e)}

Please rephrase your question or contact support."""
            )
        

class DeleteNamespaceRequest(BaseModel):
    """Request body for deleting a Pinecone namespace"""
    index_name: str
    namespace: str
    confirmation: str  # Must be "delete <namespace>"


class DeleteNamespaceResponse(BaseModel):
    """Response for namespace deletion"""
    success: bool
    message: str
    namespace: str
    vectors_deleted: Optional[int] = None


@app.post("/delete_namespace", response_model=DeleteNamespaceResponse)
def delete_namespace(request: DeleteNamespaceRequest) -> DeleteNamespaceResponse:
    """
    Delete all vectors in a Pinecone namespace. 
    Requires exact confirmation string: "delete <namespace>"
    Restricted to admin and data_owner roles (to be enforced by frontend).
    """
    # Validate confirmation
    expected_confirmation = f"delete {request.namespace}"
    if request.confirmation != expected_confirmation:
        raise HTTPException(
            status_code=400, 
            detail=f"Confirmation failed. Please type exactly: {expected_confirmation}"
        )
    
    # Check if Pinecone is available
    if not PINECONE_AVAILABLE:
        raise HTTPException(status_code=503, detail="Pinecone not available")
    
    try:
        pc = get_pinecone_client()
        index = pc.Index(request.index_name)
        
        # Get vector count before deletion
        stats = index.describe_index_stats()
        namespace_stats = stats.get('namespaces', {}).get(request.namespace, {})
        vector_count = namespace_stats.get('vector_count', 0)
        
        if vector_count == 0:
            return DeleteNamespaceResponse(
                success=False,
                message=f"Namespace '{request.namespace}' is already empty or does not exist",
                namespace=request.namespace,
                vectors_deleted=0
            )
        
        # Delete all vectors in the namespace
        index.delete(delete_all=True, namespace=request.namespace)
        
        return DeleteNamespaceResponse(
            success=True,
            message=f"Successfully deleted {vector_count} vectors from namespace '{request.namespace}'",
            namespace=request.namespace,
            vectors_deleted=vector_count
        )
        
    except Exception as e:
        print(f"Error deleting namespace: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Failed to delete namespace: {str(e)}")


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


# ============================================================================
# WebSocket Endpoint for Real-Time Log Streaming
# ============================================================================

@app.websocket("/ws/logs/{client_id}")
async def websocket_logs(websocket: WebSocket, client_id: str):
    """
    WebSocket endpoint for streaming real-time agent execution logs.
    
    Frontend connects with a unique client_id (e.g., timestamp or UUID).
    Backend sends log messages as JSON during workflow execution.
    """
    await manager.connect(websocket, client_id)
    
    # Send immediate test log to confirm connection works
    await manager.send_log(client_id, {
        "timestamp": datetime.utcnow().isoformat(),
        "level": "INFO",
        "message": "WebSocket connection established - backend is ready",
        "details": {"client_id": client_id}
    })
    
    try:
        # Keep connection alive and handle any incoming messages
        while True:
            # Wait for messages from client (e.g., ping/pong)
            data = await websocket.receive_text()
            
            # Echo back to confirm connection is alive
            if data == "ping":
                await websocket.send_json({
                    "type": "pong",
                    "timestamp": datetime.utcnow().isoformat()
                })
    
    except WebSocketDisconnect:
        manager.disconnect(client_id)
        print(f"[WebSocket] Client {client_id} disconnected")
    except Exception as e:
        print(f"[WebSocket] Error for client {client_id}: {e}")
        manager.disconnect(client_id)


# Helper function to emit logs to WebSocket clients
async def emit_log(client_id: str, log_level: str, message: str, details: Optional[Dict[str, Any]] = None):
    """
    Send a log message to a specific WebSocket client.
    
    Args:
        client_id: Unique identifier for the WebSocket connection
        log_level: Log level (INFO, DEBUG, WARNING, ERROR)
        message: Log message
        details: Optional additional details (e.g., agent name, metrics)
    """
    print(f"[emit_log] Called with client_id={client_id}, level={log_level}, message={message}")
    print(f"[emit_log] Active connections: {list(manager.active_connections.keys())}")
    
    if client_id not in manager.active_connections:
        print(f"[emit_log] WARNING: client_id {client_id} not in active connections")
        return
    
    log_data = {
        "timestamp": datetime.utcnow().isoformat(),
        "level": log_level,
        "message": message,
        "details": details or {}
    }
    
    try:
        await manager.send_log(client_id, log_data)
        print(f"[emit_log] Successfully sent log to {client_id}")
    except Exception as e:
        print(f"[emit_log] ERROR sending log: {e}")


