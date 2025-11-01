# GPaaS: Generative AI Platform as a Service

A demo platform showcasing Generative AI implementation with Pinecone vector database integration, FastAPI microservices architecture, and modern React frontend. The platform demonstrates unified vector indexing, agent-based RAG workflows, and complete source attribution for enterprise use cases.

## Overview

This platform addresses key enterprise challenges in GenAI adoption:

- **Data Fragmentation**: Unified vector indexing across multiple data sources (SEC filings, research papers)
- **Governance Gaps**: Complete audit trails and source attribution for compliance
- **Reusability**: Pre-built agent workflows that work across different datasets
- **Scalability**: Microservices architecture ready for cloud deployment

The implementation uses Pinecone vector database with actual document embeddings across different specialized namespaces, providing authentic RAG capabilities.

## Agentic RAG Architecture (Lightweight Real Agents)

This platform implements a **real agent-based RAG system** without using LangChain or CrewAI. Each agent is a lightweight Python class with specific responsibilities, orchestrated through a simple sequential workflow.

### Real Agent Implementation

**Agent Classes (backend/common/agents.py)**

Each agent is a Python class that inherits from `BaseAgent` and implements real logic:

```python
class BaseAgent(ABC):
    def __init__(self, name: str):
        self.name = name
        self.status = "initialized"
    
    @abstractmethod
    def execute(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Execute the agent's task and return updated context."""
        pass
```

**1. DataRetrievalAgent**
```python
class DataRetrievalAgent(BaseAgent):
    def execute(self, context):
        # Embed user question
        embeddings = embed_texts([context["question"]])
        
        # Query Pinecone for relevant documents
        results = index.query(
            vector=embeddings[0],
            top_k=context["top_k"],
            namespace=context["namespace"],
            include_metadata=True
        )
        
        # Build detailed context objects
        context["retrieval_results"] = [
            {
                "text": match.metadata.get("text"),
                "document_id": extract_doc_id(match.id),
                "chunk_id": extract_chunk_id(match.id),
                "score": match.score,
                "metadata": match.metadata
            }
            for match in results.matches
        ]
        return context
```

**2. FinancialExtractionAgent**
```python
class FinancialExtractionAgent(BaseAgent):
    def execute(self, context):
        retrieval_results = context["retrieval_results"]
        
        # Extract financial metrics using regex patterns
        patterns = {
            "revenue": r"revenue[s]?\s+\$?[\d,.]+ (?:million|billion)",
            "profit": r"(?:net income|profit)[s]?\s+\$?[\d,.]+",
            "growth": r"(?:grew|increased)\s+[\d.]+%",
        }
        
        financial_data = {"revenue_mentions": [], "profit_mentions": [], ...}
        
        for result in retrieval_results:
            text = result["text"]
            for key, pattern in patterns.items():
                matches = re.findall(pattern, text, re.IGNORECASE)
                financial_data[f"{key}_mentions"].extend(matches)
        
        context["financial_data"] = financial_data
        return context
```

**3. AnalysisAgent**
```python
class AnalysisAgent(BaseAgent):
    def execute(self, context):
        retrieval_results = context["retrieval_results"]
        
        # Calculate relevance statistics
        scores = [r["score"] for r in retrieval_results]
        analysis = {
            "avg_relevance_score": sum(scores) / len(scores),
            "high_confidence_docs": sum(1 for s in scores if s > 0.8),
            "unique_documents": len(set(r["document_id"] for r in retrieval_results))
        }
        
        # Add quality warnings
        if analysis["avg_relevance_score"] < 0.5:
            context["warning"] = "Low relevance - consider broader search"
        
        context["analysis"] = analysis
        return context
```

**4. SynthesisAgent**
```python
class SynthesisAgent(BaseAgent):
    def execute(self, context):
        question = context["question"]
        retrieval_results = context["retrieval_results"]
        
        # Extract text contexts
        text_contexts = [r["text"] for r in retrieval_results]
        
        # Enhance with analysis insights
        analysis = context.get("analysis", {})
        if analysis:
            text_contexts.insert(0, 
                f"Found {analysis['total_documents']} documents with "
                f"avg relevance {analysis['avg_relevance_score']:.2f}"
            )
        
        # Generate answer using OpenAI
        answer = generate_rag_answer(question, text_contexts)
        context["answer"] = answer
        return context
```

