"""
OpenAI Swarm-based agent orchestration for GPaaS workflows.

Swarm is a lightweight multi-agent orchestration framework that provides:
- Simple agent definitions with roles and instructions
- Function calling for tools
- Agent handoffs for specialized tasks
- Minimal overhead compared to heavyweight frameworks

This module wraps the detailed agents from agents.py with Swarm orchestration.
"""

import os
import json
import statistics
from typing import List, Dict, Any, Optional, Callable, Union
from swarm import Swarm, Agent
from swarm.types import Response

# Import the detailed agent implementations from agents.py
from .agents import (
    DataRetrievalAgent,
    FinancialExtractionAgent,
    AnalysisAgent,
    SynthesisAgent,
    CitationAgent
)

# Import comprehensive metrics evaluator
from .comprehensive_metrics import GPaaSMetricsEvaluator


class SwarmOrchestrator:
    """
    Lightweight orchestrator using OpenAI Swarm framework for multi-agent collaboration.
    This wraps the detailed agent implementations from agents.py with Swarm's function calling.
    """
    
    def __init__(self, pinecone_client, index_name: str, log_callback=None):
        self.pc = pinecone_client
        self.index_name = index_name
        self.client = Swarm()
        self.log_callback = log_callback  # Async function to emit logs
        
        # Store context shared between agents
        self.context_store = {}
        
        # Initialize the detailed agents from agents.py
        self.data_retrieval_agent = DataRetrievalAgent(pinecone_client, index_name)
        self.financial_extraction_agent = FinancialExtractionAgent()
        self.analysis_agent = AnalysisAgent()
        self.synthesis_agent = SynthesisAgent()
        self.citation_agent = CitationAgent()
        
        # Initialize comprehensive metrics evaluator
        self.metrics_evaluator = GPaaSMetricsEvaluator()
    
    async def _emit_log(self, level: str, message: str, details: Dict[str, Any] = None):
        """Helper to emit logs if callback is provided."""
        if self.log_callback:
            try:
                await self.log_callback(level, message, details)
            except Exception as e:
                print(f"[Swarm] Error emitting log: {e}")
    
    def _retrieve_documents(self, question: str, namespace: Union[str, List[str]], top_k: int = 10) -> Dict[str, Any]:
        """
        Function for retrieving documents from Pinecone using DataRetrievalAgent from agents.py.
        This is called by the Data Retrieval Swarm Agent.
        Supports both single namespace (string) and multiple namespaces (list).
        """
        print(f"[Swarm] Retrieving documents using DataRetrievalAgent...")
        
        # Handle both single namespace and multiple namespaces
        namespaces = namespace if isinstance(namespace, list) else [namespace]
        
        all_retrieval_results = []
        
        # Query each namespace and merge results
        for ns in namespaces:
            print(f"[Swarm] Querying namespace: {ns}")
            
            # Prepare context for the agent
            context = {
                "question": question,
                "namespace": ns,
                "top_k": top_k
            }
            
            # Execute the DataRetrievalAgent
            result_context = self.data_retrieval_agent.execute(context)
            
            # Check for errors
            if result_context.get("error"):
                print(f"[Swarm] Retrieval error for namespace {ns}: {result_context['error']}")
                continue
            
            # Get retrieval results for this namespace
            retrieval_results = result_context.get("retrieval_results", [])
            all_retrieval_results.extend(retrieval_results)
        
        # Sort all results by score (descending) and take top_k
        all_retrieval_results.sort(key=lambda x: x.get("score", 0), reverse=True)
        all_retrieval_results = all_retrieval_results[:top_k]
        
        # Store in context for other agents
        self.context_store['retrieval_results'] = all_retrieval_results
        self.context_store['retrieval_count'] = len(all_retrieval_results)
        
        # Calculate stats
        if all_retrieval_results:
            avg_score = sum(r.get("score", 0) for r in all_retrieval_results) / len(all_retrieval_results)
            print(f"[Swarm] Retrieved {len(all_retrieval_results)} documents from {len(namespaces)} namespace(s) (avg score: {avg_score:.3f})")
        else:
            print(f"[Swarm] No documents retrieved from any namespace")
        
        return {
            "results": all_retrieval_results,
            "count": len(all_retrieval_results),
            "status": "success"
        }
    
    def _calculate_metrics(self) -> Dict[str, Any]:
        """
        Calculate comprehensive GPaaS evaluation metrics across 4 dimensions:
        1. Retrieval Quality
        2. Answer Quality  
        3. Task Success (Answer Utility & Actionability)
        4. System Performance (Latency + Cost)
        
        Returns realistic scores that reflect actual RAG system performance.
        """
        retrieval_results = self.context_store.get('retrieval_results', [])
        question = self.context_store.get('question', '')
        answer = self.context_store.get('answer', '')
        agent_timings = self.context_store.get('agent_timings', {})
        workflow_type = self.context_store.get('workflow_type', 'financial_analysis')
        
        if not retrieval_results:
            return {
                "error": "No retrieval results to evaluate",
                "total_retrieved": 0
            }
        
        try:
            # Use comprehensive metrics evaluator
            metrics = self.metrics_evaluator.calculate_comprehensive_metrics(
                retrieval_results=retrieval_results,
                question=question,
                answer=answer,
                agent_timings=agent_timings,
                workflow_type=workflow_type
            )
            
            # Store metrics for other agents
            self.context_store['metrics'] = metrics
            
            print(f"[Swarm] Comprehensive metrics calculated")
            print(f"[Swarm] Overall Grade: {metrics.get('overall_score', {}).get('overall_grade', 'N/A')}")
            print(f"[Swarm] Retrieval: {metrics.get('retrieval_quality', {}).get('grade', 'N/A')}, "
                  f"Answer: {metrics.get('answer_quality', {}).get('grade', 'N/A')}, "
                  f"Task: {metrics.get('task_success', {}).get('grade', 'N/A')}")
            
            return metrics
            
        except Exception as e:
            print(f"[Swarm] Metrics calculation error: {e}")
            import traceback
            traceback.print_exc()
            return {
                "error": str(e),
                "total_retrieved": len(retrieval_results)
            }
    
    def _get_quality_grade(self, avg_score: float, precision: float) -> str:
        """Assign quality grade based on metrics."""
        if avg_score >= 0.75 and precision >= 0.80:
            return "A - Excellent"
        elif avg_score >= 0.70 and precision >= 0.60:
            return "B - Good"
        elif avg_score >= 0.65 and precision >= 0.40:
            return "C - Acceptable"
        else:
            return "D - Needs Improvement"
    
    def _build_sources(self) -> List[Dict[str, Any]]:
        """Build source citations using CitationAgent from agents.py."""
        retrieval_results = self.context_store.get('retrieval_results', [])
        
        # Use CitationAgent to build proper citations
        citation_context = {
            "retrieval_results": retrieval_results
        }
        citation_result = self.citation_agent.execute(citation_context)
        
        sources = citation_result.get("sources", [])
        
        # Store for later use
        self.context_store['sources'] = sources
        
        return sources
    
    def create_data_retrieval_agent(self) -> Agent:
        """Create Swarm agent wrapper for data retrieval using DataRetrievalAgent from agents.py."""
        
        def retrieve_docs(question: str):
            """Retrieve relevant documents from Pinecone using namespace(s) from context."""
            # Get namespace from context store (supports both single and multiple)
            namespace = self.context_store.get('namespace')
            top_k = self.context_store.get('top_k', 10)
            return self._retrieve_documents(question, namespace, top_k)
        
        return Agent(
            name="Data Retrieval Specialist",
            instructions="""You are an expert in semantic search and information retrieval.
Your role is to retrieve the most relevant document chunks from the vector database.
You MUST use the retrieve_docs function with the user's question to get documents.
The namespace and top_k are already configured in the system context.
After retrieval, summarize what you found and hand off to the Metrics Analyst.""",
            functions=[retrieve_docs]
        )
    
    def create_metrics_analyst_agent(self) -> Agent:
        """Create agent specialized in calculating metrics."""
        
        def calc_metrics():
            """Calculate evaluation metrics for retrieval quality."""
            return self._calculate_metrics()
        
        return Agent(
            name="Metrics Analyst",
            instructions="""You are a data scientist specializing in retrieval quality metrics.
Your role is to calculate comprehensive evaluation metrics including precision, recall, NDCG, and diversity.
You MUST use the calc_metrics function to calculate metrics.
After calculating metrics, provide a quality assessment and hand off to the Domain Analyst.""",
            functions=[calc_metrics]
        )
    
    def create_financial_analyst_agent(self) -> Agent:
        """Create agent specialized in financial analysis."""
        return Agent(
            name="Senior Financial Analyst",
            instructions="""You are a CFA charterholder with 15+ years of experience analyzing financial statements and SEC filings.
Your role is to analyze the retrieved documents focusing on:
- Revenue, profitability, and cash flow metrics
- Financial performance trends
- Key performance indicators
- Comparative analysis (year-over-year, quarter-over-quarter)

Extract specific numbers, percentages, and trends from the documents.
Provide detailed financial insights and hand off to the Synthesizer for final answer generation."""
        )
    
    def create_risk_analyst_agent(self) -> Agent:
        """Create agent specialized in risk assessment."""
        return Agent(
            name="Chief Risk Officer",
            instructions="""You are a former Chief Risk Officer with expertise in enterprise risk management.
Your role is to analyze the retrieved documents focusing on:
- Business risks and uncertainties
- Regulatory and compliance risks
- Market and competitive risks
- Operational and strategic risks

Identify specific risk factors, assess their potential impact, and provide comprehensive risk analysis.
Hand off to the Synthesizer for final answer generation."""
        )
    
    def create_mda_analyst_agent(self) -> Agent:
        """Create agent specialized in MD&A analysis."""
        return Agent(
            name="MD&A Analysis Expert",
            instructions="""You are an expert in analyzing Management Discussion & Analysis sections of corporate filings.
Your role is to analyze the retrieved documents focusing on:
- Management's perspective on performance
- Strategic direction and initiatives
- Forward-looking statements and outlook
- Operational highlights and challenges

Extract management commentary, strategic insights, and forward-looking statements.
Hand off to the Synthesizer for final answer generation."""
        )
    
    def create_trends_analyst_agent(self) -> Agent:
        """Create agent specialized in trend analysis."""
        return Agent(
            name="Quarterly Trends Analyst",
            instructions="""You are a quantitative analyst specializing in time-series and trend analysis.
Your role is to analyze the retrieved documents focusing on:
- Quarter-over-quarter performance trends
- Year-over-year comparisons
- Seasonal patterns and cyclicality
- Growth rates and momentum indicators

Identify specific trends, calculate growth rates, and highlight pattern changes.
Hand off to the Synthesizer for final answer generation."""
        )
    
    def create_synthesis_agent(self) -> Agent:
        """Create agent for synthesizing final answer."""
        return Agent(
            name="Research Synthesizer",
            instructions="""You are an expert research analyst who synthesizes complex information into clear, comprehensive answers.
Your role is to:
1. Integrate insights from previous agents (retrieval, metrics, domain analysis)
2. Create a well-structured answer that directly addresses the user's question
3. Include inline citations [1], [2], etc. referencing specific source documents
4. Acknowledge any limitations or gaps in the available data
5. Provide actionable insights and key takeaways

Your answer should be professional, evidence-based, and properly cited.
DO NOT fabricate information - only use what was retrieved."""
        )
    
    async def run_workflow(self, workflow_type: str, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Execute a complete workflow using Swarm orchestration.
        
        Args:
            workflow_type: Type of workflow (financial_analysis, risk_assessment, etc.)
            context: Initial context with question, namespace, top_k, etc.
        
        Returns:
            Complete result context with answer, sources, metrics, and agent execution trace
        """
        import time
        
        try:
            question = context.get("question")
            # Support both single namespace and multiple namespaces
            namespaces = context.get("namespaces")
            namespace = context.get("namespace")
            
            # Prefer namespaces array if available, otherwise use single namespace
            if namespaces and len(namespaces) > 0:
                namespace_to_use = namespaces  # Pass array for multi-namespace support
            elif namespace:
                namespace_to_use = namespace  # Single namespace for backward compatibility
            else:
                return {"error": "Missing namespace or namespaces"}
            
            top_k = context.get("top_k", 10)
            
            if not question or not namespace_to_use:
                return {"error": "Missing question or namespace"}
            
            # Store in context for agent functions
            self.context_store['question'] = question
            self.context_store['namespace'] = namespace_to_use
            self.context_store['top_k'] = top_k
            
            print(f"\n{'='*80}")
            print(f"Starting Swarm Workflow: {workflow_type}")
            print(f"Question: {question}")
            print(f"Namespace(s): {namespace_to_use}")
            print(f"Top K: {top_k}")
            print(f"{'='*80}\n")
            
            # Store question and workflow in context for metrics
            self.context_store['question'] = question
            self.context_store['workflow_type'] = workflow_type
            
            # Select domain analyst based on workflow type
            domain_agents = {
                "financial_analysis": self.create_financial_analyst_agent(),
                "risk_assessment": self.create_risk_analyst_agent()
            }
            domain_agent = domain_agents.get(workflow_type, self.create_financial_analyst_agent())
            
            # Create agent sequence
            retrieval_agent = self.create_data_retrieval_agent()
            metrics_agent = self.create_metrics_analyst_agent()
            synthesis_agent = self.create_synthesis_agent()
            
            # Track timing for each agent
            agent_timings = {}
            
            # Step 1: Retrieval
            print("[Swarm] Step 1: Document Retrieval")
            if isinstance(namespace_to_use, list) and len(namespace_to_use) > 1:
                namespace_display = f"Querying {len(namespace_to_use)} namespaces: {', '.join(namespace_to_use)}"
            else:
                namespace_display = namespace_to_use if isinstance(namespace_to_use, str) else namespace_to_use[0]
            
            await self._emit_log("INFO", f"Step 1: Document Retrieval - {namespace_display}", {
                "namespaces": namespace_to_use if isinstance(namespace_to_use, list) else [namespace_to_use],
                "top_k": top_k
            })
            
            retrieval_start = time.time()
            retrieval_response = self.client.run(
                agent=retrieval_agent,
                messages=[{"role": "user", "content": f"Retrieve documents for: {question}"}]
            )
            agent_timings['retrieval'] = time.time() - retrieval_start
            
            # Store timings in context for metrics calculation
            self.context_store['agent_timings'] = agent_timings
            
            # Check if retrieval succeeded
            if not self.context_store.get('retrieval_results'):
                await self._emit_log("ERROR", "Document retrieval failed", {"agent": "Data Retrieval Specialist"})
                return {
                    "error": "Document retrieval failed",
                    "sources": [],
                    "metrics": {},
                    "agent_execution": [{"agent": "Data Retrieval Specialist", "status": "failed", "time_taken": agent_timings['retrieval']}]
                }
            
            # Log retrieval success
            retrieval_count = len(self.context_store.get('retrieval_results', []))
            avg_score = sum(r.get("score", 0) for r in self.context_store.get('retrieval_results', [])) / max(retrieval_count, 1)
            await self._emit_log("INFO", f"Retrieved {retrieval_count} documents successfully", {
                "count": retrieval_count,
                "avg_score": round(avg_score, 3),
                "time_taken": round(agent_timings['retrieval'], 2)
            })
            
            # Step 2: Domain Analysis
            print(f"\n[Swarm] Step 2: {workflow_type.replace('_', ' ').title()} Analysis")
            workflow_display = "Risk Assessment" if workflow_type == "risk_assessment" else "Financial Analysis"
            await self._emit_log("INFO", f"Step 2: {workflow_display} - Analyzing retrieved documents", {
                "workflow": workflow_type,
                "document_count": retrieval_count
            })
            
            domain_start = time.time()
            
            # Build context from retrieval results for domain analysis
            retrieval_summary = "\n\n".join([
                f"[Document {i+1}] (Score: {ctx['score']:.3f})\n{ctx['text'][:1000]}"
                for i, ctx in enumerate(self.context_store.get('retrieval_results', [])[:5])
            ])
            
            domain_response = self.client.run(
                agent=domain_agent,
                messages=[{
                    "role": "user",
                    "content": f"Question: {question}\n\nRetrieved Documents:\n{retrieval_summary}\n\nAnalyze these documents and extract relevant insights."
                }]
            )
            agent_timings['domain'] = time.time() - domain_start
            
            await self._emit_log("INFO", f"{workflow_display} completed", {
                "time_taken": round(agent_timings['domain'], 2)
            })
            
            # Step 3: Synthesis
            print("\n[Swarm] Step 3: Answer Synthesis")
            await self._emit_log("INFO", "Step 3: Answer Synthesis - Generating comprehensive response with citations")
            
            synthesis_start = time.time()
            
            # Gather all context for synthesis
            synthesis_context = f"""Question: {question}

Retrieval Summary:
- Retrieved {self.context_store.get('retrieval_count', 0)} documents

Domain Analysis:
{domain_response.messages[-1]['content']}

Source Documents (for citation):
"""
            for i, ctx in enumerate(self.context_store.get('retrieval_results', []), 1):
                synthesis_context += f"\n[{i}] {ctx['document_id']} (Score: {ctx['score']:.3f})"
            
            synthesis_response = self.client.run(
                agent=synthesis_agent,
                messages=[{
                    "role": "user",
                    "content": f"{synthesis_context}\n\nSynthesize a comprehensive answer with proper citations [1], [2], etc."
                }]
            )
            agent_timings['synthesis'] = time.time() - synthesis_start
            
            # Extract final answer
            answer = synthesis_response.messages[-1]['content']
            
            # Store answer in context for metrics calculation
            self.context_store['answer'] = answer
            
            await self._emit_log("INFO", "Answer synthesis completed", {
                "answer_length": len(answer),
                "time_taken": round(agent_timings['synthesis'], 2)
            })
            
            # Step 4: Metrics Calculation (AFTER answer is generated)
            print("\n[Swarm] Step 4: Comprehensive Metrics Calculation")
            await self._emit_log("INFO", "Step 4: Metrics Calculation - Evaluating quality and performance")
            
            metrics_start = time.time()
            metrics_response = self.client.run(
                agent=metrics_agent,
                messages=[{"role": "user", "content": "Calculate comprehensive evaluation metrics for the retrieval, answer, task success, and system performance."}]
            )
            agent_timings['metrics'] = time.time() - metrics_start
            
            # Build sources
            sources = self._build_sources()
            
            # Get final metrics
            metrics = self.context_store.get('metrics', {})
            
            await self._emit_log("INFO", "Metrics calculation completed", {
                "quality_grade": metrics.get('quality_grade', 'N/A'),
                "time_taken": round(agent_timings['metrics'], 2)
            })
            
            print(f"\n{'='*80}")
            print(f"Swarm Workflow Completed")
            print(f"Answer length: {len(answer)} characters")
            print(f"Sources: {len(sources)}")
            print(f"Quality Grade: {metrics.get('quality_grade', 'N/A')}")
            print(f"{'='*80}\n")
            
            await self._emit_log("INFO", "Workflow completed successfully", {
                "answer_length": len(answer),
                "sources_count": len(sources),
                "quality_grade": metrics.get('quality_grade', 'N/A'),
                "total_time": round(sum(agent_timings.values()), 2)
            })
            
            # Build response context with comprehensive metrics
            retrieval_quality = metrics.get('retrieval_quality', {})
            answer_quality = metrics.get('answer_quality', {})
            task_success = metrics.get('task_success', {})
            performance = metrics.get('system_performance', {})
            overall = metrics.get('overall_score', {})
            
            response_context = {
                "answer": answer,
                "sources": sources,
                "metrics": metrics,
                "agent_execution": [
                    {
                        "agent": "Data Retrieval Specialist", 
                        "status": "completed",
                        "time_taken": round(agent_timings['retrieval'], 2),
                        "tasks": [
                            "Embedding user query with OpenAI text-embedding-ada-002",
                            f"Querying Pinecone vector database in namespace '{namespace}'",
                            f"Retrieved top {top_k} most relevant documents",
                            "Calculating relevance scores and ranking results"
                        ],
                        "details": {
                            "retrieved_docs": retrieval_quality.get('total_retrieved', 0),
                            "avg_relevance": retrieval_quality.get('avg_relevance_score', 0),
                            "precision_at_5": retrieval_quality.get('precision_at_5', 0),
                            "semantic_coverage": retrieval_quality.get('semantic_coverage', 0)
                        }
                    },
                    {
                        "agent": domain_agent.name, 
                        "status": "completed",
                        "time_taken": round(agent_timings['domain'], 2),
                        "tasks": [
                            f"Performing {workflow_type.replace('_', ' ')} on retrieved documents",
                            "Extracting key insights and domain-specific information",
                            "Identifying trends, patterns, and important findings",
                            "Preparing analysis for synthesis"
                        ],
                        "details": {
                            "analysis_type": workflow_type.replace('_', ' ').title(),
                            "sources_analyzed": len(self.context_store.get('retrieval_results', [])),
                            "confidence": task_success.get('confidence_score', 0)
                        }
                    },
                    {
                        "agent": "Research Synthesizer", 
                        "status": "completed",
                        "time_taken": round(agent_timings['synthesis'], 2),
                        "tasks": [
                            "Integrating insights from all previous agents",
                            "Structuring comprehensive answer with citations",
                            "Adding inline source references [1], [2], etc.",
                            "Validating answer quality and completeness"
                        ],
                        "details": {
                            "answer_length": len(answer),
                            "sources_cited": len(sources),
                            "completeness": answer_quality.get('completeness', 0),
                            "faithfulness": answer_quality.get('faithfulness', 0),
                            "citation_quality": answer_quality.get('citation_quality', 0)
                        }
                    },
                    {
                        "agent": "Metrics Analyst", 
                        "status": "completed",
                        "time_taken": round(agent_timings['metrics'], 2),
                        "tasks": [
                            "Evaluating retrieval quality (relevance, precision, recall)",
                            "Assessing answer quality (completeness, faithfulness, citations)",
                            "Measuring task success (answer quality, completeness)",
                            "Analyzing system performance (latency, cost, efficiency)"
                        ],
                        "details": {
                            "retrieval_quality": ((retrieval_quality.get('avg_relevance_score', 0)) * 100),
                            "answer_accuracy": ((answer_quality.get('faithfulness', 0)) * 100),
                            "business_value": ((task_success.get('task_success_rate', 0)) * 100),
                            "total_cost_usd": performance.get('total_cost_usd', 0),
                            "framework": metrics.get('evaluation_framework', 'GPaaS-Comprehensive-v1.0')
                        }
                    }
                ],
                "workflow_type": workflow_type,
                "swarm_enabled": True
            }
            
            return response_context
            
        except Exception as e:
            print(f"Swarm workflow error: {e}")
            import traceback
            traceback.print_exc()
            return {
                "error": f"Workflow execution failed: {str(e)}",
                "agent_execution": [{"agent": "Swarm Orchestrator", "status": "failed", "error": str(e)}]
            }
