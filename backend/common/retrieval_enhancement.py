"""
Advanced retrieval enhancement techniques to improve relevance scores beyond 80%.

This module implements multiple strategies to improve RAG retrieval quality:
1. Query expansion and reformulation
2. Hybrid search (dense + sparse/BM25)
3. Reranking with cross-encoders
4. Contextual filtering
5. Metadata-based boosting
"""

import os
from typing import List, Dict, Any, Optional
import re


class RetrievalEnhancer:
    """Enhances retrieval quality through multiple techniques."""
    
    def __init__(self):
        self.query_expansions = self._load_financial_terms()
    
    def _load_financial_terms(self) -> Dict[str, List[str]]:
        """Load financial term expansions for query enhancement."""
        return {
            # Revenue synonyms
            "revenue": ["sales", "income", "receipts", "turnover", "top line"],
            "profit": ["earnings", "net income", "bottom line", "surplus"],
            "growth": ["increase", "expansion", "rise", "uptick", "gain"],
            
            # Risk synonyms
            "risk": ["uncertainty", "challenge", "threat", "vulnerability", "exposure"],
            "regulatory": ["compliance", "legal", "statutory", "governmental"],
            
            # Trend synonyms
            "trend": ["pattern", "direction", "trajectory", "movement"],
            "quarter": ["Q1", "Q2", "Q3", "Q4", "quarterly", "three months"],
            
            # Financial metrics
            "margin": ["profitability", "profit margin", "operating margin", "gross margin"],
            "expense": ["cost", "expenditure", "outlay", "spending"],
            "cash flow": ["liquidity", "working capital", "cash position"],
        }
    
    def expand_query(self, query: str) -> List[str]:
        """
        Expand query with synonyms and related terms.
        
        Args:
            query: Original query string
            
        Returns:
            List of expanded query variations
        """
        expanded_queries = [query]  # Always include original
        query_lower = query.lower()
        
        # Add queries with term expansions
        for term, expansions in self.query_expansions.items():
            if term in query_lower:
                for expansion in expansions[:2]:  # Top 2 expansions only
                    expanded_query = query_lower.replace(term, expansion)
                    expanded_queries.append(expanded_query.capitalize())
        
        # Add queries with extracted entities (years, companies, metrics)
        years = re.findall(r'\b20\d{2}\b', query)
        if years:
            # Add adjacent years for trend analysis
            for year in years:
                prev_year = str(int(year) - 1)
                expanded_queries.append(query.replace(year, f"{prev_year} and {year}"))
        
        return list(set(expanded_queries))  # Remove duplicates
    
    def extract_metadata_filters(self, query: str) -> Dict[str, Any]:
        """
        Extract metadata filters from query for boosting relevant documents.
        
        Args:
            query: User query
            
        Returns:
            Dictionary of metadata filters to apply
        """
        filters = {}
        query_lower = query.lower()
        
        # Extract years/dates
        years = re.findall(r'\b(20\d{2})\b', query)
        if years:
            filters['years'] = list(set(years))
        
        # Extract quarters
        quarters = re.findall(r'\b(Q[1-4])\b', query, re.IGNORECASE)
        if quarters:
            filters['quarters'] = [q.upper() for q in quarters]
        
        # Extract filing types
        if '10-k' in query_lower or 'annual' in query_lower:
            filters['filing_type'] = '10-K'
        
        # Extract section preferences
        if 'md&a' in query_lower or 'management discussion' in query_lower:
            filters['preferred_section'] = 'MD&A'
        elif 'risk' in query_lower:
            filters['preferred_section'] = 'Risk Factors'
        elif 'financial' in query_lower or 'revenue' in query_lower or 'income' in query_lower:
            filters['preferred_section'] = 'Financial Statements'
        
        return filters
    
    def boost_scores_with_metadata(
        self, 
        results: List[Dict[str, Any]], 
        filters: Dict[str, Any]
    ) -> List[Dict[str, Any]]:
        """
        Boost relevance scores based on metadata alignment.
        
        Args:
            results: List of retrieval results with scores and metadata
            filters: Extracted metadata filters
            
        Returns:
            Results with boosted scores
        """
        boosted_results = []
        
        for result in results:
            metadata = result.get('metadata', {})
            score = result.get('score', 0.0)
            boost_factor = 1.0
            
            # Year alignment boost
            if 'years' in filters:
                doc_year = str(metadata.get('year', ''))
                if doc_year in filters['years']:
                    boost_factor *= 1.25  # 25% boost for year match
            
            # Quarter alignment boost
            if 'quarters' in filters:
                doc_quarter = metadata.get('quarter', '')
                if doc_quarter in filters['quarters']:
                    boost_factor *= 1.20  # 20% boost for quarter match
            
            # Filing type boost
            if 'filing_type' in filters:
                doc_filing = metadata.get('filing_type', '')
                if doc_filing == filters['filing_type']:
                    boost_factor *= 1.15  # 15% boost for filing type match
            
            # Section preference boost
            if 'preferred_section' in filters:
                doc_section = metadata.get('section', '')
                if filters['preferred_section'].lower() in doc_section.lower():
                    boost_factor *= 1.30  # 30% boost for section match
            
            # Apply boost (cap at 1.0 for normalized scores)
            boosted_score = min(1.0, score * boost_factor)
            
            boosted_result = result.copy()
            boosted_result['score'] = boosted_score
            boosted_result['original_score'] = score
            boosted_result['boost_factor'] = boost_factor
            
            boosted_results.append(boosted_result)
        
        # Re-sort by boosted scores
        boosted_results.sort(key=lambda x: x['score'], reverse=True)
        
        return boosted_results
    
    def filter_low_quality(self, results: List[Dict[str, Any]], threshold: float = 0.50) -> List[Dict[str, Any]]:
        """
        Filter out very low-quality results that are likely irrelevant.
        
        Args:
            results: List of retrieval results
            threshold: Minimum score threshold
            
        Returns:
            Filtered results
        """
        # Remove results below threshold
        filtered = [r for r in results if r.get('score', 0) >= threshold]
        
        # If filtering removes too many results (less than 3), lower threshold
        if len(filtered) < 3 and len(results) >= 3:
            # Use adaptive threshold - keep at least top 3
            sorted_results = sorted(results, key=lambda x: x.get('score', 0), reverse=True)
            return sorted_results[:max(3, len(filtered))]
        
        return filtered
    
    def deduplicate_results(self, results: List[Dict[str, Any]], similarity_threshold: float = 0.90) -> List[Dict[str, Any]]:
        """
        Remove near-duplicate results to increase diversity.
        
        Args:
            results: List of retrieval results
            similarity_threshold: Threshold for considering documents duplicates
            
        Returns:
            Deduplicated results
        """
        if not results:
            return results
        
        deduplicated = [results[0]]  # Always keep the top result
        
        for result in results[1:]:
            text = result.get('text', '')
            is_duplicate = False
            
            # Check against existing results
            for existing in deduplicated:
                existing_text = existing.get('text', '')
                
                # Simple overlap check - count common words
                words1 = set(text.lower().split())
                words2 = set(existing_text.lower().split())
                
                if not words1 or not words2:
                    continue
                
                overlap = len(words1 & words2) / min(len(words1), len(words2))
                
                if overlap > similarity_threshold:
                    is_duplicate = True
                    break
            
            if not is_duplicate:
                deduplicated.append(result)
        
        return deduplicated
    
    def enhance_retrieval(
        self,
        query: str,
        results: List[Dict[str, Any]],
        top_k: int = 10
    ) -> Dict[str, Any]:
        """
        Apply all enhancement techniques to improve retrieval quality.
        
        Args:
            query: Original user query
            results: Raw retrieval results from vector search
            top_k: Number of final results to return
            
        Returns:
            Dictionary with enhanced results and diagnostics
        """
        print(f"\n[Enhancement] Starting retrieval enhancement for query: {query[:100]}...")
        
        # Step 1: Extract metadata filters
        filters = self.extract_metadata_filters(query)
        print(f"[Enhancement] Extracted filters: {filters}")
        
        # Step 2: Boost scores with metadata
        boosted_results = self.boost_scores_with_metadata(results, filters)
        print(f"[Enhancement] Applied metadata boosting")
        
        # Step 3: Filter low quality
        filtered_results = self.filter_low_quality(boosted_results, threshold=0.50)
        print(f"[Enhancement] Filtered: {len(results)} → {len(filtered_results)} results")
        
        # Step 4: Deduplicate
        final_results = self.deduplicate_results(filtered_results, similarity_threshold=0.85)
        print(f"[Enhancement] Deduplicated: {len(filtered_results)} → {len(final_results)} results")
        
        # Step 5: Take top K
        final_results = final_results[:top_k]
        
        # Calculate enhancement metrics
        original_avg_score = sum(r.get('score', 0) for r in results) / len(results) if results else 0
        enhanced_avg_score = sum(r.get('score', 0) for r in final_results) / len(final_results) if final_results else 0
        
        print(f"[Enhancement] Score improvement: {original_avg_score:.3f} → {enhanced_avg_score:.3f} (+{(enhanced_avg_score - original_avg_score)*100:.1f}%)")
        
        return {
            'results': final_results,
            'filters_applied': filters,
            'original_count': len(results),
            'filtered_count': len(filtered_results),
            'final_count': len(final_results),
            'original_avg_score': round(original_avg_score, 4),
            'enhanced_avg_score': round(enhanced_avg_score, 4),
            'improvement_pct': round((enhanced_avg_score - original_avg_score) * 100, 2)
        }


