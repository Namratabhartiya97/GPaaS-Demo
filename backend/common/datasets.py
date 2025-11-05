"""Dataset metadata used by the GPaaS demo.

This module defines the available datasets and their associated AI workflows.  Each
dataset contains metadata such as its category, vector database, embedding
dimension, Pinecone namespace and a list of workflows.  Workflows are
represented as dictionaries with an ID, a title, a description and an ordered
list of agents.  These agents form the chain of an agentic
Retrieval‑Augmented Generation (RAG) pipeline.  The front‑end uses this
metadata to build the UI and show the chain of agents when running a
workflow.
"""

from __future__ import annotations

import datetime
from typing import Any, Dict, List


def _today_str() -> str:
    """Return today's date as an ISO‑formatted string."""
    return datetime.date.today().isoformat()


def get_datasets() -> List[Dict[str, Any]]:
    """Return the list of available datasets with their metadata.

    Each dataset dictionary contains:
      - `id`: a short identifier used in URLs
      - `title`: a human‑readable name
      - `category`: grouping used on the datasets page
      - `vector_db`: the vector database name (e.g. Pinecone)
      - `namespace`: the Pinecone namespace associated with the dataset
      - `dimension`: the embedding dimension
      - `vectors`: approximate number of vectors in the namespace (stubbed)
      - `updated`: date of last update
      - `workflows`: list of workflow dictionaries with `id`, `title`,
        `description` and `agents`
    """
    return [
        {
            "id": "sec_filings_nvda",
            "title": "SEC Filings - NVIDIA Corp.",
            "company_name": "NVIDIA Corp.",
            "category": "Financial Reports",
            "vector_db": "Pinecone",
            "namespace": "sec_filings_nvda",
            "dimension": 1536,
            "vectors": 50,
            "updated": _today_str(),
            "workflows": [
                {
                    "id": "financial_analysis",
                    "title": "Financial Analysis Workflow",
                    "description": "Extract and analyze key financial metrics from 10‑K filings",
                    "agents": [
                        "Data Retrieval Agent",
                        "Financial Extraction Agent",
                        "Analysis Agent",
                        "Report Generation Agent",
                    ],
                },
                {
                    "id": "risk_assessment",
                    "title": "Risk Assessment Workflow",
                    "description": "Identify and categorize business risks from regulatory filings",
                    "agents": [
                        "Document Parser Agent",
                        "Risk Identification Agent",
                        "Classification Agent",
                        "Summary Agent",
                    ],
                },
            ],
        },
        {
            "id": "sec_filings_tsla",
            "title": "SEC Filings - Tesla Inc.",
            "company_name": "Tesla Inc.",
            "category": "Financial Reports",
            "vector_db": "Pinecone",
            "namespace": "sec_filings_tsla",
            "dimension": 1536,
            "vectors": 50,
            "updated": _today_str(),
            "workflows": [
                {
                    "id": "financial_analysis",
                    "title": "Financial Analysis Workflow",
                    "description": "Extract and analyze key financial metrics from 10‑K filings",
                    "agents": [
                        "Data Retrieval Agent",
                        "Financial Extraction Agent",
                        "Analysis Agent",
                        "Report Generation Agent",
                    ],
                },
                {
                    "id": "risk_assessment",
                    "title": "Risk Assessment Workflow",
                    "description": "Identify and categorize business risks from regulatory filings",
                    "agents": [
                        "Document Parser Agent",
                        "Risk Identification Agent",
                        "Classification Agent",
                        "Summary Agent",
                    ],
                },
            ],
        },
        {
            "id": "sec_filings_aapl",
            "title": "SEC Filings - Apple Inc.",
            "company_name": "Apple Inc.",
            "category": "Financial Reports",
            "vector_db": "Pinecone",
            "namespace": "sec_filings_aapl",
            "dimension": 1536,
            "vectors": 50,
            "updated": _today_str(),
            "workflows": [
                {
                    "id": "financial_analysis",
                    "title": "Financial Analysis Workflow",
                    "description": "Extract and analyze key financial metrics from 10‑K filings",
                    "agents": [
                        "Data Retrieval Agent",
                        "Financial Extraction Agent",
                        "Analysis Agent",
                        "Synthesis Agent",
                        "Citation Agent",
                    ],
                },
                {
                    "id": "risk_assessment",
                    "title": "Risk Assessment Workflow",
                    "description": "Identify and categorize business risks from regulatory filings",
                    "agents": [
                        "Data Retrieval Agent",
                        "Analysis Agent",
                        "Synthesis Agent",
                        "Citation Agent",
                    ],
                },
                {
                    "id": "quarterly_trends",
                    "title": "Quarterly Trends Analysis",
                    "description": "Track quarterly performance metrics over time",
                    "agents": [
                        "Time‑Series Retrieval Agent",
                        "Trend Analysis Agent",
                        "Forecasting Agent",
                        "Report Agent",
                    ],
                },
            ],
        },
        {
            "id": "sec_filings_msft",
            "title": "SEC Filings - Microsoft Corp.",
            "company_name": "Microsoft Corp.",
            "category": "Financial Reports",
            "vector_db": "Pinecone",
            "namespace": "sec_filings_msft",
            "dimension": 1536,
            "vectors": 1426,
            "updated": _today_str(),
            "workflows": [
                {
                    "id": "financial_analysis",
                    "title": "Financial Analysis Workflow",
                    "description": "Extract and analyze key financial metrics from SEC filings",
                    "agents": [
                        "Data Retrieval Agent",
                        "Financial Extraction Agent", 
                        "Analysis Agent",
                        "Synthesis Agent",
                        "Citation Agent",
                    ],
                },
                {
                    "id": "risk_assessment",
                    "title": "Risk Assessment Workflow",
                    "description": "Identify and categorize business risks from regulatory filings",
                    "agents": [
                        "Data Retrieval Agent",
                        "Analysis Agent",
                        "Synthesis Agent",
                        "Citation Agent",
                    ],
                },
            ],
        },
        {
            "id": "sec_filings_goog",
            "title": "SEC Filings - Alphabet Inc.",
            "company_name": "Alphabet Inc.",
            "category": "Financial Reports",
            "vector_db": "Pinecone",
            "namespace": "sec_filings_goog",
            "dimension": 1536,
            "vectors": 50,
            "updated": _today_str(),
            "workflows": [
                {
                    "id": "financial_analysis",
                    "title": "Financial Analysis Workflow",
                    "description": "Extract and analyze key financial metrics from SEC filings",
                    "agents": [
                        "Data Retrieval Agent",
                        "Financial Extraction Agent", 
                        "Analysis Agent",
                        "Synthesis Agent",
                        "Citation Agent",
                    ],
                },
                {
                    "id": "risk_assessment",
                    "title": "Risk Assessment Workflow",
                    "description": "Identify and categorize business risks from regulatory filings",
                    "agents": [
                        "Data Retrieval Agent",
                        "Analysis Agent",
                        "Synthesis Agent",
                        "Citation Agent",
                    ],
                },
            ],
        },
        {
            "id": "research_data",
            "title": "Research Data",
            "category": "Academic Research",
            "vector_db": "Pinecone",
            "namespace": "research_data",
            "dimension": 1536,
            "vectors": 20,
            "updated": _today_str(),
            "workflows": [
                {
                    "id": "research_synthesis",
                    "title": "Research Synthesis Workflow",
                    "description": "Comprehensive synthesis of research papers on a topic",
                    "agents": [
                        "Search Agent",
                        "Relevance Scoring Agent",
                        "Synthesis Agent",
                        "Citation Agent",
                    ],
                },
            ],
        },
    ]


def get_dataset(dataset_id: str) -> Dict[str, Any] | None:
    """Return a single dataset by ID or ``None`` if not found."""
    for ds in get_datasets():
        if ds["id"] == dataset_id:
            return ds
    return None
