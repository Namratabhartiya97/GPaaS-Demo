"""
Evaluation metrics for RAG retrieval quality and relevance assessment.

This module provides functions to calculate standard information retrieval metrics
for evaluating the quality of document retrieval in the RAG pipeline.
"""

from typing import List, Dict, Any, Set
import math
from collections import Counter


def calculate_precision_at_k(retrieved_doc_ids: List[str], relevant_doc_ids: Set[str], k: int) -> float:
    """
    Calculate Precision@k - the proportion of retrieved documents that are relevant.
    
    Args:
        retrieved_doc_ids: List of retrieved document IDs (ordered by relevance)
        relevant_doc_ids: Set of known relevant document IDs
        k: Number of top documents to consider
        
    Returns:
        Precision@k score (0.0 to 1.0)
    """
    if k <= 0 or not retrieved_doc_ids:
        return 0.0
    
    top_k = retrieved_doc_ids[:k]
    relevant_in_top_k = sum(1 for doc_id in top_k if doc_id in relevant_doc_ids)
    
    return relevant_in_top_k / k


def calculate_recall_at_k(retrieved_doc_ids: List[str], relevant_doc_ids: Set[str], k: int) -> float:
    """
    Calculate Recall@k - the proportion of relevant documents that were retrieved.
    
    Args:
        retrieved_doc_ids: List of retrieved document IDs (ordered by relevance)
        relevant_doc_ids: Set of known relevant document IDs
        k: Number of top documents to consider
        
    Returns:
        Recall@k score (0.0 to 1.0)
    """
    if not relevant_doc_ids or k <= 0 or not retrieved_doc_ids:
        return 0.0
    
    top_k = retrieved_doc_ids[:k]
    relevant_in_top_k = sum(1 for doc_id in top_k if doc_id in relevant_doc_ids)
    
    return relevant_in_top_k / len(relevant_doc_ids)


def calculate_mrr(retrieved_doc_ids: List[str], relevant_doc_ids: Set[str]) -> float:
    """
    Calculate Mean Reciprocal Rank (MRR) - inverse of rank of first relevant document.
    
    Args:
        retrieved_doc_ids: List of retrieved document IDs (ordered by relevance)
        relevant_doc_ids: Set of known relevant document IDs
        
    Returns:
        MRR score (0.0 to 1.0)
    """
    if not retrieved_doc_ids or not relevant_doc_ids:
        return 0.0
    
    for rank, doc_id in enumerate(retrieved_doc_ids, start=1):
        if doc_id in relevant_doc_ids:
            return 1.0 / rank
    
    return 0.0


def calculate_ndcg(retrieved_doc_ids: List[str], relevance_scores: Dict[str, float], k: int) -> float:
    """
    Calculate Normalized Discounted Cumulative Gain (NDCG@k).
    
    Args:
        retrieved_doc_ids: List of retrieved document IDs (ordered by relevance)
        relevance_scores: Dictionary mapping document IDs to relevance scores (0.0 to 1.0)
        k: Number of top documents to consider
        
    Returns:
        NDCG@k score (0.0 to 1.0)
    """
    if k <= 0 or not retrieved_doc_ids or not relevance_scores:
        return 0.0
    
    def dcg(doc_ids: List[str], scores: Dict[str, float], k: int) -> float:
        """Calculate Discounted Cumulative Gain."""
        dcg_sum = 0.0
        for rank, doc_id in enumerate(doc_ids[:k], start=1):
            relevance = scores.get(doc_id, 0.0)
            # DCG formula: sum(rel_i / log2(i+1))
            dcg_sum += relevance / math.log2(rank + 1)
        return dcg_sum
    
    # Calculate DCG for retrieved documents
    dcg_score = dcg(retrieved_doc_ids, relevance_scores, k)
    
    # Calculate IDCG (ideal DCG) - sort by relevance scores
    sorted_doc_ids = sorted(relevance_scores.keys(), 
                           key=lambda x: relevance_scores[x], 
                           reverse=True)
    idcg_score = dcg(sorted_doc_ids, relevance_scores, k)
    
    # Normalize
    if idcg_score == 0.0:
        return 0.0
    
    return dcg_score / idcg_score


def calculate_diversity_score(retrieved_chunks: List[Dict[str, Any]]) -> float:
    """
    Calculate diversity score to measure variety in retrieved documents.
    Higher scores indicate more diverse results (less redundancy).
    
    Args:
        retrieved_chunks: List of retrieved chunk dictionaries with 'metadata' field
        
    Returns:
        Diversity score (0.0 to 1.0) based on unique sources and companies
    """
    if not retrieved_chunks:
        return 0.0
    
    # Extract unique sources and companies
    sources = set()
    companies = set()
    filing_types = set()
    
    for chunk in retrieved_chunks:
        metadata = chunk.get('metadata', {})
        if 'source' in metadata:
            sources.add(metadata['source'])
        if 'company' in metadata:
            companies.add(metadata['company'])
        if 'filing_type' in metadata:
            filing_types.add(metadata['filing_type'])
    
    # Calculate diversity metrics
    num_chunks = len(retrieved_chunks)
    source_diversity = len(sources) / num_chunks  # Proportion of unique sources
    company_diversity = len(companies) / min(num_chunks, 5)  # Up to 5 companies max
    filing_diversity = len(filing_types) / min(num_chunks, 3)  # Up to 3 filing types
    
    # Weighted average (sources are most important for avoiding redundancy)
    diversity = (0.5 * source_diversity + 0.3 * company_diversity + 0.2 * filing_diversity)
    
    return min(1.0, diversity)  # Cap at 1.0


