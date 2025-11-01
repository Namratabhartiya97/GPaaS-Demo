import React, { useEffect, useState } from 'react';
import axios from 'axios';

function Tools() {
  const [datasets, setDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState('');
  const [selectedTool, setSelectedTool] = useState(null); // Track selected tool
  const [docId, setDocId] = useState('');
  const [summary, setSummary] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [sqlQuery, setSqlQuery] = useState('');
  const [sqlResult, setSqlResult] = useState('');
  const [sqlLoading, setSqlLoading] = useState(false);
  
  // Data ingestion states
  const [ingestTicker, setIngestTicker] = useState('');
  const [ingestForms, setIngestForms] = useState(['10-K']);
  const [ingestAfterDate, setIngestAfterDate] = useState('');
  const [ingestBeforeDate, setIngestBeforeDate] = useState('');
  const [ingestType, setIngestType] = useState('sec'); // 'sec' or 'research'
  const [researchKeywords, setResearchKeywords] = useState('');
  const [researchCategories, setResearchCategories] = useState(['finance']);
  const [ingestResult, setIngestResult] = useState('');
  const [ingestLoading, setIngestLoading] = useState(false);

  useEffect(() => {
    async function fetchDatasets() {
      try {
        const res = await axios.get('/api/query/datasets');
        console.log('Tools API Response:', res.data);
        const datasetsArray = res.data.datasets || res.data;
        console.log('Tools Datasets Array:', datasetsArray);
        setDatasets(datasetsArray);
        if (datasetsArray && datasetsArray.length > 0) {
          setSelectedDataset(datasetsArray[0].id);
        }
      } catch (e) {
        console.error('Tools API Error:', e);
      }
    }
    fetchDatasets();
  }, []);

  const handleSummarize = async () => {
    if (!docId) return;
    setSummary('');
    setSummaryLoading(true);
    try {
      const res = await axios.post('/api/query/summarize_document', {
        dataset_id: selectedDataset,
        doc_id: docId,
      });
      setSummary(res.data.summary);
    } catch (e) {
      setSummary('Failed to generate summary: ' + (e.response?.data?.detail || e.message));
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleGenerateSQL = async () => {
    if (!sqlQuery.trim()) return;
    setSqlResult('');
    setSqlLoading(true);
    try {
      const res = await axios.post('/api/query/generate_sql', {
        query: sqlQuery,
      });
      setSqlResult(res.data.sql);
    } catch (e) {
      setSqlResult('Failed to generate SQL: ' + (e.response?.data?.detail || e.message));
    } finally {
      setSqlLoading(false);
    }
  };

  const handleIngest = async () => {
    setIngestResult('');
    setIngestLoading(true);
    try {
      const payload = ingestType === 'sec' ? {
        ticker: ingestTicker,
        forms: ingestForms,
        after_date: ingestAfterDate,
        before_date: ingestBeforeDate
      } : {
        research_keywords: researchKeywords.split(',').map(k => k.trim()).filter(k => k),
        research_categories: researchCategories
      };

      const res = await axios.post('/api/ingest/ingest', payload);
      
      let resultMessage = `${res.data.status}: ${res.data.detail}\n\nDocuments processed: ${res.data.documents_processed}\nVectors created: ${res.data.vectors_upserted}`;
      
      if (res.data.document_titles && res.data.document_titles.length > 0) {
        resultMessage += `\n\nDocuments ingested:\n${res.data.document_titles.map((title, idx) => `${idx + 1}. ${title}`).join('\n')}`;
      }
      
      setIngestResult(resultMessage);
    } catch (e) {
      setIngestResult('Failed to ingest data: ' + (e.response?.data?.detail || e.message));
    } finally {
      setIngestLoading(false);
    }
  };

  const handleFormToggle = (form) => {
    setIngestForms(prev => 
      prev.includes(form) 
        ? prev.filter(f => f !== form)
        : [...prev, form]
    );
  };

  const handleCategoryToggle = (category) => {
    setResearchCategories(prev => 
      prev.includes(category) 
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-blue-600 mb-2">
            Tools
          </h1>
          <p className="text-gray-600 text-lg">Advanced tools for document analysis and data processing</p>
        </div>
        
        <div className="space-y-8">
          {/* Tool cards overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div 
              onClick={() => setSelectedTool('summarization')}
              className={`group cursor-pointer bg-white/80 backdrop-blur-sm shadow-lg hover:shadow-xl rounded-2xl p-6 border transition-all duration-300 hover:-translate-y-1 ${
                selectedTool === 'summarization' 
                  ? 'border-blue-400 ring-2 ring-blue-400/30 bg-gradient-to-br from-blue-50 to-blue-100' 
                  : 'border-white/20 hover:border-blue-300'
              }`}
            >
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">Document Summarization</h2>
              <p className="text-gray-600 text-sm mb-4">Generate concise summaries of financial documents and research papers using advanced AI.</p>
              <div className="text-blue-600 hover:text-blue-700 font-medium text-sm flex items-center group-hover:gap-2 transition-all duration-300">
                {selectedTool === 'summarization' ? 'Selected' : 'Launch Tool'}
                <svg className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>

            <div 
              onClick={() => setSelectedTool('sql')}
              className={`group cursor-pointer bg-white/80 backdrop-blur-sm shadow-lg hover:shadow-xl rounded-2xl p-6 border transition-all duration-300 hover:-translate-y-1 ${
                selectedTool === 'sql' 
                  ? 'border-purple-400 ring-2 ring-purple-400/30 bg-gradient-to-br from-purple-50 to-purple-100' 
                  : 'border-white/20 hover:border-purple-300'
              }`}
            >
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4V7M4 7c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4M4 7c0-2.21 3.79-4 8.5-4s8.5 1.79 8.5 4" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">SQL Query Generator</h2>
              <p className="text-gray-600 text-sm mb-4">Convert natural language to SQL queries for financial data analysis and reporting.</p>
              <div className="text-purple-600 hover:text-purple-700 font-medium text-sm flex items-center group-hover:gap-2 transition-all duration-300">
                {selectedTool === 'sql' ? 'Selected' : 'Launch Tool'}
                <svg className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>

            <div 
              onClick={() => setSelectedTool('ingestion')}
              className={`group cursor-pointer bg-white/80 backdrop-blur-sm shadow-lg hover:shadow-xl rounded-2xl p-6 border transition-all duration-300 hover:-translate-y-1 ${
                selectedTool === 'ingestion' 
                  ? 'border-green-400 ring-2 ring-green-400/30 bg-gradient-to-br from-green-50 to-green-100' 
                  : 'border-white/20 hover:border-green-300'
              }`}
            >
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-800 mb-2">Data Ingestion</h2>
              <p className="text-gray-600 text-sm mb-4">Ingest SEC filings and academic research publications into vector databases.</p>
              <div className="text-green-600 hover:text-green-700 font-medium text-sm flex items-center group-hover:gap-2 transition-all duration-300">
                {selectedTool === 'ingestion' ? 'Selected' : 'Launch Tool'}
                <svg className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform duration-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </div>
            </div>
          </div>

          {/* Show selected tool form */}
          {selectedTool === 'summarization' && (
            <div className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl p-8 border border-white/20">
              <div className="flex items-center mb-6">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-semibold text-gray-800">Document Summarization</h3>
              </div>
              
              <div className="flex flex-col gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Dataset</label>
                  <select
                    value={selectedDataset}
                    onChange={(e) => setSelectedDataset(e.target.value)}
                    className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 transition-all duration-300"
                  >
                    {datasets.map(ds => (
                      <option key={ds.id} value={ds.id}>{ds.title}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Document ID</label>
                  <input
                    type="text"
                    value={docId}
                    onChange={(e) => setDocId(e.target.value)}
                    placeholder="Enter document ID to summarize"
                    className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 transition-all duration-300"
                  />
                </div>

                <button
                  onClick={handleSummarize}
                  disabled={!docId || summaryLoading}
                  className="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl hover:from-blue-600 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
                >
                  {summaryLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Summarizing...
                    </div>
                  ) : 'Generate Summary'}
                </button>

                {summary && (
                  <div className="mt-4 p-4 bg-gradient-to-br from-blue-50 to-indigo-50 border-l-4 border-blue-500 rounded-xl">
                    <h4 className="font-semibold text-gray-800 mb-2">Summary</h4>
                    <div className="text-gray-700 whitespace-pre-line text-sm leading-relaxed">{summary}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {selectedTool === 'sql' && (
            <div className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl p-8 border border-white/20">
              <div className="flex items-center mb-6">
                <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4V7M4 7c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4M4 7c0-2.21 3.79-4 8.5-4s8.5 1.79 8.5 4" />
                  </svg>
                </div>
                <h3 className="text-2xl font-semibold text-gray-800">SQL Query Generator</h3>
              </div>
              
              {/* Sample SQL Questions */}
              <div className="mb-6">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Sample Questions</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    "Show me Microsoft's revenue growth from Q1 2023 to Q4 2024 by quarter",
                    "Find all SEC filings from Apple that mention 'iPhone' or 'Services' revenue",
                    "List JPMorgan's risk factors from their latest 10-K filing sorted by severity",
                    "Get Google's R&D expenses as percentage of revenue for the past 3 years",
                    "Show all research papers published after 2023 about AI automation",
                    "Find companies with debt-to-equity ratio above 0.5 from their latest filings"
                  ].map((question, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSqlQuery(question)}
                      className="text-left text-sm text-purple-600 hover:text-purple-800 hover:bg-purple-100 p-3 rounded-lg transition-colors duration-200 border border-purple-200"
                    >
                      "{question}"
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="flex flex-col gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Natural Language Query</label>
                  <textarea
                    value={sqlQuery}
                    onChange={(e) => setSqlQuery(e.target.value)}
                    placeholder="Describe what data you want to retrieve in plain English..."
                    className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-purple-500 focus:ring-4 focus:ring-purple-500/20 transition-all duration-300 h-32 resize-none"
                  />
                </div>

                <button
                  onClick={handleGenerateSQL}
                  disabled={!sqlQuery.trim() || sqlLoading}
                  className="px-6 py-3 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl hover:from-purple-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
                >
                  {sqlLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Generating...
                    </div>
                  ) : 'Generate SQL Query'}
                </button>

                {sqlResult && (
                  <div className="mt-4 p-4 bg-gradient-to-br from-purple-50 to-violet-50 border-l-4 border-purple-500 rounded-xl">
                    <h4 className="font-semibold text-gray-800 mb-2">Generated SQL</h4>
                    <div className="text-gray-700 whitespace-pre-wrap text-sm font-mono bg-gray-900 text-green-400 p-4 rounded-lg overflow-x-auto">
                      {sqlResult}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {selectedTool === 'ingestion' && (
            <div className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl p-8 border border-white/20">
              <div className="flex items-center mb-6">
                <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                  </svg>
                </div>
                <h3 className="text-2xl font-semibold text-gray-800">Data Ingestion</h3>
              </div>
              
              <div className="flex flex-col gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Data Source</label>
                  <div className="flex gap-4">
                    <button
                      onClick={() => setIngestType('sec')}
                      className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                        ingestType === 'sec' 
                          ? 'bg-green-500 text-white shadow-md' 
                          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                    >
                      SEC Filings
                    </button>
                    <button
                      onClick={() => setIngestType('research')}
                      className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 ${
                        ingestType === 'research' 
                          ? 'bg-green-500 text-white shadow-md' 
                          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                    >
                      Research Papers
                    </button>
                  </div>
                </div>

                {ingestType === 'sec' ? (
                  <>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Company Ticker</label>
                      <input
                        type="text"
                        value={ingestTicker}
                        onChange={(e) => setIngestTicker(e.target.value.toUpperCase())}
                        placeholder="e.g., AAPL, MSFT, GOOGL"
                        className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-green-500 focus:ring-4 focus:ring-green-500/20 transition-all duration-300"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Filing Forms</label>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {['10-K', '10-Q'].map(form => (
                          <button
                            key={form}
                            onClick={() => handleFormToggle(form)}
                            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                              ingestForms.includes(form)
                                ? 'bg-green-500 text-white shadow-md' 
                                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                          >
                            {form}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">After Date</label>
                        <input
                          type="date"
                          value={ingestAfterDate}
                          onChange={(e) => setIngestAfterDate(e.target.value)}
                          className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-green-500 focus:ring-4 focus:ring-green-500/20 transition-all duration-300"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Before Date</label>
                        <input
                          type="date"
                          value={ingestBeforeDate}
                          onChange={(e) => setIngestBeforeDate(e.target.value)}
                          className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-green-500 focus:ring-4 focus:ring-green-500/20 transition-all duration-300"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Keywords</label>
                      <input
                        type="text"
                        value={researchKeywords}
                        onChange={(e) => setResearchKeywords(e.target.value)}
                        placeholder="e.g., machine learning, artificial intelligence"
                        className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-green-500 focus:ring-4 focus:ring-green-500/20 transition-all duration-300"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Categories</label>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {['finance', 'economics', 'computer science', 'mathematics', 'statistics', 'business'].map(category => (
                          <button
                            key={category}
                            onClick={() => handleCategoryToggle(category)}
                            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 capitalize ${
                              researchCategories.includes(category)
                                ? 'bg-green-500 text-white shadow-md' 
                                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                          >
                            {category}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <button
                  onClick={handleIngest}
                  disabled={
                    ingestLoading || 
                    (ingestType === 'sec' && !ingestTicker) ||
                    (ingestType === 'research' && !researchKeywords)
                  }
                  className="px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-xl hover:from-green-600 hover:to-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
                >
                  {ingestLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Ingesting...
                    </div>
                  ) : `Ingest ${ingestType === 'sec' ? 'SEC' : 'Research'} Data`}
                </button>

                {ingestResult && (
                  <div className="mt-4 p-4 bg-gradient-to-br from-green-50 to-emerald-50 border-l-4 border-green-500 rounded-xl">
                    <h4 className="font-semibold text-gray-800 mb-2">Ingestion Result</h4>
                    <div className="text-gray-700 whitespace-pre-line text-sm leading-relaxed">{ingestResult}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {!selectedTool && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-gradient-to-br from-gray-400 to-gray-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-800 mb-2">Select a Tool</h3>
              <p className="text-gray-600">Choose a tool from the options above to get started with document analysis and data processing.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Tools;