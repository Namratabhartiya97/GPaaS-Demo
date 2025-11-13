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
  const [assistantQuery, setAssistantQuery] = useState('');
  const [assistantResult, setAssistantResult] = useState('');
  const [assistantLoading, setAssistantLoading] = useState(false);
  
  // Data ingestion states - SEC filings only
  const [ingestTicker, setIngestTicker] = useState('');
  const [ingestForms, setIngestForms] = useState(['10-K', '10-Q']);
  const [ingestAfterDate, setIngestAfterDate] = useState('');
  const [ingestBeforeDate, setIngestBeforeDate] = useState('');
  const [ingestResult, setIngestResult] = useState('');
  const [ingestLoading, setIngestLoading] = useState(false);

  // Data deletion states
  const [deleteNamespace, setDeleteNamespace] = useState('');
  const [deleteIndex, setDeleteIndex] = useState('gpaas-index');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteResult, setDeleteResult] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Handle navigation from UseCases with pre-filled data
  useEffect(() => {
    if (location.state) {
      const { tool, docId: navDocId, datasetId, query: navQuery, allSources } = location.state;
      if (tool) setSelectedTool(tool);
      if (navDocId) setDocId(navDocId);
      if (datasetId) setSelectedDataset(datasetId);
      if (navQuery) setAssistantQuery(navQuery);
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
      console.log('[DEBUG] Document Summarization Debug:');
      console.log('  Document ID:', docId.trim());
      console.log('  Using auto-detection across all datasets');
      
      const res = await axios.post('/summarize_document', {
        dataset_id: 'auto',
        doc_id: docId.trim(),
      });
      
      console.log('[DEBUG] Summary response:', res.data);
      setSummary(res.data.summary);
    } catch (e) {
      console.error('[ERROR] Summary error:', e);
      console.error('  Error response:', e.response?.data);
      console.error('  Error message:', e.message);
      setSummary('Failed to generate summary: ' + (e.response?.data?.detail || e.message));
    } finally {
      setSummaryLoading(false);
    }
  };

  const handlePlatformAssistant = async () => {
    if (!assistantQuery.trim()) return;
    setAssistantResult('');
    setAssistantLoading(true);
    try {
      const res = await axios.post('/platform_assistant', {
        question: assistantQuery,
      });
      setAssistantResult(res.data.answer);
    } catch (e) {
      setAssistantResult('Failed to get answer: ' + (e.response?.data?.detail || e.message));
    } finally {
      setAssistantLoading(false);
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
          description="Advanced tools for data ingestion, document analysis, and platform assistance"
        />
        
        <div className="px-4 sm:px-6 lg:px-8 pb-6 space-y-8">
          {/* Tool cards overview */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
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
              <div className="text-blue-700 font-medium text-sm">{selectedTool === 'ingestion' ? 'Selected' : 'Select Tool'}</div>
            </div>

            <div 
              onClick={() => setSelectedTool('deletion')}
              className={`group cursor-pointer bg-white shadow-md hover:shadow-lg rounded-xl p-6 border transition-all duration-200 ${
                selectedTool === 'deletion' 
                  ? 'border-red-600 ring-2 ring-red-200' 
                  : 'border-gray-200 hover:border-red-500'
              } ${!hasPermission('ingest_data') ? 'opacity-75' : ''}`}
            >
              <div className="relative">
                <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center mb-4">
                  <svg className="w-6 h-6 text-red-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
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
                Data Deletion
                {!hasPermission('ingest_data') && (
                  <span className="ml-2 text-xs rounded-full font-medium"></span>
                )}
              </h2>
              <p className="text-gray-600 text-sm mb-4">Delete Pinecone namespaces to remove data from the vector database.</p>
              <div className="text-red-700 font-medium text-sm">{selectedTool === 'deletion' ? 'Selected' : 'Select Tool'}</div>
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
              <div className="text-blue-700 font-medium text-sm">{selectedTool === 'summarization' ? 'Selected' : 'Select Tool'}</div>
            </div>

            <div 
              onClick={() => setSelectedTool('assistant')}
              className={`group cursor-pointer bg-white shadow-md hover:shadow-lg rounded-xl p-6 border transition-all duration-200 ${
                selectedTool === 'assistant' 
                  ? 'border-blue-600 ring-2 ring-blue-200' 
                  : 'border-gray-200 hover:border-blue-400'
              }`}
            >
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">Platform Assistant</h2>
              <p className="text-gray-600 text-sm mb-4">Ask questions about the platform, datasets, metrics, and system capabilities.</p>
              <div className="text-blue-700 font-medium text-sm">{selectedTool === 'assistant' ? 'Selected' : 'Select Tool'}</div>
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

          {selectedTool === 'assistant' && (
            <div className="bg-white shadow-md rounded-xl p-8 border-2 border-blue-100">
              <div className="flex items-center mb-6">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-semibold text-gray-800">Platform Assistant</h3>
              </div>
              
              {/* Sample Assistant Questions */}
              <div className="mb-6">
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Example Questions</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    "What is GPaaS? What are its capabilities?",
                    "Which pre-vectorized datasets are available in the platform?",
                    "How many SEC filings do we have for Apple?",
                    "What are the available workflows and their purpose",
                    "Which evaluation metrics are being tracked?",
                    "How does the Data Ingestion tool work?"
                  ].map((question, idx) => (
                    <button
                      key={idx}
                      onClick={() => setAssistantQuery(question)}
                      className="text-left text-sm text-blue-700 hover:text-blue-900 hover:bg-blue-50 p-3 rounded-lg transition-colors duration-200 border border-blue-200"
                    >
                      "{question}"
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="flex flex-col gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Your Question</label>
                  <textarea
                    value={assistantQuery}
                    onChange={(e) => setAssistantQuery(e.target.value)}
                    placeholder="Ask anything about the platform, datasets, workflows, metrics, or capabilities..."
                    className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20 transition-all duration-300 h-32 resize-none"
                  />
                </div>

                <button
                  onClick={handlePlatformAssistant}
                  disabled={!assistantQuery.trim() || assistantLoading}
                  className="px-6 py-3 bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-md hover:shadow-lg transition-all duration-200"
                >
                  {assistantLoading ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Thinking...
                    </div>
                  ) : 'Ask Platform Assistant'}
                </button>

                {assistantResult && (
                  <div className="mt-4 p-6 bg-blue-50 border-l-4 border-blue-700 rounded-xl">
                    <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
                      <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Answer
                    </h4>
                    <div className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                      {assistantResult}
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

          {/* Data Deletion Tool */}
          {selectedTool === 'deletion' && (
            <div className="bg-white shadow-md rounded-xl p-8 border-2 border-red-200">
              <div className="mb-6">
                <h3 className="text-2xl font-semibold text-gray-800">Data Deletion</h3>
                <p className="text-gray-600 text-sm mt-2">
                  Delete a Pinecone namespace to permanently remove data from the vector database.
                </p>
              </div>

              {!hasPermission('ingest_data') ? (
                <div className="p-6 bg-yellow-50 border border-yellow-300 rounded-xl text-center">
                  <svg className="w-12 h-12 text-yellow-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <p className="text-yellow-800 font-medium text-base">
                    Data Deletion is only available to <span className="font-semibold text-yellow-900">Admin, Data Owners</span>.
                  </p>
                  <p className="text-yellow-700 text-sm mt-2">
                    Your current role: <span className="font-medium">{currentUser?.role || 'Unknown'}</span>
                  </p>
                </div>
              ) : (
              <div>
                <div className="bg-red-50 border-l-4 border-red-600 p-4 mb-6 rounded">
                  <div className="flex">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-red-900">Warning: Irreversible Action</h3>
                      <div className="mt-2 text-sm text-red-800">
                        <p>Deleting a namespace will permanently remove all vectors and cannot be undone. Make sure you have backups if needed.</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Pinecone Index Name
                    </label>
                    <input
                      type="text"
                      value={deleteIndex}
                      onChange={(e) => setDeleteIndex(e.target.value)}
                      placeholder="gpaas-index"
                      className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-red-600 focus:ring-4 focus:ring-red-500/20 transition-all duration-300"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Namespace to Delete
                    </label>
                    <input
                      type="text"
                      value={deleteNamespace}
                      onChange={(e) => setDeleteNamespace(e.target.value)}
                      placeholder="sec_filings_aapl"
                      className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-red-600 focus:ring-4 focus:ring-red-500/20 transition-all duration-300"
                    />
                    <p className="text-xs text-gray-500 mt-1">Examples: sec_filings_aapl, sec_filings_nvda, sec_filings_tsla</p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Confirmation (type: <span className="font-mono text-red-600">delete {deleteNamespace || '<namespace>'}</span>)
                    </label>
                    <input
                      type="text"
                      value={deleteConfirmation}
                      onChange={(e) => setDeleteConfirmation(e.target.value)}
                      placeholder={`delete ${deleteNamespace || 'namespace'}`}
                      className="w-full border-2 border-gray-200 rounded-xl p-3 bg-white focus:border-red-600 focus:ring-4 focus:ring-red-500/20 transition-all duration-300 font-mono"
                    />
                  </div>
                </div>

                <button
                  onClick={async () => {
                    if (!deleteIndex || !deleteNamespace) {
                      alert('Please provide both index name and namespace');
                      return;
                    }
                    if (deleteConfirmation !== `delete ${deleteNamespace}`) {
                      alert(`Please type exactly: delete ${deleteNamespace}`);
                      return;
                    }
                    
                    setDeleteLoading(true);
                    setDeleteResult('');
                    
                    try {
                      const res = await axios.post('/delete_namespace', {
                        index_name: deleteIndex,
                        namespace: deleteNamespace,
                        confirmation: deleteConfirmation
                      });
                      
                      setDeleteResult(`SUCCESS: ${res.data.message}\n\nVectors deleted: ${res.data.vectors_deleted}`);
                      setDeleteNamespace('');
                      setDeleteConfirmation('');
                    } catch (err) {
                      setDeleteResult(`ERROR: ${err.response?.data?.detail || err.message}`);
                    } finally {
                      setDeleteLoading(false);
                    }
                  }}
                  disabled={deleteLoading || !deleteIndex || !deleteNamespace || deleteConfirmation !== `delete ${deleteNamespace}`}
                  className="mt-6 w-full bg-gradient-to-r from-red-600 to-red-700 text-white py-3 px-6 rounded-xl font-semibold hover:from-red-700 hover:to-red-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-lg hover:shadow-xl"
                >
                  {deleteLoading ? 'Deleting...' : 'Delete Namespace'}
                </button>

                {deleteResult && (
                  <div className={`mt-4 p-4 border-l-4 rounded-xl ${
                    deleteResult.includes('SUCCESS') 
                      ? 'bg-green-50 border-green-600' 
                      : 'bg-red-50 border-red-600'
                  }`}>
                    <h4 className={`font-semibold mb-2 ${
                      deleteResult.includes('SUCCESS') ? 'text-green-900' : 'text-red-900'
                    }`}>
                      Deletion Result
                    </h4>
                    <div className="text-gray-700 whitespace-pre-line text-sm leading-relaxed">{deleteResult}</div>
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