**5. CitationAgent**
```python
class CitationAgent(BaseAgent):
    def execute(self, context):
        retrieval_results = context["retrieval_results"]
        
        sources = []
        for result in retrieval_results:
            citation = (
                f"Document: {result['document_id']} "
                f"(Chunk: {result['chunk_id']}) | "
                f"Namespace: {result['namespace']} | "
                f"Relevance: {result['score']:.3f}"
            )
            
            sources.append({
                "snippet": result["text"][:500],
                "citation": citation,
                "namespace": result["namespace"],
                "document_id": result["document_id"],
                "score": result["score"],
                "metadata": result["metadata"]
            })
        
        context["sources"] = sources
        return context
```

### Workflow Orchestration

**WorkflowOrchestrator Class**

```python
class WorkflowOrchestrator:
    def create_workflow(self, workflow_type: str) -> List[BaseAgent]:
        if workflow_type == "financial_analysis":
            return [
                DataRetrievalAgent(self.pc, self.index_name),
                FinancialExtractionAgent(),
                AnalysisAgent(),
                SynthesisAgent(),
                CitationAgent()
            ]
        elif workflow_type == "risk_assessment":
            return [
                DataRetrievalAgent(self.pc, self.index_name),
                AnalysisAgent(),
                SynthesisAgent(),
                CitationAgent()
            ]
        # ... more workflow types
    
    def run_workflow(self, workflow_type: str, context: Dict) -> Dict:
        agents = self.create_workflow(workflow_type)
        
        # Execute agents sequentially
        for agent in agents:
            context["agent_execution"].append({
                "agent": agent.name,
                "status": "running"
            })
            
            # Execute agent
            context = agent.execute(context)
            
            # Update status
            context["agent_execution"][-1]["status"] = agent.status
            
            # Stop on critical errors
            if agent.status == "failed":
                break
        
        return context
```

### How It Works in Practice

**API Request Flow:**

1. **User Request**
```json
POST /workflows/sec_filings_msft/financial_analysis
{
  "question": "What was Microsoft's revenue growth in Q2 2024?"
}
```

2. **Orchestrator Initialization**
```python
orchestrator = WorkflowOrchestrator(pinecone_client, index_name)
context = {
    "question": "What was Microsoft's revenue growth in Q2 2024?",
    "namespace": "sec_filings_msft",
    "top_k": 5
}
```

3. **Sequential Agent Execution**
```
DataRetrievalAgent.execute(context)
  → Queries Pinecone
  → Returns context with "retrieval_results"

FinancialExtractionAgent.execute(context)
  → Extracts revenue/growth mentions
  → Returns context with "financial_data"

AnalysisAgent.execute(context)
  → Analyzes relevance scores
  → Returns context with "analysis"

SynthesisAgent.execute(context)
  → Calls OpenAI with contexts
  → Returns context with "answer"

CitationAgent.execute(context)
  → Builds source attributions
  → Returns context with "sources"
```

4. **Response**
```json
{
  "answer": "Microsoft reported 12% revenue growth in Q2 2024...",
  "sources": [
    {
      "snippet": "Revenue increased to $56.5 billion...",
      "citation": "Document: msft_10q_2024_q2 | Relevance: 0.89",
      "document_id": "msft_10q_2024_q2",
      "score": 0.89
    }
  ],
  "agents": [
    "Data Retrieval Agent",
    "Financial Extraction Agent", 
    "Analysis Agent",
    "Synthesis Agent",
    "Citation Agent"
  ]
}
```

### Key Benefits

**Real Logic:**
- Each agent performs actual processing, not just labels
- FinancialExtractionAgent uses regex to find metrics
- AnalysisAgent calculates real statistics
- Agents pass rich context between steps

**Lightweight:**
- No heavy frameworks or dependencies
- Simple Python classes with clear responsibilities
- 300 lines of code vs. thousands in LangChain
- Easy to understand and modify

**Flexible:**
- Different workflows use different agent combinations
- Easy to add new agents for new capabilities
- Agents are composable and reusable

**Debuggable:**
- Each agent logs its status
- Context object shows full data flow
- Easy to inspect intermediate results
- Clear error handling at each step

### Adding New Agents

To add a new agent:

