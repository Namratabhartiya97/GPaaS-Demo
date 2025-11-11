"""
RAGAS-based evaluation metrics for RAG system quality assessment.
RAGAS provides accurate, research-backed metrics that are properly bounded [0,1].
"""
import os
from typing import Dict, Any, List, Optional
from datasets import Dataset
from ragas import evaluate
from ragas.metrics import (
    faithfulness,
    answer_relevancy,
    context_precision,
    context_recall,
    context_relevancy,
    answer_correctness,
    answer_similarity
)


def calculate_ragas_metrics(
    question: str,
    answer: str,
    contexts: List[str],
    ground_truth: Optional[str] = None
) -> Dict[str, Any]:
    """
    Calculate RAGAS evaluation metrics for RAG system quality.
    
    RAGAS metrics (all bounded 0-1):
    - faithfulness: Measures factual consistency of answer with contexts
    - answer_relevancy: Measures how relevant answer is to question
    - context_precision: Measures if relevant contexts are ranked higher
    - context_recall: Measures if all relevant info from contexts is in answer
    - context_relevancy: Measures relevance of retrieved contexts to question
    
    Args:
        question: User query
        answer: Generated answer from RAG system
        contexts: List of retrieved context strings
        ground_truth: Optional reference answer for additional metrics
        
    Returns:
        Dict with RAGAS metrics and metadata
    """
    try:
        # Prepare dataset in RAGAS format
        data = {
            "question": [question],
            "answer": [answer],
            "contexts": [contexts],  # List of lists
        }
        
        # Add ground truth if available
        if ground_truth:
            data["ground_truth"] = [ground_truth]
        
        dataset = Dataset.from_dict(data)
        
        # Select metrics based on available data
        metrics_to_evaluate = [
            faithfulness,          # How factually consistent is answer with contexts?
            answer_relevancy,      # How relevant is answer to question?
            context_precision,     # Are relevant contexts ranked higher?
            context_relevancy,     # How relevant are contexts to question?
        ]
        
        # Add metrics that require ground truth
        if ground_truth:
            metrics_to_evaluate.extend([
                context_recall,        # Is all relevant info from contexts in answer?
                answer_correctness,    # How correct is answer vs ground truth?
                answer_similarity,     # Semantic similarity to ground truth
            ])
        
        # Run RAGAS evaluation
        results = evaluate(dataset, metrics=metrics_to_evaluate)
        
        # Extract scores (all 0-1 range)
        metrics = {
            "faithfulness": float(results["faithfulness"]) if "faithfulness" in results else None,
            "answer_relevancy": float(results["answer_relevancy"]) if "answer_relevancy" in results else None,
            "context_precision": float(results["context_precision"]) if "context_precision" in results else None,
            "context_relevancy": float(results["context_relevancy"]) if "context_relevancy" in results else None,
        }
        
        # Add ground-truth-dependent metrics if available
        if ground_truth:
            metrics.update({
                "context_recall": float(results["context_recall"]) if "context_recall" in results else None,
                "answer_correctness": float(results["answer_correctness"]) if "answer_correctness" in results else None,
                "answer_similarity": float(results["answer_similarity"]) if "answer_similarity" in results else None,
            })
        
        # Calculate overall RAG quality score (average of available metrics)
        available_scores = [v for v in metrics.values() if v is not None]
        overall_score = sum(available_scores) / len(available_scores) if available_scores else 0.0
        
        return {
            "ragas_metrics": metrics,
            "overall_rag_quality": round(overall_score, 3),
            "num_contexts": len(contexts),
            "has_ground_truth": ground_truth is not None,
            "framework": "RAGAS v0.1+",
            "all_metrics_valid": all(0.0 <= v <= 1.0 for v in metrics.values() if v is not None)
        }
        
    except Exception as e:
        print(f"[RAGAS] Error calculating metrics: {e}")
        import traceback
        traceback.print_exc()
        return {
            "error": str(e),
            "ragas_metrics": {},
            "overall_rag_quality": 0.0,
            "num_contexts": len(contexts),
            "has_ground_truth": False
        }


