import React from 'react';
import PageHeader from '../components/PageHeader';

function About() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto">
        <PageHeader 
          title="About GPaaS" 
          description="Generative AI Platform as a Service"
        />

        <div className="px-4 sm:px-6 lg:px-8 pb-6 space-y-6">
          
          {/* Platform Description */}
          <div className="bg-white shadow-lg rounded-xl p-8 border-2 border-blue-100">
            <div className="mb-5">
              <h2 className="text-2xl font-bold text-blue-900 mb-2">Platform Overview</h2>
            </div>
            
            <div className="space-y-4 text-gray-700 leading-relaxed">
              <p>
                This platform demonstrates how enterprises can accelerate GenAI adoption by eliminating infrastructure complexity. 
                Teams ingest SEC filings via company tickers through an intuitive web interface and query them using natural language—the platform automates 
                document chunking, OpenAI embedding generation, and Pinecone vector storage behind the scenes.
              </p>
              
              <p>
                <strong className="text-blue-900">Pre-loaded datasets</strong> include curated SEC filings from January-October 2025 (AAPL, MSFT, GOOG, NVDA, TSLA), 
                providing query capabilities and tools for data processing and analysis. Role-based access controls (Admin, Data Owner, Business User, Auditor) 
                enforce enterprise governance—data ingestion is restricted to privileged roles while query execution remains accessible to all authorized users.
              </p>
            </div>
          </div>

          {/* Key Features */}
          <div className="bg-white shadow-lg rounded-xl p-8 border-2 border-blue-100">
            <h2 className="text-2xl font-bold text-blue-900 mb-6">Key Features</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              
              {/* Cloud-Native Architecture */}
              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Cloud-Native Architecture</h3>
                <p className="text-sm text-gray-700 mb-3">AWS-powered platform with containerized microservices on ECS Fargate</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <span className="text-xs px-2 py-1 bg-blue-100 text-blue-900 rounded-full font-medium">Auto-Scaling</span>
                  <span className="text-xs px-2 py-1 bg-blue-100 text-blue-900 rounded-full font-medium">Multi-AZ</span>
                  <span className="text-xs px-2 py-1 bg-blue-100 text-blue-900 rounded-full font-medium">CloudWatch</span>
                </div>
              </div>

              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Unified Vector Indexing</h3>
                <p className="text-sm text-gray-700">Pinecone vector database with multi-namespace architecture for secure data segregation</p>
              </div>

              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Agent-Based RAG</h3>
                <p className="text-sm text-gray-700">Lightweight agentic workflows with specialized agents for retrieval, synthesis, validation, and response generation</p>
              </div>

              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Microservices Architecture</h3>
                <p className="text-sm text-gray-700">Two FastAPI services: Ingestion (port 8001) and Query (port 8005) for independent scaling</p>
              </div>

              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Role-Based Access Control</h3>
                <p className="text-sm text-gray-700">Four user roles (Admin, Data Owner, Business User, Auditor) with granular permissions</p>
              </div>

              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Real-Time Analytics</h3>
                <p className="text-sm text-gray-700">Live dashboards tracking platform usage, use case metrics, and department adoption</p>
              </div>

              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Complete Audit Trails</h3>
                <p className="text-sm text-gray-700">Full source attribution with document metadata and retrieval context for compliance</p>
              </div>
            </div>
          </div>

          {/* Access Control & User Roles */}
          <div className="bg-white shadow-lg rounded-xl p-8 border-2 border-blue-100">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">Access Control & User Roles</h2>
            <p className="text-gray-700 mb-6 leading-relaxed">
              The platform implements role-based access control (RBAC) to ensure that sensitive operations 
              like data ingestion are restricted to authorized personnel only. Each role has specific permissions 
              designed to balance accessibility with security.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Platform Admin</h3>
                <ul className="text-sm text-gray-700 space-y-2">
                  <li className="flex items-start"><span className="mr-2">•</span>Full platform access and configuration</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Can ingest and delete data</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Manages users and permissions</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Access to all audit logs</li>
                </ul>
              </div>
              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Data Owner</h3>
                <ul className="text-sm text-gray-700 space-y-2">
                  <li className="flex items-start"><span className="mr-2">•</span>Can ingest data into platform</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Query platform and run AI workflows</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Export results from queries</li>
                  <li className="flex items-start"><span className="mr-2">•</span>No delete or admin privileges</li>
                </ul>
              </div>
              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Business User</h3>
                <ul className="text-sm text-gray-700 space-y-2">
                  <li className="flex items-start"><span className="mr-2">•</span>Query platform and view datasets</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Run AI workflows and use cases</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Export query results</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Cannot ingest or modify data</li>
                </ul>
              </div>
              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-100">
                <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center mb-4 shadow-md">
                  <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-blue-900 mb-3">Auditor</h3>
                <ul className="text-sm text-gray-700 space-y-2">
                  <li className="flex items-start"><span className="mr-2">•</span>Read-only access to platform</li>
                  <li className="flex items-start"><span className="mr-2">•</span>View datasets and query platform</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Access to audit logs and governance</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Cannot run AI workflows or ingest data</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Technology Stack */}
          <div className="bg-white shadow-lg rounded-xl p-8 border-2 border-blue-100">
            <h2 className="text-2xl font-bold text-blue-900 mb-6">Technology Stack</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-200">
                <h3 className="font-bold text-blue-900 text-lg mb-4">Frontend</h3>
                <div className="text-sm text-gray-800 space-y-2">
                  <div className="flex items-center"><span className="mr-2">▸</span>React 18</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Tailwind CSS</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>React Router</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Nivo Charts</div>
                </div>
              </div>
              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-200">
                <h3 className="font-bold text-blue-900 text-lg mb-4">Backend</h3>
                <div className="text-sm text-gray-800 space-y-2">
                  <div className="flex items-center"><span className="mr-2">▸</span>FastAPI</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Python 3.11</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Uvicorn</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Pydantic</div>
                </div>
              </div>
              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-200">
                <h3 className="font-bold text-blue-900 text-lg mb-4">AI/ML</h3>
                <div className="text-sm text-gray-800 space-y-2">
                  <div className="flex items-center"><span className="mr-2">▸</span>OpenAI GPT-4</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Pinecone Vector DB</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Custom Agents</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>RAG Pipeline</div>
                </div>
              </div>
              <div className="bg-white shadow-md rounded-xl p-6 border-2 border-blue-200">
                <h3 className="font-bold text-blue-900 text-lg mb-4">Infrastructure</h3>
                <div className="text-sm text-gray-800 space-y-2">
                  <div className="flex items-center"><span className="mr-2">▸</span>AWS VPC</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Load Balancer</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>CloudWatch</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>S3 Storage</div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default About;
