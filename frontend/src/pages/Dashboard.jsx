import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import PageHeader from '../components/PageHeader';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from 'recharts';

function Dashboard() {
  const navigate = useNavigate();
  const { currentUser } = useUser();
  
  // State management
  const [selectedDivision, setSelectedDivision] = useState('all');
  const [selectedAccount, setSelectedAccount] = useState('all');
  const [drillDownView, setDrillDownView] = useState(null);
  const [timeRange, setTimeRange] = useState('30d');
  const [divisionDetailModal, setDivisionDetailModal] = useState(null);
  const [modalTimeRange, setModalTimeRange] = useState('14d');

  // Check if user is admin or auditor (can see all divisions)
  const isAdmin = currentUser?.account === 'all' || currentUser?.division === 'all';
  
  // Get user's division for non-admin users - directly from user object
  const getUserDivision = () => {
    if (!currentUser) return null;
    
    // Admin and auditor can see all divisions
    if (currentUser.account === 'all' || currentUser.division === 'all') {
      return null; // null means show all
    }
    
    // Map division name to division key
    const divisionMap = {
      'Sales & Trading': 'sales_trading',
      'Research': 'research',
      'Risk Management': 'risk_mgmt',
      'Compliance': 'compliance',
      'Operations': 'operations',
      'Asset & Wealth Management': 'asset_wealth'
    };
    
    return divisionMap[currentUser.division] || null;
  };

  // AWS Account Details - Updated with new division structure
  // Environment distribution: Development (most use cases) > UAT > Production (least use cases)
  const awsAccountDetails = [
    // Sales & Trading - NVDA, TSLA focus (High-volume trading stocks)
    { id: 'aws-st-001', name: 'Sales & Trading Prod', division: 'sales_trading', region: 'us-east-1', cost: 3800, useCases: 6, users: 16, environment: 'Production', datasets: 3, useCaseNames: ['Financial Analysis', 'Risk Assessment', 'Market Intelligence', 'Comparative Analysis', 'Peer Benchmarking', 'Trend Prediction'] },
    { id: 'aws-st-002', name: 'Trading UAT', division: 'sales_trading', region: 'eu-west-1', cost: 3200, useCases: 9, users: 12, environment: 'UAT', datasets: 2, useCaseNames: ['Financial Analysis', 'Risk Assessment', 'Market Intelligence', 'Comparative Analysis', 'Peer Benchmarking', 'Trend Prediction', 'Anomaly Detection', 'Document Summarization', 'MD&A Analysis'] },
    { id: 'aws-st-003', name: 'Trading Development', division: 'sales_trading', region: 'ap-southeast-1', cost: 2800, useCases: 12, users: 10, environment: 'Development', datasets: 2, useCaseNames: ['Financial Analysis', 'Risk Assessment', 'Market Intelligence', 'Comparative Analysis', 'Peer Benchmarking', 'Trend Prediction', 'Anomaly Detection', 'Document Summarization', 'MD&A Analysis', 'Sentiment Analysis', 'Revenue Forecasting', 'Market Share Analysis'] },
    // Research - All datasets (NVDA, TSLA, AAPL, MSFT, GOOG)
    { id: 'aws-res-001', name: 'Research Production', division: 'research', region: 'us-east-1', cost: 3100, useCases: 7, users: 15, environment: 'Production', datasets: 4, useCaseNames: ['Research Synthesis', 'Financial Analysis', 'Document Summarization', 'Comparative Analysis', 'Trend Prediction', 'Market Intelligence', 'Peer Benchmarking'] },
    { id: 'aws-res-002', name: 'Research UAT', division: 'research', region: 'us-east-1', cost: 2500, useCases: 10, users: 13, environment: 'UAT', datasets: 2, useCaseNames: ['Research Synthesis', 'Financial Analysis', 'Document Summarization', 'Comparative Analysis', 'Trend Prediction', 'Market Intelligence', 'Peer Benchmarking', 'Sentiment Analysis', 'Anomaly Detection', 'Risk Assessment'] },
    { id: 'aws-res-003', name: 'Research Development', division: 'research', region: 'us-west-2', cost: 2200, useCases: 14, users: 11, environment: 'Development', datasets: 3, useCaseNames: ['Research Synthesis', 'Financial Analysis', 'Document Summarization', 'Comparative Analysis', 'Trend Prediction', 'Market Intelligence', 'Peer Benchmarking', 'Sentiment Analysis', 'Anomaly Detection', 'Risk Assessment', 'Revenue Forecasting', 'Market Share Analysis', 'Industry Trend Analysis', 'Patent Analysis'] },
    // Risk Management - AAPL, MSFT focus (Large caps with detailed risk data)
    { id: 'aws-rm-001', name: 'Risk Mgmt Production', division: 'risk_mgmt', region: 'us-east-1', cost: 4100, useCases: 8, users: 22, environment: 'Production', datasets: 3, useCaseNames: ['Risk Assessment', 'Financial Analysis', 'Anomaly Detection', 'MD&A Analysis', 'Document Summarization', 'Trend Prediction', 'Market Intelligence', 'Comparative Analysis'] },
    { id: 'aws-rm-002', name: 'Risk Mgmt UAT', division: 'risk_mgmt', region: 'us-east-1', cost: 3500, useCases: 11, users: 18, environment: 'UAT', datasets: 2, useCaseNames: ['Risk Assessment', 'Financial Analysis', 'Anomaly Detection', 'MD&A Analysis', 'Document Summarization', 'Trend Prediction', 'Market Intelligence', 'Comparative Analysis', 'Peer Benchmarking', 'Sentiment Analysis', 'Scenario Analysis'] },
    { id: 'aws-rm-003', name: 'Risk Mgmt Development', division: 'risk_mgmt', region: 'us-west-2', cost: 2900, useCases: 15, users: 14, environment: 'Development', datasets: 2, useCaseNames: ['Risk Assessment', 'Financial Analysis', 'Anomaly Detection', 'MD&A Analysis', 'Document Summarization', 'Trend Prediction', 'Market Intelligence', 'Comparative Analysis', 'Peer Benchmarking', 'Sentiment Analysis', 'Scenario Analysis', 'Stress Testing', 'VaR Calculation', 'Credit Risk Scoring', 'Liquidity Analysis'] },
    // Compliance - Focus on regulatory data
    { id: 'aws-comp-001', name: 'Compliance Production', division: 'compliance', region: 'us-east-1', cost: 2800, useCases: 5, users: 14, environment: 'Production', datasets: 2, useCaseNames: ['MD&A Analysis', 'Risk Assessment', 'Document Summarization', 'Anomaly Detection', 'Financial Analysis'] },
    { id: 'aws-comp-002', name: 'Compliance UAT', division: 'compliance', region: 'eu-west-1', cost: 2200, useCases: 8, users: 10, environment: 'UAT', datasets: 2, useCaseNames: ['MD&A Analysis', 'Risk Assessment', 'Document Summarization', 'Anomaly Detection', 'Financial Analysis', 'Sentiment Analysis', 'Trend Prediction', 'Market Intelligence'] },
    { id: 'aws-comp-003', name: 'Compliance Development', division: 'compliance', region: 'us-east-1', cost: 1800, useCases: 11, users: 8, environment: 'Development', datasets: 1, useCaseNames: ['MD&A Analysis', 'Risk Assessment', 'Document Summarization', 'Anomaly Detection', 'Financial Analysis', 'Sentiment Analysis', 'Trend Prediction', 'Market Intelligence', 'Policy Analysis', 'Audit Trail Analysis', 'Transaction Monitoring'] },
    // Operations - MSFT, GOOG focus (Tech giants with operational data)
    { id: 'aws-ops-001', name: 'Operations Production', division: 'operations', region: 'us-east-1', cost: 3200, useCases: 6, users: 16, environment: 'Production', datasets: 2, useCaseNames: ['Financial Analysis', 'Document Summarization', 'Comparative Analysis', 'Trend Prediction', 'Anomaly Detection', 'Market Intelligence'] },
    { id: 'aws-ops-002', name: 'Operations UAT', division: 'operations', region: 'ap-southeast-1', cost: 2600, useCases: 9, users: 12, environment: 'UAT', datasets: 2, useCaseNames: ['Financial Analysis', 'Document Summarization', 'Comparative Analysis', 'Trend Prediction', 'Anomaly Detection', 'Market Intelligence', 'Risk Assessment', 'Peer Benchmarking', 'Revenue Forecasting'] },
    { id: 'aws-ops-003', name: 'Operations Development', division: 'operations', region: 'us-west-2', cost: 2100, useCases: 13, users: 10, environment: 'Development', datasets: 1, useCaseNames: ['Financial Analysis', 'Document Summarization', 'Comparative Analysis', 'Trend Prediction', 'Anomaly Detection', 'Market Intelligence', 'Risk Assessment', 'Peer Benchmarking', 'Revenue Forecasting', 'Process Optimization', 'Efficiency Analysis', 'Cost Analysis', 'Performance Metrics'] },
    // Asset & Wealth Management - AAPL, MSFT, GOOG focus (Blue chip stocks)
    { id: 'aws-awm-001', name: 'Wealth Mgmt Production', division: 'asset_wealth', region: 'us-east-1', cost: 2100, useCases: 4, users: 12, environment: 'Production', datasets: 2, useCaseNames: ['Financial Analysis', 'Peer Benchmarking', 'Comparative Analysis', 'Trend Prediction'] },
    { id: 'aws-awm-002', name: 'Wealth Mgmt UAT', division: 'asset_wealth', region: 'us-west-2', cost: 1800, useCases: 7, users: 10, environment: 'UAT', datasets: 1, useCaseNames: ['Financial Analysis', 'Peer Benchmarking', 'Comparative Analysis', 'Trend Prediction', 'Market Intelligence', 'Risk Assessment', 'Document Summarization'] },
    { id: 'aws-awm-003', name: 'Wealth Mgmt Development', division: 'asset_wealth', region: 'eu-west-1', cost: 1400, useCases: 10, users: 6, environment: 'Development', datasets: 1, useCaseNames: ['Financial Analysis', 'Peer Benchmarking', 'Comparative Analysis', 'Trend Prediction', 'Market Intelligence', 'Risk Assessment', 'Document Summarization', 'Sentiment Analysis', 'Revenue Forecasting', 'Portfolio Optimization'] }
  ];

  // Division master data - Updated structure with 6 divisions
  const divisionData = {
    sales_trading: { name: 'Sales & Trading', shortName: 'Sales & Trading', color: '#1e40af' },
    research: { name: 'Research', shortName: 'Research', color: '#3b82f6' },
    risk_mgmt: { name: 'Risk Management', shortName: 'Risk Management', color: '#60a5fa' },
    compliance: { name: 'Compliance', shortName: 'Compliance', color: '#93c5fd' },
    operations: { name: 'Operations', shortName: 'Operations', color: '#2563eb' },
    asset_wealth: { name: 'Asset & Wealth Management', shortName: 'Asset & Wealth Mgmt', color: '#1d4ed8' }
  };

  // Generate daily cost data (last 30 days)
  const generateDailyCostData = () => {
    const data = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dayIndex = 29 - i;
      
      data.push({
        date: `${date.getMonth() + 1}/${date.getDate()}`,
        infrastructure: 650 + Math.random() * 100 + dayIndex * 5,
        compute: 420 + Math.random() * 80 + dayIndex * 3,
        storage: 180 + Math.random() * 40 + dayIndex * 1.5,
        network: 90 + Math.random() * 20 + dayIndex * 0.8,
        ai_ml: 250 + Math.random() * 60 + dayIndex * 4
      });
    }
    return data;
  };

  const dailyCostData = useMemo(() => generateDailyCostData(), []);

  // Filter data based on user role and selections
  const getFilteredAccounts = () => {
    let accounts = awsAccountDetails;
    
    // Non-admin users see only their division
    if (!isAdmin) {
      const userDivision = getUserDivision();
      if (userDivision) {
        accounts = accounts.filter(acc => acc.division === userDivision);
      }
    } else {
      // Admin filtering
      if (selectedDivision !== 'all') {
        accounts = accounts.filter(acc => acc.division === selectedDivision);
      }
      if (selectedAccount !== 'all') {
        accounts = accounts.filter(acc => acc.id === selectedAccount);
      }
    }
    
    return accounts;
  };

  const filteredAccounts = useMemo(() => getFilteredAccounts(), [selectedDivision, selectedAccount, isAdmin]);

  // Calculate metrics
  const metrics = useMemo(() => {
    const accounts = filteredAccounts;
    const totalCost = accounts.reduce((sum, acc) => sum + acc.cost, 0);
    const totalUseCases = accounts.reduce((sum, acc) => sum + acc.useCases, 0);
    const totalUsers = accounts.reduce((sum, acc) => sum + acc.users, 0);
    const totalDatasets = accounts.reduce((sum, acc) => sum + acc.datasets, 0);

    const previousMonthCost = totalCost * 0.93; // Simulate 7% increase
    const costChange = ((totalCost - previousMonthCost) / previousMonthCost * 100).toFixed(1);

    return {
      accountCount: accounts.length,
      totalCost,
      totalUseCases,
      totalUsers,
      totalDatasets,
      costChange,
      previousMonthCost
    };
  }, [filteredAccounts]);

  // Division aggregated data for charts
  const divisionMetrics = useMemo(() => {
    if (!isAdmin && getUserDivision()) {
      // Single division view for non-admin
      const userDiv = getUserDivision();
      const divAccounts = awsAccountDetails.filter(acc => acc.division === userDiv);
      return [{
        division: divisionData[userDiv].name,
        shortName: divisionData[userDiv].shortName,
        accounts: divAccounts.length,
        cost: divAccounts.reduce((sum, acc) => sum + acc.cost, 0),
        useCases: divAccounts.reduce((sum, acc) => sum + acc.useCases, 0),
        users: divAccounts.reduce((sum, acc) => sum + acc.users, 0),
        color: divisionData[userDiv].color
      }];
    }

    // Admin view - all divisions
    return Object.keys(divisionData).map(key => {
      const divAccounts = awsAccountDetails.filter(acc => acc.division === key);
      return {
        division: divisionData[key].name,
        shortName: divisionData[key].shortName,
        accounts: divAccounts.length,
        cost: divAccounts.reduce((sum, acc) => sum + acc.cost, 0),
        useCases: divAccounts.reduce((sum, acc) => sum + acc.useCases, 0),
        users: divAccounts.reduce((sum, acc) => sum + acc.users, 0),
        color: divisionData[key].color
      };
    });
  }, [isAdmin]);

  // Cost breakdown by category - updated to respect filters
  const costByCategory = useMemo(() => {
    const totalCost = metrics.totalCost;
    return [
      { name: 'Infrastructure', value: totalCost * 0.38, percentage: 38 },
      { name: 'Compute (ECS)', value: totalCost * 0.28, percentage: 28 },
      { name: 'AI/ML APIs', value: totalCost * 0.18, percentage: 18 },
      { name: 'Storage', value: totalCost * 0.10, percentage: 10 },
      { name: 'Networking', value: totalCost * 0.06, percentage: 6 }
    ];
  }, [metrics.totalCost]);

  // Cost breakdown by environment
  const environmentCosts = useMemo(() => {
    const accounts = filteredAccounts;
    const prodCost = accounts.filter(a => a.environment === 'Production').reduce((sum, acc) => sum + acc.cost, 0);
    const uatCost = accounts.filter(a => a.environment === 'UAT').reduce((sum, acc) => sum + acc.cost, 0);
    const devCost = accounts.filter(a => a.environment === 'Development').reduce((sum, acc) => sum + acc.cost, 0);
    const total = prodCost + uatCost + devCost;

    return [
      { name: 'Production', value: prodCost, percentage: total > 0 ? Math.round((prodCost / total) * 100) : 0 },
      { name: 'UAT', value: uatCost, percentage: total > 0 ? Math.round((uatCost / total) * 100) : 0 },
      { name: 'Development', value: devCost, percentage: total > 0 ? Math.round((devCost / total) * 100) : 0 }
    ];
  }, [filteredAccounts]);

  // Handler functions
  const handleCardClick = (type) => {
    setDrillDownView(type);
  };

  const handleDivisionClick = (divisionKey) => {
    if (isAdmin) {
      // Open modal instead of just filtering
      setDivisionDetailModal(divisionKey);
    }
  };

  const handleAccountClick = (accountId) => {
    if (isAdmin) {
      setSelectedAccount(accountId);
      setDrillDownView(null);
    }
  };

  const clearFilters = () => {
    setSelectedDivision('all');
    setSelectedAccount('all');
  };

  // Get division-specific data for modal - made into useMemo to ensure reactivity
  const getDivisionData = useMemo(() => {
    return (divisionKey, timeRange) => {
      const divAccounts = awsAccountDetails.filter(acc => acc.division === divisionKey);
      const totalCost = divAccounts.reduce((sum, acc) => sum + acc.cost, 0);
      
      // Generate division-specific daily cost trend based on time range
      const generateDivisionTrend = (range) => {
        const data = [];
        const today = new Date();
        let days;
        
        switch(range) {
          case '14d':
            days = 14;
            break;
          case '30d':
            days = 30;
            break;
          case '90d':
            days = 90;
            break;
          default:
            days = 14;
        }
        
        const baseCost = totalCost / 30; // Average daily cost
        
        for (let i = days - 1; i >= 0; i--) {
          const date = new Date(today);
          date.setDate(date.getDate() - i);
          const dayIndex = days - 1 - i;
          const variance = 0.85 + Math.random() * 0.3; // 85%-115% variance
          
          data.push({
            date: `${date.getMonth() + 1}/${date.getDate()}`,
            cost: baseCost * variance
          });
        }
        return data;
      };
      
      // Group use cases by environment with detailed metrics
      const useCasesByEnvironment = divAccounts.reduce((acc, account) => {
        if (!acc[account.environment]) {
          acc[account.environment] = {
            names: [],
            count: 0,
            accounts: 0,
            users: 0,
            cost: 0
          };
        }
        acc[account.environment].names.push(...(account.useCaseNames || []));
        acc[account.environment].count += account.useCases;
        acc[account.environment].accounts += 1;
        acc[account.environment].users += account.users;
        acc[account.environment].cost += account.cost;
        return acc;
      }, {});
      
      return {
        accounts: divAccounts,
        metrics: {
          totalCost,
          useCases: divAccounts.reduce((sum, acc) => sum + acc.useCases, 0),
          users: divAccounts.reduce((sum, acc) => sum + acc.users, 0),
          accountCount: divAccounts.length
        },
        trendData: generateDivisionTrend(timeRange),
        useCasesByEnvironment,
        costByCategory: (() => {
          // Dynamic cost distribution based on division characteristics
          // Different divisions have different infrastructure needs
          const divisionRatios = {
            'sales_trading': { infrastructure: 0.35, compute: 0.30, aiml: 0.20, storage: 0.09, networking: 0.06 },
            'research': { infrastructure: 0.32, compute: 0.25, aiml: 0.25, storage: 0.12, networking: 0.06 },
            'risk_mgmt': { infrastructure: 0.42, compute: 0.28, aiml: 0.15, storage: 0.10, networking: 0.05 },
            'compliance': { infrastructure: 0.40, compute: 0.22, aiml: 0.18, storage: 0.14, networking: 0.06 },
            'operations': { infrastructure: 0.36, compute: 0.32, aiml: 0.14, storage: 0.12, networking: 0.06 },
            'asset_wealth': { infrastructure: 0.33, compute: 0.27, aiml: 0.22, storage: 0.11, networking: 0.07 }
          };
          
          const ratios = divisionRatios[divisionKey] || { infrastructure: 0.35, compute: 0.28, aiml: 0.18, storage: 0.12, networking: 0.07 };
          
          const infrastructure = totalCost * ratios.infrastructure;
          const compute = totalCost * ratios.compute;
          const aiml = totalCost * ratios.aiml;
          const storage = totalCost * ratios.storage;
          const networking = totalCost * ratios.networking;
          const sum = infrastructure + compute + aiml + storage + networking;
          
          return [
            { name: 'Infrastructure', value: infrastructure, percentage: Math.round((infrastructure / sum) * 100) },
            { name: 'Compute (ECS)', value: compute, percentage: Math.round((compute / sum) * 100) },
            { name: 'AI/ML APIs', value: aiml, percentage: Math.round((aiml / sum) * 100) },
            { name: 'Storage', value: storage, percentage: Math.round((storage / sum) * 100) },
            { name: 'Networking', value: networking, percentage: Math.round((networking / sum) * 100) }
          ];
        })(),
        environmentCosts: (() => {
          const prodCost = divAccounts.filter(a => a.environment === 'Production').reduce((sum, acc) => sum + acc.cost, 0);
          const uatCost = divAccounts.filter(a => a.environment === 'UAT').reduce((sum, acc) => sum + acc.cost, 0);
          const devCost = divAccounts.filter(a => a.environment === 'Development').reduce((sum, acc) => sum + acc.cost, 0);
          const total = prodCost + uatCost + devCost;
          return [
            { name: 'Production', value: prodCost, percentage: total > 0 ? Math.round((prodCost / total) * 100) : 0 },
            { name: 'UAT', value: uatCost, percentage: total > 0 ? Math.round((uatCost / total) * 100) : 0 },
            { name: 'Development', value: devCost, percentage: total > 0 ? Math.round((devCost / total) * 100) : 0 }
          ];
        })()
      };
    };
  }, [awsAccountDetails]);

  // Color scheme
  const CHART_COLORS = {
    blue: ['#1e40af', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'],
    status: {
      high: '#ef4444',
      medium: '#f59e0b',
      low: '#10b981',
      info: '#3b82f6'
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="max-w-7xl mx-auto w-full">
        <PageHeader 
          title="Dashboard"
          description={isAdmin ? "Platform-wide analytics and performance metrics" : `${divisionData[getUserDivision()]?.name || 'Your'} Division Analytics`}
        />

        <div className="px-4 sm:px-6 lg:px-8 pb-8">
          {/* Active Filters - Admin Only */}
          {isAdmin && (selectedDivision !== 'all' || selectedAccount !== 'all') && (
            <div className="mb-6 bg-white border-l-4 border-blue-600 rounded-lg p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                  <span className="text-sm font-semibold text-gray-700">Active Filters:</span>
                  {selectedDivision !== 'all' && (
                    <span className="inline-flex items-center px-3 py-1 rounded-md bg-blue-100 text-blue-800 text-sm font-medium">
                      {divisionData[selectedDivision].name}
                    </span>
                  )}
                  {selectedAccount !== 'all' && (
                    <span className="inline-flex items-center px-3 py-1 rounded-md bg-blue-100 text-blue-800 text-sm font-medium">
                      {awsAccountDetails.find(a => a.id === selectedAccount)?.name}
                    </span>
                  )}
                </div>
                <button
                  onClick={clearFilters}
                  className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-3 py-1.5 rounded-md transition-colors"
                >
                  Clear All Filters
                </button>
              </div>
            </div>
          )}

          {/* KPI Cards - Redesigned for clarity */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {/* AWS Accounts */}
            <div 
              onClick={() => isAdmin && handleCardClick('accounts')}
              className={`bg-white rounded-lg border-2 border-blue-100 p-6 shadow-sm hover:shadow-md transition-all ${isAdmin ? 'cursor-pointer hover:border-blue-300' : ''}`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-500 mb-1">AWS Accounts</p>
                  <p className="text-3xl font-bold text-blue-900">{metrics.accountCount}</p>
                </div>
                <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center text-xs text-gray-600">
                <span className="font-medium">Active Use Cases:</span>
                <span className="ml-2 font-semibold text-blue-600">{metrics.totalUseCases}</span>
              </div>
            </div>

            {/* Total Cost */}
            <div 
              onClick={() => isAdmin && handleCardClick('cost')}
              className={`bg-white rounded-lg border-2 border-blue-100 p-6 shadow-sm hover:shadow-md transition-all ${isAdmin ? 'cursor-pointer hover:border-blue-300' : ''}`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-500 mb-1">Monthly Cost</p>
                  <p className="text-3xl font-bold text-blue-900">${(metrics.totalCost / 1000).toFixed(1)}k</p>
                </div>
                <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center text-xs">
                <span className={`font-semibold ${parseFloat(metrics.costChange) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {parseFloat(metrics.costChange) > 0 ? '↑' : '↓'} {Math.abs(metrics.costChange)}%
                </span>
                <span className="ml-2 text-gray-600">vs last month</span>
              </div>
            </div>

            {/* Active Use Cases */}
            <div 
              onClick={() => isAdmin && handleCardClick('usecases')}
              className={`bg-white rounded-lg border-2 border-blue-100 p-6 shadow-sm hover:shadow-md transition-all ${isAdmin ? 'cursor-pointer hover:border-blue-300' : ''}`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-500 mb-1">Active Use Cases</p>
                  <p className="text-3xl font-bold text-blue-900">{metrics.totalUseCases}</p>
                </div>
                <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center text-xs text-gray-600">
                <span className="font-medium">Across</span>
                <span className="ml-1 font-semibold text-blue-600">{metrics.accountCount} {metrics.accountCount === 1 ? 'account' : 'accounts'}</span>
              </div>
            </div>

            {/* Active Users */}
            <div className="bg-white rounded-lg border-2 border-blue-100 p-6 shadow-sm">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-500 mb-1">Active Users</p>
                  <p className="text-3xl font-bold text-blue-900">{metrics.totalUsers}</p>
                </div>
                <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center text-xs text-gray-600">
                <span className="font-medium">Monthly active platform users</span>
              </div>
            </div>
          </div>

          {/* Holistic Platform Analytics */}
          <div className="bg-white rounded-lg border-2 border-blue-100 p-6 shadow-sm mb-8">
            <div className="mb-6">
              <h3 className="text-lg font-bold text-blue-900">Platform Analytics Overview</h3>
              <p className="text-sm text-gray-500 mt-1">Comprehensive division performance matrix</p>
            </div>

            {/* Advanced Multi-Metric Visualization */}
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={divisionMetrics}>
                  <defs>
                    <linearGradient id="costGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1e40af" stopOpacity={0.9}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.6}/>
                    </linearGradient>
                    <linearGradient id="useCaseGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.9}/>
                      <stop offset="95%" stopColor="#93c5fd" stopOpacity={0.6}/>
                    </linearGradient>
                    <linearGradient id="userGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.9}/>
                      <stop offset="95%" stopColor="#60a5fa" stopOpacity={0.6}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis 
                    dataKey="shortName" 
                    stroke="#6b7280"
                    style={{ fontSize: '11px', fontWeight: '500' }}
                    tick={{ fill: '#374151' }}
                    angle={-20}
                    textAnchor="end"
                    height={80}
                  />
                  <YAxis 
                    yAxisId="cost"
                    orientation="left"
                    stroke="#1e40af"
                    style={{ fontSize: '11px' }}
                    tick={{ fill: '#1e40af' }}
                    tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                    label={{ value: 'Cost ($)', angle: -90, position: 'insideLeft', style: { fill: '#1e40af', fontWeight: 'bold' } }}
                  />
                  <YAxis 
                    yAxisId="metrics"
                    orientation="right"
                    stroke="#3b82f6"
                    style={{ fontSize: '11px' }}
                    tick={{ fill: '#3b82f6' }}
                    label={{ value: 'Use Cases / Users', angle: 90, position: 'insideRight', style: { fill: '#3b82f6', fontWeight: 'bold' } }}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: 'white',
                      border: '2px solid #e5e7eb',
                      borderRadius: '8px',
                      fontSize: '12px',
                      padding: '12px'
                    }}
                    formatter={(value, name) => {
                      if (name === 'cost') return [`$${value.toLocaleString()}`, 'Monthly Cost'];
                      if (name === 'useCases') return [value, 'Active Use Cases'];
                      if (name === 'users') return [value, 'Active Users'];
                      return [value, name];
                    }}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: '20px' }}
                    iconType="circle"
                    formatter={(value) => {
                      if (value === 'cost') return 'Monthly Cost';
                      if (value === 'useCases') return 'Use Cases';
                      if (value === 'users') return 'Active Users';
                      return value;
                    }}
                  />
                  <Bar 
                    yAxisId="cost"
                    dataKey="cost" 
                    fill="url(#costGradient)"
                    radius={[8, 8, 0, 0]}
                    barSize={30}
                  />
                  <Bar 
                    yAxisId="metrics"
                    dataKey="useCases" 
                    fill="url(#useCaseGradient)"
                    radius={[8, 8, 0, 0]}
                    barSize={30}
                  />
                  <Bar 
                    yAxisId="metrics"
                    dataKey="users" 
                    fill="url(#userGradient)"
                    radius={[8, 8, 0, 0]}
                    barSize={30}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Division Performance - Admin Only or Single Division for Users */}
          <div className="bg-white rounded-lg border-2 border-blue-100 p-6 shadow-sm mb-8">
            <div className="mb-6">
              <h3 className="text-lg font-bold text-blue-900">
                {isAdmin ? 'Division Performance Overview' : 'Your Division Performance'}
              </h3>
              <p className="text-sm text-gray-500 mt-1">
                {isAdmin ? 'Click on any division to view detailed analytics and AWS accounts' : 'Resource and cost metrics'}
              </p>
            </div>

            {isAdmin ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {divisionMetrics.map((div, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleDivisionClick(Object.keys(divisionData)[idx])}
                    className={`rounded-lg p-4 border-2 transition-all cursor-pointer hover:shadow-lg transform hover:-translate-y-1 ${
                      selectedDivision === Object.keys(divisionData)[idx]
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full" 
                          style={{ backgroundColor: div.color }}
                        ></div>
                        <h4 className="font-semibold text-sm text-blue-900">{div.shortName}</h4>
                      </div>
                      <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                    </div>
                    <div className="space-y-2">
                      <div>
                        <p className="text-xs text-gray-500">Use Cases</p>
                        <p className="text-xl font-bold text-blue-900">{div.useCases}</p>
                      </div>
                      <div className="pt-2 border-t border-gray-200">
                        <div className="flex justify-between text-xs">
                          <span className="text-gray-500">Cost:</span>
                          <span className="font-semibold text-blue-900">${(div.cost / 1000).toFixed(1)}k</span>
                        </div>
                        <div className="flex justify-between text-xs mt-1">
                          <span className="text-gray-500">Users:</span>
                          <span className="font-semibold text-blue-900">{div.users}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                    <p className="text-sm text-gray-600 mb-1">Total Accounts</p>
                    <p className="text-2xl font-bold text-blue-900">{divisionMetrics[0]?.accounts || 0}</p>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                    <p className="text-sm text-gray-600 mb-1">Active Use Cases</p>
                    <p className="text-2xl font-bold text-blue-900">{divisionMetrics[0]?.useCases || 0}</p>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                    <p className="text-sm text-gray-600 mb-1">Monthly Cost</p>
                    <p className="text-2xl font-bold text-blue-900">${((divisionMetrics[0]?.cost || 0) / 1000).toFixed(1)}k</p>
                  </div>
                </div>

                {/* Pie Charts for Non-Admin Users */}
                {(() => {
                  const userDivisionKey = getUserDivision();
                  if (!userDivisionKey) return null;
                  
                  const divData = getDivisionData(userDivisionKey, '14d');
                  
                  return (
                    <div className="grid grid-cols-2 gap-6">
                      {/* Cost Distribution by Category */}
                      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <h3 className="text-sm font-bold text-blue-900 mb-3">Cost Distribution</h3>
                        <ResponsiveContainer width="100%" height={200}>
                          <PieChart>
                            <Pie
                              data={divData.costByCategory}
                              cx="50%"
                              cy="50%"
                              innerRadius={50}
                              outerRadius={80}
                              paddingAngle={2}
                              dataKey="value"
                            >
                              {divData.costByCategory.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={CHART_COLORS.blue[index]} />
                              ))}
                            </Pie>
                            <Tooltip 
                              formatter={(value) => `$${Math.round(value).toLocaleString()}`}
                              contentStyle={{
                                backgroundColor: 'white',
                                border: '2px solid #e5e7eb',
                                borderRadius: '8px',
                                fontSize: '12px'
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="space-y-1 mt-2">
                          {divData.costByCategory.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2">
                                <div 
                                  className="w-2 h-2 rounded-sm" 
                                  style={{ backgroundColor: CHART_COLORS.blue[idx] }}
                                ></div>
                                <span className="text-gray-700">{item.name}</span>
                              </div>
                              <span className="font-semibold text-blue-900">{item.percentage}%</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Environment Breakdown */}
                      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <h3 className="text-sm font-bold text-blue-900 mb-3">Environment Breakdown</h3>
                        <ResponsiveContainer width="100%" height={200}>
                          <PieChart>
                            <Pie
                              data={divData.environmentCosts}
                              cx="50%"
                              cy="50%"
                              innerRadius={50}
                              outerRadius={80}
                              paddingAngle={2}
                              dataKey="value"
                            >
                              <Cell fill="#1e40af" />
                              <Cell fill="#60a5fa" />
                              <Cell fill="#93c5fd" />
                            </Pie>
                            <Tooltip 
                              formatter={(value) => `$${Math.round(value).toLocaleString()}`}
                              contentStyle={{
                                backgroundColor: 'white',
                                border: '2px solid #e5e7eb',
                                borderRadius: '8px',
                                fontSize: '12px'
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="space-y-1 mt-2">
                          {divData.environmentCosts.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2">
                                <div 
                                  className="w-2 h-2 rounded-sm" 
                                  style={{ backgroundColor: idx === 0 ? '#1e40af' : idx === 1 ? '#60a5fa' : '#93c5fd' }}
                                ></div>
                                <span className="text-gray-700">{item.name}</span>
                              </div>
                              <span className="font-semibold text-blue-900">{item.percentage}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* AWS Accounts Table for Non-Admin Users */}
                {(() => {
                  const userDivisionKey = getUserDivision();
                  if (!userDivisionKey) return null;
                  
                  const divData = getDivisionData(userDivisionKey, '14d');
                  
                  return (
                    <div className="mt-6 bg-gray-50 rounded-lg p-4 border border-gray-200">
                      <h3 className="text-sm font-bold text-blue-900 mb-3">AWS Accounts</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-gray-300">
                              <th className="text-left py-2 px-3 font-semibold text-gray-700">Account Name</th>
                              <th className="text-left py-2 px-3 font-semibold text-gray-700">Environment</th>
                              <th className="text-left py-2 px-3 font-semibold text-gray-700">Region</th>
                              <th className="text-right py-2 px-3 font-semibold text-gray-700">Use Cases</th>
                              <th className="text-right py-2 px-3 font-semibold text-gray-700">Users</th>
                              <th className="text-right py-2 px-3 font-semibold text-gray-700">Cost</th>
                            </tr>
                          </thead>
                          <tbody>
                            {divData.accounts.map((account, idx) => (
                              <tr key={account.id} className="border-b border-gray-200 hover:bg-white transition-colors">
                                <td className="py-2 px-3 font-medium text-blue-900">{account.name}</td>
                                <td className="py-2 px-3">
                                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                                    account.environment === 'Production' 
                                      ? 'bg-green-100 text-green-700' 
                                      : account.environment === 'UAT'
                                      ? 'bg-yellow-100 text-yellow-700'
                                      : 'bg-blue-100 text-blue-700'
                                  }`}>
                                    {account.environment}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-gray-600">{account.region}</td>
                                <td className="py-2 px-3 text-right font-semibold text-blue-900">{account.useCases}</td>
                                <td className="py-2 px-3 text-right text-gray-700">{account.users}</td>
                                <td className="py-2 px-3 text-right font-bold text-blue-900">
                                  ${account.cost.toLocaleString()}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </div>

        {/* Division Detail Modal */}
        {divisionDetailModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
              {(() => {
                const divData = getDivisionData(divisionDetailModal, modalTimeRange);
                const divInfo = divisionData[divisionDetailModal];
                
                return (
                  <>
                    {/* Modal Header */}
                    <div className="sticky top-0 bg-white border-b-2 border-blue-100 px-6 py-4 flex items-center justify-between z-10">
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-4 h-4 rounded-full" 
                          style={{ backgroundColor: divInfo.color }}
                        ></div>
                        <div>
                          <h2 className="text-xl font-bold text-blue-900">{divInfo.name}</h2>
                          <p className="text-sm text-gray-500">Division Performance Details</p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setDivisionDetailModal(null);
                          setModalTimeRange('14d');
                        }}
                        className="text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    {/* Modal Content */}
                    <div className="p-6">
                      {/* Key Metrics */}
                      <div className="grid grid-cols-4 gap-4 mb-6">
                        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                          <p className="text-xs text-gray-600 mb-1">Total Cost</p>
                          <p className="text-2xl font-bold text-blue-900">
                            ${(divData.metrics.totalCost / 1000).toFixed(1)}k
                          </p>
                        </div>
                        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                          <p className="text-xs text-gray-600 mb-1">AWS Accounts</p>
                          <p className="text-2xl font-bold text-blue-900">{divData.metrics.accountCount}</p>
                        </div>
                        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                          <p className="text-xs text-gray-600 mb-1">Use Cases</p>
                          <p className="text-2xl font-bold text-blue-900">{divData.metrics.useCases}</p>
                        </div>
                        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                          <p className="text-xs text-gray-600 mb-1">Active Users</p>
                          <p className="text-2xl font-bold text-blue-900">{divData.metrics.users}</p>
                        </div>
                      </div>

                      {/* Cost Trend Analysis */}
                      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200 mb-6">
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-sm font-bold text-blue-900">Cost Trend Analysis</h3>
                          <select
                            value={modalTimeRange}
                            onChange={(e) => setModalTimeRange(e.target.value)}
                            className="text-xs border-2 border-gray-200 rounded-lg px-2 py-1 font-medium text-gray-700 focus:border-blue-500 focus:outline-none"
                          >
                            <option value="14d">Last 2 Weeks</option>
                            <option value="30d">Last 30 Days</option>
                            <option value="90d">Last 3 Months</option>
                          </select>
                        </div>
                        <ResponsiveContainer width="100%" height={150}>
                          <LineChart data={divData.trendData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                            <XAxis 
                              dataKey="date" 
                              stroke="#6b7280"
                              style={{ fontSize: '10px' }}
                              tick={{ fill: '#6b7280' }}
                            />
                            <YAxis 
                              stroke="#6b7280"
                              style={{ fontSize: '10px' }}
                              tick={{ fill: '#6b7280' }}
                              tickFormatter={(value) => `$${Math.round(value)}`}
                            />
                            <Tooltip 
                              contentStyle={{
                                backgroundColor: 'white',
                                border: '2px solid #e5e7eb',
                                borderRadius: '8px',
                                fontSize: '11px'
                              }}
                              formatter={(value) => [`$${Math.round(value).toLocaleString()}`, 'Daily Cost']}
                            />
                            <Line 
                              type="monotone" 
                              dataKey="cost" 
                              stroke={divInfo.color}
                              strokeWidth={2}
                              dot={{ fill: divInfo.color, r: 3 }}
                              activeDot={{ r: 5 }}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Charts Row */}
                      <div className="grid grid-cols-2 gap-6 mb-6">
                        {/* Cost Distribution by Category */}
                        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                          <h3 className="text-sm font-bold text-blue-900 mb-3">Cost Distribution</h3>
                          <ResponsiveContainer width="100%" height={180}>
                            <PieChart>
                              <Pie
                                data={divData.costByCategory}
                                cx="50%"
                                cy="50%"
                                innerRadius={40}
                                outerRadius={70}
                                paddingAngle={2}
                                dataKey="value"
                              >
                                {divData.costByCategory.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={CHART_COLORS.blue[index]} />
                                ))}
                              </Pie>
                              <Tooltip 
                                formatter={(value) => `$${Math.round(value).toLocaleString()}`}
                                contentStyle={{
                                  backgroundColor: 'white',
                                  border: '2px solid #e5e7eb',
                                  borderRadius: '8px',
                                  fontSize: '12px'
                                }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="space-y-1 mt-2">
                            {divData.costByCategory.map((item, idx) => (
                              <div key={idx} className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <div 
                                    className="w-2 h-2 rounded-sm" 
                                    style={{ backgroundColor: CHART_COLORS.blue[idx] }}
                                  ></div>
                                  <span className="text-gray-700">{item.name}</span>
                                </div>
                                <span className="font-semibold text-blue-900">{item.percentage}%</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Environment Breakdown */}
                        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                          <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-bold text-blue-900">Environment Breakdown</h3>
                          </div>
                          <ResponsiveContainer width="100%" height={180}>
                            <PieChart>
                              <Pie
                                data={divData.environmentCosts}
                                cx="50%"
                                cy="50%"
                                innerRadius={40}
                                outerRadius={70}
                                paddingAngle={2}
                                dataKey="value"
                              >
                                <Cell fill="#1e40af" />
                                <Cell fill="#60a5fa" />
                                <Cell fill="#93c5fd" />
                              </Pie>
                              <Tooltip 
                                formatter={(value) => `$${Math.round(value).toLocaleString()}`}
                                contentStyle={{
                                  backgroundColor: 'white',
                                  border: '2px solid #e5e7eb',
                                  borderRadius: '8px',
                                  fontSize: '12px'
                                }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="space-y-1 mt-2">
                            {divData.environmentCosts.map((item, idx) => (
                              <div key={idx} className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <div 
                                    className="w-2 h-2 rounded-sm" 
                                    style={{ backgroundColor: idx === 0 ? '#1e40af' : idx === 1 ? '#60a5fa' : '#93c5fd' }}
                                  ></div>
                                  <span className="text-gray-700">{item.name}</span>
                                </div>
                                <span className="font-semibold text-blue-900">{item.percentage}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* AWS Accounts Table */}
                      <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                        <h3 className="text-sm font-bold text-blue-900 mb-3">AWS Accounts</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="border-b border-gray-300">
                                <th className="text-left py-2 px-3 font-semibold text-gray-700">Account Name</th>
                                <th className="text-left py-2 px-3 font-semibold text-gray-700">Environment</th>
                                <th className="text-left py-2 px-3 font-semibold text-gray-700">Region</th>
                                <th className="text-right py-2 px-3 font-semibold text-gray-700">Use Cases</th>
                                <th className="text-right py-2 px-3 font-semibold text-gray-700">Users</th>
                                <th className="text-right py-2 px-3 font-semibold text-gray-700">Cost</th>
                              </tr>
                            </thead>
                            <tbody>
                              {divData.accounts.map((account, idx) => (
                                <tr key={account.id} className="border-b border-gray-200 hover:bg-white transition-colors">
                                  <td className="py-2 px-3 font-medium text-blue-900">{account.name}</td>
                                  <td className="py-2 px-3">
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                                      account.environment === 'Production' 
                                        ? 'bg-green-100 text-green-700' 
                                        : account.environment === 'UAT'
                                        ? 'bg-yellow-100 text-yellow-700'
                                        : 'bg-blue-100 text-blue-700'
                                    }`}>
                                      {account.environment}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 text-gray-600">{account.region}</td>
                                  <td className="py-2 px-3 text-right font-semibold text-blue-900">{account.useCases}</td>
                                  <td className="py-2 px-3 text-right text-gray-700">{account.users}</td>
                                  <td className="py-2 px-3 text-right font-bold text-blue-900">
                                    ${account.cost.toLocaleString()}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* Environment Details Modal - Removed, now inline */}
      </div>
    </div>
  );
}

export default Dashboard;

