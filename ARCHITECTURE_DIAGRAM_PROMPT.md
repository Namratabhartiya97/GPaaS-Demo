# GPaaS Conceptual Overview and Diagram Prompt

This document pro- Frontend (center‑left): "React UI (Vite/Tailwind) – Ask questions, upload filings, view results."
- Microservices (center): "Ingestion Service (FastAPI, :8001)" and "Query Service (FastAPI, :8005)" grouped as "GPaaS Microservices".
- Vector DB (center‑right): "Pinecone (multi‑namespace per company: AAPL, MSFT, GOOG, NVDA, TSLA)".
- AI Provider (top‑right): "AWS Bedrock – Claude 3.5 Sonnet (LLM), Titan Embeddings V2 (1024d)".s a concise conceptual description of the GPaaS (Generative AI Platform as a Service) demo and a ready‑to‑use prompt for drawing a high‑level conceptual diagram.

## What this project does (Conceptual)

GPaaS makes it simple for business and technical users to analyze long financial documents (SEC filings) with GenAI:

- Users upload or query company filings (AAPL, MSFT, GOOG, NVDA, TSLA; pre‑loaded Jan–Oct 2025).
- The platform automatically parses and chunks documents, generates embeddings with AWS Bedrock Titan Embeddings V2 (1024‑dim), and stores them in Pinecone (multi‑namespace: one namespace per dataset/company).
- Users ask natural‑language questions in the web UI; the Query service performs vector search in Pinecone, retrieves the most relevant chunks, and uses an LLM (AWS Bedrock Claude 3.5 Sonnet) to synthesize accurate, cited answers (RAG).
- Governance and RBAC define who can ingest, query, manage datasets, and audit.

At a glance:
- Frontend: React 18 + Tailwind (dev port 5173; prod via Nginx/ALB)
- Services: Ingestion (FastAPI, port 8001) and Query (FastAPI, port 8005)
- Vector DB: Pinecone (serverless, managed, multi‑namespace)
- LLM/Embeddings: OpenAI (GPT‑4o‑mini; text‑embedding‑ada‑002)
- Deployment: AWS ECS Fargate + ALB + CloudWatch
- Users/Divisions (example demo state): ~207 users across 6 divisions and ~18 AWS accounts (~$47K/mo total)

## Why this project is necessary (Problems it addresses)

Organizations want GenAI answers grounded in their documents without building heavy infrastructure. Key challenges:

1. Long‑document QA: SEC filings are large, unstructured, and updated frequently.
2. Accuracy and traceability: Answers must cite sources and reflect the latest content.
3. Platform complexity: Standing up ingestion pipelines, embedding stores, and LLM gateways is non‑trivial.
4. Security and governance: Different divisions/roles need scoped access; auditors need visibility.
5. Scale and cost control: Multiple environments (Prod/UAT/Dev), multi‑team usage, and cloud spend monitoring.

## How we solve the challenges (Conceptual approach)

- Automated ingestion pipeline: Upload → parse → chunk (with overlap) → embed (OpenAI) → store in Pinecone with rich metadata (company, filing_type, filing_date, doc_id, etc.).
- Retrieval‑Augmented Generation (RAG): Query embeddings → top‑k similarity search in Pinecone (cosine) → assemble context → generate answer with GPT‑4o‑mini → return answer with citations.
- Agentic workflows: Retrieval, analysis, and synthesis steps are orchestrated in the Query service to improve relevance and clarity.
- Unified, governed platform: RBAC across four core roles (Platform Admin, Data Owner, Business User, Auditor). Department/Division dataset access and audit logs are visible in Governance.
- Cloud‑native operations: ECS Fargate services, ALB, CloudWatch metrics/logs, and multi‑environment support. Division metrics and account costs are surfaced on the Dashboard.

## Key capabilities (Conceptual)

- Pre‑loaded datasets: SEC filings (Jan–Oct 2025) for AAPL, MSFT, GOOG, NVDA, TSLA.
- Workflows: Financial Analysis, Risk Assessment, MD&A Analysis, Document Q&A.
- Tools: Document Summarizer, Platform Assistant, Data Ingestion.
- Governance: Role‑based permissions; department dataset access; audit visibility.