def calculate_ragas_metrics_batch(
    questions: List[str],
    answers: List[str],
    contexts_list: List[List[str]],
    ground_truths: Optional[List[str]] = None
) -> Dict[str, Any]:
    """
    Calculate RAGAS metrics for multiple question-answer pairs (batch processing).
    
    Args:
        questions: List of queries
        answers: List of generated answers
        contexts_list: List of context lists (one per question)
        ground_truths: Optional list of reference answers
        
    Returns:
        Dict with aggregated RAGAS metrics
    """
    try:
        # Prepare dataset
        data = {
            "question": questions,
            "answer": answers,
            "contexts": contexts_list,
        }
        
        if ground_truths:
            data["ground_truth"] = ground_truths
        
        dataset = Dataset.from_dict(data)
        
        # Select metrics
        metrics_to_evaluate = [
            faithfulness,
            answer_relevancy,
            context_precision,
            context_relevancy,
        ]
        
        if ground_truths:
            metrics_to_evaluate.extend([
                context_recall,
                answer_correctness,
                answer_similarity,
            ])
        
        # Run evaluation
        results = evaluate(dataset, metrics=metrics_to_evaluate)
        
        # Extract and aggregate
        metrics = {}
        for metric_name in results.keys():
            if metric_name != "question":  # Skip metadata columns
                metrics[metric_name] = float(results[metric_name])
        
        return {
            "ragas_metrics": metrics,
            "batch_size": len(questions),
            "framework": "RAGAS v0.1+",
        }
        
    except Exception as e:
        print(f"[RAGAS] Batch evaluation error: {e}")
        import traceback
        traceback.print_exc()
        return {
            "error": str(e),
            "ragas_metrics": {},
            "batch_size": len(questions)
        }


def format_ragas_metrics_for_display(metrics_result: Dict[str, Any]) -> Dict[str, Any]:
    """
    Format RAGAS metrics for frontend display with human-readable labels.
    
    Args:
        metrics_result: Output from calculate_ragas_metrics()
        
    Returns:
        Dict formatted for UI display
    """
    ragas = metrics_result.get("ragas_metrics", {})
    
    return {
        "evaluation_framework": "RAGAS",
        "overall_quality": metrics_result.get("overall_rag_quality", 0.0),
        "metrics": {
            "faithfulness": {
                "score": ragas.get("faithfulness"),
                "label": "Faithfulness",
                "description": "Factual consistency with retrieved contexts",
                "range": "[0, 1]"
            },
            "answer_relevancy": {
                "score": ragas.get("answer_relevancy"),
                "label": "Answer Relevancy",
                "description": "How well answer addresses the question",
                "range": "[0, 1]"
            },
            "context_precision": {
                "score": ragas.get("context_precision"),
                "label": "Context Precision",
                "description": "Quality of context ranking",
                "range": "[0, 1]"
            },
            "context_relevancy": {
                "score": ragas.get("context_relevancy"),
                "label": "Context Relevancy",
                "description": "Relevance of retrieved contexts",
                "range": "[0, 1]"
            },
            "context_recall": {
                "score": ragas.get("context_recall"),
                "label": "Context Recall",
                "description": "Coverage of relevant information",
                "range": "[0, 1]"
            } if ragas.get("context_recall") else None,
        },
        "metadata": {
            "num_contexts": metrics_result.get("num_contexts", 0),
            "has_ground_truth": metrics_result.get("has_ground_truth", False),
            "all_valid": metrics_result.get("all_metrics_valid", True)
        }
    }


# Backwards compatibility - simple retrieval quality metrics
def calculate_retrieval_quality(contexts: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Calculate simple retrieval quality metrics (non-RAGAS).
    Used for quick context quality assessment.
    
    Args:
        contexts: List of retrieved context dicts with 'score' and 'metadata'
        
    Returns:
        Dict with basic quality metrics
    """
    if not contexts:
        return {
            "total_retrieved": 0,
            "avg_relevance_score": 0.0,
            "unique_documents": 0,
            "diversity": 0.0,
            "score_distribution": {}
        }
    
    # Extract scores (ensure 0-1 range)
    scores = []
    for ctx in contexts:
        score = ctx.get("score", 0.0)
        # Normalize to [0, 1] range
        normalized_score = max(0.0, min(1.0, score))
        scores.append(normalized_score)
    
    # Calculate avg
    avg_score = sum(scores) / len(scores) if scores else 0.0
    
    # Count unique documents
    unique_docs = len(set(ctx.get("document_id", ctx.get("id", "")) for ctx in contexts))
    
    # Calculate diversity (unique docs / total)
    diversity = unique_docs / len(contexts) if contexts else 0.0
    
    # Score distribution
    high_count = sum(1 for s in scores if s >= 0.80)
    med_count = sum(1 for s in scores if 0.60 <= s < 0.80)
    low_count = sum(1 for s in scores if s < 0.60)
    
    return {
        "total_retrieved": len(contexts),
        "avg_relevance_score": round(avg_score, 3),
        "unique_documents": unique_docs,
        "diversity": round(diversity, 3),
        "score_distribution": {
            "high_confidence": {"count": high_count, "threshold": "≥0.80"},
            "medium_confidence": {"count": med_count, "threshold": "0.60-0.79"},
            "low_confidence": {"count": low_count, "threshold": "<0.60"}
        }
    }
