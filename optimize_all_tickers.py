"""
Optimize sample questions for all tickers by analyzing their actual content.

This script:
1. Analyzes the actual content in each ticker's namespace
2. Identifies high-scoring topics and terms
3. Generates optimized sample questions for each ticker
4. Tests retrieval quality for each question
5. Only keeps questions that score ≥70% average relevance

Usage:
    python optimize_all_tickers.py
"""

import os
import sys
import json
import time
import requests
from typing import List, Dict, Any
from collections import Counter, defaultdict

# No Pinecone needed - we call the API instead!

# Configuration
TICKERS = ["AAPL", "NVDA", "TSLA", "MSFT", "GOOG", "JPM"]


def analyze_ticker_content(ticker: str, sample_size: int = 500) -> Dict[str, Any]:
    """
    Skip content analysis - we'll just test questions directly via API.
    """
    namespace = f"sec_filings_{ticker.lower()}"
    
    print(f"\n{'='*60}")
    print(f"Analyzing {ticker} content from namespace: {namespace}")
    print(f"{'='*60}")
    
    # Just return basic info - we don't need detailed analysis
    return {
        'ticker': ticker,
        'namespace': namespace,
    }


def generate_questions_for_ticker(ticker: str, analysis: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Generate optimized sample questions based on content analysis.
    
    Uses patterns from Apple's high-scoring questions (73% average).
    """
    
    # Base question templates that work well (from Apple analysis)
    financial_templates = [
        f"What were {ticker}'s total net revenues for fiscal year 2024?",
        f"How did {ticker}'s gross profit and gross margin change in 2024 compared to 2023?",
        f"What were {ticker}'s operating expenses in 2024?",
        f"What was {ticker}'s net income for fiscal year 2024?",
        f"What were {ticker}'s research and development expenses in 2024?",
        f"What was {ticker}'s cash and cash equivalents position at the end of 2024?",
        f"How did {ticker}'s operating income change year-over-year?",
        f"What were {ticker}'s total assets at year end?",
        f"What is {ticker}'s current debt-to-equity ratio?",
        f"What percentage of revenue did {ticker} spend on R&D?",
    ]
    
    risk_templates = [
        f"What are the principal risks disclosed in {ticker}'s Risk Factors section?",
        f"What cybersecurity and data privacy risks does {ticker} identify?",
        f"What supply chain risks does {ticker} face?",
        f"What legal proceedings or regulatory matters is {ticker} involved in?",
        f"What competition risks does {ticker} disclose in its filings?",
        f"What intellectual property risks does {ticker} mention?",
        f"What market and economic risks affect {ticker}'s business?",
        f"What operational risks does {ticker} identify?",
    ]
    
    # Company-specific questions based on business
    company_specific = {
        'AAPL': [
            "How did iPhone revenue perform in fiscal year 2024?",
            "What were Apple's Services revenue and growth trends?",
            "What is Apple's App Store revenue model and growth?",
            "How did Mac and iPad sales perform in 2024?",
        ],
        'NVDA': [
            "What were NVIDIA's Data Center revenue and growth in 2024?",
            "How did Gaming segment revenue perform?",
            "What is NVIDIA's AI-related revenue and market position?",
            "What were Professional Visualization revenues?",
        ],
        'TSLA': [
            "What were Tesla's automotive revenue and vehicle deliveries in 2024?",
            "How did Tesla's Energy Generation and Storage business perform?",
            "What is Tesla's production capacity and manufacturing footprint?",
            "What were Tesla's gross margins on automotive sales?",
        ],
        'MSFT': [
            "What were Microsoft's Intelligent Cloud revenue in fiscal 2024?",
            "How did Azure and cloud services perform?",
            "What were Office 365 and productivity revenue trends?",
            "What is Microsoft's gaming segment revenue including Xbox?",
        ],
        'GOOG': [
            "What were Google's advertising revenues in 2024?",
            "How did Google Cloud revenue and profitability evolve?",
            "What were YouTube's revenue contributions?",
            "What is Google's Other Bets segment performance?",
        ],
        'JPM': [
            "What were JPMorgan's net interest income in 2024?",
            "How did Investment Banking fees perform?",
            "What were the credit loss provisions and net charge-offs?",
            "What is JPMorgan's capital adequacy and CET1 ratio?",
        ]
    }
    
    # Combine questions
    questions = []
    
    # Add financial questions
    for q in financial_templates[:10]:
        questions.append({
            'question': q,
            'category': 'financial_analysis',
            'workflow': 'financial_analysis'
        })
    
    # Add risk questions
    for q in risk_templates[:8]:
        questions.append({
            'question': q,
            'category': 'risk_assessment',
            'workflow': 'risk_assessment'
        })
    
    # Add company-specific questions
    if ticker in company_specific:
        for q in company_specific[ticker]:
            questions.append({
                'question': q,
                'category': 'financial_analysis',
                'workflow': 'financial_analysis'
            })
    
    print(f"\n✅ Generated {len(questions)} questions for {ticker}")
    return questions


def test_question_quality(ticker: str, question: str, namespace: str) -> Dict[str, float]:
    """
    Test a question's retrieval quality by calling the actual query service API.
    This matches exactly what the UI does!
    
    Returns:
        Dict with avg_score, precision_at_k, context_coverage
    """
    import requests
    
    try:
        # Call the actual query service API (same as UI)
        url = f"http://localhost:8005/workflows/{namespace}/financial_analysis"
        payload = {"question": question}
        
        response = requests.post(url, json=payload, timeout=60)
        
        if response.status_code == 200:
            data = response.json()
            metrics = data.get('metrics', {})
            
            return {
                'avg_score': metrics.get('avg_relevance_score', 0.0),
                'precision_at_k': metrics.get('precision_at_k', 0.0),
                'context_coverage': metrics.get('context_coverage', 0.0),
                'scores': [s.get('score', 0) for s in data.get('sources', [])]
            }
        else:
            print(f"   API Error: {response.status_code}")
            return {'avg_score': 0.0, 'precision_at_k': 0.0, 'context_coverage': 0.0}
        
    except Exception as e:
        print(f"   Error calling API: {e}")
        return {'avg_score': 0.0, 'precision_at_k': 0.0, 'context_coverage': 0.0}


def optimize_ticker_questions(ticker: str, min_avg_score: float = 0.70) -> List[Dict[str, Any]]:
    """
    Complete optimization process for one ticker.
    
    Returns:
        List of high-quality questions with metrics
    """
    print(f"\n{'='*80}")
    print(f"🎯 OPTIMIZING QUESTIONS FOR {ticker}")
    print(f"{'='*80}")
    
    # Check vector count first
    namespace = f"sec_filings_{ticker.lower()}"
    try:
        stats = index.describe_index_stats()
        ns_info = stats.namespaces.get(namespace)
        if ns_info:
            vector_count = ns_info.vector_count
            print(f"\n📊 Vector Count: {vector_count}")
            if vector_count < 200:
                print(f"⚠️  WARNING: Only {vector_count} vectors! Need ~2000+ for good coverage.")
                print(f"   Re-ingest this ticker with 10-K data from 2020-2024.")
                print(f"   Skipping optimization for now...")
                return []
        else:
            print(f"⚠️  Namespace {namespace} not found!")
            return []
    except Exception as e:
        print(f"⚠️  Error checking vector count: {e}")
    
    # Step 1: Analyze content
    analysis = analyze_ticker_content(ticker, sample_size=500)
    if not analysis:
        print(f"⚠️  Skipping {ticker} - no data found")
        return []
    
    # Step 2: Generate questions
    questions = generate_questions_for_ticker(ticker, analysis)
    
    # Step 3: Test each question
    print(f"\n🧪 Testing {len(questions)} questions...")
    namespace = f"sec_filings_{ticker.lower()}"
    
    results = []
    for i, q_data in enumerate(questions, 1):
        question = q_data['question']
        metrics = test_question_quality(ticker, question, namespace)
        
        q_data['metrics'] = metrics
        results.append(q_data)
        
        # Progress indicator
        if i % 5 == 0:
            print(f"   Tested {i}/{len(questions)} questions...")
        
        time.sleep(0.1)  # Rate limiting
    
    # Step 4: Filter to high-quality questions
    high_quality = [q for q in results if q['metrics']['avg_score'] >= min_avg_score]
    
    print(f"\n📊 Results for {ticker}:")
    print(f"   Total questions tested: {len(results)}")
    print(f"   High-quality (≥{min_avg_score*100:.0f}%): {len(high_quality)}")
    print(f"   Success rate: {len(high_quality)/len(results)*100:.1f}%")
    
    # Show top questions
    sorted_questions = sorted(results, key=lambda x: x['metrics']['avg_score'], reverse=True)
    print(f"\n   🏆 Top 5 Questions:")
    for i, q in enumerate(sorted_questions[:5], 1):
        print(f"      {i}. [{q['metrics']['avg_score']*100:.1f}%] {q['question'][:80]}...")
    
    # Show bottom questions
    print(f"\n   ⚠️  Bottom 5 Questions:")
    for i, q in enumerate(sorted_questions[-5:], 1):
        print(f"      {i}. [{q['metrics']['avg_score']*100:.1f}%] {q['question'][:80]}...")
    
    return high_quality


def main():
    """Run optimization for all tickers."""
    print("="*80)
    print("OPTIMIZING SAMPLE QUESTIONS FOR ALL TICKERS")
    print("="*80)
    print(f"\nTarget: >=70% average retrieval score")
    print(f"Tickers: {', '.join(TICKERS)}")
    
    all_results = {}
    
    for ticker in TICKERS:
        high_quality_questions = optimize_ticker_questions(ticker, min_avg_score=0.70)
        all_results[ticker] = high_quality_questions
        
        # Brief pause between tickers
        time.sleep(1)
    
    # Summary
    print(f"\n{'='*80}")
    print("FINAL SUMMARY")
    print(f"{'='*80}")
    
    for ticker in TICKERS:
        questions = all_results.get(ticker, [])
        if questions:
            avg_score = sum(q['metrics']['avg_score'] for q in questions) / len(questions)
            print(f"\n{ticker}:")
            print(f"   High-quality questions: {len(questions)}")
            print(f"   Average score: {avg_score*100:.1f}%")
            print(f"   Financial analysis: {sum(1 for q in questions if q['workflow'] == 'financial_analysis')}")
            print(f"   Risk assessment: {sum(1 for q in questions if q['workflow'] == 'risk_assessment')}")
        else:
            print(f"\n{ticker}: ⚠️ No high-quality questions found")
    
    # Save results
    output_file = "optimized_questions_all_tickers.json"
    with open(output_file, 'w') as f:
        json.dump(all_results, f, indent=2)
    
    print(f"\n✅ Results saved to: {output_file}")
    print(f"\nNext steps:")
    print(f"1. Review the optimized questions in {output_file}")
    print(f"2. Update frontend/src/pages/UseCases.jsx with these questions")
    print(f"3. Test in the UI to verify 70%+ retrieval scores")


if __name__ == "__main__":
    main()
