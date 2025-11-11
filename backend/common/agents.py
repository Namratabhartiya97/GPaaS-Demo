"""
Agent implementations for GPaaS workflows.

This module provides lightweight agent classes that perform specific tasks
in the RAG pipeline without heavy framework dependencies.
"""

from typing import List, Dict, Any, Optional
from abc import ABC, abstractmethod


class BaseAgent(ABC):
    """Base class for all agents in the workflow."""
    
    def __init__(self, name: str):
        self.name = name
        self.status = "initialized"
    
    @abstractmethod
    def execute(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Execute the agent's task and return updated context."""
        pass
    
    def validate_output(self, output: Dict[str, Any]) -> bool:
        """Validate the agent's output before proceeding."""
        return output is not None and len(output) > 0


class DataRetrievalAgent(BaseAgent):
    """Agent responsible for retrieving relevant documents from Pinecone."""
    
    def __init__(self, pinecone_client, index_name: str):
        super().__init__("Data Retrieval Agent")
        self.pc = pinecone_client
        self.index_name = index_name
    
    def execute(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Query Pinecone and retrieve relevant document chunks with enhancement."""
        from backend.common.embeddings import embed_texts
        from backend.common.retrieval_enhancement import enhance_retrieval_results
        
        question = context.get("question")
        namespace = context.get("namespace")
        top_k = context.get("top_k", 5)
        workflow_id = context.get("workflow_id", "")
        
        if not question or not namespace:
            context["error"] = "Missing question or namespace"
            return context
        
        try:
            # Embed the question
            embeddings = embed_texts([question])
            if not embeddings or not embeddings[0]:
                context["error"] = "Failed to generate embeddings"
                return context
            
            # Build metadata filter based on workflow type
            metadata_filter = None
            if workflow_id == "mda_analysis":
                # MD&A is in 10-K annual reports
                metadata_filter = {"form_type": {"$eq": "10-K"}}
                print(f"[DataRetrievalAgent] Filtering for 10-K documents (MD&A workflow)")
            
            # Query Pinecone with higher top_k for enhancement filtering
            index = self.pc.Index(self.index_name)
            query_params = {
                "vector": embeddings[0],
                "top_k": top_k * 3,  # Retrieve 3x for filtering and re-ranking (more for filtered queries)
                "namespace": namespace,
                "include_metadata": True
            }
            
            # Add metadata filter if applicable
            if metadata_filter:
                query_params["filter"] = metadata_filter
                print(f"[DataRetrievalAgent] Using metadata filter: {metadata_filter}")
            
            results = index.query(**query_params)
            
            print(f"[DataRetrievalAgent] Raw Pinecone results: {len(results.matches)} matches")
            
            # Extract detailed contexts
            detailed_contexts = []
            for match in results.matches:
                # Priority: chunk_text (ingestion default) → text → content → fallback
                text_content = match.metadata.get('chunk_text',
                              match.metadata.get('text', 
                              match.metadata.get('content', '')))
                
                doc_parts = match.id.split('_')
                chunk_id = doc_parts[-1] if len(doc_parts) > 1 else match.id
                doc_id = '_'.join(doc_parts[:-1]) if len(doc_parts) > 1 else match.id
                
                detailed_contexts.append({
                    "text": text_content,
                    "document_id": doc_id,
                    "chunk_id": chunk_id,
                    "score": round(match.score, 4),
                    "namespace": namespace,
                    "metadata": match.metadata or {}
                })
            
            # Apply retrieval enhancement for better quality
            enhanced = enhance_retrieval_results(question, detailed_contexts, top_k)
            final_results = enhanced['results']
            
            context["retrieval_results"] = final_results
            context["retrieval_count"] = len(final_results)
            context["enhancement_stats"] = {
                'original_avg_score': enhanced.get('original_avg_score', 0),
                'enhanced_avg_score': enhanced.get('enhanced_avg_score', 0),
                'improvement_pct': enhanced.get('improvement_pct', 0),
                'filters_applied': enhanced.get('filters_applied', [])
            }
            self.status = "completed"
            
            print(f"[DataRetrievalAgent] Retrieved {len(final_results)} documents after enhancement")
            print(f"[DataRetrievalAgent] Improvement: +{enhanced.get('improvement_pct', 0):.1f}%")
            
        except Exception as e:
            context["error"] = f"Retrieval error: {str(e)}"
            self.status = "failed"
            import traceback
            traceback.print_exc()
        
        return context


class FinancialExtractionAgent(BaseAgent):
    """Agent responsible for extracting financial metrics and data."""
    
    def __init__(self):
        super().__init__("Financial Extraction Agent")
    
    def execute(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Extract financial information from retrieved documents."""
        import re
        
        retrieval_results = context.get("retrieval_results", [])
        if not retrieval_results:
            context["error"] = "No retrieval results to analyze"
            return context
        
        financial_data = {
            "revenue_mentions": [],
            "profit_mentions": [],
            "growth_mentions": [],
            "risk_mentions": [],
            "metrics": []
        }
        
        # Pattern matching for financial terms
        patterns = {
            "revenue": r"revenue[s]?\s+(?:of\s+)?\$?[\d,.]+ (?:million|billion|trillion)",
            "profit": r"(?:net income|profit)[s]?\s+(?:of\s+)?\$?[\d,.]+ (?:million|billion|trillion)",
            "growth": r"(?:grew|increased|growth|growth rate)(?:\s+of)?\s+[\d.]+%",
            "margin": r"(?:margin|margins)\s+of\s+[\d.]+%",
        }
        
        for ctx in retrieval_results:
            text = ctx.get("text", "").lower()
            
            # Extract financial mentions
            for key, pattern in patterns.items():
                matches = re.findall(pattern, text, re.IGNORECASE)
                if matches:
                    if key in ["revenue", "profit"]:
                        financial_data[f"{key}_mentions"].extend(matches)
                    elif key == "growth":
                        financial_data["growth_mentions"].extend(matches)
            
            # Look for risk-related content
            if any(word in text for word in ["risk", "uncertainty", "challenge", "adverse"]):
                financial_data["risk_mentions"].append({
                    "document": ctx.get("document_id"),
                    "snippet": ctx.get("text")[:200]
                })
        
        context["financial_data"] = financial_data
        context["extracted_metrics_count"] = len(financial_data["metrics"])
        self.status = "completed"
        
        return context


class AnalysisAgent(BaseAgent):
    """Agent responsible for analyzing and synthesizing information."""
    
    def __init__(self):
        super().__init__("Analysis Agent")
    
    def execute(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Analyze retrieved data and prepare for synthesis."""
        from backend.common.metrics import calculate_retrieval_metrics
        
        retrieval_results = context.get("retrieval_results", [])
        question = context.get("question", "")
        
        if not retrieval_results:
            context["error"] = "No data to analyze"
            return context
        
        # Calculate relevance statistics
        scores = [ctx.get("score", 0) for ctx in retrieval_results]
        analysis = {
            "total_documents": len(retrieval_results),
            "avg_relevance_score": sum(scores) / len(scores) if scores else 0,
            "max_relevance_score": max(scores) if scores else 0,
            "min_relevance_score": min(scores) if scores else 0,
            "high_confidence_docs": sum(1 for s in scores if s > 0.8),
            "medium_confidence_docs": sum(1 for s in scores if 0.6 <= s <= 0.8),
            "low_confidence_docs": sum(1 for s in scores if s < 0.6)
        }
        
        # Calculate evaluation metrics for retrieval quality
        top_k = min(5, len(retrieval_results))
        retrieval_metrics = calculate_retrieval_metrics(
            query=question,
            retrieved_chunks=retrieval_results,
            k=top_k
        )
        
        # Add evaluation metrics to analysis
        analysis["evaluation_metrics"] = {
            "precision_at_k": round(retrieval_metrics.get("precision_at_k", 0.0), 3),
            "recall_at_k": round(retrieval_metrics.get("recall_at_k", 0.0), 3),
            "mrr": round(retrieval_metrics.get("mrr", 0.0), 3),
            "ndcg_at_k": round(retrieval_metrics.get("ndcg_at_k", 0.0), 3),
            "diversity_score": round(retrieval_metrics.get("diversity_score", 0.0), 3),
            "num_relevant": retrieval_metrics.get("num_relevant", 0)
        }
        
        # Check if we need more documents
        if analysis["avg_relevance_score"] < 0.5:
            context["warning"] = "Low average relevance score - consider broader search"
        
        # Check diversity
        if retrieval_metrics.get("diversity_score", 0) < 0.3:
            context["warning"] = context.get("warning", "") + " Low diversity - results may be redundant."
        
        # Identify unique documents
        unique_docs = set(ctx.get("document_id") for ctx in retrieval_results)
        analysis["unique_documents"] = len(unique_docs)
        
        context["analysis"] = analysis
        self.status = "completed"
        
        return context


class SynthesisAgent(BaseAgent):
    """Agent responsible for synthesizing information using LLM."""
    
    def __init__(self):
        super().__init__("Synthesis Agent")
    
    def execute(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Generate coherent answer from retrieved contexts."""
        from backend.common.embeddings import generate_rag_answer
        
        question = context.get("question")
        retrieval_results = context.get("retrieval_results", [])
        
        if not question or not retrieval_results:
            context["error"] = "Missing question or retrieval results"
            return context
        
        # Extract text contexts
        text_contexts = [ctx.get("text", "") for ctx in retrieval_results]
        
        # Add analysis insights to context if available
        analysis = context.get("analysis", {})
        financial_data = context.get("financial_data", {})
        
        # Enhance prompt with metadata
        enhanced_contexts = text_contexts.copy()
        if analysis:
            enhanced_contexts.insert(0, f"Analysis: Found {analysis.get('total_documents', 0)} documents with average relevance {analysis.get('avg_relevance_score', 0):.2f}")
        
        # Generate answer
        try:
            answer = generate_rag_answer(question, enhanced_contexts)
            context["answer"] = answer
            self.status = "completed"
        except Exception as e:
            context["error"] = f"Synthesis error: {str(e)}"
            self.status = "failed"
        
        return context


class CitationAgent(BaseAgent):
    """Agent responsible for building proper citations and sources."""
    
    def __init__(self):
        super().__init__("Citation Agent")
    
    def execute(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Build complete source attribution."""
        retrieval_results = context.get("retrieval_results", [])
        
        sources = []
        for idx, ctx in enumerate(retrieval_results, start=1):
            doc_id = ctx.get("document_id", "unknown")
            namespace = ctx.get("namespace", "unknown")
            chunk_id = ctx.get("chunk_id", "")
            score = ctx.get("score", 0)
            text = ctx.get("text", "")
            
            # Build citation
            citation_text = f"Document: {doc_id}"
            if chunk_id and chunk_id != doc_id:
                citation_text += f" (Chunk: {chunk_id})"
            citation_text += f" | Namespace: {namespace} | Relevance: {score:.3f}"
            
            source = {
                "snippet": text[:500] + "..." if len(text) > 500 else text,
                "citation": citation_text,
                "namespace": namespace,
                "document_id": doc_id,
                "chunk_id": chunk_id,
                "score": score,
                "metadata": ctx.get("metadata", {})
            }
            sources.append(source)
        
        context["sources"] = sources
        self.status = "completed"
        
        return context


class WorkflowOrchestrator:
    """Lightweight orchestrator for running agent workflows."""
    
    def __init__(self, pinecone_client, index_name: str):
        self.pc = pinecone_client
        self.index_name = index_name
    
    def create_workflow(self, workflow_type: str) -> List[BaseAgent]:
        """Create appropriate agent chain based on workflow type."""
        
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
        elif workflow_type == "mda_analysis":
            return [
                DataRetrievalAgent(self.pc, self.index_name),
                AnalysisAgent(),
                SynthesisAgent(),
                CitationAgent()
            ]
        elif workflow_type == "research_synthesis":
            return [
                DataRetrievalAgent(self.pc, self.index_name),
                AnalysisAgent(),
                SynthesisAgent(),
                CitationAgent()
            ]
        else:
            # Default workflow
            return [
                DataRetrievalAgent(self.pc, self.index_name),
                SynthesisAgent(),
                CitationAgent()
            ]
    
    def run_workflow(self, workflow_type: str, context: Dict[str, Any]) -> Dict[str, Any]:
        """Execute workflow by running agents sequentially."""
        agents = self.create_workflow(workflow_type)
        
        # Track agent execution
        context["agent_execution"] = []
        
        for agent in agents:
            # Record agent start
            context["agent_execution"].append({
                "agent": agent.name,
                "status": "running"
            })
            
            # Execute agent
            context = agent.execute(context)
            
            # Update agent status
            context["agent_execution"][-1]["status"] = agent.status
            
            # Check for errors
            if context.get("error"):
                context["agent_execution"][-1]["error"] = context["error"]
                # Stop workflow on critical errors
                if agent.status == "failed":
                    break
            
            # Validate output if agent requires it
            if hasattr(agent, 'validate_output') and not agent.validate_output(context):
                context["warning"] = f"{agent.name} validation failed"
        
        return context
