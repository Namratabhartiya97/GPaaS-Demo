"""
Final iteration: Use exact phrases from high-scoring matches
"""

import os
from dotenv import load_dotenv
from pinecone import Pinecone
from backend.common.embeddings import embed_texts

load_dotenv()

pc = Pinecone(api_key=os.getenv("PINECONE_API_KEY"))
index = pc.Index(os.getenv("PINECONE_INDEX", "gpaas-demo-index"))
namespace = "sec_filings_aapl"

# Use EXACT terminology from the best matches
ultra_specific_questions = [
    # Based on "outsourcing partners" phrase (scored 0.73)
    "How does Apple's manufacturing performed by outsourcing partners in China mainland and India impact the business?",
    "What are the risks of Apple's manufacturing being performed by outsourcing partners located primarily in Asia?",
    "Where are Apple's outsourcing partners located and how does this affect manufacturing?",
    
    # Based on "principal competitive factors" phrase (scored 0.68)
    "What are the principal competitive factors important to Apple including price and product and service features?",
    "What principal competitive factors does Apple face including product features and security features?",
    
    # Based on "U.S. dollar" phrase (scored 0.66-0.67)
    "How does a strengthening U.S. dollar negatively affect Apple's net sales and gross margins?",
    "What impact does currency exchange rates and strengthening U.S. dollar have on Apple's business?",
    
    # Based on "App Store" and "alternative purchasing" (scored 0.63-0.67)
    "What changes has Apple made to the App Store and iOS regarding alternative purchasing mechanisms in the EU?",
    "How is Apple complying with the DMA through changes to iOS iPadOS and the App Store?",
    
    # Product lines
    "What products does Apple offer including Mac laptops and desktops iMac Mac mini and Mac Studio?",
    "What are Apple's product lines including MacBook Air MacBook Pro iMac and Mac Studio?",
]

print(f"\n{'='*80}")
print("FINAL OPTIMIZATION: Testing ultra-specific questions")
print(f"{'='*80}\n")

best_questions = []

for q in ultra_specific_questions:
    embeddings = embed_texts([q])
    results = index.query(
        vector=embeddings[0],
        top_k=5,
        namespace=namespace,
        include_metadata=True
    )
    
    if results['matches']:
        top_score = results['matches'][0]['score']
        avg_top3 = sum(m['score'] for m in results['matches'][:3]) / 3
        avg_top5 = sum(m['score'] for m in results['matches']) / len(results['matches'])
        
        status = "🌟🌟🌟" if top_score >= 0.80 else "🌟🌟" if top_score >= 0.75 else "🌟" if top_score >= 0.70 else "⚡" if top_score >= 0.65 else "➖"
        
        best_questions.append({
            'question': q,
            'top_score': top_score,
            'avg_top3': avg_top3,
            'avg_top5': avg_top5
        })
        
        print(f"{status} [Top: {top_score:.4f} | Top3: {avg_top3:.4f} | Top5: {avg_top5:.4f}]")
        print(f"   {q}")
        if top_score >= 0.70:
            print(f"   ✓ Match: {results['matches'][0]['metadata'].get('chunk_text', '')[:150]}...")
        print()

# Sort and show best
best_questions.sort(key=lambda x: x['top_score'], reverse=True)

print(f"\n{'='*80}")
print("TOP 8 QUESTIONS FOR SAMPLE QUERIES (sorted by score)")
print(f"{'='*80}\n")

print("FINANCIAL ANALYSIS (4 questions):")
for i, q in enumerate(best_questions[:4], 1):
    print(f"{i}. [{q['top_score']:.4f}] {q['question']}")

print("\nRISK ASSESSMENT (4 questions):")
for i, q in enumerate(best_questions[4:8], 1):
    print(f"{i}. [{q['top_score']:.4f}] {q['question']}")

print(f"\n{'='*80}")
