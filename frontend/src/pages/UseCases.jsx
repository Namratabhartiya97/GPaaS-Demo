import React, { useEffect, useState, useMemo, useRef } from 'react';
import axios from 'axios';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { useUser } from '../context/UserContext';

function UseCases() {
  const { datasetId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useUser();
  const [datasets, setDatasets] = useState([]);
  const [selectedDatasets, setSelectedDatasets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [workflows, setWorkflows] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [result, setResult] = useState(null);
  const [activeWorkflow, setActiveWorkflow] = useState(null);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState(null);
  const [userQuery, setUserQuery] = useState('');
  const [queryLoading, setQueryLoading] = useState(false);
  const [agentProgress, setAgentProgress] = useState([]);
  const [currentAgentIndex, setCurrentAgentIndex] = useState(-1);
  
  // Real-time execution logs
  const [executionLogs, setExecutionLogs] = useState([]);
  const [wsConnection, setWsConnection] = useState(null);
  const logsEndRef = useRef(null);
  
  // Log viewer state (keeping for backward compatibility but not showing separate modal)
  const [showLogViewer, setShowLogViewer] = useState(false);
  const [logViewerClientId, setLogViewerClientId] = useState(null);
  const [logViewerWorkflowName, setLogViewerWorkflowName] = useState('');

  // Auto-scroll logs to bottom
  useEffect(() => {
    if (logsEndRef.current && queryLoading) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [executionLogs, queryLoading]);

  // Restore query results when returning from Tools page
  useEffect(() => {
    const savedResults = sessionStorage.getItem('lastQueryResults');
    if (savedResults && !result) {
      try {
        const parsed = JSON.parse(savedResults);
        setResult(parsed.result);
        setUserQuery(parsed.query);
        setShowModal(true);
      } catch (e) {
        console.error('Failed to restore query results:', e);
      }
    }
  }, [location.pathname, location.key]); // Trigger on any navigation change

  // Sample questions for each workflow type and specific datasets
  const sampleQuestions = {
    'financial_analysis': {
      'sec_filings_nvda': [
        "What were NVIDIA's datacenter revenue and AI chip sales trends in 2024?",
        "How did NVIDIA's gaming segment perform in fiscal year 2024?",
        "What are NVIDIA's gross margins on AI accelerators in their latest 10-K filing?",
        "What are NVIDIA's key strategic partnerships for AI infrastructure in 2024?"
      ],
      'sec_filings_tsla': [
        "What were Tesla's total vehicle deliveries and production numbers in 2024?",
        "How did Tesla's energy generation and storage segment perform in fiscal 2024?",
        "What were Tesla's automotive gross margins excluding regulatory credits in 2024?",
        "What is Tesla's cash position and free cash flow in their latest 10-K filing?"
      ],
      'sec_filings_aapl': [
        "How is Apple complying with the DMA through changes to iOS iPadOS and the App Store?",
        "What are the risks of Apple's manufacturing being performed by outsourcing partners located primarily in Asia?",
        "How does Apple's manufacturing performed by outsourcing partners in China mainland and India impact the business?",
        "Where are Apple's outsourcing partners located and how does this affect manufacturing?"
      ],
      'sec_filings_msft': [
        "How did Microsoft's Intelligent Cloud segment perform in fiscal year 2024?",
        "What were Microsoft's productivity and business processes revenue in 2024?",
        "What are Microsoft's AI-related investments mentioned in recent filings?",
        "What were Microsoft's operating margins for each business segment in 2024?"
      ],
      'sec_filings_goog': [
        "How did Google's advertising revenue perform in 2024?",
        "What was YouTube's revenue contribution in Alphabet's 2024 financial results?",
        "What are Google Cloud's growth metrics compared to competitors?",
        "How much did Alphabet invest in AI and machine learning in 2024?"
      ],
      'default': [
        "What were the key financial highlights in 2024?",
        "How has revenue growth trended from 2023 to 2024?",
        "What are the main risk factors mentioned in the latest 10-K filing?",
        "What is the company's debt-to-equity ratio and liquidity position in 2024?"
      ]
    },
    'risk_assessment': {
      'sec_filings_nvda': [
        "What supply chain risks does NVIDIA identify for semiconductor manufacturing in 2024?",
        "How is NVIDIA addressing export control risks from US-China trade restrictions?",
        "What competitive risks does NVIDIA face in the AI accelerator market?",
        "How do geopolitical tensions affect NVIDIA's global chip sales in 2024?"
      ],
      'sec_filings_tsla': [
        "What production and manufacturing risks does Tesla identify in their 2024 filings?",
        "How is Tesla addressing battery supply chain and raw material cost risks?",
        "What regulatory and safety risks does Tesla face for autonomous driving technology?",
        "How do macroeconomic conditions and interest rates impact Tesla's vehicle demand in 2024?"
      ],
      'sec_filings_aapl': [
        "What are the principal competitive factors important to Apple including price and product and service features?",
        "What principal competitive factors does Apple face including product features and security features?",
        "What changes has Apple made to the App Store and iOS regarding alternative purchasing mechanisms in the EU?",
        "How does a strengthening U.S. dollar negatively affect Apple's net sales and gross margins?"
      ],
      'sec_filings_msft': [
        "What cybersecurity risks does Microsoft identify for cloud services?",
        "How is Microsoft addressing AI governance and regulatory compliance?",
        "What competitive risks does Microsoft face in the cloud market?",
        "How do geopolitical tensions affect Microsoft's international operations?"
      ],
      'default': [
        "What are the primary regulatory risks facing the company in 2024?",
        "How is the company addressing market volatility and economic uncertainty?",
        "What operational risks are identified in recent SEC filings?",
        "How do macroeconomic factors affect business performance in 2024?"
      ]
    }
  };

  // Generate cross-company sample questions when multiple datasets are selected
  const getCrossCompanyQuestions = (workflow_id, datasets) => {
    if (datasets.length <= 1) return null;
    
    // Get company names from datasets
    const companyNames = datasets.map(ds => {
      // Extract company name from title (e.g., "SEC Filings - Microsoft Corp." -> "Microsoft")
      const match = ds.title.match(/SEC Filings - (.+?)(?:\s+(?:Inc\.|Corp\.|LLC))?$/);
      return match ? match[1] : ds.title;
    });
    
    const companies = companyNames.join(' and ');
    
    if (workflow_id === 'financial_analysis') {
      return [
        `Compare ${companies}'s revenue growth and profitability trends in 2024`,
        `What are ${companies}'s AI-related investments mentioned in recent filings?`,
        `Compare ${companies}'s operating margins and cash flow positions`,
        `How do ${companies}'s strategic initiatives differ in their latest 10-K filings?`
      ];
    } else if (workflow_id === 'risk_assessment') {
      return [
        `Compare the key risks identified by ${companies} in their recent SEC filings`,
        `How do ${companies} address supply chain and operational risks differently?`,
        `What regulatory and compliance risks are common between ${companies}?`,
        `Compare ${companies}'s approaches to managing geopolitical risks`
      ];
    }
    
    return null;
  };

  // Available workflows based on dataset type
  const getWorkflowsForDataset = (dataset) => {
    if (!dataset) return [];
    
    const isFinancialData = dataset.category?.toLowerCase().includes('financial') || 
                           dataset.title?.toLowerCase().includes('sec') ||
                           dataset.namespace?.includes('sec_filings');
    
    const isResearchData = dataset.category?.toLowerCase().includes('research') ||
                          dataset.title?.toLowerCase().includes('research') ||
                          dataset.namespace?.includes('research');

    if (isFinancialData) {
      return [
        {
          id: 'financial_analysis',
          title: 'Financial Analysis',
          description: 'Analyze SEC filings, revenue trends, and financial performance metrics',
          agents: ['Data Retriever', 'Financial Analyzer', 'Trend Detector', 'Report Generator'],
          color: 'blue'
        },
        {
          id: 'risk_assessment', 
          title: 'Risk Assessment',
          description: 'Identify regulatory risks, market volatility, and operational challenges',
          agents: ['Risk Detector', 'Regulatory Scanner', 'Market Analyzer', 'Risk Reporter'],
          color: 'purple'
        }
      ];
    } else {
      // Default workflows for other data types
      return [
        {
          id: 'financial_analysis',
          title: 'Financial Analysis',
          description: 'Analyze documents and extract insights',
          agents: ['Data Retriever', 'Content Analyzer', 'Insight Generator'],
          color: 'blue'
        },
        {
          id: 'risk_assessment',
          title: 'Risk Assessment',
          description: 'Identify risks and assess impact',
          agents: ['Risk Detector', 'Risk Analyzer', 'Risk Reporter'],
          color: 'purple'
        }
      ];
    }
  };

  // Fetch datasets on mount
  useEffect(() => {
    async function fetchAll() {
      try {
        const res = await axios.get('/datasets');
        console.log('Workflows API Response:', res.data);
        const datasetsArray = res.data.datasets || res.data;
        console.log('Workflows Datasets Array:', datasetsArray);
        setDatasets(datasetsArray);
      } catch (e) {
        console.error('Workflows API Error:', e);
        setError('Failed to load datasets');
      } finally {
        setLoading(false);
      }
    }
    fetchAll();
  }, []);

  // When datasetId param changes, set selected datasets and workflows
  useEffect(() => {
    if (!datasets.length) return;
    
    if (datasetId) {
      const ds = datasets.find(d => d.id === datasetId);
      if (ds) {
        setSelectedDatasets([ds]);
        setWorkflows(getWorkflowsForDataset(ds));
      }
    } else {
      // If no datasetId in URL, default to first dataset
      setSelectedDatasets([datasets[0]]);
      setWorkflows(getWorkflowsForDataset(datasets[0]));
    }
    
    setSelectedWorkflowId(null);
    setUserQuery('');
  }, [datasetId, datasets]);

  // Helper to close modal and clear saved results
  const handleCloseModal = () => {
    setShowModal(false);
    sessionStorage.removeItem('lastQueryResults');
  };

  // Run query against selected workflow with real agent tracking from backend
  const runQuery = async (question = userQuery) => {
    // Frontend validation
    if (!question.trim()) {
      alert('Please enter a question');
      return;
    }
    
    if (question.trim().length < 3) {
      alert('Question must be at least 3 characters long');
      return;
    }
    
    if (question.length > 1000) {
      alert('Question must not exceed 1000 characters');
      return;
    }
    
    if (!selectedWorkflowId || selectedDatasets.length === 0) {
      alert('Please select at least one dataset and a workflow');
      return;
    }
    
    setQueryLoading(true);
    setResult(null);
    setShowModal(true);
    setExecutionLogs([]); // Clear previous logs

    const workflow = workflows.find(w => w.id === selectedWorkflowId);
    setActiveWorkflow(workflow);
    
    // Generate unique client_id for log streaming
    const clientId = `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    setLogViewerClientId(clientId);
    setLogViewerWorkflowName(workflow?.title || 'Workflow');
    
    // Establish WebSocket connection for real-time logs
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    // In local dev, connect to backend on port 8005; in AWS, use load balancer
    const isLocalDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const wsUrl = isLocalDev 
      ? `${protocol}//${window.location.hostname}:8005/ws/logs/${clientId}`
      : `${protocol}//${window.location.host}/ws/logs/${clientId}`;
    
    console.log('[WebSocket] Connecting to:', wsUrl);
    const ws = new WebSocket(wsUrl);
    setWsConnection(ws);
    
    // Create a promise that resolves when WebSocket is connected
    const wsConnected = new Promise((resolve, reject) => {
      ws.onopen = () => {
        console.log('[WebSocket] Connected for real-time logs');
        setExecutionLogs(prev => {
          const newLogs = [...prev, {
            timestamp: new Date().toISOString(),
            level: 'INFO',
            message: 'Connected to workflow execution'
          }];
          console.log('[WebSocket] Updated logs:', newLogs);
          return newLogs;
        });
        resolve();
      };
      
      ws.onerror = (error) => {
        console.error('[WebSocket] Connection error:', error);
        reject(error);
      };
      
      // Timeout after 5 seconds
      setTimeout(() => reject(new Error('WebSocket connection timeout')), 5000);
    });
    
    ws.onmessage = (event) => {
      try {
        const logData = JSON.parse(event.data);
        console.log('[WebSocket] Received log:', logData);
        if (logData.type === 'pong') return; // Ignore pong messages
        
        // Update logs
        setExecutionLogs(prev => {
          const newLogs = [...prev, logData];
          console.log('[WebSocket] Updated logs count:', newLogs.length);
          return newLogs;
        });
        
        // Update agent progress based on log messages
        const message = logData.message || '';
        
        // Define tasks for each agent step
        const agentTasks = {
          0: [ // Data Retrieval Specialist
            'Embedding user query with OpenAI text-embedding-ada-002',
            'Querying Pinecone vector database',
            'Calculating relevance scores',
            'Ranking and retrieving top documents'
          ],
          1: [ // Domain Analyst
            'Analyzing retrieved documents',
            'Extracting key insights',
            'Identifying trends and patterns',
            'Preparing analysis for synthesis'
          ],
          2: [ // Research Synthesizer
            'Integrating insights from previous agents',
            'Structuring comprehensive answer',
            'Adding inline source citations',
            'Validating answer completeness'
          ],
          3: [ // Metrics Analyst
            'Evaluating retrieval quality',
            'Assessing answer quality',
            'Measuring task completion',
            'Analyzing system performance'
          ]
        };
        
        // Helper to animate tasks for an agent
        const animateAgentTasks = (agentIndex, tasks) => {
          let taskIndex = 0;
          const intervalId = setInterval(() => {
            if (taskIndex < tasks.length) {
              setAgentProgress(prev => prev.map((agent, idx) => 
                idx === agentIndex 
                  ? { ...agent, currentTaskIndex: taskIndex, currentTaskMessage: tasks[taskIndex] }
                  : agent
              ));
              taskIndex++;
            } else {
              clearInterval(intervalId);
            }
          }, 800); // Cycle through tasks every 800ms
          
          // Store interval ID to clear later
          return intervalId;
        };
        
        if (message.includes('Step 1') || message.includes('Document Retrieval')) {
          setCurrentAgentIndex(0);
          setAgentProgress(prev => prev.map((agent, idx) => 
            idx === 0 
              ? { ...agent, status: 'running', message: 'Embedding query and searching Pinecone vector database...', tasks: agentTasks[0] } 
              : agent
          ));
          // Start animating tasks
          animateAgentTasks(0, agentTasks[0]);
        } else if (message.includes('Retrieved') && message.includes('documents successfully')) {
          setAgentProgress(prev => prev.map((agent, idx) => 
            idx === 0 
              ? { ...agent, status: 'completed', message: logData.message, currentTaskIndex: undefined, currentTaskMessage: undefined } 
              : agent
          ));
        } else if (message.includes('Step 2') || (message.includes('Analysis') && !message.includes('completed'))) {
          setCurrentAgentIndex(1);
          setAgentProgress(prev => prev.map((agent, idx) => {
            if (idx === 0) return { ...agent, status: 'completed', currentTaskIndex: undefined };
            if (idx === 1) return { ...agent, status: 'running', message: 'Analyzing retrieved documents...', tasks: agentTasks[1] };
            return agent;
          }));
          // Start animating tasks
          animateAgentTasks(1, agentTasks[1]);
        } else if (message.includes('Analysis completed') || message.includes('Assessment completed')) {
          setAgentProgress(prev => prev.map((agent, idx) => 
            idx === 1 
              ? { ...agent, status: 'completed', message: logData.message, currentTaskIndex: undefined, currentTaskMessage: undefined } 
              : agent
          ));
        } else if (message.includes('Step 3') || message.includes('Synthesis')) {
          setCurrentAgentIndex(2);
          setAgentProgress(prev => prev.map((agent, idx) => {
            if (idx === 0 || idx === 1) return { ...agent, status: 'completed', currentTaskIndex: undefined };
            if (idx === 2) return { ...agent, status: 'running', message: 'Generating comprehensive response with citations...', tasks: agentTasks[2] };
            return agent;
          }));
          // Start animating tasks
          animateAgentTasks(2, agentTasks[2]);
        } else if (message.includes('synthesis completed')) {
          setAgentProgress(prev => prev.map((agent, idx) => 
            idx === 2 
              ? { ...agent, status: 'completed', message: logData.message, currentTaskIndex: undefined, currentTaskMessage: undefined } 
              : agent
          ));
        } else if (message.includes('Step 4') || message.includes('Metrics')) {
          setCurrentAgentIndex(3);
          setAgentProgress(prev => prev.map((agent, idx) => {
            if (idx < 3) return { ...agent, status: 'completed', currentTaskIndex: undefined };
            if (idx === 3) return { ...agent, status: 'running', message: 'Evaluating quality and performance...', tasks: agentTasks[3] };
            return agent;
          }));
          // Start animating tasks
          animateAgentTasks(3, agentTasks[3]);
        } else if (message.includes('Metrics calculation completed')) {
          setAgentProgress(prev => prev.map((agent, idx) => 
            idx === 3 
              ? { ...agent, status: 'completed', message: logData.message, currentTaskIndex: undefined, currentTaskMessage: undefined } 
              : agent
          ));
        } else if (message.includes('Workflow completed successfully')) {
          setCurrentAgentIndex(3);
          setAgentProgress(prev => prev.map(agent => ({ ...agent, status: 'completed', currentTaskIndex: undefined, currentTaskMessage: undefined })));
        }
      } catch (error) {
        console.error('[WebSocket] Error parsing log:', error);
      }
    };
    
    ws.onclose = () => {
      console.log('[WebSocket] Disconnected');
      setExecutionLogs(prev => [...prev, {
        timestamp: new Date().toISOString(),
        level: 'INFO',
        message: 'Disconnected from workflow execution'
      }]);
    };
    
    // Initialize agent progress - updated order: Retrieval → Domain → Synthesis → Metrics
    const initialAgents = [
      { name: 'Data Retrieval Specialist', status: 'pending', message: '' },
      { name: 'Domain Analyst', status: 'pending', message: '' },
      { name: 'Research Synthesizer', status: 'pending', message: '' },
      { name: 'Metrics Analyst', status: 'pending', message: '' }
    ];
    setAgentProgress(initialAgents);
    setCurrentAgentIndex(-1);

    try {
      // Wait for WebSocket to connect before sending API request
      await wsConnected;
      console.log('[WebSocket] Connection established, sending API request');
      
      // Don't set agent progress here - it will be updated via WebSocket logs in real-time

      // Make API call to backend with client_id for log streaming
      // If multiple datasets selected, use first one for the URL but send all in the request body
      const primaryDatasetId = selectedDatasets[0].id;
      const allDatasetIds = selectedDatasets.map(ds => ds.id);
      
      const response = await fetch(`/workflows/${primaryDatasetId}/${selectedWorkflowId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: question,
          client_id: clientId,  // Pass client_id to backend
          dataset_ids: allDatasetIds  // Pass all selected dataset IDs
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: 'Query failed' }));
        
        // Handle rate limiting
        if (response.status === 429) {
          throw new Error(`Rate limit exceeded: ${errorData.detail}`);
        }
        
        // Handle validation errors
        if (response.status === 400) {
          throw new Error(errorData.detail || 'Invalid query');
        }
        
        throw new Error(errorData.detail || 'Query failed');
      }
      
      const data = await response.json();
      
      // Use real agent execution data to show detailed tasks after workflow completes
      if (data.agent_execution && Array.isArray(data.agent_execution)) {
        console.log('[DEBUG] Using real agent execution data from backend:', data.agent_execution);
        
        // Map backend agent data to frontend format with tasks and timing
        const realAgentProgress = data.agent_execution.map((agentExec) => ({
          name: agentExec.agent,
          status: 'completed',
          message: getAgentMessageFromDetails(agentExec.agent, agentExec.details, agentExec.status),
          details: agentExec.details,
          tasks: agentExec.tasks || [],
          time_taken: agentExec.time_taken || null
        }));
        
        // Small delay before showing task details
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Animate through tasks for each agent to show what was done
        for (let i = 0; i < realAgentProgress.length; i++) {
          const currentAgent = realAgentProgress[i];
          
          // If agent has tasks, animate through them
          if (currentAgent.tasks && currentAgent.tasks.length > 0) {
            for (let taskIdx = 0; taskIdx < currentAgent.tasks.length; taskIdx++) {
              // Show current task
              setAgentProgress(realAgentProgress.map((agent, idx) => {
                if (idx < i) return agent;
                if (idx === i) return { 
                  ...agent, 
                  currentTaskIndex: taskIdx,
                  currentTaskMessage: agent.tasks[taskIdx]
                };
                return agent;
              }));
              
              // Pause for each task
              await new Promise(resolve => setTimeout(resolve, 800));
            }
          }
          
          // Mark tasks as shown
          setAgentProgress(realAgentProgress.map((agent, idx) => 
            idx <= i ? { ...agent, currentTaskIndex: undefined } : agent
          ));
        }
        
        // Set final state with all agents completed
        setAgentProgress(realAgentProgress);
      }
      
      const queryResult = {
        answer: data.answer || 'Analysis completed successfully',
        sources: data.sources || [],
        agents: data.agents || [],
        agent_execution: data.agent_execution || [],
        metrics: data.metrics || null
      };
      setResult(queryResult);
      
      // Save results to sessionStorage for restoration when returning from Tools
      sessionStorage.setItem('lastQueryResults', JSON.stringify({
        result: queryResult,
        query: question
      }));
    } catch (error) {
      console.error('Query error:', error);
      
      // Determine error type and show appropriate message
      let errorTitle = 'Error';
      let errorMessage = error.message || 'Could not process your query. Please try again.';
      let errorType = 'general';
      
      if (error.message.includes('Rate limit exceeded')) {
        errorTitle = 'Rate Limit Exceeded';
        errorType = 'rate_limit';
      } else if (error.message.includes('disallowed content') || error.message.includes('Invalid query')) {
        errorTitle = 'Invalid Input';
        errorType = 'validation';
      } else if (error.message.includes('Query contains')) {
        errorTitle = 'Blocked by Guardrails';
        errorType = 'blocked';
      }
      
      setResult({
        answer: errorMessage,
        sources: [],
        error: true,
        errorType: errorType,
        errorTitle: errorTitle
      });
    } finally {
      setQueryLoading(false);
      setCurrentAgentIndex(-1);
      
      // Close WebSocket connection
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    }
  };

  // Get descriptive message from backend agent details
  const getAgentMessageFromDetails = (agentName, details, status) => {
    if (!details) {
      return status === 'completed' ? `${agentName} completed successfully` : `${agentName} is working...`;
    }
    
    // Build message from details
    const parts = [];
    if (details.retrieved_docs !== undefined) parts.push(`Retrieved ${details.retrieved_docs} documents`);
    if (details.avg_score !== undefined) parts.push(`Avg score: ${details.avg_score.toFixed(3)}`);
    if (details.precision !== undefined) parts.push(`Precision: ${(details.precision * 100).toFixed(1)}%`);
    if (details.ndcg !== undefined) parts.push(`NDCG: ${details.ndcg.toFixed(3)}`);
    if (details.diversity !== undefined) parts.push(`Diversity: ${details.diversity.toFixed(3)}`);
    if (details.sources_analyzed !== undefined) parts.push(`Analyzed ${details.sources_analyzed} sources`);
    if (details.overall_quality !== undefined) parts.push(`Quality: ${(details.overall_quality * 100).toFixed(1)}%`);
    if (details.faithfulness !== undefined && details.faithfulness !== null) parts.push(`Faithfulness: ${(details.faithfulness * 100).toFixed(1)}%`);
    
    return parts.length > 0 ? parts.join(' • ') : `${agentName} ${status}`;
  };

  // Get descriptive message for each agent step
  const getAgentMessage = (agentName, status) => {
    const messages = {
      'Data Retriever': {
        running: 'Searching Pinecone vector database...',
        completed: 'Retrieved relevant documents from namespace'
      },
      'Data Retrieval Agent': {
        running: 'Searching vector database for relevant content...',
        completed: 'Found matching documents in knowledge base'
      },
      'Search Agent': {
        running: 'Performing semantic search across documents...',
        completed: 'Identified relevant research papers and content'
      },
      'Financial Analyzer': {
        running: 'Analyzing financial metrics and trends...',
        completed: 'Extracted key financial insights'
      },
      'Financial Extraction Agent': {
        running: 'Extracting financial data and metrics...',
        completed: 'Parsed financial information successfully'
      },
      'Relevance Scoring Agent': {
        running: 'Scoring document relevance to query...',
        completed: 'Ranked documents by relevance score'
      },
      'Trend Detector': {
        running: 'Identifying patterns and trends...',
        completed: 'Detected significant trends in data'
      },
      'Analysis Agent': {
        running: 'Performing comprehensive analysis...',
        completed: 'Generated analytical insights'
      },
      'Synthesis Agent': {
        running: 'Synthesizing information from multiple sources...',
        completed: 'Created comprehensive synthesis'
      },
      'Report Generator': {
        running: 'Generating final report with citations...',
        completed: 'Compiled final analysis report'
      },
      'Report Generation Agent': {
        running: 'Generating detailed report...',
        completed: 'Finalized comprehensive report'
      },
      'Citation Agent': {
        running: 'Adding proper citations and references...',
        completed: 'Added source citations and references'
      }
    };
    
    return messages[agentName]?.[status] || `${status === 'running' ? 'Processing' : 'Completed'} ${agentName}`;
  };

  // Simulate progress for a workflow run
  const runWorkflow = async wf => {
    setSelectedWorkflowId(wf.id);
    setUserQuery('');
    // Don't auto-run, just select the workflow
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg">Loading workflows...</p>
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
          <button
            onClick={() => navigate('/datasets')}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors duration-200"
          >
            Back to Datasets
          </button>
        </div>
      </div>
    );
  }
  if (selectedDatasets.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </div>
          <p className="text-gray-500 text-lg">No datasets found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="max-w-6xl mx-auto">
        <PageHeader 
          title="Use Cases"
          description="Intelligent document analysis and data processing pipelines"
        />
        
        <div className="px-4 sm:px-6 lg:px-8 pb-6 space-y-8">
          {/* Dataset selector at the top */}
          <div className="bg-white shadow-xl rounded-xl p-8 border-2 border-blue-100">
            <div className="flex items-center mb-6">
              <div className="w-10 h-10 bg-blue-900 rounded-xl flex items-center justify-center mr-4">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4V7M4 7c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4M4 7c0-2.21 3.79-4 8.5-4s8.5 1.79 8.5 4" />
                </svg>
              </div>
              <div>
                <h3 className="text-2xl font-semibold text-blue-900">Select Datasets</h3>
                <p className="text-sm text-gray-600 mt-1">Select one or more datasets for cross-company analysis</p>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {datasets.map(ds => {
                const isSelected = selectedDatasets.some(selected => selected.id === ds.id);
                
                return (
                  <div
                    key={ds.id}
                    onClick={() => {
                      if (isSelected) {
                        // Deselect if already selected (but keep at least one selected)
                        if (selectedDatasets.length > 1) {
                          const remaining = selectedDatasets.filter(d => d.id !== ds.id);
                          setSelectedDatasets(remaining);
                          // Update workflows based on first remaining dataset
                          setWorkflows(getWorkflowsForDataset(remaining[0]));
                        }
                      } else {
                        // Add to selection
                        const newSelection = [...selectedDatasets, ds];
                        setSelectedDatasets(newSelection);
                        // Update workflows based on first dataset
                        setWorkflows(getWorkflowsForDataset(newSelection[0]));
                      }
                      // Don't navigate - keep multi-selection in state only
                      // This prevents the useEffect from resetting the selection
                    }}
                    className={`group cursor-pointer bg-white shadow-lg hover:shadow-xl rounded-xl p-4 border transition-all duration-300 hover:-translate-y-1 ${
                      isSelected
                        ? 'border-blue-400 ring-2 ring-blue-400/30 bg-blue-50' 
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-blue-900 group-hover:text-blue-600 transition-colors duration-300">
                        {ds.title}
                      </h4>
                      {isSelected && (
                        <div className="flex items-center gap-2">
                          <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                          <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
                        </div>
                      )}
                    </div>
                    <p className="text-sm text-gray-600">{ds.category}</p>
                    <div className="mt-2 text-xs text-gray-500">
                      {ds.vectors ? ds.vectors.toLocaleString() : '0'} vectors
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Available workflows for selected datasets */}
          {selectedDatasets.length > 0 && (
            <div className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl p-8 border border-white/20">
              <div className="flex items-center mb-6">
                <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center mr-4">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-2xl font-semibold text-blue-900">Available Use Cases</h3>
                  <p className="text-gray-600">
                    for {selectedDatasets.length === 1 
                      ? selectedDatasets[0].title 
                      : `${selectedDatasets.length} datasets: ${selectedDatasets.map(d => d.title).join(', ')}`
                    }
                  </p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {workflows.map(wf => (
                  <div
                    key={wf.id}
                    onClick={() => setSelectedWorkflowId(wf.id === selectedWorkflowId ? null : wf.id)}
                    className={`group cursor-pointer bg-white shadow-lg hover:shadow-xl rounded-xl p-6 border transition-all duration-300 hover:-translate-y-1 ${
                      selectedWorkflowId === wf.id 
                        ? `border-blue-400 ring-2 ring-blue-400/30 bg-blue-50` 
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex-1">
                        <h4 className="text-lg font-bold text-blue-900 mb-2 group-hover:text-blue-600 transition-colors duration-300">
                          {wf.title}
                        </h4>
                        <p className="text-sm text-gray-600 leading-relaxed">{wf.description}</p>
                      </div>
                    {selectedWorkflowId === wf.id && (
                      <div className={`w-3 h-3 bg-${wf.color}-500 rounded-full animate-pulse`}></div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}          {/* Selected workflow interface */}
          {selectedWorkflowId && (
            <div className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl p-8 border border-white/20">
              {(() => {
                const workflow = workflows.find(w => w.id === selectedWorkflowId);
                
                // Get dataset-specific sample questions
                let workflowSamples = [];
                const workflowQuestions = sampleQuestions[workflow.id];
                
                // Check if multiple datasets are selected for cross-company questions
                if (selectedDatasets.length > 1) {
                  const crossCompanyQuestions = getCrossCompanyQuestions(workflow.id, selectedDatasets);
                  if (crossCompanyQuestions) {
                    workflowSamples = crossCompanyQuestions;
                  }
                } else if (workflowQuestions) {
                  if (Array.isArray(workflowQuestions)) {
                    // Simple array for research_synthesis
                    workflowSamples = workflowQuestions;
                  } else {
                    // Object with dataset-specific questions
                    // Use first selected dataset for sample questions
                    workflowSamples = workflowQuestions[selectedDatasets[0]?.id] || 
                                     workflowQuestions['default'] || 
                                     [];
                  }
                } else {
                  // Fallback to default financial analysis questions
                  workflowSamples = sampleQuestions['financial_analysis']['default'] || [];
                }
                
                const colorClass = 'blue'; // Use blue for all workflows
                
                return (
                  <>
                    <div className="flex items-center mb-6">
                      <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center mr-4">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16l2.879-2.879m0 0a3 3 0 104.243-4.242 3 3 0 00-4.243 4.242zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <h3 className="text-2xl font-semibold text-blue-900">{workflow.title}</h3>
                    </div>
                    
                    <div className="flex flex-col gap-6">
                      <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="text-lg font-semibold text-blue-900">
                            {selectedDatasets.length > 1 ? 'Cross-Company Comparison Questions' : 'Sample Questions'}
                          </h4>
                          {selectedDatasets.length > 1 && (
                            <span className="text-xs bg-blue-200 text-blue-800 px-2 py-1 rounded-full">
                              {selectedDatasets.length} datasets
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {workflowSamples.map((question, idx) => (
                            <button
                              key={idx}
                              onClick={() => setUserQuery(question)}
                              className={`text-left text-sm text-${colorClass}-600 hover:text-${colorClass}-800 hover:bg-${colorClass}-100 p-3 rounded-lg transition-colors duration-200 border border-${colorClass}-200`}
                            >
                              "{question}"
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="block text-sm font-semibold text-gray-700">Your Question</label>
                          <div className="flex items-center space-x-3">
                            <span className={`text-xs font-medium ${
                              userQuery.length > 1000 ? 'text-red-600' :
                              userQuery.length > 900 ? 'text-yellow-600' : 'text-gray-500'
                            }`}>
                              {userQuery.length} / 1000
                            </span>
                            <div className="group relative flex items-center">
                              <div className="relative">
                                <svg className="w-5 h-5 text-green-600 animate-pulse" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M12 2a10 10 0 00-10 10 10 10 0 0010 10 10 10 0 0010-10A10 10 0 0012 2zm-1 14.5l-3.5-3.5 1.4-1.4L11 13.7l4.1-4.1 1.4 1.4-5.5 5.5z"/>
                                </svg>
                                <span className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-ping"></span>
                              </div>
                              <span className="ml-1.5 text-xs font-semibold text-green-600">Protected</span>
                              <div className="absolute right-0 top-7 w-72 bg-gray-900 text-white text-xs rounded-lg p-4 shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 border border-green-500/30">
                                <div className="font-bold mb-3 text-sm flex items-center">
                                  <svg className="w-4 h-4 mr-2 text-green-400" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M12 2a10 10 0 00-10 10 10 10 0 0010 10 10 10 0 0010-10A10 10 0 0012 2zm-1 14.5l-3.5-3.5 1.4-1.4L11 13.7l4.1-4.1 1.4 1.4-5.5 5.5z"/>
                                  </svg>
                                  Active Security Guardrails
                                </div>
                                <ul className="space-y-2 text-gray-200">
                                  <li className="flex items-start">
                                    <span className="text-green-400 mr-2 flex-shrink-0">•</span>
                                    <span><strong>Input validation:</strong> 3-1000 characters enforced</span>
                                  </li>
                                  <li className="flex items-start">
                                    <span className="text-green-400 mr-2 flex-shrink-0">•</span>
                                    <span><strong>XSS & SQL injection:</strong> Blocked automatically</span>
                                  </li>
                                  <li className="flex items-start">
                                    <span className="text-green-400 mr-2 flex-shrink-0">•</span>
                                    <span><strong>Rate limiting:</strong> 20/min, 100/hr per IP</span>
                                  </li>
                                  <li className="flex items-start">
                                    <span className="text-green-400 mr-2 flex-shrink-0">•</span>
                                    <span><strong>Content sanitization:</strong> All queries filtered</span>
                                  </li>
                                </ul>
                              </div>
                            </div>
                          </div>
                        </div>
                        <textarea
                          value={userQuery}
                          onChange={(e) => setUserQuery(e.target.value)}
                          placeholder={`Ask about ${workflow.title.toLowerCase()}...`}
                          maxLength={1000}
                          className={`w-full border-2 rounded-xl p-3 bg-white focus:ring-4 transition-all duration-300 h-32 resize-none ${
                            userQuery.length > 1000 ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' :
                            userQuery.length > 900 ? 'border-yellow-500 focus:border-yellow-500 focus:ring-yellow-500/20' :
                            `border-gray-200 focus:border-${colorClass}-500 focus:ring-${colorClass}-500/20`
                          }`}
                        />
                        {userQuery.length < 3 && userQuery.length > 0 && (
                          <p className="text-xs text-red-600 mt-1 flex items-center">
                            <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            Question must be at least 3 characters long
                          </p>
                        )}
                        {userQuery.length > 1000 && (
                          <p className="text-xs text-red-600 mt-1 flex items-center">
                            <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                            Question exceeds maximum length of 1000 characters
                          </p>
                        )}
                      </div>

                      <button
                        onClick={() => runQuery()}
                        disabled={!userQuery.trim() || queryLoading}
                        className="w-full px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-0.5"
                      >
                        {queryLoading ? (
                          <div className="flex items-center justify-center">
                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Analyzing...
                          </div>
                        ) : `Run ${workflow.title}`}
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Enhanced Modal */}
      {showModal && activeWorkflow && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-50 p-4">
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="bg-white border-b border-gray-200 px-6 py-4 flex-shrink-0">
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-blue-600">Workflow Execution</h3>
                <button
                  onClick={handleCloseModal}
                  className="text-gray-400 hover:text-gray-600 transition-colors duration-200"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-blue-500 text-sm mt-1">{activeWorkflow.title}</p>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              {queryLoading ? (
                <div className="space-y-6">
                  <div className="text-center">
                    <h3 className="text-lg font-semibold text-blue-900 mb-2">Processing Your Query</h3>
                    <p className="text-gray-600">Running {activeWorkflow.title} workflow</p>
                  </div>
                  
                  {/* Agent Chain Progress */}
                  <div className="bg-blue-50 rounded-xl p-6">
                    <h4 className="font-semibold text-blue-900 mb-4 flex items-center">
                      <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      Agent Pipeline Progress
                    </h4>
                    <div className="space-y-4">
                      {agentProgress.map((agent, index) => {
                        console.log(`[DEBUG] Rendering agent ${index}:`, agent.name, 'Tasks:', agent.tasks, 'Status:', agent.status);
                        return (
                        <div key={index} className="bg-white rounded-lg p-4 border-2 border-gray-200 transition-all duration-300">
                          <div className="flex items-center space-x-3 mb-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-300 ${
                              agent.status === 'completed' ? 'bg-green-500 shadow-lg shadow-green-500/30' :
                              agent.status === 'running' ? 'bg-blue-500 shadow-lg shadow-blue-500/30' : 'bg-gray-300'
                            }`}>
                              {agent.status === 'completed' ? (
                                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              ) : agent.status === 'running' ? (
                                <div className="relative">
                                  <div className="w-4 h-4 bg-white rounded-full animate-pulse"></div>
                                  <div className="absolute inset-0 w-4 h-4 bg-white rounded-full animate-ping opacity-75"></div>
                                </div>
                              ) : (
                                <div className="w-4 h-4 bg-gray-500 rounded-full"></div>
                              )}
                            </div>
                            <div className="flex-1">
                              <div className={`font-bold text-base flex items-center justify-between ${
                                agent.status === 'completed' ? 'text-green-700' :
                                agent.status === 'running' ? 'text-blue-700' : 'text-gray-500'
                              }`}>
                                <span>{agent.name}</span>
                                {agent.time_taken && (
                                  <span className="text-xs font-semibold px-2 py-1 bg-gray-100 rounded-full text-gray-600">
                                    {agent.time_taken}s
                                  </span>
                                )}
                              </div>
                            </div>
                            {agent.status === 'running' && (
                              <div className="w-5 h-5 flex-shrink-0">
                                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                              </div>
                            )}
                          </div>
                          
                          {/* Current task message for running agent */}
                          {agent.status === 'running' && agent.currentTaskMessage && (
                            <div className="ml-13 mb-3 p-3 bg-blue-50 border-l-4 border-blue-500 rounded-r-lg">
                              <div className="flex items-center space-x-2">
                                <svg className="w-4 h-4 text-blue-600 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                </svg>
                                <span className="text-sm font-medium text-blue-800">{agent.currentTaskMessage}</span>
                              </div>
                            </div>
                          )}
                          
                          {/* Task list */}
                          {agent.tasks && agent.tasks.length > 0 ? (
                            <div className="ml-13 mt-2 space-y-2">
                              {agent.tasks.map((task, taskIdx) => {
                                const isCurrentTask = agent.status === 'running' && agent.currentTaskIndex === taskIdx;
                                const isCompletedTask = agent.status === 'completed' || (agent.status === 'running' && taskIdx < (agent.currentTaskIndex || 0));
                                const isPendingTask = agent.status === 'pending' || (agent.status === 'running' && taskIdx > (agent.currentTaskIndex || 0));
                                
                                return (
                                  <div key={taskIdx} className={`flex items-start space-x-2 text-sm p-2 rounded transition-all duration-300 ${
                                    isCurrentTask ? 'bg-blue-50 border-l-2 border-blue-500 pl-3' : ''
                                  }`}>
                                    <span className={`mt-0.5 font-bold transition-all duration-300 ${
                                      isCompletedTask ? 'text-green-500' :
                                      isCurrentTask ? 'text-blue-600 text-base' : 'text-gray-400'
                                    }`}>
                                      {isCompletedTask ? '✓' : 
                                       isCurrentTask ? '↻' : '○'}
                                    </span>
                                    <span className={`transition-all duration-300 ${
                                      isCompletedTask ? 'text-gray-600 line-through' :
                                      isCurrentTask ? 'text-blue-800 font-semibold' : 'text-gray-400'
                                    }`}>
                                      {task}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            /* Fallback when tasks are not available */
                            <div className="ml-13 mt-2">
                              <div className="text-sm text-gray-600 italic">
                                {agent.status === 'running' ? 'Processing...' : 
                                 agent.status === 'completed' ? 'Completed' : 
                                 'Pending'}
                              </div>
                            </div>
                          )}
                          
                          {/* Legacy message fallback */}
                          {!agent.tasks && agent.message && (
                            <div className="ml-13 text-sm text-gray-600 mt-1">{agent.message}</div>
                          )}
                        </div>
                      )})}
                    </div>
                  </div>
                  
                  {/* Execution Logs Section - Always show during execution */}
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 max-h-64 overflow-y-auto">
                    <h4 className="font-semibold text-blue-900 mb-3 flex items-center sticky top-0 bg-blue-50 pb-2">
                      <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      Execution Logs {executionLogs.length > 0 && `(${executionLogs.length})`}
                    </h4>
                    <div className="space-y-1 font-mono text-xs">
                      {executionLogs.length === 0 ? (
                        <div className="text-gray-500 italic py-2">
                          Waiting for logs from backend...
                        </div>
                      ) : (
                        executionLogs.map((log, index) => {
                          const timestamp = new Date(log.timestamp).toLocaleTimeString('en-US', {
                            hour12: false,
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                            fractionalSecondDigits: 3
                          });
                          
                          const levelColor = {
                            'ERROR': 'text-red-700 bg-red-100',
                            'WARNING': 'text-yellow-800 bg-yellow-100',
                            'DEBUG': 'text-gray-600 bg-gray-100',
                            'INFO': 'text-blue-700 bg-blue-100'
                          }[log.level] || 'text-gray-700 bg-gray-100';
                          
                          return (
                            <div key={index} className="text-gray-800 hover:bg-blue-100 p-2 rounded transition-colors border-l-2 border-blue-300">
                              <span className="text-gray-500 font-semibold">[{timestamp}]</span>
                              {' '}
                              <span className={`font-bold px-2 py-0.5 rounded ${levelColor}`}>{log.level}</span>
                              {': '}
                              <span className="text-gray-900">{log.message}</span>
                            </div>
                          );
                        })
                      )}
                      <div ref={logsEndRef} />
                    </div>
                  </div>
                </div>
              ) : result ? (
                <div className="space-y-6">
                  {/* Error Display */}
                  {result.error ? (
                    <div className={`rounded-xl border-2 shadow-lg overflow-hidden ${
                      result.errorType === 'rate_limit' ? 'border-yellow-500 bg-yellow-50' :
                      result.errorType === 'blocked' ? 'border-red-500 bg-red-50' :
                      result.errorType === 'validation' ? 'border-orange-500 bg-orange-50' :
                      'border-gray-500 bg-gray-50'
                    }`}>
                      <div className={`px-6 py-4 ${
                        result.errorType === 'rate_limit' ? 'bg-yellow-100 border-b border-yellow-300' :
                        result.errorType === 'blocked' ? 'bg-red-100 border-b border-red-300' :
                        result.errorType === 'validation' ? 'bg-orange-100 border-b border-orange-300' :
                        'bg-gray-100 border-b border-gray-300'
                      }`}>
                        <div className="flex items-center">
                          <svg className={`w-6 h-6 mr-2 ${
                            result.errorType === 'rate_limit' ? 'text-yellow-700' :
                            result.errorType === 'blocked' ? 'text-red-700' :
                            result.errorType === 'validation' ? 'text-orange-700' :
                            'text-gray-700'
                          }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                          </svg>
                          <h4 className={`text-lg font-bold ${
                            result.errorType === 'rate_limit' ? 'text-yellow-900' :
                            result.errorType === 'blocked' ? 'text-red-900' :
                            result.errorType === 'validation' ? 'text-orange-900' :
                            'text-gray-900'
                          }`}>{result.errorTitle || 'Error'}</h4>
                        </div>
                      </div>
                      
                      <div className="p-6 bg-white">
                        <p className={`text-base leading-relaxed mb-4 ${
                          result.errorType === 'rate_limit' ? 'text-yellow-800' :
                          result.errorType === 'blocked' ? 'text-red-800' :
                          result.errorType === 'validation' ? 'text-orange-800' :
                          'text-gray-800'
                        }`}>{result.answer}</p>
                        
                        {result.errorType === 'rate_limit' && (
                          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                            <p className="text-sm text-yellow-800 font-semibold mb-2">Rate Limits:</p>
                            <ul className="text-sm text-yellow-700 space-y-1">
                              <li>• Maximum 20 requests per minute</li>
                              <li>• Maximum 100 requests per hour</li>
                              <li>• Please wait a moment before trying again</li>
                            </ul>
                          </div>
                        )}
                        
                        {result.errorType === 'blocked' && (
                          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                            <p className="text-sm text-red-800 font-semibold mb-2">Security Notice:</p>
                            <ul className="text-sm text-red-700 space-y-1">
                              <li>• Your query was blocked by our security system</li>
                              <li>• Avoid special characters or code-like syntax</li>
                              <li>• Please rephrase your question in plain language</li>
                            </ul>
                          </div>
                        )}
                        
                        {result.errorType === 'validation' && (
                          <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                            <p className="text-sm text-orange-800 font-semibold mb-2">Input Requirements:</p>
                            <ul className="text-sm text-orange-700 space-y-1">
                              <li>• Questions must be between 3 and 1000 characters</li>
                              <li>• Use clear, descriptive language</li>
                              <li>• Avoid empty or very short queries</li>
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    /* Query Results with Citations */
                    <div className="bg-white rounded-xl border-2 border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
                      <div className="flex items-center">
                        <svg className="w-5 h-5 text-blue-900 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <h4 className="text-lg font-semibold text-blue-900">Analysis Results</h4>
                      </div>
                    </div>
                    
                    <div className="p-6 bg-white">
                      <div className="prose prose-sm max-w-none">
                        <p className="text-gray-800 leading-relaxed whitespace-pre-line font-normal">{result.answer}</p>
                      </div>
                      
                      {result.sources && result.sources.length > 0 && (
                        <div className="mt-8">
                          <h5 className="text-sm font-semibold text-blue-900 mb-4 flex items-center">
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                            </svg>
                            Source Documents ({result.sources.length})
                          </h5>
                          <div className="space-y-3">
                            {result.sources.map((src, idx) => (
                              <div key={idx} className="group bg-white rounded-lg border-l-4 border-blue-500 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden">
                                <div className="p-4">
                                  <div className="flex items-start justify-between mb-3">
                                    <div className="flex items-center space-x-2">
                                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                                        {idx + 1}
                                      </span>
                                      <div className="text-sm font-semibold text-blue-900">
                                        {src.document_id || 'Source Document'}
                                      </div>
                                    </div>
                                    <button
                                      onClick={() => {
                                        setShowModal(false);
                                        navigate('/tools', {
                                          state: {
                                            tool: 'summarization',
                                            docId: src.document_id,
                                            datasetId: selectedDatasets[0]?.id,
                                            allSources: result.sources
                                          }
                                        });
                                      }}
                                      className="px-3 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-medium rounded-lg transition-all duration-200 flex items-center gap-1.5 shadow-sm hover:shadow group-hover:scale-105"
                                    >
                                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                      </svg>
                                      Summarize
                                    </button>
                                  </div>
                                  <div className="text-sm text-gray-700 leading-relaxed bg-gray-50 rounded-md p-3 border border-gray-200">
                                    {src.snippet}
                                  </div>
                                  {src.score && (
                                    <div className="mt-3 flex items-center space-x-4">
                                      <div className="flex items-center space-x-2">
                                        <span className="text-xs font-medium text-gray-600">Relevance Score:</span>
                                        <div className="flex items-center space-x-1">
                                          <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                                            <div 
                                              className={`h-full rounded-full ${
                                                src.score >= 0.75 ? 'bg-green-500' :
                                                src.score >= 0.70 ? 'bg-blue-500' :
                                                src.score >= 0.60 ? 'bg-yellow-500' : 'bg-red-500'
                                              }`}
                                              style={{ width: `${src.score * 100}%` }}
                                            ></div>
                                          </div>
                                          <span className={`text-xs font-semibold ${
                                            src.score >= 0.75 ? 'text-green-600' :
                                            src.score >= 0.70 ? 'text-blue-600' :
                                            src.score >= 0.60 ? 'text-yellow-600' : 'text-red-600'
                                          }`}>
                                            {(src.score * 100).toFixed(1)}%
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  )}

                  {/* Retrieval Context - Side Panel */}
                  {!result.error && (
                  <div className="bg-white rounded-xl border-2 border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <svg className="w-5 h-5 text-blue-900 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                          </svg>
                          <h4 className="text-lg font-semibold text-blue-900">Evaluation Metrics</h4>
                        </div>
                        {result.metrics && (
                          <div className="text-sm font-semibold px-3 py-1 bg-blue-100 rounded-full text-blue-900">
                            4 Key Metrics
                          </div>
                        )}
                      </div>
                    </div>
                    
                    <div className="p-6 space-y-4 bg-white">
                      {/* Simple 4 Key Metrics */}
                      {result.metrics && (
                        <div className="bg-gray-50 rounded-lg p-4 mb-4 border border-gray-200">
                          <div className="text-xs font-bold text-blue-900 mb-4">
                            Top 4 Evaluation Metrics
                          </div>
                          <div className="grid grid-cols-4 gap-4">
                            {/* 1. Retrieval Quality (Recall@K / MRR / Precision@K) */}
                            <div className="bg-white rounded-lg p-3 border border-blue-100">
                              <div className="text-gray-500 text-xs font-medium mb-2">Retrieval Quality</div>
                              <div className="text-2xl font-bold text-blue-900">
                                {((result.metrics.retrieval_quality?.avg_relevance_score || 0) * 100).toFixed(0)}%
                              </div>
                              <div className="text-[10px] text-gray-500 mt-1">Avg relevance score</div>
                            </div>
                            
                            {/* 2. Answer Groundedness / Faithfulness */}
                            <div className="bg-white rounded-lg p-3 border border-blue-100">
                              <div className="text-gray-500 text-xs font-medium mb-2">Answer Groundedness</div>
                              <div className="text-2xl font-bold text-blue-900">
                                {((result.metrics.answer_quality?.faithfulness || 0) * 100).toFixed(0)}%
                              </div>
                              <div className="text-[10px] text-gray-500 mt-1">Faithfulness score</div>
                            </div>
                            
                            {/* 3. Answer Quality (Relevance / Correctness / Coherence) */}
                            <div className="bg-white rounded-lg p-3 border border-blue-100">
                              <div className="text-gray-500 text-xs font-medium mb-2">Answer Quality</div>
                              <div className="text-2xl font-bold text-blue-900">
                                {((result.metrics.task_success?.task_success_rate || 0) * 100).toFixed(0)}%
                              </div>
                              <div className="text-[10px] text-gray-500 mt-1">Relevance & correctness</div>
                            </div>
                            
                            {/* 4. Cost Efficiency */}
                            <div className="bg-white rounded-lg p-3 border border-blue-100">
                              <div className="text-gray-500 text-xs font-medium mb-2">Cost Efficiency</div>
                              <div className="text-2xl font-bold text-blue-900">
                                ${(result.metrics.system_performance?.total_cost_usd || 0).toFixed(4)}
                              </div>
                              <div className="text-[10px] text-gray-500 mt-1">Per query cost</div>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {/* Top 5 Documents */}
                      <div className="text-xs font-semibold text-gray-700 mb-2">Top {Math.min(5, result.sources?.length || 0)} Retrieved Documents</div>
                      {result.sources && result.sources.slice(0, 5).map((src, idx) => (
                        <div key={idx} className="border-b border-gray-100 pb-3 last:border-b-0 last:pb-0">
                          <div className="flex items-start justify-between mb-1">
                            <div className="font-semibold text-sm text-blue-900">
                              {src.document_id || `Document ${idx + 1}`}
                            </div>
                            <div className={`text-xs font-bold px-2 py-0.5 rounded ${
                              src.score >= 0.80 ? 'bg-green-100 text-green-800' :
                              src.score >= 0.60 ? 'bg-yellow-100 text-yellow-800' :
                              'bg-gray-100 text-gray-600'
                            }`}>
                              {src.score ? (src.score * 100).toFixed(1) : 'N/A'}%
                            </div>
                          </div>
                          <div className="text-xs text-gray-600 line-clamp-2">
                            "{src.snippet}"
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  )}

                  {/* Audit Trail */}
                  {!result.error && (
                  <div className="bg-white rounded-xl border-2 border-gray-200 shadow-sm">
                    <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
                      <div className="flex items-center">
                        <svg className="w-5 h-5 text-blue-900 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                        </svg>
                        <h4 className="text-lg font-semibold text-blue-900">Audit Trail</h4>
                      </div>
                    </div>
                    
                    <div className="p-6 bg-white">
                      <div className="grid grid-cols-2 gap-y-4 text-sm">
                        <div>
                          <div className="text-gray-500 font-medium mb-1">Query ID</div>
                          <div className="text-blue-900 font-mono">Q-{Date.now().toString().slice(-6)}-{selectedDatasets[0]?.id?.toUpperCase().slice(0, 4) || 'MULT'}-REV</div>
                        </div>
                        <div>
                          <div className="text-gray-500 font-medium mb-1">User</div>
                          <div className="text-blue-900">{currentUser?.name || 'Business User'}</div>
                        </div>
                        <div>
                          <div className="text-gray-500 font-medium mb-1">Timestamp</div>
                          <div className="text-blue-900">{new Date().toISOString().slice(0, 19).replace('T', ' ')} UTC</div>
                        </div>
                        <div>
                          <div className="text-gray-500 font-medium mb-1">Role</div>
                          <div className="text-blue-900">{currentUser?.role === 'admin' ? 'Platform Admin' : currentUser?.role === 'data_owner' ? 'Data Owner' : currentUser?.role === 'business_user' ? 'Business User' : currentUser?.role === 'auditor' ? 'Auditor' : 'Business User'}</div>
                        </div>
                        <div>
                          <div className="text-gray-500 font-medium mb-1">Namespaces Queried</div>
                          <div className="text-blue-900 font-semibold">
                            {selectedDatasets.length === 1 
                              ? (selectedDatasets[0]?.title || selectedDatasets[0]?.id) 
                              : `${selectedDatasets.length} datasets: ${selectedDatasets.map(d => d.title || d.id).join(', ')}`
                            }
                          </div>
                        </div>
                        <div>
                          <div className="text-gray-500 font-medium mb-1">Workflow</div>
                          <div className="text-blue-900">Financial Analysis</div>
                        </div>
                        <div className="col-span-2">
                          <div className="text-gray-500 font-medium mb-1">Agents Invoked</div>
                          <div className="text-blue-900">Data Retriever, Financial Analyzer, Trend Detector, Report Generator</div>
                        </div>
                      </div>
                    </div>
                  </div>
                  )}
                </div>
              ) : null}
            </div>
            
            <div className="bg-gray-50 px-6 py-4 flex justify-end flex-shrink-0">
              <button
                onClick={handleCloseModal}
                className="px-6 py-2 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-colors duration-200 font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UseCases;
