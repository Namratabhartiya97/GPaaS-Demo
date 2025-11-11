import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../components/PageHeader';

function Datasets() {
  const [datasets, setDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDataset, setSelectedDataset] = useState(null);
  const [documents, setDocuments] = useState(null);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchDatasets() {
      try {
        const res = await axios.get('/datasets');
        console.log('🔍 Full API Response:', res.data);
        const datasetsArray = res.data.datasets || res.data;
        console.log('📊 Datasets Array:', datasetsArray);
        console.log('📝 First dataset title:', datasetsArray[0]?.title);
        console.log('📝 First dataset company_name:', datasetsArray[0]?.company_name);
        console.log('📝 First dataset ID:', datasetsArray[0]?.id);
        setDatasets(datasetsArray);
      } catch (err) {
        console.error('API Error:', err);
        setError('Failed to load datasets');
      } finally {
        setLoading(false);
      }
    }
    fetchDatasets();
  }, []);

  const fetchDocuments = async (datasetId) => {
    setDocumentsLoading(true);
    try {
      const res = await axios.get(`/datasets/${datasetId}/documents`);
      setDocuments(res.data);
      setSelectedDataset(datasetId);
    } catch (err) {
      console.error('Error fetching documents:', err);
      setError('Failed to load documents');
    } finally {
      setDocumentsLoading(false);
    }
  };

  const closeDocuments = () => {
    setSelectedDataset(null);
    setDocuments(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-700 mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg">Loading datasets...</p>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-red-600 text-lg font-medium">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="max-w-6xl mx-auto">
        <PageHeader 
          title="Vectorized Datasets"
          description="Real-time vector database collections with live metrics and document access"
        />
        
        <div className="px-4 sm:px-6 lg:px-8 pb-6 space-y-8">
          {/* Overview card */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-6 border-2 border-blue-200 transition-all duration-300 hover:-translate-y-1 hover:border-blue-400">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-900 to-blue-800 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4V7M4 7c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4M4 7c0-2.21 3.79-4 8.5-4s8.5 1.79 8.5 4" />
                </svg>
              </div>
              <h3 className="text-base font-bold text-blue-900 mb-2">Active Namespaces</h3>
              <div className="text-2xl font-bold text-blue-900 mb-1">{datasets?.length || 0}</div>
              <p className="text-gray-600 text-sm">Vector collections</p>
            </div>
            
            <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-6 border-2 border-blue-200 transition-all duration-300 hover:-translate-y-1 hover:border-blue-400">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-900 to-blue-800 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-base font-bold text-blue-900 mb-2">Total Vectors</h3>
              <div className="text-2xl font-bold text-blue-900 mb-1">
                {datasets?.reduce((sum, ds) => sum + (ds.vectors || 0), 0).toLocaleString()}
              </div>
              <p className="text-gray-600 text-sm">Embedded documents</p>
            </div>
            
            <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-6 border-2 border-blue-200 transition-all duration-300 hover:-translate-y-1 hover:border-blue-400">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-900 to-blue-800 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300 shadow-lg">
                <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <h3 className="text-base font-bold text-blue-900 mb-2">Data Sources</h3>
              <div className="text-2xl font-bold text-blue-900 mb-1">
                {datasets?.filter(ds => ds.category?.toLowerCase().includes('financial reports')).length || 0}
              </div>
              <p className="text-gray-600 text-sm">SEC Filing Companies</p>
            </div>
          </div>

          {/* Vector collections */}
          {datasets && datasets.length > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-blue-900">Vector Collections</h2>
                <span className="text-sm text-gray-600">{datasets.length} namespace{datasets.length !== 1 ? 's' : ''}</span>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                {datasets.map(ds => (
                  <div
                    key={ds.id || Math.random()}
                    className="group relative bg-gradient-to-br from-white to-blue-50/30 shadow-lg hover:shadow-2xl rounded-xl p-6 border-2 border-blue-200 transition-all duration-300 hover:-translate-y-2 hover:border-blue-400 overflow-hidden"
                  >
                    <div className="relative z-10">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3 flex-1">
                          <div className="w-12 h-12 bg-gradient-to-br from-blue-900 to-blue-800 rounded-lg flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300">
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4V7M4 7c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4M4 7c0-2.21 3.79-4 8.5-4s8.5 1.79 8.5 4" />
                            </svg>
                          </div>
                          <div>
                            <h4 className="text-base font-bold text-blue-900 leading-tight">
                              {ds.company_name || (() => {
                                const title = ds.title || 'Unknown Dataset';
                                // If title contains " - ", extract company name after it
                                if (title.includes(' - ')) {
                                  return title.split(' - ')[1];
                                }
                                // If title starts with "SEC Filings" or "Sec Filings", extract the rest
                                if (title.toLowerCase().startsWith('sec filings')) {
                                  const parts = title.split(/\s+/);
                                  // Return everything after "Sec Filings" or "SEC Filings"
                                  return parts.slice(2).join(' ') || title;
                                }
                                return title;
                              })()}
                            </h4>
                            <span className="inline-block px-2 py-0.5 bg-blue-900 text-white text-xs font-semibold rounded-full mt-1">
                              {ds.category || 'No Category'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 mb-4">
                        <div className="text-center p-3 bg-white/80 rounded-lg border border-blue-100 group-hover:border-blue-300 transition-colors duration-300">
                          <div className="flex items-center justify-center mb-1">
                            <svg className="w-4 h-4 text-blue-900 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                            </svg>
                            <div className="text-xs text-blue-900 font-semibold uppercase">Vectors</div>
                          </div>
                          <div className="text-lg font-bold text-blue-900">{ds.vectors?.toLocaleString() || '0'}</div>
                        </div>
                        <div className="text-center p-3 bg-white/80 rounded-lg border border-blue-100 group-hover:border-blue-300 transition-colors duration-300">
                          <div className="flex items-center justify-center mb-1">
                            <svg className="w-4 h-4 text-blue-900 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                            <div className="text-xs text-blue-900 font-semibold uppercase">Dims</div>
                          </div>
                          <div className="text-lg font-bold text-blue-900">{ds.dimension || 1536}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 mb-4 p-2 bg-gray-50 rounded-lg">
                        <svg className="w-4 h-4 text-gray-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                        </svg>
                        <div className="text-xs text-gray-600 font-mono truncate">
                          {ds.namespace || ds.id}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => fetchDocuments(ds.id)}
                          className="flex-1 flex items-center justify-center text-blue-900 hover:text-white hover:bg-blue-900 bg-white border-2 border-blue-200 hover:border-blue-900 rounded-lg px-3 py-2 font-semibold text-sm transition-all duration-300 shadow-sm hover:shadow-md"
                        >
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          View Docs
                        </button>
                        <button
                          onClick={() => navigate(`/use-cases/${ds.id}`)}
                          className="flex-1 flex items-center justify-center text-white bg-blue-900 hover:bg-blue-800 rounded-lg px-3 py-2 font-semibold text-sm transition-all duration-300 shadow-md hover:shadow-lg"
                        >
                          <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                          </svg>
                          Use Cases
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl p-8 border border-white/20">
              <div className="text-center py-12">
                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4V7M4 7c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4M4 7c0-2.21 3.79-4 8.5 4s8.5 1.79 8.5 4" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-gray-800 mb-2">No Vector Collections</h3>
                <p className="text-gray-600 mb-4">Get started by ingesting documents into your vector database</p>
                <button
                  onClick={() => navigate('/tools')}
                  className="px-6 py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl hover:from-blue-600 hover:to-blue-700 font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
                >
                  Go to Data Ingestion
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Documents Modal */}
        {selectedDataset && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden">
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <div className="flex items-center">
                  <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mr-4">
                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-gray-800">
                      {datasets.find(d => d.id === selectedDataset)?.title || 'Dataset Documents'}
                    </h3>
                    <p className="text-gray-600">
                      Namespace: <span className="font-mono text-sm">{documents?.namespace}</span> • 
                      {documents?.total_vectors.toLocaleString()} total vectors
                    </p>
                  </div>
                </div>
                <button
                  onClick={closeDocuments}
                  className="p-2 hover:bg-gray-100 rounded-xl transition-colors duration-200"
                >
                  <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
                {documentsLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-700 mr-3"></div>
                    <span className="text-gray-600">Loading documents...</span>
                  </div>
                ) : documents?.sample_documents ? (
                  <div className="space-y-4">
                    <div className="mb-6 p-4 bg-blue-50 rounded-xl">
                      <h4 className="font-semibold text-blue-900 mb-2">Sample Queryable Documents</h4>
                      <p className="text-blue-900 text-sm">These are real document IDs and metadata from your Pinecone namespace. You can use these in your workflows to query specific documents.</p>
                    </div>
                    
                    {documents.sample_documents.map((doc, idx) => (
                      <div key={doc.id} className="bg-gray-50 rounded-xl p-4 border-2 border-blue-100">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <h5 className="font-mono text-sm font-semibold text-gray-800 break-all">
                              {doc.id}
                            </h5>
                            <span className="inline-block px-2 py-1 bg-blue-100 text-blue-900 text-xs font-medium rounded mt-2">
                              Document #{idx + 1}
                            </span>
                          </div>
                          <button
                            onClick={() => navigator.clipboard.writeText(doc.id)}
                            className="p-1 hover:bg-gray-200 rounded text-gray-500 hover:text-gray-700 transition-colors"
                            title="Copy Document ID"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </button>
                        </div>

                        {doc.metadata && Object.keys(doc.metadata).length > 0 && (
                          <div className="space-y-2">
                            <h6 className="text-xs font-semibold text-gray-600 uppercase">Metadata</h6>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                              {Object.entries(doc.metadata).map(([key, value]) => (
                                <div key={key} className="bg-white p-2 rounded border">
                                  <span className="font-medium text-gray-700">{key}:</span>
                                  <span className="ml-1 text-gray-600 break-words">
                                    {typeof value === 'string' && value.length > 100 
                                      ? `${value.substring(0, 100)}...` 
                                      : String(value)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    <div className="text-center pt-4">
                      <p className="text-gray-500 text-sm">
                        Showing {documents.sample_documents.length} of {documents.total_vectors.toLocaleString()} total documents
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                    </div>
                    <h4 className="text-lg font-semibold text-gray-800 mb-2">No Documents Found</h4>
                    <p className="text-gray-600">This namespace appears to be empty or inaccessible.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Datasets;