def calculate_bm25_score(query_terms: List[str], document_text: str, 
                        corpus_stats: Dict[str, Any]) -> float:
    """
    Calculate BM25 score for a single document given query terms.
    
    BM25 is a ranking function used in information retrieval based on term frequency
    and inverse document frequency.
    
    Args:
        query_terms: List of query terms (tokenized, lowercased)
        document_text: Document text to score
        corpus_stats: Dictionary with corpus statistics:
            - avg_doc_length: Average document length in corpus
            - doc_frequencies: Dict mapping terms to document frequencies
            - num_docs: Total number of documents in corpus
        
    Returns:
        BM25 score (higher is more relevant)
    """
    # BM25 parameters
    k1 = 1.5  # Term frequency saturation parameter
    b = 0.75  # Length normalization parameter
    
    # Tokenize document (simple whitespace + lowercase)
    doc_terms = document_text.lower().split()
    doc_length = len(doc_terms)
    
    # Get corpus statistics
    avg_doc_length = corpus_stats.get('avg_doc_length', 100)
    doc_frequencies = corpus_stats.get('doc_frequencies', {})
    num_docs = corpus_stats.get('num_docs', 1000)
    
    # Calculate term frequencies in document
    term_freqs = Counter(doc_terms)
    
    # Calculate BM25 score
    score = 0.0
    for term in query_terms:
        term_lower = term.lower()
        
        # Term frequency in document
        tf = term_freqs.get(term_lower, 0)
        if tf == 0:
            continue
        
        # Inverse document frequency
        df = doc_frequencies.get(term_lower, 1)
        idf = math.log((num_docs - df + 0.5) / (df + 0.5) + 1.0)
        
        # Length normalization
        length_norm = k1 * ((1 - b) + b * (doc_length / avg_doc_length))
        
        # BM25 formula
        term_score = idf * (tf * (k1 + 1)) / (tf + length_norm)
        score += term_score
    
    return score


def calculate_retrieval_metrics(
    query: str,
    retrieved_chunks: List[Dict[str, Any]],
    k: int = 5,
    corpus_stats: Dict[str, Any] = None
) -> Dict[str, Any]:
    """
    Calculate comprehensive retrieval metrics for a RAG query.
    
    This is a convenience function that calculates multiple metrics at once.
    For production use, relevant_doc_ids would come from labeled data or user feedback.
    
    Args:
        query: Original query string
        retrieved_chunks: List of retrieved chunks with 'id', 'score', 'text', 'metadata'
        k: Number of top documents to consider for metrics
        corpus_stats: Optional corpus statistics for BM25 calculation
        
    Returns:
        Dictionary of metric scores
    """
    if not retrieved_chunks:
        return {
            'precision_at_k': 0.0,
            'recall_at_k': 0.0,
            'mrr': 0.0,
            'ndcg_at_k': 0.0,
            'diversity_score': 0.0,
            'num_retrieved': 0
        }
    
    # Extract document IDs
    retrieved_doc_ids = [chunk.get('id', chunk.get('document_id', f'doc_{i}')) for i, chunk in enumerate(retrieved_chunks)]
    
    # For demonstration, create synthetic relevance scores from cosine similarity scores
    # In production, these would come from human annotations or feedback
    relevance_scores = {}
    for i, chunk in enumerate(retrieved_chunks):
        # Get document ID from chunk, with fallback to enumeration
        doc_id = chunk.get('id', chunk.get('document_id', f'doc_{i}'))
        # Use cosine similarity score as proxy for relevance
        # IMPORTANT: Normalize scores to 0-1 range for NDCG calculation
        score = chunk.get('score', 0.5)
        # Clip score to valid range [0, 1] as cosine similarity should be in this range
        # but sometimes implementations return slightly different values
        normalized_score = max(0.0, min(1.0, score))
        relevance_scores[doc_id] = normalized_score
    
    # Consider documents with score > 0.7 as "relevant" for precision/recall
    relevant_doc_ids = {doc_id for doc_id, score in relevance_scores.items() if score > 0.7}
    
    # Calculate metrics
    metrics = {
        'precision_at_k': calculate_precision_at_k(retrieved_doc_ids, relevant_doc_ids, k),
        'recall_at_k': calculate_recall_at_k(retrieved_doc_ids, relevant_doc_ids, k),
        'mrr': calculate_mrr(retrieved_doc_ids, relevant_doc_ids),
        'ndcg_at_k': calculate_ndcg(retrieved_doc_ids, relevance_scores, k),
        'diversity_score': calculate_diversity_score(retrieved_chunks),
        'num_retrieved': len(retrieved_chunks),
        'num_relevant': len(relevant_doc_ids)
    }
    
    # Add BM25 scores if corpus stats are provided
    if corpus_stats:
        query_terms = query.lower().split()
        bm25_scores = []
        for chunk in retrieved_chunks[:k]:
            text = chunk.get('text', chunk.get('content', ''))
            bm25_score = calculate_bm25_score(query_terms, text, corpus_stats)
            bm25_scores.append(bm25_score)
        
        if bm25_scores:
            metrics['avg_bm25_score'] = sum(bm25_scores) / len(bm25_scores)
            metrics['max_bm25_score'] = max(bm25_scores)
    
    return metrics
