import React from 'react';
import PageHeader from '../components/PageHeader';
import { useNavigate } from 'react-router-dom';

function About() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto">
        <PageHeader 
          title="About GPaaS" 
          description="Generative AI Platform as a Service"
        />

        <div className="px-4 sm:px-6 lg:px-8 pb-6 space-y-6">
          
          {/* What is GPaaS? */}
          <div className="bg-white shadow-lg rounded-xl p-8 border-2 border-blue-100">
            <h2 className="text-2xl font-bold text-blue-900 mb-4">What is GPaaS?</h2>
            <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-6">
              <p className="text-gray-700 leading-relaxed">
                GPaaS is an enterprise-grade platform that eliminates infrastructure complexity for organizations looking to adopt and scale generative AI capabilities. Its cloud-native, microservices architecture federates enterprise data and delivers seamless access to structured, semi-structured, and unstructured data, all securely indexed in vector stores with strong entitlement controls.
              </p>
            </div>
          </div>

          {/* Why is GPaaS Needed? */}
          <div className="bg-white shadow-lg rounded-xl p-8 border-2 border-blue-100">
            <h2 className="text-2xl font-bold text-blue-900 mb-6">Why is GPaaS Needed?</h2>
            <div className="grid md:grid-cols-2 gap-6">
              
              {/* Enterprise Challenges */}
              <div>
                <div className="bg-red-50 rounded-xl p-4 mb-4 border-2 border-red-200">
                  <h3 className="text-lg font-bold text-red-900">Enterprise Challenges</h3>
                </div>
                
                <div className="space-y-4">
                  <div className="border-l-4 border-red-500 pl-4 bg-red-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-red-700 text-xl font-bold">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-red-900 mb-1">Complex Infrastructure Setup</h4>
                        <p className="text-sm text-gray-700">Setting up GenAI infrastructure requires specialized expertise in cloud architecture, vector databases, and ML operations.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-red-500 pl-4 bg-red-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-red-700 text-xl font-bold">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-red-900 mb-1">Governance & Security Concerns</h4>
                        <p className="text-sm text-gray-700">Complex procedures for AI pattern approval from Governance teams. Security, access control, and audit trails are complex to implement for AI systems.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-red-500 pl-4 bg-red-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-red-700 text-xl font-bold">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-red-900 mb-1">Scaling Difficulties</h4>
                        <p className="text-sm text-gray-700">Handling variable workloads while maintaining performance and controlling costs presents significant challenges.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-red-500 pl-4 bg-red-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-red-700 text-xl font-bold">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-red-900 mb-1">Lack of AI Expertise</h4>
                        <p className="text-sm text-gray-700">Building specialized AI agents for financial analysis or risk assessment requires AI/Cloud knowledge.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-red-500 pl-4 bg-red-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-red-700 text-xl font-bold">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-red-900 mb-1">High Implementation Costs</h4>
                        <p className="text-sm text-gray-700">Building and maintaining a custom GenAI platform requires significant investment in infrastructure and personnel.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* How GPaaS Solves It */}
              <div>
                <div className="bg-teal-50 rounded-xl p-4 mb-4 border-2 border-teal-200">
                  <h3 className="text-lg font-bold text-teal-900">How GPaaS Solves It</h3>
                </div>
                
                <div className="space-y-4">
                  <div className="border-l-4 border-teal-600 pl-4 bg-teal-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-teal-700 text-xl font-bold">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-teal-900 mb-1">Low Infrastructure Setup</h4>
                        <p className="text-sm text-gray-700">Pre-configured environment with all necessary components—vector database, embedding generation, and intelligent agents.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-teal-600 pl-4 bg-teal-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-teal-700 text-xl font-bold">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-teal-900 mb-1">Streamlined Governance & Security</h4>
                        <p className="text-sm text-gray-700">Compliance certified AI patterns and Role-based access control with granular permissions, comprehensive audit trails, and secure data access.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-teal-600 pl-4 bg-teal-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-teal-700 text-xl font-bold">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-teal-900 mb-1">Cloud-Native Architecture</h4>
                        <p className="text-sm text-gray-700">Cloud-agnostic design with automatic scaling based on usage patterns and workload demands.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-teal-600 pl-4 bg-teal-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-teal-700 text-xl font-bold">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-teal-900 mb-1">Pre-Built Agentic Workflows</h4>
                        <p className="text-sm text-gray-700">Ready-to-use specialized multi-agent workflows for relevant approved use cases. For instance, financial analysis and risk assessment workflows.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-teal-600 pl-4 bg-teal-50 p-3 rounded-r-lg">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-teal-700 text-xl font-bold">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-teal-900 mb-1">Predictable Pricing</h4>
                        <p className="text-sm text-gray-700">Clear cost structure with transparent monitoring of usage, eliminating unexpected infrastructure expenses.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>

          {/* Key Characteristics */}
          <div className="bg-white shadow-lg rounded-xl p-8 border-2 border-blue-100">
            <h2 className="text-2xl font-bold text-blue-900 mb-6">Key Characteristics</h2>
            <div className="grid md:grid-cols-2 gap-6">
              
              <div className="flex items-start p-4 bg-blue-50 rounded-lg">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Managed Cloud Infrastructure</h3>
                  <p className="text-sm text-gray-700">Cloud-agnostic architecture with auto-scaling capabilities and high availability</p>
                </div>
              </div>

              <div className="flex items-start p-4 bg-blue-50 rounded-lg">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Multi-Agent Workflows</h3>
                  <p className="text-sm text-gray-700">Pre-configured specialized agents optimized for financial analysis and risk assessment</p>
                </div>
              </div>

              <div className="flex items-start p-4 bg-blue-50 rounded-lg">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Federated Data Stores & Sharing</h3>
                  <p className="text-sm text-gray-700">Ready to use pre-vectorized datasets and more</p>
                </div>
              </div>

              <div className="flex items-start p-4 bg-blue-50 rounded-lg">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Transparent Operations</h3>
                  <p className="text-sm text-gray-700">Complete audit trails, source attribution, and detailed metrics for quality assessment</p>
                </div>
              </div>

              <div className="flex items-start p-4 bg-blue-50 rounded-lg">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Built-in Governance & Security</h3>
                  <p className="text-sm text-gray-700">Compliance certified AI patterns and Role-based access control with granular permissions</p>
                </div>
              </div>

            </div>
          </div>

          {/* Explore the Platform - Navigation Buttons */}
          <div className="bg-white shadow-lg rounded-xl p-8 border-2 border-blue-100">
            <h2 className="text-2xl font-bold text-blue-900 mb-6">Explore the Platform</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              
              <button
                onClick={() => navigate('/datasets')}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl p-6 transition-all transform hover:scale-105 shadow-lg"
              >
                <div className="flex flex-col items-center text-center">
                  <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                  </svg>
                  <h3 className="text-lg font-bold mb-2">Datasets</h3>
                  <p className="text-sm opacity-90">View pre-loaded SEC filings and available datasets</p>
                </div>
              </button>

              <button
                onClick={() => navigate('/use-cases/sec_filings_msft')}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl p-6 transition-all transform hover:scale-105 shadow-lg"
              >
                <div className="flex flex-col items-center text-center">
                  <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  <h3 className="text-lg font-bold mb-2">Use Cases</h3>
                  <p className="text-sm opacity-90">Run AI workflows like Financial Analysis and Risk Assessment</p>
                </div>
              </button>

              <button
                onClick={() => navigate('/tools')}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl p-6 transition-all transform hover:scale-105 shadow-lg"
              >
                <div className="flex flex-col items-center text-center">
                  <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <h3 className="text-lg font-bold mb-2">Tools</h3>
                  <p className="text-sm opacity-90">Access Document Summarizer, Search, and Platform Assistant</p>
                </div>
              </button>

              <button
                onClick={() => navigate('/governance')}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl p-6 transition-all transform hover:scale-105 shadow-lg"
              >
                <div className="flex flex-col items-center text-center">
                  <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <h3 className="text-lg font-bold mb-2">Governance</h3>
                  <p className="text-sm opacity-90">View access controls, user roles, and audit capabilities</p>
                </div>
              </button>

            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default About;