```python
class RiskDetectionAgent(BaseAgent):
    def __init__(self):
        super().__init__("Risk Detection Agent")
    
    def execute(self, context: Dict[str, Any]) -> Dict[str, Any]:
        retrieval_results = context.get("retrieval_results", [])
        
        # Detect risk-related content
        risk_keywords = ["risk", "uncertainty", "adverse", "challenge"]
        risks = []
        
        for result in retrieval_results:
            text = result["text"].lower()
            if any(keyword in text for keyword in risk_keywords):
                risks.append({
                    "document": result["document_id"],
                    "snippet": result["text"][:200],
                    "score": result["score"]
                })
        
        context["detected_risks"] = risks
        self.status = "completed"
        return context
```

Then add to workflow:
```python
def create_workflow(self, workflow_type: str):
    if workflow_type == "risk_assessment":
        return [
            DataRetrievalAgent(...),
            RiskDetectionAgent(),  # New agent!
            AnalysisAgent(),
            SynthesisAgent(),
            CitationAgent()
        ]
```

This approach gives you **real agentic behavior** with **lightweight orchestration** - the best of both worlds!

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- Pinecone API key
- OpenAI API key

### Setup
```bash
# Backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt

# Frontend
cd frontend
npm install
cd ..

# Environment
copy .env.example .env
# Add your PINECONE_API_KEY, OPENAI_API_KEY, PINECONE_INDEX
```

### Run
```bash
# Terminal 1
uvicorn backend.query_service.main:app --reload --port 8005

# Terminal 2
uvicorn backend.ingestion_service.main:app --reload --port 8001

# Terminal 3
cd frontend
npm run dev

# Access: http://localhost:5173
```

## Architecture

### Backend Services

**Query Service (Port 8005)**
- Orchestrates RAG workflows with multi-agent pipelines
- Manages dataset exploration and metadata
- Performs real-time vector similarity search via Pinecone
- Generates responses using OpenAI GPT models
- Handles document summarization and SQL generation
- Returns complete source attribution with document lineage

**Ingestion Service (Port 8001)**
- Fetches documents from SEC Edgar and arXiv APIs
- Processes and cleans raw document content
- Splits documents into optimal chunks (8000 chars with 1000 char overlap)
- Generates embeddings using OpenAI text-embedding-ada-002
- Indexes vectors into Pinecone with rich metadata
- Supports different use cases such as financial filings and research papers

**Common Modules**
- Shared embedding functions for OpenAI and AWS Bedrock
- Dataset definitions with workflow configurations
- Pinecone client initialization and management
- Reusable utilities for chunking and text processing

### Frontend Application

**Technology Stack**
- React 18 with functional components and hooks
- Vite for fast development and optimized builds
- Tailwind CSS for utility-first styling
- React Router for client-side navigation
- Lucide React for modern icon components

**Application Structure**
- **Datasets Page**: Browse available data sources with real-time Pinecone statistics
- **Workflows Page**: Execute agent-based RAG pipelines with visual progress tracking
- **Tools Page**: Access document summarization and natural language to SQL conversion
- **Sidebar Navigation**: Persistent navigation with active route highlighting

**Proxy Configuration**
- Routes `/api/query/*` requests to backend port 8005
- Routes `/api/ingest/*` requests to backend port 8001
- Enables seamless communication between frontend and microservices

### Vector Database Architecture

**Pinecone Configuration**
- Index dimension: 1536 (matches OpenAI ada-002 embeddings)
- Metric: Cosine similarity for semantic search
- Total vectors: 1,762 across 5 namespaces
- Metadata fields: document_id, chunk_index, source, title, date

**Namespace Organization**
- `sec_filings_msft`: Microsoft Corporation SEC documents (1,426 vectors)
- `sec_filings_jpm`: JPMorgan Chase financial filings (50 vectors)
- `sec_filings_aapl`: Apple Inc. quarterly and annual reports (50 vectors)
- `sec_filings_goog`: Alphabet Inc. regulatory documents (50 vectors)
- `research_data`: Academic papers on AI automation (36 vectors)

**Document Processing Pipeline**
1. Document fetching from external APIs (SEC Edgar, arXiv)
2. Content extraction and HTML cleaning with BeautifulSoup
3. Text chunking with configurable size and overlap
4. Embedding generation via OpenAI API
5. Vector upsert to Pinecone with metadata preservation
6. Index statistics update for real-time monitoring

## Datasets

### SEC Financial Filings

The platform includes real SEC 10-K and 10-Q forms from major corporations:

