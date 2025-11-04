import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ResponsiveBar } from '@nivo/bar';
import { ResponsivePie } from '@nivo/pie';

function Dashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('about');
  const [loading, setLoading] = useState(true);

  // Modal state for drill-down
  const [drillDownModal, setDrillDownModal] = useState({
    isOpen: false,
    title: '',
    data: null,
    type: ''
  });

  // Executive Summary Metrics
  const [metrics, setMetrics] = useState({
    totalUseCases: 47,
    developmentCount: 28,  
    uatCount: 13,          
    productionCount: 6,    
    totalUsers: 156,
    businessUnits: 8,
    monthlyCost: 12450,
    costPerUser: 79.81
  });

  // AWS Infrastructure Metrics
  const [infraMetrics, setInfraMetrics] = useState({
    loading: true,
    error: null,
    environment: 'unknown',
    ecs_tasks: { total_running: 0, total_desired: 0, status: 'unknown' },
    cpu_utilization: { average_percent: 0, status: 'unknown' },
    memory_utilization: { average_percent: 0, status: 'unknown' },
    alb_metrics: { request_count_last_5min: 0, requests_per_minute: 0 },
    microservices: { count: 0, services: {} },
    auto_scaling: { enabled: false, active: false, cpu_threshold: 70, min_tasks: 1, max_tasks: 10 },
    cloud_native_features: {}
  });

  // Department Adoption Data
  const departmentData = [
    {
      department: 'Investment Banking Division',
      development: 8,
      uat: 3,
      production: 1,
      users: 34,
      maturity: 'Advanced',
      monthlyCost: 2890
    },
    {
      department: 'Markets & Securities',
      development: 7,
      uat: 2,
      production: 1,
      users: 28,
      maturity: 'Intermediate',
      monthlyCost: 2240
    },
    {
      department: 'Global Wealth Management',
      development: 5,
      uat: 3,
      production: 1,
      users: 22,
      maturity: 'Intermediate',
      monthlyCost: 1760
    },
    {
      department: 'Risk & Compliance',
      development: 3,
      uat: 2,
      production: 1,
      users: 19,
      maturity: 'Early',
      monthlyCost: 1520
    },
    {
      department: 'Equity Research',
      development: 3,
      uat: 2,
      production: 1,
      users: 18,
      maturity: 'Intermediate',
      monthlyCost: 1440
    },
    {
      department: 'Asset Management',
      development: 2,
      uat: 1,
      production: 1,
      users: 15,
      maturity: 'Early',
      monthlyCost: 1200
    },
    {
      department: 'Treasury & Operations',
      development: 0,
      uat: 0,
      production: 0,
      users: 12,
      maturity: 'Pilot',
      monthlyCost: 960
    },
    {
      department: 'Corporate Development',
      development: 0,
      uat: 0,
      production: 0,
      users: 8,
      maturity: 'Pilot',
      monthlyCost: 440
    }
  ];

  // Use Case Themes
  const themeData = [
    {
      theme: 'Financial Analysis',
      development: 12,
      uat: 6,
      production: 2,
      totalCount: 20
    },
    {
      theme: 'Risk Assessment',
      development: 8,
      uat: 4,
      production: 2,
      totalCount: 14
    },
    {
      theme: 'Regulatory Compliance',
      development: 5,
      uat: 2,
      production: 1,
      totalCount: 8
    },
    {
      theme: 'Market Research',
      development: 2,
      uat: 1,
      production: 1,
      totalCount: 4
    },
    {
      theme: 'Portfolio Analytics',
      development: 1,
      uat: 0,
      production: 0,
      totalCount: 1
    }
  ];

  // Lifecycle Stage Distribution for Pie Chart
  const lifecycleData = [
    { id: 'Development', label: 'Development', value: 28, color: '#3b82f6' },
    { id: 'UAT', label: 'UAT', value: 13, color: '#f59e0b' },
    { id: 'Production', label: 'Production', value: 6, color: '#10b981' }
  ];

  // Cost Breakdown Data - Simplified
  const costBreakdownData = [
    { category: 'Infrastructure', amount: 8200, percentage: 65.9 },
    { category: 'AI/ML APIs', amount: 3200, percentage: 25.7 },
    { category: 'Other', amount: 1050, percentage: 8.4 }
  ];

  // Cost breakdown for pie chart
  const costPieData = costBreakdownData.map(item => ({
    id: item.category,
    label: item.category,
    value: item.amount,
    color: item.category === 'Infrastructure' ? '#3b82f6' 
          : item.category === 'AI/ML APIs' ? '#f59e0b'
          : '#64748b'
  }));

  // Environment Cost Segregation
  const environmentCostData = [
    { environment: 'Development', amount: 4980, percentage: 40, useCases: 28, color: '#3b82f6' },
    { environment: 'UAT', amount: 4356, percentage: 35, useCases: 13, color: '#f59e0b' },
    { environment: 'Production', amount: 3114, percentage: 25, useCases: 6, color: '#10b981' }
  ];

  // Environment cost pie data
  const environmentCostPieData = environmentCostData.map(item => ({
    id: item.environment,
    label: item.environment,
    value: item.amount,
    color: item.color
  }));

  // Governance - Access Control Matrix Data
  const roles = [
    { name: 'Platform Admin', key: 'admin' },
    { name: 'Data Owner', key: 'dataOwner' },
    { name: 'Business User', key: 'user' },
    { name: 'Auditor', key: 'auditor' },
  ];

  const resources = [
    { name: 'Ingest Data', admin: true, dataOwner: true, user: false, auditor: false },
    { name: 'Query Platform', admin: true, dataOwner: true, user: true, auditor: true },
    { name: 'View Datasets', admin: true, dataOwner: true, user: true, auditor: true },
    { name: 'Delete Data', admin: true, dataOwner: false, user: false, auditor: false },
    { name: 'Manage Users', admin: true, dataOwner: false, user: false, auditor: false },
    { name: 'View Audit Logs', admin: true, dataOwner: false, user: false, auditor: true },
    { name: 'Run AI Workflows', admin: true, dataOwner: true, user: true, auditor: false },
    { name: 'Export Results', admin: true, dataOwner: true, user: true, auditor: true },
    { name: 'Configure Platform', admin: true, dataOwner: false, user: false, auditor: false },
    { name: 'View Governance', admin: true, dataOwner: false, user: false, auditor: true },
  ];

  // Governance - Department Access Distribution
  const departmentAccessData = [
    { 
      department: 'Investment Banking Division', 
      totalUsers: 34, 
      dataOwners: 2, 
      admins: 0, 
      businessUsers: 32,
      datasets: ['SEC Filings - NVDA', 'SEC Filings - MSFT'] 
    },
    { 
      department: 'Markets & Securities', 
      totalUsers: 28, 
      dataOwners: 3, 
      admins: 1, 
      businessUsers: 24,
      datasets: ['All SEC Filings'] 
    },
    { 
      department: 'Global Wealth Management', 
      totalUsers: 22, 
      dataOwners: 1, 
      admins: 0, 
      businessUsers: 21,
      datasets: ['SEC Filings - AAPL', 'SEC Filings - GOOG'] 
    },
    { 
      department: 'Risk & Compliance', 
      totalUsers: 19, 
      dataOwners: 1, 
      admins: 0, 
      businessUsers: 18,
      datasets: ['All SEC Filings', 'Audit Logs'] 
    },
    { 
      department: 'Equity Research', 
      totalUsers: 18, 
      dataOwners: 2, 
      admins: 0, 
      businessUsers: 16,
      datasets: ['All SEC Filings'] 
    },
    { 
      department: 'Asset Management', 
      totalUsers: 15, 
      dataOwners: 1, 
      admins: 0, 
      businessUsers: 14,
      datasets: ['SEC Filings - AAPL', 'SEC Filings - TSLA'] 
    },
    { 
      department: 'Treasury & Operations', 
      totalUsers: 12, 
      dataOwners: 0, 
      admins: 0, 
      businessUsers: 12,
      datasets: ['SEC Filings - MSFT'] 
    },
    { 
      department: 'Corporate Development', 
      totalUsers: 8, 
      dataOwners: 0, 
      admins: 2, 
      businessUsers: 6,
      datasets: ['All Platform Resources', 'System Configuration'] 
    },
  ];

  // Data for stacked bar chart
  const accessDistributionData = departmentAccessData.map(dept => ({
    department: dept.department.split(' ')[0], // Shortened names
    'Business Users': dept.businessUsers,
    'Data Owners': dept.dataOwners,
    'Admins': dept.admins
  }));

  const getAccessIcon = (hasAccess) => {
    return hasAccess ? (
      <span className="inline-flex items-center justify-center w-6 h-6 bg-green-100 rounded-full">
        <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      </span>
    ) : (
      <span className="inline-flex items-center justify-center w-6 h-6 bg-red-100 rounded-full">
        <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </span>
    );
  };

  // Drill-down handlers
  const handleCostPieClick = (data) => {
    let detailData = [];
    if (data.id === 'Infrastructure') {
      detailData = [
        { name: 'ECS Fargate', cost: 4100, description: 'Container orchestration' },
        { name: 'Application Load Balancer', cost: 1850, description: 'Traffic distribution' },
        { name: 'S3 Storage', cost: 950, description: 'Data storage' },
        { name: 'CloudWatch', cost: 720, description: 'Monitoring & logs' },
        { name: 'ECR & Networking', cost: 580, description: 'Container registry' }
      ];
    } else if (data.id === 'AI/ML APIs') {
      detailData = [
        { name: 'OpenAI API', cost: 1800, description: 'GPT-4 queries' },
        { name: 'Embedding Services', cost: 1000, description: 'Vector embeddings' },
        { name: 'Other AI Services', cost: 400, description: 'Additional ML tools' }
      ];
    } else {
      detailData = [
        { name: 'Data Transfer', cost: 450, description: 'Network egress' },
        { name: 'Support & Licenses', cost: 350, description: 'AWS support plan' },
        { name: 'Miscellaneous', cost: 250, description: 'Other services' }
      ];
    }
    
    setDrillDownModal({
      isOpen: true,
      title: `${data.label} Cost Breakdown`,
      data: detailData,
      type: 'cost'
    });
  };

  const handleEnvironmentPieClick = (data) => {
    const envData = environmentCostData.find(e => e.environment === data.id);
    const detailData = departmentData
      .filter(dept => dept.development > 0 || dept.uat > 0 || dept.production > 0)
      .map(dept => {
        let useCases = 0;
        let cost = 0;
        if (data.id === 'Development') {
          useCases = dept.development;
          cost = Math.round(dept.monthlyCost * 0.4);
        } else if (data.id === 'UAT') {
          useCases = dept.uat;
          cost = Math.round(dept.monthlyCost * 0.35);
        } else {
          useCases = dept.production;
          cost = Math.round(dept.monthlyCost * 0.25);
        }
        return {
          name: dept.department,
          useCases,
          cost,
          users: dept.users
        };
      })
      .filter(d => d.useCases > 0)
      .sort((a, b) => b.cost - a.cost);

    setDrillDownModal({
      isOpen: true,
      title: `${data.label} Environment Details`,
      data: detailData,
      type: 'environment'
    });
  };

  const closeDrillDownModal = () => {
    setDrillDownModal({
      isOpen: false,
      title: '',
      data: null,
      type: ''
    });
  };

  useEffect(() => {
    setTimeout(() => {
      setLoading(false);
    }, 500);
    
    // Fetch infrastructure metrics
    const fetchInfraMetrics = async () => {
      try {
        const response = await axios.get('/infrastructure');
        if (response.data && !response.data.error) {
          setInfraMetrics({
            loading: false,
            error: null,
            ...response.data
          });
        } else {
          setInfraMetrics(prev => ({
            ...prev,
            loading: false,
            error: response.data.error || response.data.message
          }));
        }
      } catch (error) {
        console.error('Failed to fetch infrastructure metrics:', error);
        setInfraMetrics(prev => ({
          ...prev,
          loading: false,
          error: 'Failed to fetch AWS metrics'
        }));
      }
    };
    
    fetchInfraMetrics();
    
    // Refresh infrastructure metrics every 30 seconds
    const interval = setInterval(fetchInfraMetrics, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const getMaturityColor = (maturity) => {
    const colors = {
      'Advanced': 'text-green-700 bg-green-50 border-green-200',
      'Intermediate': 'text-blue-700 bg-blue-50 border-blue-200',
      'Early': 'text-yellow-700 bg-yellow-50 border-yellow-200',
      'Pilot': 'text-purple-700 bg-purple-50 border-purple-200'
    };
    return colors[maturity] || 'text-gray-700 bg-gray-50 border-gray-200';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="text-slate-600">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 px-4 sm:px-6 lg:px-8 py-6 overflow-x-hidden">
      <div className="max-w-[1400px] mx-auto w-full">
        
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-blue-600 mb-2">Dashboard</h1>
          <p className="text-gray-600 text-lg">Platform adoption, use case analytics, and cost metrics</p>
        </div>

        {/* Tabs */}
        <div className="bg-white/80 backdrop-blur-sm shadow-xl rounded-2xl border border-white/20 overflow-hidden">
          <div className="flex border-b border-gray-200/50">
            <button
              onClick={() => setActiveTab('about')}
              className={`px-6 py-3 font-semibold text-sm transition-all ${
                activeTab === 'about'
                  ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50/50'
              }`}
            >
              Platform Overview
            </button>
            <button
              onClick={() => setActiveTab('governance')}
              className={`px-6 py-3 font-semibold text-sm transition-all ${
                activeTab === 'governance'
                  ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50/50'
              }`}
            >
              Governance
            </button>
          </div>

          {/* Tab Content */}
          <div className="p-8">
            
            {/* Platform Overview Tab (renamed from About Platform) */}
            {activeTab === 'about' && (
              <div className="space-y-8">
                
                {/* Key Metrics Section */}
                <div>
                  <div className="mb-6">
                    <h3 className="text-2xl font-semibold text-gray-800 mb-2">Business Performance</h3>
                    <p className="text-sm text-gray-600">
                      Key performance indicators tracking platform value, adoption, and ROI
                    </p>
                  </div>

                  {/* KPI Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-5 border border-gray-200 transition-all duration-300 hover:-translate-y-1">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                          </svg>
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 mb-1">Total Use Cases</div>
                      <div className="text-3xl font-bold text-gray-900">{metrics.totalUseCases}</div>
                      <div className="text-xs text-gray-500 mt-2">Across {metrics.businessUnits} business units</div>
                    </div>
                    <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-5 border border-gray-200 transition-all duration-300 hover:-translate-y-1">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center">
                          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                          </svg>
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 mb-1">Active Users</div>
                      <div className="text-3xl font-bold text-gray-900">{metrics.totalUsers}</div>
                      <div className="text-xs text-gray-500 mt-2">Monthly active users</div>
                    </div>
                    <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-5 border border-gray-200 transition-all duration-300 hover:-translate-y-1">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center">
                          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 mb-1">Production Use Cases</div>
                      <div className="text-3xl font-bold text-green-600">{metrics.productionCount}</div>
                      <div className="text-xs text-gray-500 mt-2">
                      </div>
                    </div>
                    <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-5 border border-gray-200 transition-all duration-300 hover:-translate-y-1">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg flex items-center justify-center">
                          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 mb-1">Platform Cost</div>
                      <div className="text-3xl font-bold text-gray-900">${(metrics.monthlyCost * 12 / 1000).toFixed(0)}k</div>
                    </div>
                    <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-5 border border-gray-200 transition-all duration-300 hover:-translate-y-1">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-teal-600 rounded-lg flex items-center justify-center">
                          <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                          </svg>
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 mb-1">Adoption Growth</div>
                      <div className="text-3xl font-bold text-teal-600">+24%</div>
                      <div className="text-xs text-gray-500 mt-2">Quarter over quarter</div>
                    </div>
                  </div>
                </div>

                {/* Cloud Infrastructure */}
                <div>
                  <div className="mb-6">
                    <h3 className="text-2xl font-semibold text-gray-800 mb-2">Cloud Infrastructure</h3>
                    <p className="text-sm text-gray-600">
                      Real-time AWS infrastructure health and performance metrics
                    </p>
                  </div>

                  {infraMetrics.loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div className="bg-white shadow-lg rounded-xl p-5 border border-gray-200">
                        <div className="text-sm text-gray-500">Loading metrics...</div>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      
                      {/* System Health */}
                      <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-5 border border-gray-200 transition-all duration-300 hover:-translate-y-1">
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center">
                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          {infraMetrics.ecs_tasks.status === 'healthy' ? (
                            <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full font-medium">Healthy</span>
                          ) : (
                            <span className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded-full font-medium">Degraded</span>
                          )}
                        </div>
                        <div className="text-xs text-gray-600 mb-1">System Health</div>
                        <div className="text-3xl font-bold text-green-600">99.9%</div>
                        <div className="text-xs text-gray-500 mt-2">
                          {infraMetrics.ecs_tasks.total_running} containers • {infraMetrics.region || 'us-east-1'}
                        </div>
                      </div>

                      {/* Platform Cost */}
                      <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-5 border border-gray-200 transition-all duration-300 hover:-translate-y-1">
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-full font-medium">AWS</span>
                        </div>
                        <div className="text-xs text-gray-600 mb-1">Monthly Cost</div>
                        <div className="text-3xl font-bold text-blue-600">
                          ${(metrics.monthlyCost / 1000).toFixed(1)}k
                        </div>
                        <div className="text-xs text-gray-500 mt-2">
                          Infrastructure + AI APIs
                        </div>
                      </div>

                      {/* Auto-Scaling */}
                      <div className="group bg-white shadow-lg hover:shadow-xl rounded-xl p-5 border border-gray-200 transition-all duration-300 hover:-translate-y-1">
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg flex items-center justify-center">
                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                          </div>
                          {infraMetrics.auto_scaling.active ? (
                            <span className="text-xs px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full font-medium">Scaling</span>
                          ) : (
                            <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full font-medium">Stable</span>
                          )}
                        </div>
                        <div className="text-xs text-gray-600 mb-1">Scaling Range</div>
                        <div className="text-3xl font-bold text-orange-600">
                          {infraMetrics.auto_scaling.min_tasks}-{infraMetrics.auto_scaling.max_tasks}x
                        </div>
                        <div className="text-xs text-gray-500 mt-2">
                          ECS Fargate • Multi-AZ
                        </div>
                      </div>

                    </div>
                  )}
                </div>

                {/* Business Unit Adoption */}
                <div>
                  <div className="mb-6">
                    <h3 className="text-2xl font-semibold text-gray-800 mb-2">Business Unit Adoption</h3>
                    <p className="text-sm text-gray-600">
                      Department-level use case distribution, user engagement, and maturity assessment
                    </p>
                  </div>

                  <div className="bg-white shadow-lg rounded-xl overflow-hidden border border-gray-200">
                    <div className="overflow-x-auto">
                      <table className="w-full divide-y divide-gray-200">
                        <thead className="bg-gradient-to-r from-gray-50 to-blue-50">
                          <tr>
                            <th className="px-3 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                              Business Unit
                            </th>
                            <th className="px-2 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                              Dev
                            </th>
                            <th className="px-2 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                              UAT
                            </th>
                            <th className="px-2 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                              Prod
                            </th>
                            <th className="px-2 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                              Total
                            </th>
                            <th className="px-2 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">
                              Users
                            </th>
                            <th className="px-3 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                              Maturity
                            </th>
                            <th className="px-3 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">
                              Cost
                            </th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-200">
                          {departmentData.map((dept, idx) => (
                            <tr key={idx} className="hover:bg-slate-50 transition-colors">
                              <td className="px-3 py-3 whitespace-nowrap">
                                <div className="text-sm font-medium text-slate-900">{dept.department}</div>
                              </td>
                              <td className="px-2 py-3 whitespace-nowrap text-center">
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold">
                                  {dept.development}
                                </span>
                              </td>
                              <td className="px-2 py-3 whitespace-nowrap text-center">
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold">
                                  {dept.uat}
                                </span>
                              </td>
                              <td className="px-2 py-3 whitespace-nowrap text-center">
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-green-100 text-green-700 text-xs font-semibold">
                                  {dept.production}
                                </span>
                              </td>
                              <td className="px-2 py-3 whitespace-nowrap text-center">
                                <div className="text-sm font-bold text-slate-900">
                                  {dept.development + dept.uat + dept.production}
                                </div>
                              </td>
                              <td className="px-2 py-3 whitespace-nowrap text-center">
                                <div className="text-sm text-slate-900">{dept.users}</div>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap">
                                <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-md border ${getMaturityColor(dept.maturity)}`}>
                                  {dept.maturity}
                                </span>
                              </td>
                              <td className="px-3 py-3 whitespace-nowrap text-right">
                                <div className="text-sm font-semibold text-slate-900">
                                  ${dept.monthlyCost.toLocaleString()}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Cost Analysis */}
                <div>
                  <div className="mb-6">
                    <h3 className="text-2xl font-semibold text-gray-800 mb-2">Cost Analysis</h3>
                    <p className="text-sm text-gray-600">
                      Platform cost distribution by category
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Cost Breakdown Pie Chart */}
                    <div className="bg-white shadow-lg rounded-xl p-6 border border-gray-200">
                      <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center justify-between">
                        Cost Distribution
                        <span className="text-xs text-gray-500 font-normal">Click to drill down</span>
                      </h4>
                      <div style={{ height: '360px' }} className="cursor-pointer">
                        <ResponsivePie
                          data={costPieData}
                          margin={{ top: 40, right: 40, bottom: 80, left: 40 }}
                          innerRadius={0.5}
                          padAngle={2}
                          cornerRadius={4}
                          activeOuterRadiusOffset={8}
                          colors={{ datum: 'data.color' }}
                          borderWidth={1}
                          borderColor={{ from: 'color', modifiers: [['darker', 0.2]] }}
                          enableArcLinkLabels={false}
                          arcLabelsSkipAngle={10}
                          arcLabel={(d) => `$${(d.value / 1000).toFixed(1)}k`}
                          arcLabelsTextColor="#ffffff"
                          onClick={handleCostPieClick}
                          legends={[
                            {
                              anchor: 'bottom',
                              direction: 'row',
                              justify: false,
                              translateX: 0,
                              translateY: 56,
                              itemsSpacing: 20,
                              itemWidth: 100,
                              itemHeight: 20,
                              itemTextColor: '#64748b',
                              itemDirection: 'left-to-right',
                              itemOpacity: 1,
                              symbolSize: 14,
                              symbolShape: 'circle',
                              effects: []
                            }
                          ]}
                        />
                      </div>
                    </div>

                    {/* Environment Cost Pie Chart */}
                    <div className="bg-white shadow-lg rounded-xl p-6 border border-gray-200">
                      <h4 className="text-lg font-semibold text-gray-800 mb-4 flex items-center justify-between">
                        Cost by Environment
                        <span className="text-xs text-gray-500 font-normal">Click to drill down</span>
                      </h4>
                      <div style={{ height: '360px' }} className="cursor-pointer">
                        <ResponsivePie
                          data={environmentCostPieData}
                          margin={{ top: 40, right: 40, bottom: 80, left: 40 }}
                          innerRadius={0.5}
                          padAngle={2}
                          cornerRadius={4}
                          activeOuterRadiusOffset={8}
                          colors={{ datum: 'data.color' }}
                          borderWidth={1}
                          borderColor={{ from: 'color', modifiers: [['darker', 0.2]] }}
                          enableArcLinkLabels={false}
                          arcLabelsSkipAngle={10}
                          arcLabel={(d) => `$${(d.value / 1000).toFixed(1)}k`}
                          arcLabelsTextColor="#ffffff"
                          onClick={handleEnvironmentPieClick}
                          legends={[
                            {
                              anchor: 'bottom',
                              direction: 'row',
                              justify: false,
                              translateX: 0,
                              translateY: 56,
                              itemsSpacing: 20,
                              itemWidth: 100,
                              itemHeight: 20,
                              itemTextColor: '#64748b',
                              itemDirection: 'left-to-right',
                              itemOpacity: 1,
                              symbolSize: 14,
                              symbolShape: 'circle',
                              effects: []
                            }
                          ]}
                        />
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* Governance Tab */}
            {activeTab === 'governance' && (
              <div>
                <div className="mb-6">
                  <h3 className="text-2xl font-semibold text-gray-800 mb-2">Access Control & Governance</h3>
                  <p className="text-sm text-gray-600">
                    Role-based access control matrix and department-level permissions
                  </p>
                </div>

                {/* Access Control Matrix */}
                <div className="mb-8">
                  <h4 className="text-lg font-semibold text-gray-800 mb-4">Access Control Matrix</h4>
                  <div className="overflow-x-auto">
                    <table className="min-w-full border border-slate-200 rounded-lg">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-6 py-4 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider border-b border-r border-slate-200">
                            Resource / Capability
                          </th>
                          {roles.map((role, idx) => (
                            <th key={idx} className="px-6 py-4 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider border-b border-slate-200">
                              {role.name}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-200">
                        {resources.map((resource, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="px-6 py-3 whitespace-nowrap text-sm font-medium text-slate-900 border-r border-slate-200">
                              {resource.name}
                            </td>
                            <td className="px-6 py-3 whitespace-nowrap text-center">
                              {getAccessIcon(resource.admin)}
                            </td>
                            <td className="px-6 py-3 whitespace-nowrap text-center">
                              {getAccessIcon(resource.dataOwner)}
                            </td>
                            <td className="px-6 py-3 whitespace-nowrap text-center">
                              {getAccessIcon(resource.user)}
                            </td>
                            <td className="px-6 py-3 whitespace-nowrap text-center">
                              {getAccessIcon(resource.auditor)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Role Descriptions */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
                    <div className="bg-white shadow-md rounded-xl p-5 border border-gray-200">
                      <div className="flex items-center mb-3">
                        <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center mr-3">
                          <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                          </svg>
                        </div>
                        <div className="text-sm font-semibold text-gray-900">Platform Admin</div>
                      </div>
                      <ul className="text-xs text-gray-600 space-y-1">
                        <li>• Full system access</li>
                        <li>• User management</li>
                        <li>• Configuration control</li>
                      </ul>
                    </div>
                    <div className="bg-white shadow-md rounded-xl p-5 border border-gray-200">
                      <div className="flex items-center mb-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3">
                          <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </div>
                        <div className="text-sm font-semibold text-gray-900">Data Owner</div>
                      </div>
                      <ul className="text-xs text-gray-600 space-y-1">
                        <li>• Ingest data</li>
                        <li>• Manage datasets</li>
                        <li>• Run workflows</li>
                      </ul>
                    </div>
                    <div className="bg-white shadow-md rounded-xl p-5 border border-gray-200">
                      <div className="flex items-center mb-3">
                        <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                          <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        </div>
                        <div className="text-sm font-semibold text-gray-900">Business User</div>
                      </div>
                      <ul className="text-xs text-gray-600 space-y-1">
                        <li>• Query platform</li>
                        <li>• Run AI workflows</li>
                        <li>• View datasets</li>
                      </ul>
                    </div>
                    <div className="bg-white shadow-md rounded-xl p-5 border border-gray-200">
                      <div className="flex items-center mb-3">
                        <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center mr-3">
                          <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                          </svg>
                        </div>
                        <div className="text-sm font-semibold text-gray-900">Auditor</div>
                      </div>
                      <ul className="text-xs text-gray-600 space-y-1">
                        <li>• Read-only access</li>
                        <li>• View audit logs</li>
                        <li>• Compliance monitoring</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Department Access Distribution */}
                <div>
                  <h4 className="text-lg font-semibold text-gray-800 mb-4">Department Access Distribution</h4>
                  
                  {/* Access Distribution Chart */}
                  <div className="bg-white border border-slate-200 rounded-lg p-6 mb-6">
                    <h5 className="text-sm font-semibold text-slate-900 mb-4">User Role Distribution by Department</h5>
                    <div style={{ height: '300px' }}>
                      <ResponsiveBar
                        data={accessDistributionData}
                        keys={['Business Users', 'Data Owners', 'Admins']}
                        indexBy="department"
                        margin={{ top: 20, right: 130, bottom: 60, left: 60 }}
                        padding={0.3}
                        groupMode="stacked"
                        valueScale={{ type: 'linear' }}
                        colors={['#10b981', '#3b82f6', '#8b5cf6']}
                        borderRadius={4}
                        borderColor={{ from: 'color', modifiers: [['darker', 1.6]] }}
                        axisBottom={{
                          tickSize: 5,
                          tickPadding: 5,
                          tickRotation: -20,
                          legend: 'Department',
                          legendPosition: 'middle',
                          legendOffset: 50
                        }}
                        axisLeft={{
                          tickSize: 5,
                          tickPadding: 5,
                          tickRotation: 0,
                          legend: 'Number of Users',
                          legendPosition: 'middle',
                          legendOffset: -50
                        }}
                        labelSkipWidth={12}
                        labelSkipHeight={12}
                        labelTextColor="#ffffff"
                        legends={[
                          {
                            dataFrom: 'keys',
                            anchor: 'bottom-right',
                            direction: 'column',
                            justify: false,
                            translateX: 120,
                            translateY: 0,
                            itemsSpacing: 2,
                            itemWidth: 100,
                            itemHeight: 20,
                            itemDirection: 'left-to-right',
                            itemOpacity: 0.85,
                            symbolSize: 14
                          }
                        ]}
                      />
                    </div>
                  </div>

                  {/* Department Table */}
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Department
                          </th>
                          <th className="px-6 py-3 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Total Users
                          </th>
                          <th className="px-6 py-3 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Data Owners
                          </th>
                          <th className="px-6 py-3 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Admins
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            Dataset Permissions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-200">
                        {departmentAccessData.map((dept, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">
                              {dept.department}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <span className="text-sm font-semibold text-slate-900">{dept.totalUsers}</span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              {dept.dataOwners > 0 ? (
                                <span className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs font-medium">
                                  {dept.dataOwners}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              {dept.admins > 0 ? (
                                <span className="inline-flex items-center px-2 py-1 bg-purple-100 text-purple-800 rounded text-xs font-medium">
                                  {dept.admins}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-sm text-slate-600">
                              <div className="flex flex-wrap gap-1">
                                {dept.datasets.map((dataset, dIdx) => (
                                  <span key={dIdx} className="inline-flex items-center px-2 py-1 bg-slate-100 text-slate-700 rounded text-xs">
                                    {dataset}
                                  </span>
                                ))}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
          <button
            onClick={() => navigate('/use-cases/sec_filings_msft')}
            className="group bg-white/80 backdrop-blur-sm shadow-lg hover:shadow-xl rounded-2xl p-6 border border-white/20 transition-all duration-300 hover:-translate-y-1 text-left"
          >
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <div className="text-blue-600 font-semibold text-lg mb-2">Explore Use Cases</div>
            <div className="text-sm text-gray-600">View detailed use case implementations and run AI workflows</div>
          </button>

          <button
            onClick={() => navigate('/governance')}
            className="group bg-white/80 backdrop-blur-sm shadow-lg hover:shadow-xl rounded-2xl p-6 border border-white/20 transition-all duration-300 hover:-translate-y-1 text-left"
          >
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div className="text-purple-600 font-semibold text-lg mb-2">Governance</div>
            <div className="text-sm text-gray-600">Access controls, data classification, and compliance</div>
          </button>

          <button
            onClick={() => navigate('/datasets')}
            className="group bg-white/80 backdrop-blur-sm shadow-lg hover:shadow-xl rounded-2xl p-6 border border-white/20 transition-all duration-300 hover:-translate-y-1 text-left"
          >
            <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4V7M4 7c0 2.21 3.79 4 8.5 4s8.5-1.79 8.5-4M4 7c0-2.21 3.79-4 8.5-4s8.5 1.79 8.5 4" />
              </svg>
            </div>
            <div className="text-green-600 font-semibold text-lg mb-2">Manage Datasets</div>
            <div className="text-sm text-gray-600">Configure data sources and knowledge bases</div>
          </button>
        </div>

      </div>

      {/* Drill-Down Modal */}
      {drillDownModal.isOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto" onClick={closeDrillDownModal}>
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
            {/* Background overlay */}
            <div className="fixed inset-0 transition-opacity bg-gray-900 bg-opacity-75" aria-hidden="true"></div>

            {/* Modal panel */}
            <div 
              className="inline-block w-full max-w-2xl p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-2xl rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200">
                <h3 className="text-2xl font-bold text-gray-900">{drillDownModal.title}</h3>
                <button
                  onClick={closeDrillDownModal}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Content */}
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {drillDownModal.type === 'cost' && drillDownModal.data && (
                  <div className="space-y-3">
                    {drillDownModal.data.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                        <div className="flex-1">
                          <div className="font-semibold text-gray-900">{item.name}</div>
                          <div className="text-sm text-gray-600 mt-1">{item.description}</div>
                        </div>
                        <div className="text-right ml-4">
                          <div className="text-lg font-bold text-blue-600">${item.cost.toLocaleString()}</div>
                          <div className="text-xs text-gray-500">per month</div>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border-2 border-blue-200 mt-4">
                      <div className="font-bold text-gray-900">Total</div>
                      <div className="text-xl font-bold text-blue-700">
                        ${drillDownModal.data.reduce((sum, item) => sum + item.cost, 0).toLocaleString()}
                      </div>
                    </div>
                  </div>
                )}

                {drillDownModal.type === 'environment' && drillDownModal.data && (
                  <div className="space-y-3">
                    {drillDownModal.data.map((item, idx) => (
                      <div key={idx} className="flex items-start justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                        <div className="flex-1">
                          <div className="font-semibold text-gray-900">{item.name}</div>
                          <div className="text-sm text-gray-600 mt-2 space-y-1">
                            <div>Users: <span className="font-medium text-gray-900">{item.users}</span></div>
                            <div>Use Cases: <span className="font-medium text-gray-900">{item.useCases}</span></div>
                          </div>
                        </div>
                        <div className="text-right ml-4">
                          <div className="text-lg font-bold text-blue-600">${item.cost.toLocaleString()}</div>
                          <div className="text-xs text-gray-500">monthly</div>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between p-4 bg-blue-50 rounded-lg border-2 border-blue-200 mt-4">
                      <div>
                        <div className="font-bold text-gray-900">Total</div>
                        <div className="text-xs text-gray-600 mt-1">
                          {drillDownModal.data.reduce((sum, item) => sum + item.useCases, 0)} use cases • 
                          {' '}{drillDownModal.data.reduce((sum, item) => sum + item.users, 0)} users
                        </div>
                      </div>
                      <div className="text-xl font-bold text-blue-700">
                        ${drillDownModal.data.reduce((sum, item) => sum + item.cost, 0).toLocaleString()}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="mt-6 pt-4 border-t border-gray-200">
                <button
                  onClick={closeDrillDownModal}
                  className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-md hover:shadow-lg"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