## Primary personas

- Platform Admin: Configures platform, manages users and datasets, full access.
- Data Owner: Ingests and curates datasets; write access to dataset management.
- Business User: Queries documents and uses workflows/tools.
- Auditor: Read/audit visibility; verifies controls and usage.

## Conceptual data flow

1. User (Business User or Data Owner) interacts with the Frontend (React).
2. For ingestion: Frontend → Ingestion Service (8001) → OpenAI embeddings → Pinecone (store vectors + metadata).
3. For questions: Frontend → Query Service (8005) → create query embedding → Pinecone similarity search → retrieve top‑k chunks.
4. Query Service assembles context and calls OpenAI LLM (GPT‑4o‑mini) to generate an answer grounded in retrieved context.
5. Frontend displays the answer with citations and links to underlying document chunks.
6. RBAC and audit controls govern who can ingest/query; CloudWatch captures logs/metrics.

## Conceptual diagram – prompt (ready to paste into a design/diagram tool)

Create a single‑page conceptual diagram titled “GPaaS – Conceptual Overview” with a modern, minimal blue theme. Use clear labels and arrowed flows. Include these boxes and relationships:

- Personas (left): Business User, Data Owner, Platform Admin, Auditor.
- Frontend (center‑left): “React UI (Vite/Tailwind) – Ask questions, upload filings, view results.”
- Microservices (center): “Ingestion Service (FastAPI, :8001)” and “Query Service (FastAPI, :8005)” grouped as “GPaaS Microservices”.
- Vector DB (center‑right): “Pinecone (multi‑namespace per company: AAPL, MSFT, GOOG, NVDA, TSLA, JPM)”.
- AI Provider (top‑right): “OpenAI – Embeddings (text‑embedding‑ada‑002, 1536d), LLM (GPT‑4o‑mini)”.
- Governance (bottom): “RBAC & Audit – Admin/Data Owner/Business User/Auditor, dataset access, audit logs”.
- Operations (bottom‑right): “AWS ECS Fargate + ALB + CloudWatch; multi‑env (Prod/UAT/Dev)”.

Arrows and labels:
- Personas → Frontend: “Use app”
- Frontend → Ingestion: “Upload filings; parse + chunk”
- Ingestion → OpenAI: “Generate embeddings”
- Ingestion → Pinecone: “Store vectors + metadata”
- Frontend → Query: “Ask question”
- Query → OpenAI: “Embed query; generate answer (RAG)”
- Query ↔ Pinecone: “Top‑k similarity search; retrieve chunks”
- Query → Frontend: “Answer + citations”
- Governance spans Ingestion/Query/Frontend: “RBAC & audit”
- Operations spans the stack: “Deploy/scale/monitor”

Legend (small): datasets (SEC filings Jan–Oct 2025), namespaces by ticker, cosine similarity, top‑k retrieval, citations.

## Executive narrative (optional, 150–250 words)

GPaaS accelerates trustworthy GenAI adoption for document‑heavy teams by turning long SEC filings into searchable, answerable knowledge—without the overhead of building bespoke infrastructure. Users interact through a simple web app to ingest filings or ask questions. Behind the scenes, documents are chunked and embedded with OpenAI, then indexed in Pinecone under per‑company namespaces. When a user asks a question, the platform embeds the query, retrieves the most relevant chunks via cosine similarity, and invokes an LLM to generate a grounded answer with citations. The platform's microservices run on AWS ECS Fargate behind an ALB with CloudWatch monitoring. Role‑based controls govern who can ingest, manage datasets, query, or audit, making it suitable for multi‑division usage. The result is a governed, scalable, and cost‑aware foundation that provides accurate, traceable insights from complex filings, enabling faster analysis workflows like Financial Analysis, Risk Assessment, MD&A Analysis, and Document Q&A.

---

## Detailed Technical Architecture Diagram Prompt

This section provides a comprehensive prompt for creating a detailed, engineering-focused architecture diagram that shows infrastructure, agents, security, monitoring, and technical implementation details.

### Prompt for Detailed Architecture Diagram

Create a multi-layer technical architecture diagram titled "GPaaS – Detailed Technical Architecture" with these specifications:

