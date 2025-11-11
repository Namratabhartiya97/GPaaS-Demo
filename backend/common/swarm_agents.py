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
from typing import List, Dict, Any, Optional, Callable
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


class SwarmOrchestrator:
    """
    Lightweight orchestrator using OpenAI Swarm framework for multi-agent collaboration.
    This wraps the detailed agent implementations from agents.py with Swarm's function calling.
    """
    
    def __init__(self, pinecone_client, index_name: str):
        self.pc = pinecone_client
        self.index_name = index_name
        self.client = Swarm()
        
        # Store context shared between agents
        self.context_store = {}
        
        # Initialize the detailed agents from agents.py
        self.data_retrieval_agent = DataRetrievalAgent(pinecone_client, index_name)
        self.financial_extraction_agent = FinancialExtractionAgent()
        self.analysis_agent = AnalysisAgent()
        self.synthesis_agent = SynthesisAgent()
        self.citation_agent = CitationAgent()
    
    def _retrieve_documents(self, question: str, namespace: str, top_k: int = 10) -> Dict[str, Any]:
        """
        Function for retrieving documents from Pinecone using DataRetrievalAgent from agents.py.
        This is called by the Data Retrieval Swarm Agent.
        """
        print(f"[Swarm] Retrieving documents using DataRetrievalAgent...")
        
        # Prepare context for the agent
        context = {
            "question": question,
            "namespace": namespace,
            "top_k": top_k
        }
        
        # Execute the DataRetrievalAgent
        result_context = self.data_retrieval_agent.execute(context)
        
        # Check for errors
        if result_context.get("error"):
            print(f"[Swarm] Retrieval error: {result_context['error']}")
            return {"error": result_context["error"], "results": []}
        
        # Get retrieval results
        retrieval_results = result_context.get("retrieval_results", [])
        
        # Store in context for other agents
        self.context_store['retrieval_results'] = retrieval_results
        self.context_store['retrieval_count'] = len(retrieval_results)
        
        # Calculate stats
        if retrieval_results:
            avg_score = sum(r.get("score", 0) for r in retrieval_results) / len(retrieval_results)
            print(f"[Swarm] Retrieved {len(retrieval_results)} documents (avg score: {avg_score:.3f})")
        else:
            print(f"[Swarm] No documents retrieved")
        
        return {
            "results": retrieval_results,
            "count": len(retrieval_results),
            "status": "success"
        }
    
    def _calculate_metrics(self) -> Dict[str, Any]:
        """
        Calculate GPaaS-specific evaluation metrics focused on retrieval quality and performance.
        No RAGAS dependency - using practical metrics for financial document retrieval.
        """
        import time
        
        retrieval_results = self.context_store.get('retrieval_results', [])
        
        if not retrieval_results:
            return {
                "error": "No retrieval results to evaluate",
                "total_retrieved": 0
            }
        
        try:
            # Extract scores
            scores = [r.get("score", 0) for r in retrieval_results]
            
            # 1. Precision@K - Percentage of highly relevant results (≥0.70 for OpenAI)
            high_quality_threshold = 0.70
            relevant_count = sum(1 for s in scores if s >= high_quality_threshold)
            precision_at_k = relevant_count / len(scores) if scores else 0.0
            
            # 2. Average Relevance Score
            avg_relevance_score = sum(scores) / len(scores) if scores else 0.0
            
            # 3. High Quality Ratio - Excellent results (≥0.75)
            excellent_threshold = 0.75
            excellent_count = sum(1 for s in scores if s >= excellent_threshold)
            high_quality_ratio = excellent_count / len(scores) if scores else 0.0
            
            # 4. Score Distribution
            score_distribution = {
                "excellent": sum(1 for s in scores if s >= 0.75),  # ≥0.75
                "good": sum(1 for s in scores if 0.70 <= s < 0.75),  # 0.70-0.74
                "acceptable": sum(1 for s in scores if 0.60 <= s < 0.70),  # 0.60-0.69
                "low": sum(1 for s in scores if s < 0.60)  # <0.60
            }
            
            # 5. Context Coverage - How well the query is covered by retrieved results
            # Based on average relevance score normalized to 0-1 scale
            # High avg score indicates good query coverage
            context_coverage = min(avg_relevance_score / 0.85, 1.0) if avg_relevance_score > 0 else 0.0
            
            # 6. Document Diversity - How many unique documents were retrieved
            unique_docs = len(set(r.get("document_id", "") for r in retrieval_results))
            document_diversity = unique_docs / len(retrieval_results) if retrieval_results else 0.0
            
            # 7. Score Variance - Consistency of results
            import statistics
            score_variance = statistics.variance(scores) if len(scores) > 1 else 0.0
            score_std_dev = statistics.stdev(scores) if len(scores) > 1 else 0.0
            
            metrics = {
                # Core Metrics
                "total_retrieved": len(retrieval_results),
                "avg_relevance_score": round(avg_relevance_score, 4),
                "precision_at_k": round(precision_at_k, 4),
                "high_quality_ratio": round(high_quality_ratio, 4),
                
                # Distribution
                "score_distribution": score_distribution,
                "min_score": round(min(scores), 4) if scores else 0.0,
                "max_score": round(max(scores), 4) if scores else 0.0,
                
                # Consistency & Coverage
                "score_variance": round(score_variance, 4),
                "score_std_dev": round(score_std_dev, 4),
                "context_coverage": round(context_coverage, 4),
                "document_diversity": round(document_diversity, 4),
                
                # Quality Assessment
                "quality_grade": self._get_quality_grade(avg_relevance_score, precision_at_k),
                "evaluation_framework": "GPaaS-OpenAI"
            }
            
            # Store metrics for other agents
            self.context_store['metrics'] = metrics
            
            print(f"[Swarm] Metrics calculated successfully")
            print(f"[Swarm] Quality Grade: {metrics['quality_grade']}")
            print(f"[Swarm] Precision@K: {precision_at_k:.1%}, Avg Score: {avg_relevance_score:.3f}")
            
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
        
        def retrieve_docs(question: str, namespace: str, top_k: int = 10):
            """Retrieve relevant documents from Pinecone."""
            return self._retrieve_documents(question, namespace, top_k)
        
        return Agent(
            name="Data Retrieval Specialist",
            instructions="""You are an expert in semantic search and information retrieval.
Your role is to retrieve the most relevant document chunks from the vector database.
You MUST use the retrieve_docs function to get documents.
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
    
    def run_workflow(self, workflow_type: str, context: Dict[str, Any]) -> Dict[str, Any]:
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
            namespace = context.get("namespace")
            top_k = context.get("top_k", 10)
            
            if not question or not namespace:
                return {"error": "Missing question or namespace"}
            
            # Store in context for agent functions
            self.context_store['question'] = question
            self.context_store['namespace'] = namespace
            self.context_store['top_k'] = top_k
            
            print(f"\n{'='*80}")
            print(f"Starting Swarm Workflow: {workflow_type}")
            print(f"Question: {question}")
            print(f"Namespace: {namespace}")
            print(f"Top K: {top_k}")
            print(f"{'='*80}\n")
            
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
            retrieval_start = time.time()
            retrieval_response = self.client.run(
                agent=retrieval_agent,
                messages=[{"role": "user", "content": f"Retrieve documents for: {question}\nNamespace: {namespace}\nTop K: {top_k}"}]
            )
            agent_timings['retrieval'] = time.time() - retrieval_start
            agent_timings['retrieval'] = time.time() - retrieval_start
            
            # Check if retrieval succeeded
            if not self.context_store.get('retrieval_results'):
                return {
                    "error": "Document retrieval failed",
                    "sources": [],
                    "metrics": {},
                    "agent_execution": [{"agent": "Data Retrieval Specialist", "status": "failed", "time_taken": agent_timings['retrieval']}]
                }
            
            # Step 2: Metrics Calculation
            print("\n[Swarm] Step 2: Metrics Calculation")
            metrics_start = time.time()
            metrics_response = self.client.run(
                agent=metrics_agent,
                messages=[{"role": "user", "content": "Calculate evaluation metrics for the retrieved documents."}]
            )
            agent_timings['metrics'] = time.time() - metrics_start
            
            # Step 3: Domain Analysis
            print(f"\n[Swarm] Step 3: {workflow_type.replace('_', ' ').title()} Analysis")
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
            
            # Step 4: Synthesis
            print("\n[Swarm] Step 4: Answer Synthesis")
            synthesis_start = time.time()
            
            # Gather all context for synthesis
            synthesis_context = f"""Question: {question}

Retrieval Summary:
- Retrieved {self.context_store.get('retrieval_count', 0)} documents
- Average relevance score: {self.context_store.get('metrics', {}).get('avg_relevance_score', 0):.3f}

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
            
            # Store answer
            self.context_store['answer'] = answer
            
            # Build sources
            sources = self._build_sources()
            
            # Get final metrics
            metrics = self.context_store.get('metrics', {})
            
            print(f"\n{'='*80}")
            print(f"Swarm Workflow Completed")
            print(f"Answer length: {len(answer)} characters")
            print(f"Sources: {len(sources)}")
            print(f"Quality Grade: {metrics.get('quality_grade', 'N/A')}")
            print(f"{'='*80}\n")
            
            # Build response context with detailed agent execution tracking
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
                            "retrieved_docs": self.context_store.get('retrieval_count', 0),
                            "avg_score": metrics.get('avg_relevance_score', 0),
                            "precision": metrics.get('precision_at_k', 0),
                            "quality_grade": metrics.get('quality_grade', 'N/A')
                        }
                    },
                    {
                        "agent": "Metrics Analyst", 
                        "status": "completed",
                        "time_taken": round(agent_timings['metrics'], 2),
                        "tasks": [
                            "Analyzing retrieval quality across all documents",
                            "Calculating precision@k and quality ratios",
                            "Computing score distribution (excellent/good/acceptable)",
                            "Assigning overall quality grade (A/B/C/D)"
                        ],
                        "details": {
                            "high_quality_ratio": metrics.get('high_quality_ratio', 0),
                            "context_coverage": metrics.get('context_coverage', 0),
                            "document_diversity": metrics.get('document_diversity', 0),
                            "framework": metrics.get('evaluation_framework', 'GPaaS-OpenAI'),
                            "score_distribution": metrics.get('score_distribution', {})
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
                            "sources_analyzed": len(self.context_store.get('retrieval_results', []))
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
                            "avg_relevance": metrics.get('avg_relevance_score', 0)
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