**What are 10-K and 10-Q Forms?**
- **10-K**: Comprehensive annual reports filed with the SEC containing audited financial statements, business operations overview, risk factors, management discussion and analysis (MD&A), and detailed financial performance metrics
- **10-Q**: Quarterly reports filed within 40 days of quarter end containing unaudited financial statements, quarterly performance updates, cash flow statements, and significant business developments

**Available Companies**
- **Microsoft Corporation** (1,426 documents): Extensive collection of annual and quarterly filings including revenue breakdowns, Azure cloud performance, Office 365 metrics, and strategic initiatives
- **JPMorgan Chase** (50 documents): Banking and financial services filings with investment performance, risk disclosures, and regulatory compliance
- **Apple Inc.** (50 documents): Consumer technology reports featuring iPhone sales, services revenue, geographic performance, and supply chain analysis
- **Alphabet Inc.** (50 documents): Google parent company filings with advertising revenue, YouTube metrics, cloud computing growth, and AI investments

Data for more companies can be fetched and upserted into Pinecone using the Data Ingestion Tool

**Use Cases**
- Financial performance analysis and trend identification
- Competitive intelligence across industry peers
- Risk assessment and regulatory compliance monitoring
- Automated metric extraction for investment research

### Research Publications

**Academic Papers Collection** (50 documents)
- Generative AI adoption in enterprise environments
- Automation impact on remote work and productivity
- AI governance frameworks and best practices
- Vector database architectures and RAG implementations
- Enterprise AI transformation case studies

**Research Sources**
- arXiv preprints in computer science and AI categories
- Peer-reviewed publications on enterprise technology
- Industry reports on GenAI implementation patterns

**Use Cases**
- Literature review and knowledge synthesis
- Trend analysis in AI research
- Gap identification for future research
- Citation management and bibliography generation

## API Endpoints

### Query Service (Port 8005)

**Dataset Management**
```
GET /datasets
```
Returns all available datasets with metadata including namespace, vector count, and available workflows.

**Response Example:**
```json
[
  {
    "id": "sec_filings_msft",
    "title": "SEC Filings - Microsoft Corp.",
    "category": "Financial Reports",
    "vector_db": "Pinecone",
    "namespace": "sec_filings_msft",
    "dimension": 1536,
    "vectors": 1426,
    "updated": "2025-10-31",
    "workflows": [...]
  }
]
```

**Dataset Details**
```
GET /datasets/{dataset_id}
```
Returns detailed information for a specific dataset including all workflow definitions.

**Workflow Information**
```
GET /datasets/{dataset_id}/workflows
```
Lists all available agent-based workflows for a dataset with agent chain definitions.

**Document Retrieval**
```
GET /datasets/{dataset_id}/documents
```
Retrieves sample document IDs and metadata from the dataset's Pinecone namespace.

**Workflow Execution**
```
POST /workflows/{dataset_id}/{workflow_id}
```
Executes an agent-based RAG workflow with the following process:
1. Embeds user question using OpenAI
2. Queries Pinecone namespace for relevant documents
3. Retrieves top-k chunks with metadata
4. Generates AI response using retrieved context
5. Returns answer with complete source attribution

**Request Body:**
```json
{
  "question": "What was Microsoft's revenue growth in Q2?"
}
```

**Response:**
```json
{
  "answer": "Microsoft reported 12% revenue growth...",
  "sources": [
    {
      "snippet": "Revenue increased to $56.5 billion...",
      "citation": "Microsoft 10-Q Q2 2024",
      "namespace": "sec_filings_msft",
      "document_id": "msft_10q_2024_q2",
      "chunk_id": "msft_10q_2024_q2_3",
      "score": 0.89,
      "metadata": {...}
    }
  ],
  "agent_chain": [
    "Data Retrieval Agent",
    "Financial Analysis Agent",
    "Synthesis Agent",
    "Citation Agent"
  ]
}
```

**Document Summarization**
```
POST /summarize_document
```
Generates concise summaries of specific documents from a dataset.

**Request Body:**
```json
{
  "dataset_id": "sec_filings_msft",
  "doc_id": "msft_10k_2024"
}
```

**SQL Generation**
```
POST /generate_sql
```
Converts natural language queries into SQL SELECT statements.

**Request Body:**
```json
{
  "query": "Show me all employees in the engineering department"
}
```

**Response:**
```json
{
  "sql": "SELECT * FROM employees WHERE department = 'engineering';"
}
```

### Ingestion Service (Port 8001)