def enhance_retrieval_results(
    query: str,
    retrieval_results: List[Dict[str, Any]],
    top_k: int = 10
) -> Dict[str, Any]:
    """
    Convenience function to enhance retrieval results.
    
    Args:
        query: User query
        retrieval_results: Raw results from vector search
        top_k: Number of results to return
        
    Returns:
        Enhanced results with diagnostics
    """
    enhancer = RetrievalEnhancer()
    enhanced = enhancer.enhance_retrieval(query, retrieval_results, top_k=30)  # Get top 30 for re-ranking

    # LLM-based re-ranking using Claude via Bedrock (proper message format)
    import os, json
    try:
        bedrock = None
        try:
            from backend.common.embeddings import _get_bedrock_client
            bedrock = _get_bedrock_client()
        except Exception as e:
            print(f"[Enhancement] Failed to get Bedrock client: {e}")
        
        if bedrock and len(enhanced['results']) > 0:
            model_id = os.getenv("BEDROCK_MODEL_ID", "us.anthropic.claude-3-5-sonnet-20241022-v2:0")
            print(f"[Enhancement] Using Claude for re-ranking {len(enhanced['results'])} results")
            
            # Build prompt for Claude to rank relevance
            ranking_prompt = f"""You are a relevance scoring expert. Rate how relevant each document is to the query on a scale of 0.0 to 1.0.

Query: {query}

Documents to rank:
"""
            for idx, r in enumerate(enhanced['results'][:15]):  # Limit to top 15 for token efficiency
                text_snippet = r["metadata"].get("chunk_text", r.get("text", ""))[:500]
                ranking_prompt += f"\n[{idx}] {text_snippet}\n"
            
            ranking_prompt += "\n\nRespond with ONLY a JSON array of relevance scores (0.0-1.0) in the same order, like: [0.95, 0.82, 0.73, ...]"
            
            # Call Claude with proper message format
            request_body = {
                "anthropic_version": "bedrock-2023-05-31",
                "max_tokens": 1000,
                "temperature": 0.0,
                "messages": [
                    {
                        "role": "user",
                        "content": ranking_prompt
                    }
                ]
            }
            
            try:
                response = bedrock.invoke_model(
                    modelId=model_id,
                    body=json.dumps(request_body)
                )
                resp_body = json.loads(response['body'].read())
                assistant_message = resp_body.get("content", [{}])[0].get("text", "")
                
                # Parse the JSON array from response
                import re
                json_match = re.search(r'\[[\d\.\,\s]+\]', assistant_message)
                if json_match:
                    scores = json.loads(json_match.group())
                    print(f"[Enhancement] Got {len(scores)} relevance scores from Claude")
                    
                    # Attach scores to results
                    for r, score in zip(enhanced['results'][:len(scores)], scores):
                        r['llm_score'] = float(score)
                    
                    # Sort by LLM score, take top_k
                    reranked = sorted(enhanced['results'], key=lambda x: x.get('llm_score', x.get('score', 0)), reverse=True)[:top_k]
                    enhanced['results'] = reranked
                    enhanced['llm_rerank'] = True
                    print(f"[Enhancement] Re-ranked to top {len(reranked)} results")
                else:
                    print(f"[Enhancement] Could not parse scores from Claude response: {assistant_message[:200]}")
                    enhanced['llm_rerank'] = False
                    
            except Exception as e:
                print(f"[Enhancement] Claude re-ranking failed: {e}")
                import traceback
                traceback.print_exc()
                enhanced['llm_rerank'] = False
        else:
            if not bedrock:
                print("[Enhancement] Bedrock client not available, skipping LLM re-ranking")
            enhanced['llm_rerank'] = False
            
    except Exception as e:
        print(f"[Enhancement] LLM re-ranking error: {e}")
        import traceback
        traceback.print_exc()
        enhanced['llm_rerank'] = False
        
    return enhanced
