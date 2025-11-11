"""
Preprocessing utilities for SEC filings and research documents before chunking.
"""
import re
from typing import List

def preprocess_document(text: str) -> str:
    """
    Comprehensive preprocessing of document text for high-quality embeddings:
    - Remove ALL HTML/XML tags and attributes
    - Remove XBRL and technical metadata
    - Remove boilerplate (headers, footers, page numbers, disclaimers)
    - Remove navigation elements (Table of Contents, hyperlinks)
    - Normalize whitespace and special characters
    - Filter out non-informative content
    - Standardize encoding
    
    Args:
        text: Raw document text (may contain HTML/XML)
        
    Returns:
        Clean, readable text suitable for semantic search
    """
    # 1. Remove any remaining HTML/XML tags (backup cleaning)
    text = re.sub(r'<[^>]+>', ' ', text)
    
    # 2. Remove XML/XBRL namespaces and attributes
    text = re.sub(r'xmlns[:\w]*="[^"]*"', '', text)
    text = re.sub(r'xsi:\w+="[^"]*"', '', text)
    text = re.sub(r'\b(dei|us-gaap|country|currency|iso4217)_[\w]+', ' ', text)
    
    # 3. Remove URLs and email addresses
    text = re.sub(r'https?://[^\s]+', ' ', text)
    text = re.sub(r'www\.[^\s]+', ' ', text)
    text = re.sub(r'\b[\w\.-]+@[\w\.-]+\.\w+\b', ' ', text)
    
    # 4. Remove technical references and document structure markers
    text = re.sub(r'(?i)(Namespace Prefix|Data Type|Balance Type|Period Type|Reference \d+)[:=][^\n]*', '', text)
    text = re.sub(r'(?i)(Publisher|Accounting Standards|Codification|SubTopic)[:=][^\n]*', '', text)
    text = re.sub(r'(?i)(toggleNext|javascript|void|function|onclick)[^\n]*', '', text)
    
    # 5. Remove page numbers, headers, and footers
    text = re.sub(r'\n\s*Page \d+\s*\n', '\n', text)
    text = re.sub(r'\n\s*\d+\s*\n', '\n', text)  # Stand-alone page numbers
    text = re.sub(r'\n\s*Confidential\s*\n', '\n', text)
    text = re.sub(r'\n\s*Table \d+[^\n]*\n', '\n', text)  # Table captions
    text = re.sub(r'\n\s*Figure \d+[^\n]*\n', '\n', text)  # Figure captions
    
    # 6. Remove legal disclaimers and boilerplate
    text = re.sub(r'(?i)This report is.*?\.', '', text)
    text = re.sub(r'(?i)Forward[- ]looking statements.*?\.', '', text)
    text = re.sub(r'(?i)See accompanying notes.*?\.', '', text)
    
    # 7. Remove Table of Contents and Index sections
    text = re.sub(r'(?i)Table of Contents.*?(?=\n[A-Z][A-Z\s]+\n|\Z)', '', text, flags=re.DOTALL)
    text = re.sub(r'(?i)Index to.*?(?=\n[A-Z][A-Z\s]+\n|\Z)', '', text, flags=re.DOTALL)
    
    # 8. Remove excessive punctuation and special characters
    text = re.sub(r'[_]{3,}', ' ', text)  # Underscores
    text = re.sub(r'[-]{3,}', ' ', text)  # Dashes
    text = re.sub(r'[*]{3,}', ' ', text)  # Asterisks
    text = re.sub(r'[=]{3,}', ' ', text)  # Equals signs
    text = re.sub(r'[.]{4,}', '...', text)  # Multiple dots
    
    # 9. Remove Base64 and encoded data blocks
    text = re.sub(r'\b[A-Za-z0-9+/]{50,}={0,2}\b', ' ', text)
    
    # 10. Normalize whitespace
    text = re.sub(r'[ \t]+', ' ', text)  # Multiple spaces/tabs to single space
    text = re.sub(r'\n[ \t]+', '\n', text)  # Leading whitespace on lines
    text = re.sub(r'[ \t]+\n', '\n', text)  # Trailing whitespace on lines
    text = re.sub(r'\n{3,}', '\n\n', text)  # Multiple blank lines to double newline
    
    # 11. Remove lines that are likely garbage (but be less aggressive)
    lines = text.split('\n')
    clean_lines = []
    for line in lines:
        line = line.strip()
        
        # Skip empty or very short lines
        if not line or len(line) < 10:  # Reduced from 15
            continue
        
        # Count alphabetic characters
        alpha_count = sum(1 for c in line if c.isalpha())
        total_count = len(line)
        
        # Skip lines with < 30% alphabetic characters (reduced from 40% to allow more financial data)
        if total_count > 0 and (alpha_count / total_count) < 0.30:
            continue
        
        # Count actual words (3+ letters)
        words = re.findall(r'\b[a-zA-Z]{3,}\b', line)
        
        # Keep lines with at least 2 real words (reduced from 3 for headers)
        if len(words) >= 2:
            clean_lines.append(line)
    
    text = '\n'.join(clean_lines)
    
    # 12. Standardize encoding
    text = text.encode('utf-8', errors='ignore').decode('utf-8')
    
    # 13. Final cleanup
    text = text.strip()
    
    # Log preprocessing stats
    word_count = len(text.split())
    print(f"[Preprocessing] Output: {len(text)} chars, ~{word_count} words")
    
    return text

def extract_sections(text: str, section_names: List[str]) -> dict:
    """
    Extract and tag key sections from document using regex/keywords.
    Returns a dict of section_name: section_text.
    """
    sections = {}
    for name in section_names:
        # Simple section extraction by header
        pattern = rf'{name}[\s\S]*?(?=^[A-Z][a-zA-Z ]+:|\Z)'  # Next all-caps header or end
        match = re.search(pattern, text, flags=re.MULTILINE)
        if match:
            sections[name] = match.group(0).strip()
    return sections
