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
              <p className="text-gray-700 leading-relaxed mb-4">
                GPaaS (Generative AI Platform as a Service) is an enterprise-grade platform that eliminates the challenges organizations face when adopting generative AI at scale. Most organizations struggle with fragmented data across silos, ad hoc pipelines that result in inconsistent governance, and a need for deep expertise in machine learning and distributed systems. GPaaS addresses these challenges through a cloud-native, microservices architecture that federates your enterprise Data Lake, providing seamless access to structured, semi-structured, and unstructured datasets—all securely indexed into vector stores with robust entitlement controls and immutable lineage.
              </p>
              <p className="text-gray-700 leading-relaxed">
                This demonstration showcases GPaaS through the analysis of real-world financial documents. The platform automatically ingests SEC filings via Edgar API, preprocesses and embeds them using OpenAI's text-embedding-ada-002 model, and indexes them into Pinecone with secure namespace segregation. GPaaS incorporates an Agentic RAG layer powered by OpenAI Swarm for multi-agent orchestration, featuring specialized agents—retrievers, analysts, validators—that collaborate in coordinated workflows using GPT-4o-mini for LLM inference. These agents validate outputs and adapt to different models without re-engineering pipelines. Role-based access control ensures enterprise-grade governance, making every workflow auditable, reusable, and compliant.
              </p>
            </div>
          </div>

          {/* Why is GPaaS Needed? */}
          <div className="bg-white shadow-lg rounded-xl p-8 border-2 border-blue-100">
            <h2 className="text-2xl font-bold text-blue-900 mb-6">Why is GPaaS Needed?</h2>
            <div className="grid md:grid-cols-2 gap-6">
              
              {/* Enterprise Challenges */}
              <div>
                <div className="bg-blue-50 rounded-xl p-4 mb-4">
                  <h3 className="text-lg font-bold text-blue-900">Enterprise Challenges</h3>
                </div>
                
                <div className="space-y-4">
                  <div className="border-l-4 border-blue-400 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Complex Infrastructure Setup</h4>
                        <p className="text-sm text-gray-700">Setting up GenAI infrastructure requires specialized expertise in cloud architecture, vector databases, and ML operations.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-blue-400 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Security & Governance Concerns</h4>
                        <p className="text-sm text-gray-700">Enterprise-grade security, access control, and audit trails are complex to implement for AI systems.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-blue-400 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Scaling Difficulties</h4>
                        <p className="text-sm text-gray-700">Handling variable workloads while maintaining performance and controlling costs presents significant challenges.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-blue-400 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Lack of Domain Expertise</h4>
                        <p className="text-sm text-gray-700">Building specialized AI agents for financial analysis or risk assessment requires deep domain knowledge.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-blue-400 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✗</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">High Implementation Costs</h4>
                        <p className="text-sm text-gray-700">Building and maintaining a custom GenAI platform requires significant investment in infrastructure and personnel.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* How GPaaS Solves It */}
              <div>
                <div className="bg-blue-100 rounded-xl p-4 mb-4">
                  <h3 className="text-lg font-bold text-blue-900">How GPaaS Solves It</h3>
                </div>
                
                <div className="space-y-4">
                  <div className="border-l-4 border-blue-600 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Zero Infrastructure Setup</h4>
                        <p className="text-sm text-gray-700">Pre-configured environment with all necessary components—vector database, embedding generation, and intelligent agents.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-blue-600 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Enterprise-Grade Security Built-In</h4>
                        <p className="text-sm text-gray-700">Role-based access control, comprehensive audit trails, and secure data handling from day one.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-blue-600 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Auto-Scaling Cloud Architecture</h4>
                        <p className="text-sm text-gray-700">Cloud-agnostic design with automatic scaling based on usage patterns and workload demands.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-blue-600 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Pre-Built Domain Workflows</h4>
                        <p className="text-sm text-gray-700">Specialized multi-agent workflows for financial analysis and risk assessment ready to use immediately.</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-l-4 border-blue-600 pl-4">
                    <div className="flex items-start">
                      <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3 mt-1">
                        <span className="text-blue-700 text-xl">✓</span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-blue-900 mb-1">Predictable Pricing</h4>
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
            <div className="space-y-4">
              
              <div className="flex items-start">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-700 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Automated Processing Pipeline</h3>
                  <p className="text-gray-700">End-to-end document processing with intelligent RAG (Retrieval-Augmented Generation) workflows</p>
                </div>
              </div>

              <div className="flex items-start">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-700 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Built-in Governance & Security</h3>
                  <p className="text-gray-700">Role-based access control with granular permissions and comprehensive security protocols</p>
                </div>
              </div>

              <div className="flex items-start">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-700 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Managed Cloud Infrastructure</h3>
                  <p className="text-gray-700">Cloud-agnostic architecture with auto-scaling capabilities and high availability</p>
                </div>
              </div>

              <div className="flex items-start">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-700 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Multi-Agent Workflows</h3>
                  <p className="text-gray-700">Pre-configured specialized agents optimized for financial analysis and risk assessment</p>
                </div>
              </div>

              <div className="flex items-start">
                <div className="flex-shrink-0 w-12 h-12 bg-blue-700 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-blue-900 mb-2">Transparent Operations</h3>
                  <p className="text-gray-700">Complete audit trails, source attribution, and detailed metrics for quality assessment</p>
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
                onClick={() => navigate('/use-cases')}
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