**Document Ingestion**
```
POST /ingest
```
Processes and indexes documents into Pinecone. Supports both SEC filings and research papers.

**For SEC Filings:**
```json
{
  "ticker": "MSFT",
  "forms": ["10-K", "10-Q"],
  "after_date": "2023-01-01",
  "before_date": "2024-12-31"
}
```

**For Research Papers:**
```json
{
  "research_keywords": ["generative AI", "automation"],
  "research_categories": ["cs.AI", "cs.LG"]
}
```

**Response:**
```json
{
  "status": "success",
  "detail": "Ingested 5 documents into namespace sec_filings_msft",
  "total_vectors": 250,
  "document_titles": [
    "Microsoft Corp - 10-K - 2024",
    "Microsoft Corp - 10-Q - Q1 2024",
    ...
  ]
}
```

## Key Features

### Real Vector Search with Pinecone
- Authentic semantic search across 1,762 real document embeddings
- Cosine similarity matching for precise document retrieval
- Namespace isolation for multi-tenant data separation
- Top-k retrieval with configurable relevance thresholds
- Real-time index statistics and monitoring

### Agent-Based RAG Workflows
- Multi-step agentic pipelines without LangChain dependency
- Specialized agents for retrieval, analysis, synthesis, and citation
- Sequential execution with validation at each step
- Visual progress tracking in frontend UI
- Confidence thresholds for quality assurance

**Example Agent Chain:**
1. **Data Retrieval Agent**: Queries Pinecone for relevant documents
2. **Financial Analysis Agent**: Extracts metrics and key insights
3. **Synthesis Agent**: Combines information into coherent response
4. **Citation Agent**: Adds proper source attribution and references

### Complete Source Attribution
Every AI response includes full lineage tracking:
- Source namespace identifying the data collection
- Unique document ID for exact document reference
- Chunk ID specifying which text segment was used
- Relevance score indicating match quality (0-1 scale)
- Complete metadata including title, date, source URL
- Direct text snippets with proper citations

This enables:
- Audit compliance and regulatory requirements
- Fact verification and response validation
- User trust through transparency
- Citation management for research purposes

### Document Summarization
- Retrieves full document content from Pinecone
- Generates concise summaries using OpenAI GPT models
- Preserves key information and main themes
- Configurable summary length and style
- Works across all dataset types

### Natural Language to SQL
- Converts plain English to SQL SELECT statements
- Supports common query patterns and joins
- Includes WHERE clauses and filtering logic
- Handles aggregations and grouping
- Useful for business analysts and non-technical users

### Enterprise Governance
- **Namespace Isolation**: Separate data collections for different business units
- **Immutable Lineage**: Complete audit trail from query to source
- **Metadata Preservation**: Rich document metadata for compliance
- **Access Control Ready**: Foundation for role-based access implementation
- **Version Tracking**: Document update timestamps and history

## AWS Deployment

The platform includes a production-ready CloudFormation template in `infra/aws-infrastructure.yaml` for complete AWS deployment.

### Infrastructure Components

**ECS Fargate Services**
- Serverless container orchestration
- Auto-scaling from 1 to 10 instances based on CPU utilization
- Query service and ingestion service as separate tasks
- Cost-optimized with FARGATE_SPOT (up to 70% cheaper)
- Health checks and automatic recovery

**Application Load Balancer**
- Internet-facing ALB for request routing
- Path-based routing to appropriate microservices
- Health check integration with ECS targets
- Support for HTTP/HTTPS traffic
- Cross-zone load balancing

**VPC Configuration**
- Custom VPC with 10.0.0.0/16 CIDR block
- Public subnets in two availability zones for high availability
- Private subnets for ECS tasks (enhanced security)
- Single NAT Gateway for cost optimization
- Internet Gateway for public subnet connectivity

**Security Groups**
- ALB security group allowing HTTP/HTTPS from internet
- ECS security group allowing traffic only from ALB
- Principle of least privilege access
- Isolated network boundaries

**CloudWatch Logging**
- Centralized log aggregation for all services
- 14-day retention period for cost efficiency
- Structured logging with log groups per service
- Real-time log streaming and analysis
- Integration with CloudWatch Insights

**Auto-Scaling Policies**
- Target tracking based on CPU utilization (70% threshold)
- Scale-out cooldown: 300 seconds
- Scale-in cooldown: 300 seconds
- Configurable min/max instance counts
- Separate policies for query and ingestion services

### Deployment Instructions

