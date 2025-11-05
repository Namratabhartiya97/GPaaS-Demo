import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useUser } from '../context/UserContext';
import { useLocation, useNavigate } from 'react-router-dom';
import PageHeader from '../components/PageHeader';

function Tools() {
  const { currentUser, hasPermission } = useUser();
  const location = useLocation();
  const navigate = useNavigate();
  const [datasets, setDatasets] = useState([]);
  const [selectedDataset, setSelectedDataset] = useState('auto'); // Default to auto-detect
  const [selectedTool, setSelectedTool] = useState(null); // Track selected tool
  const [docId, setDocId] = useState('');
  const [summary, setSummary] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [sourceDocs, setSourceDocs] = useState([]); // Store source documents from analysis
  const [sqlQuery, setSqlQuery] = useState('');
  const [sqlResult, setSqlResult] = useState('');
  const [sqlLoading, setSqlLoading] = useState(false);
  
  // Data ingestion states - SEC filings only
  const [ingestTicker, setIngestTicker] = useState('');
  const [ingestForms, setIngestForms] = useState(['10-K']);
  const [ingestAfterDate, setIngestAfterDate] = useState('');
  const [ingestBeforeDate, setIngestBeforeDate] = useState('');
  const [ingestResult, setIngestResult] = useState('');
  const [ingestLoading, setIngestLoading] = useState(false);

  // Handle navigation from UseCases with pre-filled data
  useEffect(() => {
    if (location.state) {
      const { tool, docId: navDocId, datasetId, query: navQuery, allSources } = location.state;
      if (tool) setSelectedTool(tool);
      if (navDocId) setDocId(navDocId);
      if (datasetId) setSelectedDataset(datasetId);
      if (navQuery) setSqlQuery(navQuery);
      if (allSources) setSourceDocs(allSources); // Store all source documents
    }
  }, [location.state]);

  useEffect(() => {
    async function fetchDatasets() {
      try {
        const res = await axios.get('/datasets');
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
      // Always use 'auto' to let backend search all datasets
      console.log('🔍 Document Summarization Debug:');
      console.log('  Document ID:', docId.trim());
      console.log('  Using auto-detection across all datasets');
      
      const res = await axios.post('/summarize_document', {
        dataset_id: 'auto',
        doc_id: docId.trim(),
      });
      
      console.log('✅ Summary response:', res.data);
      setSummary(res.data.summary);
    } catch (e) {
      console.error('❌ Summary error:', e);
      console.error('  Error response:', e.response?.data);
      console.error('  Error message:', e.message);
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
      const res = await axios.post('/generate_sql', {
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
      const payload = {
        ticker: ingestTicker,
        forms: ingestForms,
        after_date: ingestAfterDate,
        before_date: ingestBeforeDate
      };

      const res = await axios.post('/ingest', payload);
      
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

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <PageHeader 
          title="Platform Tools"
          description="Advanced tools for data ingestion, document analysis, and SQL generation"
        />
        
        <div className="px-4 sm:px-6 lg:px-8 pb-6 space-y-8">
          {/* Tool cards overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div 
              onClick={() => setSelectedTool('ingestion')}
              className={`group cursor-pointer bg-white shadow-md hover:shadow-lg rounded-xl p-6 border transition-all duration-200 ${
                selectedTool === 'ingestion' 
                  ? 'border-blue-700 ring-2 ring-blue-200' 
                  : 'border-gray-200 hover:border-blue-600'
              } ${!hasPermission('ingest_data') ? 'opacity-75' : ''}`}
            >
              <div className="relative">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                  </svg>
                </div>
                {!hasPermission('ingest_data') && (
                  <div className="absolute -top-2 -right-2 w-8 h-8 bg-red-100 rounded-full flex items-center justify-center border border-red-300">
                    <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                )}
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Data Ingestion
                {!hasPermission('ingest_data') && (
                  <span className="ml-2 text-xs rounded-full font-medium"></span>
                )}
              </h2>
              <p className="text-gray-600 text-sm mb-4">Ingest SEC EDGAR filings into vector databases for semantic search and analysis.</p>
              <div className="text-blue-700 font-medium text-sm">{selectedTool === 'ingestion' ? '✓ Selected' : 'Select Tool'}</div>
            </div>

            <div 
              onClick={() => setSelectedTool('summarization')}
              className={`group cursor-pointer bg-white shadow-md hover:shadow-lg rounded-xl p-6 border transition-all duration-200 ${
                selectedTool === 'summarization' 
                  ? 'border-blue-600 ring-2 ring-blue-200' 
                  : 'border-gray-200 hover:border-blue-400'
              }`}
            >
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Document Summarization</h2>
              <p className="text-gray-600 text-sm mb-4">Generate concise summaries of financial documents using advanced AI.</p>
              <div className="text-blue-700 font-medium text-sm">{selectedTool === 'summarization' ? '✓ Selected' : 'Select Tool'}</div>
            </div>

            <div 
              onClick={() => setSelectedTool('sql')}
              className={`group cursor-pointer bg-white shadow-md hover:shadow-lg rounded-xl p-6 border transition-all duration-200 ${
                selectedTool === 'sql' 
                  ? 'border-blue-600 ring-2 ring-blue-200' 
                  : 'border-gray-200 hover:border-blue-400'
              }`}
            >
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4V7M4 7c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4M4 7c0-2.21 3.79-4 8.5-4s8.5 1.79 8.5 4" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">SQL Query Generator</h2>
              <p className="text-gray-600 text-sm mb-4">Convert natural language to SQL queries for financial data analysis and reporting.</p>
              <div className="text-blue-700 font-medium text-sm">{selectedTool === 'sql' ? '✓ Selected' : 'Select Tool'}</div>
            </div>
          </div>

          {/* Show selected tool form */}
          {selectedTool === 'summarization' && (
            <div className="bg-white shadow-md rounded-xl p-8 border-2 border-blue-100">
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
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Document ID</label>
                  <input
                    type="text"
                    value={docId}
                    onChange={(e) => setDocId(e.target.value)}
                    placeholder="Paste document ID from Use Cases (e.g., full-submission.txt_84046f25)"
                    className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 transition-all duration-300"
                  />
                </div>

                <button
                  onClick={handleSummarize}
                  disabled={!docId || summaryLoading}
                  className="px-6 py-3 bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-md hover:shadow-lg transition-all duration-200"
                >
                  {summaryLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Generating summary...
                    </div>
                  ) : 'Generate Summary'}
                </button>

                {summary && (
                  <div className="space-y-4 mt-4">
                    <div className="p-6 bg-blue-50 border-l-4 border-blue-900 rounded-lg">
                      <h4 className="font-semibold text-blue-900 mb-3">Document Summary</h4>
                      <div className="text-gray-700 whitespace-pre-line text-sm leading-relaxed">{summary}</div>
                    </div>

                    {/* Other documents from analysis */}
                    {sourceDocs && sourceDocs.length > 1 && (
                      <div className="p-6 bg-white border-2 border-blue-200 rounded-lg">
                        <h4 className="font-semibold text-blue-900 mb-4">Other Documents from Analysis</h4>
                        <div className="space-y-2">
                          {sourceDocs
                            .filter(src => src.document_id !== docId)
                            .map((src, idx) => (
                              <button
                                key={idx}
                                onClick={async () => {
                                  setDocId(src.document_id);
                                  setSummary('');
                                  setSummaryLoading(true);
                                  try {
                                    const res = await axios.post('/summarize_document', {
                                      dataset_id: 'auto',
                                      doc_id: src.document_id.trim(),
                                    });
                                    setSummary(res.data.summary);
                                  } catch (e) {
                                    console.error('Summary error:', e);
                                    setSummary('Failed to generate summary: ' + (e.response?.data?.detail || e.message));
                                  } finally {
                                    setSummaryLoading(false);
                                  }
                                }}
                                className="w-full text-left p-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 hover:border-blue-400 rounded-lg transition-all duration-200 group"
                              >
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <div className="text-sm font-semibold text-blue-900 mb-1 group-hover:text-blue-700">
                                      {src.document_id}
                                    </div>
                                    <div className="text-xs text-gray-600 line-clamp-2">
                                      {src.snippet}
                                    </div>
                                  </div>
                                  <svg className="w-5 h-5 text-blue-700 flex-shrink-0 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                  </svg>
                                </div>
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {selectedTool === 'sql' && (
            <div className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl p-8 border border-white/20">
              <div className="flex items-center mb-6">
                <div className="w-10 h-10 bg-blue-900 rounded-xl flex items-center justify-center mr-4">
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
                    "Show me Microsoft's revenue growth from Q1 2024 to Q3 2024 by quarter",
                    "Find all SEC filings from Apple that mention 'iPhone' or 'Services' revenue in 2024",
                    "List NVIDIA's risk factors from their latest 10-K filing sorted by severity",
                    "Get Tesla's automotive gross margins for each quarter in 2024",
                    "Find all 10-K filings mentioning AI or automation technologies filed in 2024",
                    "Compare NVIDIA and Tesla's R&D expenses as percentage of revenue in 2024"
                  ].map((question, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSqlQuery(question)}
                      className="text-left text-sm text-blue-700 hover:text-blue-900 hover:bg-blue-50 p-3 rounded-lg transition-colors duration-200 border border-blue-200"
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
                    className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-blue-700 focus:ring-4 focus:ring-blue-500/20 transition-all duration-300 h-32 resize-none"
                  />
                </div>

                <button
                  onClick={handleGenerateSQL}
                  disabled={!sqlQuery.trim() || sqlLoading}
                  className="px-6 py-3 bg-blue-900 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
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
                  <div className="mt-4 p-4 bg-blue-50 border-l-4 border-blue-900 rounded-xl">
                    <h4 className="font-semibold text-blue-900 mb-2">Generated SQL</h4>
                    <div className="text-gray-700 whitespace-pre-wrap text-sm font-mono bg-gray-900 text-blue-400 p-4 rounded-lg overflow-x-auto">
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
                <div className="w-10 h-10 bg-blue-900 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                  </svg>
                </div>
                <h3 className="text-2xl font-semibold text-gray-800">Data Ingestion</h3>
              </div>
              
              {!hasPermission('ingest_data') ? (
                <div className="bg-gradient-to-br from-yellow-50 to-orange-50 border-2 border-yellow-200 rounded-xl p-8 text-center">
                  <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <h4 className="text-xl font-semibold text-gray-800 mb-2">Restricted Access</h4>
                  <p className="text-gray-600 mb-4">
                    Data Ingestion is only available to <span className="font-semibold text-blue-900">Admin, Data Owners</span>.
                  </p>
                  <div className="bg-white rounded-lg p-4 text-left mb-4">
                    <div className="text-sm text-gray-700 mb-2">
                      <span className="font-semibold">Current User:</span> {currentUser.name}
                    </div>
                    <div className="text-sm text-gray-700 mb-2">
                      <span className="font-semibold">Role:</span> <span className="capitalize">{currentUser.role.replace('_', ' ')}</span>
                    </div>
                    <div className="text-sm text-gray-700">
                      <span className="font-semibold">Department:</span> {currentUser.department}
                    </div>
                  </div>
                </div>
              ) : (
              <div className="flex flex-col gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Company Ticker</label>
                  <input
                    type="text"
                    value={ingestTicker}
                    onChange={(e) => setIngestTicker(e.target.value.toUpperCase())}
                    placeholder="e.g., AAPL, MSFT, GOOGL"
                    className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-blue-700 focus:ring-4 focus:ring-blue-500/20 transition-all duration-300"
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
                            ? 'bg-blue-900 text-white shadow-md' 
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
                      className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-blue-700 focus:ring-4 focus:ring-blue-500/20 transition-all duration-300"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Before Date</label>
                    <input
                      type="date"
                      value={ingestBeforeDate}
                      onChange={(e) => setIngestBeforeDate(e.target.value)}
                      className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-blue-700 focus:ring-4 focus:ring-blue-500/20 transition-all duration-300"
                    />
                  </div>
                </div>

                <button
                  onClick={handleIngest}
                  disabled={ingestLoading || !ingestTicker}
                  className="px-6 py-3 bg-blue-900 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
                >
                  {ingestLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Ingesting...
                    </div>
                  ) : 'Ingest SEC Data'}
                </button>

                {ingestResult && (
                  <div className="mt-4 p-4 bg-blue-50 border-l-4 border-blue-900 rounded-xl">
                    <h4 className="font-semibold text-blue-900 mb-2">Ingestion Result</h4>
                    <div className="text-gray-700 whitespace-pre-line text-sm leading-relaxed">{ingestResult}</div>
                  </div>
                )}
              </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Tools;