**Design Requirements:**
- Layout: Landscape orientation, 3000×2000px minimum resolution
- Style: Clean technical diagram with blue corporate palette (#1e40af, #2563eb, #60a5fa, #93c5fd)
- Font: Inter or Roboto, 12-16px for labels, 18-24px for headings
- Output formats: Layered SVG (editable), high-res PNG, PDF
- Include numbered callouts (1-12) for key technical points
- Add a comprehensive legend and a "How to Read" guide

**Layer 1: Client/Frontend Tier**
- Browser/Client box with HTTPS/TLS connection indicator
- React 18 Frontend (Vite build system)
  - Components: Dashboard, Datasets, Use Cases, Tools, Governance, Settings, About
  - State Management: React Context (UserContext for RBAC)
  - Styling: Tailwind CSS + custom blue theme
  - Charts: Recharts, Nivo for visualizations
- Development: Port 5173 (Vite dev server)
- Production: Port 80/443 via Nginx/ALB

**Layer 2: Load Balancing & Routing**
- AWS Application Load Balancer (ALB)
  - Health checks on /health endpoints
  - TLS termination
  - Request routing to ECS services
- Routes:
  - `/api/ingest/*` → Ingestion Service (8001)
  - `/api/query/*` → Query Service (8005)
  - Static files → Frontend container/S3+CloudFront

**Layer 3: Microservices (AWS ECS Fargate)**

Show two ECS service containers with detailed internals:

**Container A: Ingestion Service (Port 8001)**
- Technology: FastAPI (Python 3.11+), async/await
- Endpoints:
  - `POST /ingest` - Upload documents
  - `POST /parse` - Parse and chunk documents
  - `GET /status/{job_id}` - Check ingestion status
- Processing Pipeline (show as numbered steps inside container):
  1. Document upload validation (PDF, TXT, max size checks)
  2. Text extraction (PyPDF2, pdfplumber)
  3. Chunking strategy: Recursive character splitter with 512-token chunks, 50-token overlap
  4. Metadata extraction: company, source, filing_type, filing_date, doc_id
  5. Batch embedding calls to OpenAI (rate limit handling)
  6. Vector upsert to Pinecone with metadata
  7. Job status updates and error handling
- Dependencies: Pinecone SDK, OpenAI SDK, FastAPI, Pydantic
- Auto-scaling: 2-10 tasks based on CPU/memory

**Container B: Query Service (Port 8005)**
- Technology: FastAPI (Python 3.11+), async/await
- Endpoints:
  - `POST /datasets` - List available datasets
  - `POST /workflows` - Execute RAG workflows
  - `POST /summarize_document` - Summarize document chunks
  - `POST /platform_assistant` - Platform help/Q&A
  - `POST /export` - Export results
- Agent Orchestration (show as internal workflow with arrows):
  ```
  1. DataRetrievalAgent
     - Embed user question (OpenAI text-embedding-ada-002)
     - Query Pinecone with filters (namespace, metadata)
     - Retrieve top-k chunks (default k=3-5)
     - Return: [{text, doc_id, chunk_id, score, metadata}]
  
  2. AnalysisAgent
     - Calculate relevance statistics
     - Extract financial metrics (regex patterns)
     - Identify key entities and dates
     - Return: {financial_data, relevance_scores, entities}
  
  3. SynthesisAgent
     - Assemble context from retrieved chunks
     - Build structured prompt for LLM
     - Call OpenAI GPT-4o-mini with temperature=0.3
     - Parse and format response
     - Return: {answer, citations, sources}
  
  4. ValidationAgent (optional)
     - Check citation accuracy
     - Validate financial numbers
     - Flag hallucinations
     - Return: {validated_answer, confidence_score}
  ```
- Workflows: Financial Analysis, Risk Assessment, MD&A Analysis, Document Q&A
- Dependencies: Pinecone SDK, OpenAI SDK, FastAPI, Pydantic, backend/common modules
- Auto-scaling: 2-10 tasks based on request rate

**Layer 4: Vector Database (Pinecone)**
- Provider: Pinecone (managed, serverless)
- Index Configuration:
  - Name: `gpaas-index`
  - Dimension: 1536 (matches text-embedding-ada-002)
  - Metric: Cosine similarity
  - Pod Type: Serverless (auto-scales)
- Namespaces (show as sub-boxes):
  - `sec_filings_aapl` - Apple Inc. (AAPL) SEC filings
  - `sec_filings_msft` - Microsoft Corp. (MSFT)
  - `sec_filings_goog` - Alphabet Inc. (GOOG)
  - `sec_filings_nvda` - NVIDIA Corp. (NVDA)
  - `sec_filings_tsla` - Tesla Inc. (TSLA)
- Metadata Schema per vector:
  ```json
  {
    "company": "NVDA",
    "source": "nvda_10k_2024.pdf",
    "filing_type": "10-K",
    "filing_date": "2025-02-15",
    "doc_id": "nvda_10k_2024",
    "chunk_id": "chunk_042",
    "text": "Full chunk text content...",
    "page_number": 42,
    "section": "MD&A"
  }
  ```
- Operations: Upsert, Query (with filters), Delete, Describe index stats
- Security: API key authentication, namespace isolation

**Layer 5: External AI Services**
- OpenAI API (show as external service box)
  - Embeddings API:
    - Model: text-embedding-ada-002
    - Input: Text chunks (max 8191 tokens)
    - Output: 1536-dimensional vectors
    - Cost: $0.0001 per 1K tokens
  - Chat Completions API:
    - Model: gpt-4o-mini
    - Temperature: 0.3 (factual responses)
    - Max tokens: 1500 (comprehensive answers)
    - Top-p: 0.95
    - Cost: $0.00015 per 1K input tokens, $0.0006 per 1K output tokens
- Connection: HTTPS/TLS with API key authentication
- Rate Limiting: Handled with exponential backoff and retry logic

**Layer 6: Governance & Security**
- RBAC Matrix (show as table):
  ```
  Resource              | Admin | Data Owner | Business User | Auditor
  ------------------------------------------------------------------
  Data Ingestion        | Full  | Full       | None          | Read
  Query Execution       | Full  | Full       | Full          | Read
  Dataset Management    | Full  | Write      | Read          | Read
  User Management       | Full  | None       | None          | None
  Audit Logs            | Full  | Read       | None          | Full
  System Configuration  | Full  | None       | None          | Read
  ```
- Division Access Control:
  - Sales & Trading: 48 users, 3 data owners, datasets [AAPL, MSFT]
  - Research: 28 users, 2 data owners, datasets [ALL]
  - Risk Management: 35 users, 2 data owners, datasets [ALL]
  - Compliance: 22 users, 2 data owners, datasets [ALL]
  - Operations: 42 users, 2 data owners, datasets [GOOG, NVDA, TSLA]
  - Asset & Wealth Mgmt: 32 users, 2 data owners, datasets [MSFT, GOOG, AAPL]
- Authentication: Session-based (demo), extensible to OAuth2/SAML
- Authorization: Role checks on every API endpoint

**Layer 7: Monitoring & Observability**
- AWS CloudWatch:
  - Metrics:
    - ECS task CPU/memory utilization
    - ALB request count, latency, error rates
    - Custom metrics: Pinecone query latency, OpenAI API calls, token usage
  - Logs:
    - Application logs (structured JSON)
    - Access logs (ALB)
    - Error logs with stack traces
  - Alarms:
    - High error rate (>5% 5xx responses)
    - High latency (p95 >2s)
    - Service health check failures
- Dashboard showing:
  - Division cost breakdown (~$47K/mo across 18 AWS accounts)
  - Active users (207 total)
  - Use case deployment (162 total across environments)
  - Query response times
  - Pinecone vector counts per namespace

**Layer 8: Infrastructure & Deployment**
- AWS Regions:
  - Primary: us-east-1
  - Secondary: us-west-2, eu-west-1, ap-southeast-1
- Environment Separation:
  - Production: 6 accounts (stable, audited)
  - UAT: 6 accounts (pre-production testing)
  - Development: 6 accounts (active development)
- CI/CD Pipeline (show simplified):
  - Source: GitHub (GPaaS-Demo repository)
  - Build: Docker image build with multi-stage Dockerfiles
  - Test: Unit tests, integration tests, security scans
  - Deploy: ECS task definition updates, blue-green deployment
  - Rollback: Automatic on health check failures
- Infrastructure as Code: CloudFormation templates in `/infra`

**Numbered Callouts (Add to diagram):**
1. **Document Ingestion**: Upload → Parse → Chunk (512 tokens, 50 overlap) → Embed → Store
2. **Embedding Generation**: OpenAI text-embedding-ada-002 produces 1536-dim vectors
3. **Vector Storage**: Pinecone multi-namespace architecture isolates datasets by company
4. **Query Embedding**: User question converted to same 1536-dim vector space
5. **Similarity Search**: Cosine similarity finds top-k most relevant chunks (k=3-5)
6. **Agent Orchestration**: Sequential pipeline: Retrieval → Analysis → Synthesis → Validation
7. **LLM Generation**: GPT-4o-mini generates grounded answers with retrieved context
8. **Citation**: Answers include source references with doc_id, chunk_id, relevance scores
9. **RBAC Enforcement**: Every request checked against user role and division permissions
10. **Audit Logging**: All ingestion, query, and admin actions logged to CloudWatch
11. **Auto-Scaling**: ECS tasks scale 2-10 based on CPU/memory/request metrics
12. **Cost Monitoring**: Real-time dashboard tracks costs per division and environment

**Data Flow Annotations (Show with distinct arrow styles):**
- Solid arrows: Primary data flow (requests, responses)
- Dashed arrows: Control/configuration flow (RBAC, health checks)
- Dotted arrows: Monitoring/logging flow (metrics, logs to CloudWatch)
- Thick arrows: High-volume data transfer (embeddings, vector uploads)

**Legend Components:**
- Service/Component icons (microservice, database, external API, load balancer)
- Data flow arrow types
- Security boundary indicators (TLS, RBAC, namespace isolation)
- Scaling indicators (auto-scale groups)
- Technology labels (FastAPI, React, Pinecone, OpenAI, AWS ECS)

**Additional Technical Details to Include:**
- Network: VPC with public/private subnets, security groups, NACLs
- Storage: Ephemeral container storage, optional S3 for document archive
- Caching: Optional Redis/ElastiCache for frequent queries (future enhancement)
- Rate Limiting: Per-user/per-division API rate limits (future enhancement)

**Deliverables:**
1. Layered SVG file (editable in Figma, Adobe Illustrator)
2. High-resolution PNG (3000×2000px, 300 DPI)
3. PDF (print-ready, letter/A4 size)
4. Optional: Interactive HTML version with clickable components
5. Technical summary document (500-800 words) describing each layer

**Validation Checklist:**
- [ ] All ports labeled correctly (8001, 8005, 5173, 80, 443)
- [ ] Agent workflow shows 4 sequential steps with data passed between them
- [ ] Pinecone namespaces include all 5 companies (AAPL, MSFT, GOOG, NVDA, TSLA)
- [ ] RBAC matrix shows 4 roles × 6 resources with correct permissions
- [ ] OpenAI models specified (text-embedding-ada-002, gpt-4o-mini)
- [ ] Embedding dimension (1536) matches across all components
- [ ] Metadata schema includes all required fields
- [ ] CloudWatch monitoring covers metrics, logs, and alarms
- [ ] Three environments shown (Prod/UAT/Dev)
- [ ] Cost and user metrics included (~$47K/mo, 207 users, 18 accounts)
- [ ] All 12 numbered callouts present and accurately placed
- [ ] Legend complete with all symbols and arrow types
- [ ] Security boundaries clearly marked (TLS, RBAC, API keys)
- [ ] Auto-scaling indicators on ECS services

**Usage Tips:**
- Start with the infrastructure layer (AWS) and work up to frontend
- Use consistent icon sets (AWS Architecture Icons, Font Awesome, or custom SVG)
- Maintain visual hierarchy: larger boxes for major components, smaller for sub-components
- Use color coding: blue for GPaaS services, green for external services, yellow for governance
- Keep text readable at 100% zoom and 50% zoom
- Test exports in black & white to ensure clarity without color