**Prerequisites**
- AWS CLI installed and configured
- AWS account with appropriate permissions
- Pinecone API key
- OpenAI API key

**Deploy Stack**
```bash
aws cloudformation create-stack \
  --stack-name gpaas-platform \
  --template-body file://infra/aws-infrastructure.yaml \
  --parameters \
    ParameterKey=PineconeApiKey,ParameterValue=your_pinecone_key \
    ParameterKey=OpenAIApiKey,ParameterValue=your_openai_key \
    ParameterKey=PineconeIndex,ParameterValue=your_index_name \
    ParameterKey=Environment,ParameterValue=production \
  --capabilities CAPABILITY_IAM
```

**Monitor Deployment**
```bash
aws cloudformation describe-stacks --stack-name gpaas-platform
```

**Get Load Balancer URL**
```bash
aws cloudformation describe-stacks \
  --stack-name gpaas-platform \
  --query "Stacks[0].Outputs[?OutputKey=='LoadBalancerURL'].OutputValue" \
  --output text
```

**Update Stack**
```bash
aws cloudformation update-stack \
  --stack-name gpaas-platform \
  --template-body file://infra/aws-infrastructure.yaml \
  --parameters \
    ParameterKey=PineconeApiKey,UsePreviousValue=true \
    ParameterKey=OpenAIApiKey,UsePreviousValue=true \
  --capabilities CAPABILITY_IAM
```

**Delete Stack**
```bash
aws cloudformation delete-stack --stack-name gpaas-platform
```

### Cost Optimization Features

- **FARGATE_SPOT**: 50-70% cost reduction compared to standard Fargate
- **Single NAT Gateway**: Reduces cross-AZ data transfer costs
- **Short Log Retention**: 14 days instead of indefinite storage
- **Auto-Scaling**: Scales down during low usage periods
- **Rightsized Resources**: 512 CPU / 1024 MB for query, 1024 CPU / 2048 MB for ingestion

### Post-Deployment Configuration

1. **Update Frontend**: Point frontend API calls to ALB DNS name
2. **SSL Certificate**: Add ACM certificate for HTTPS support
3. **Custom Domain**: Configure Route 53 DNS records
4. **Monitoring**: Set up CloudWatch alarms for errors and latency
5. **Backup**: Configure automated Pinecone index backups

## Technical Stack

### Backend Dependencies

**Core Framework**
- `fastapi>=0.111.0` - Modern web framework for building APIs
- `uvicorn>=0.27.0` - ASGI server for running FastAPI applications
- `pydantic>=2.0` - Data validation using Python type annotations

**AI & Vector Database**
- `openai>=1.0.0` - OpenAI API client for embeddings and chat completions
- `pinecone>=5.0.0` - Pinecone vector database client for semantic search
- `boto3>=1.34.0` - AWS SDK for Bedrock integration (optional)

**Document Processing**
- `sec-edgar-downloader` - Compliant SEC Edgar filing downloader
- `beautifulsoup4` - HTML parsing and text extraction
- `httpx>=0.27.0` - Async HTTP client for API requests

**Utilities**
- `python-dotenv>=1.0.0` - Environment variable management
- `typing-extensions>=4.7.0` - Extended type hints support

### Frontend Dependencies

**Core Libraries**
- `react` - UI component library
- `react-dom` - React DOM rendering
- `react-router-dom` - Client-side routing

**Build Tools**
- `vite` - Fast build tool and dev server
- `@vitejs/plugin-react` - React plugin for Vite

**Styling**
- `tailwindcss` - Utility-first CSS framework
- `postcss` - CSS transformation tool
- `autoprefixer` - PostCSS plugin for vendor prefixes

**UI Components**
- `lucide-react` - Modern icon library

### Development Tools

**Code Quality**
- Python virtual environments for dependency isolation
- ESLint for JavaScript code quality (configurable)
- Hot module replacement for fast development

**Testing**
- Unit tests can be added with pytest (backend)
- React Testing Library (frontend)
- Integration tests with real Pinecone sandbox

### Technical Specifications

**Vector Embeddings**
- Model: OpenAI text-embedding-ada-002
- Dimensions: 1536
- Cost: $0.0001 per 1K tokens
- Maximum input: 8191 tokens

**Document Chunking**
- Chunk size: 8000 characters
- Overlap: 1000 characters (12.5%)
- Maximum chunks per document: 50
- Preserves context across chunk boundaries

