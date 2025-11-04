import React from 'react';

function About() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-blue-600 mb-2">About GPaaS</h1>
          <p className="text-lg text-gray-600">
            Generative AI Platform as a Service
          </p>
        </div>

        <div className="space-y-6">
          
          {/* Platform Description */}
          <div className="bg-gradient-to-br from-slate-50 to-blue-50 shadow-lg rounded-xl p-8 border border-slate-200">
            <div className="mb-5">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Platform Overview</h2>
            </div>
            
            <div className="space-y-4 text-gray-700 leading-relaxed">
              <p>
                This platform demonstrates how enterprises can accelerate GenAI adoption by eliminating infrastructure complexity. 
                Teams ingest SEC filings via company tickers through an intuitive web interface and query them using natural language—the platform automates 
                document chunking, OpenAI embedding generation, and Pinecone vector storage behind the scenes.
              </p>
              
              <p>
                <strong className="text-gray-900">Pre-loaded datasets</strong> include curated SEC filings from January-October 2025 (AAPL, MSFT, GOOG, NVDA, TSLA), 
                providing query capabilities and tools for data processing and analysis. Role-based access controls (Admin, Data Owner, Business User, Auditor) 
                enforce enterprise governance—data ingestion is restricted to privileged roles while query execution remains accessible to all authorized users.
              </p>
            </div>
          </div>

          {/* Key Features */}
          <div className="bg-white shadow-lg rounded-xl p-8 border border-gray-200">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">Key Features</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              
              {/* Cloud-Native Architecture */}
              <div className="bg-gradient-to-br from-orange-50 to-orange-100 shadow-md rounded-xl p-6 border border-orange-200">
                <div className="w-14 h-14 bg-orange-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">☁️</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Cloud-Native Architecture</h3>
                <p className="text-sm text-gray-700 mb-3">AWS-powered platform with containerized microservices on ECS Fargate</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  <span className="text-xs px-2 py-1 bg-orange-200 text-orange-800 rounded-full font-medium">Auto-Scaling</span>
                  <span className="text-xs px-2 py-1 bg-orange-200 text-orange-800 rounded-full font-medium">Multi-AZ</span>
                  <span className="text-xs px-2 py-1 bg-orange-200 text-orange-800 rounded-full font-medium">CloudWatch</span>
                </div>
              </div>

              <div className="bg-gradient-to-br from-blue-50 to-blue-100 shadow-md rounded-xl p-6 border border-blue-200">
                <div className="w-14 h-14 bg-blue-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">🔍</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Unified Vector Indexing</h3>
                <p className="text-sm text-gray-700">Pinecone vector database with multi-namespace architecture for secure data segregation</p>
              </div>

              <div className="bg-gradient-to-br from-purple-50 to-purple-100 shadow-md rounded-xl p-6 border border-purple-200">
                <div className="w-14 h-14 bg-purple-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">🤖</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Agent-Based RAG</h3>
                <p className="text-sm text-gray-700">Lightweight agentic workflows with specialized agents for retrieval, synthesis, validation, and response generation</p>
              </div>

              <div className="bg-gradient-to-br from-teal-50 to-teal-100 shadow-md rounded-xl p-6 border border-teal-200">
                <div className="w-14 h-14 bg-teal-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">⚙️</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Microservices Architecture</h3>
                <p className="text-sm text-gray-700">Two FastAPI services: Ingestion (port 8001) and Query (port 8005) for independent scaling</p>
              </div>

              <div className="bg-gradient-to-br from-green-50 to-green-100 shadow-md rounded-xl p-6 border border-green-200">
                <div className="w-14 h-14 bg-green-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">🔐</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Role-Based Access Control</h3>
                <p className="text-sm text-gray-700">Four user roles (Admin, Data Owner, Business User, Auditor) with granular permissions</p>
              </div>

              <div className="bg-gradient-to-br from-cyan-50 to-cyan-100 shadow-md rounded-xl p-6 border border-cyan-200">
                <div className="w-14 h-14 bg-cyan-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">📊</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Real-Time Analytics</h3>
                <p className="text-sm text-gray-700">Live dashboards tracking platform usage, use case metrics, and department adoption</p>
              </div>

              <div className="bg-gradient-to-br from-red-50 to-red-100 shadow-md rounded-xl p-6 border border-red-200">
                <div className="w-14 h-14 bg-red-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">📋</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Complete Audit Trails</h3>
                <p className="text-sm text-gray-700">Full source attribution with document metadata and retrieval context for compliance</p>
              </div>
            </div>
          </div>

          {/* Access Control & User Roles */}
          <div className="bg-white shadow-lg rounded-xl p-8 border border-gray-200">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Access Control & User Roles</h2>
            <p className="text-gray-700 mb-6 leading-relaxed">
              The platform implements role-based access control (RBAC) to ensure that sensitive operations 
              like data ingestion are restricted to authorized personnel only. Each role has specific permissions 
              designed to balance accessibility with security.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 shadow-md rounded-xl p-6 border border-purple-200">
                <div className="w-14 h-14 bg-purple-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">👨‍💼</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Platform Admin</h3>
                <ul className="text-sm text-gray-700 space-y-2">
                  <li className="flex items-start"><span className="mr-2">•</span>Full platform access and configuration</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Can ingest and delete data</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Manages users and permissions</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Access to all audit logs</li>
                </ul>
              </div>
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 shadow-md rounded-xl p-6 border border-blue-200">
                <div className="w-14 h-14 bg-blue-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">👤</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Data Owner</h3>
                <ul className="text-sm text-gray-700 space-y-2">
                  <li className="flex items-start"><span className="mr-2">•</span>Can ingest data into platform</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Query platform and run AI workflows</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Export results from queries</li>
                  <li className="flex items-start"><span className="mr-2">•</span>No delete or admin privileges</li>
                </ul>
              </div>
              <div className="bg-gradient-to-br from-green-50 to-green-100 shadow-md rounded-xl p-6 border border-green-200">
                <div className="w-14 h-14 bg-green-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">👥</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Business User</h3>
                <ul className="text-sm text-gray-700 space-y-2">
                  <li className="flex items-start"><span className="mr-2">•</span>Query platform and view datasets</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Run AI workflows and use cases</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Export query results</li>
                  <li className="flex items-start"><span className="mr-2">•</span>Cannot ingest or modify data</li>
                </ul>
              </div>
              <div className="bg-gradient-to-br from-orange-50 to-orange-100 shadow-md rounded-xl p-6 border border-orange-200">
                <div className="w-14 h-14 bg-orange-500 rounded-xl flex items-center justify-center text-3xl mb-4 shadow-md">🔍</div>
                <h3 className="text-lg font-bold text-gray-800 mb-3">Auditor</h3>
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
          <div className="bg-white shadow-lg rounded-xl p-8 border border-gray-200">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">Technology Stack</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 shadow-md rounded-xl p-6 border-2 border-blue-300">
                <h3 className="font-bold text-blue-700 text-lg mb-4">Frontend</h3>
                <div className="text-sm text-gray-800 space-y-2">
                  <div className="flex items-center"><span className="mr-2">▸</span>React 18</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Tailwind CSS</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>React Router</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Nivo Charts</div>
                </div>
              </div>
              <div className="bg-gradient-to-br from-green-50 to-green-100 shadow-md rounded-xl p-6 border-2 border-green-300">
                <h3 className="font-bold text-green-700 text-lg mb-4">Backend</h3>
                <div className="text-sm text-gray-800 space-y-2">
                  <div className="flex items-center"><span className="mr-2">▸</span>FastAPI</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Python 3.11</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Uvicorn</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Pydantic</div>
                </div>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 shadow-md rounded-xl p-6 border-2 border-purple-300">
                <h3 className="font-bold text-purple-700 text-lg mb-4">AI/ML</h3>
                <div className="text-sm text-gray-800 space-y-2">
                  <div className="flex items-center"><span className="mr-2">▸</span>OpenAI GPT-4</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Pinecone Vector DB</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>Custom Agents</div>
                  <div className="flex items-center"><span className="mr-2">▸</span>RAG Pipeline</div>
                </div>
              </div>
              <div className="bg-gradient-to-br from-orange-50 to-orange-100 shadow-md rounded-xl p-6 border-2 border-orange-300">
                <h3 className="font-bold text-orange-700 text-lg mb-4">Infrastructure</h3>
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