**API Performance**
- Query service: Typical response time 2-5 seconds
- Ingestion service: 10-30 seconds per document
- Pinecone latency: 50-100ms for similarity search
- OpenAI API: 1-3 seconds for completions

**Scalability Metrics**
- Supports up to 10M vectors in Pinecone (p1 pods)
- Concurrent requests: Limited by Fargate instance count
- Auto-scaling based on CPU utilization
- Horizontal scaling for both services

## Project Structure

```
gpaas_demo/
├── backend/
│   ├── common/
│   │   ├── datasets.py          # Dataset definitions and workflows
│   │   └── embeddings.py        # OpenAI/Bedrock embedding functions
│   ├── query_service/
│   │   └── main.py              # Query service FastAPI app
│   └── ingestion_service/
│       └── main.py              # Ingestion service FastAPI app
├── frontend/
│   ├── src/
│   │   ├── App.jsx              # Main application component
│   │   ├── main.jsx             # React entry point
│   │   ├── components/
│   │   │   ├── Sidebar.jsx      # Navigation sidebar
│   │   │   └── ProgressBar.jsx  # Agent progress visualization
│   │   └── pages/
│   │       ├── Datasets.jsx     # Dataset exploration page
│   │       ├── Workflows.jsx    # Workflow execution page
│   │       └── Tools.jsx        # Utility tools page
│   ├── package.json
│   ├── vite.config.js           # Vite configuration with proxy
│   └── tailwind.config.js       # Tailwind CSS configuration
├── infra/
│   └── aws-infrastructure.yaml  # CloudFormation template
├── requirements.txt             # Python dependencies
└── README.md                    # This file
```

## Usage Guide

### Exploring Datasets

1. Navigate to the Datasets page (default view)
2. View all available namespaces with real-time vector counts
3. Click on a dataset to see available workflows
4. Review sample documents and metadata

### Running Workflows

1. Select a dataset from the Datasets page
2. Choose a workflow (e.g., "Financial Analysis")
3. Enter your question in natural language
4. Watch the agent chain execute in real-time
5. Review the AI-generated answer
6. Examine source citations with document references

### Using Tools

**Document Summarization**
1. Navigate to Tools page
2. Select a dataset
3. Choose a document ID
4. Get AI-generated summary

**SQL Generation**
1. Navigate to Tools page
2. Enter natural language query
3. Receive SQL SELECT statement
4. Copy and use in your database

## Configuration

### Environment Variables

Create a `.env` file in the root directory:

```env
# Required
PINECONE_API_KEY=your_pinecone_api_key
OPENAI_API_KEY=your_openai_api_key
PINECONE_INDEX=your_index_name

# Optional
BEDROCK_REGION=us-east-1
BEDROCK_MODEL_ID=anthropic.claude-v2
```

### Pinecone Setup

1. Create a Pinecone account at https://www.pinecone.io
2. Create a new index with:
   - Dimensions: 1536
   - Metric: Cosine
   - Pod type: p1 or s1 (based on scale needs)
3. Note your API key and index name

### OpenAI Setup

1. Create an OpenAI account at https://platform.openai.com
2. Generate an API key
3. Ensure sufficient credits for embeddings and completions

## Troubleshooting

### Common Issues

**Pinecone Connection Errors**
- Verify API key is correct
- Check index name matches configuration
- Ensure index dimensions are 1536
- Confirm network connectivity

**OpenAI Rate Limits**
- Monitor API usage in OpenAI dashboard
- Implement exponential backoff for retries
- Consider upgrading to higher tier plan

**Frontend Proxy Issues**
- Verify backend services are running on correct ports
- Check vite.config.js proxy configuration
- Ensure CORS is enabled in FastAPI apps

**Missing Documents**
- Run ingestion service to add documents
- Check Pinecone namespace for vectors
- Verify document processing completed successfully

### Debug Mode

Enable detailed logging:

```python
import logging
logging.basicConfig(level=logging.DEBUG)
```

## Future Enhancements

- **Authentication**: Add JWT-based user authentication
- **Role-Based Access**: Implement granular permissions
- **Caching Layer**: Add Redis for response caching
- **Streaming Responses**: Implement real-time streaming from LLM
- **Multi-Modal Support**: Add image and audio processing
- **Advanced Analytics**: Usage tracking and performance metrics
- **Model Flexibility**: Support for Claude, Llama, and other LLMs

