import React, { createContext, useContext, useState } from 'react';

const UserContext = createContext();

export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};

// Mock users database - Division-specific users with proper access control
const MOCK_USERS = {
  admin: {
    id: 'usr-001',
    username: 'admin',
    name: 'Platform Admin',
    email: 'admin@gpaas.com',
    role: 'admin',
    department: 'Platform Engineering',
    avatar: 'PA',
    account: 'all',
    division: 'all',
    password: 'gpaas'
  },
  dataowner_trading: {
    id: 'usr-002',
    username: 'dataowner_trading',
    name: 'Data Owner - Sales & Trading',
    email: 'dataowner.trading@gpaas.com',
    role: 'data_owner',
    department: 'Sales & Trading',
    avatar: 'DT',
    account: 'sales_trading',
    division: 'Sales & Trading',
    password: 'gpaas'
  },
  dataowner_research: {
    id: 'usr-003',
    username: 'dataowner_research',
    name: 'Data Owner - Research',
    email: 'dataowner.research@gpaas.com',
    role: 'data_owner',
    department: 'Research',
    avatar: 'DR',
    account: 'research',
    division: 'Research',
    password: 'gpaas'
  },
  businessuser_trading: {
    id: 'usr-004',
    username: 'businessuser_trading',
    name: 'Business User - Sales & Trading',
    email: 'businessuser.trading@gpaas.com',
    role: 'business_user',
    department: 'Sales & Trading',
    avatar: 'BT',
    account: 'sales_trading',
    division: 'Sales & Trading',
    password: 'gpaas'
  },
  businessuser_research: {
    id: 'usr-005',
    username: 'businessuser_research',
    name: 'Business User - Research',
    email: 'businessuser.research@gpaas.com',
    role: 'business_user',
    department: 'Research',
    avatar: 'BR',
    account: 'research',
    division: 'Research',
    password: 'gpaas'
  },
  businessuser_risk: {
    id: 'usr-006',
    username: 'businessuser_risk',
    name: 'Business User - Risk Management',
    email: 'businessuser.risk@gpaas.com',
    role: 'business_user',
    department: 'Risk Management',
    avatar: 'BK',
    account: 'risk_management',
    division: 'Risk Management',
    password: 'gpaas'
  },
  businessuser_compliance: {
    id: 'usr-007',
    username: 'businessuser_compliance',
    name: 'Business User - Compliance',
    email: 'businessuser.compliance@gpaas.com',
    role: 'business_user',
    department: 'Compliance',
    avatar: 'BC',
    account: 'compliance',
    division: 'Compliance',
    password: 'gpaas'
  },
  businessuser_operations: {
    id: 'usr-008',
    username: 'businessuser_operations',
    name: 'Business User - Operations',
    email: 'businessuser.operations@gpaas.com',
    role: 'business_user',
    department: 'Operations',
    avatar: 'BO',
    account: 'operations',
    division: 'Operations',
    password: 'gpaas'
  },
  businessuser_wealth: {
    id: 'usr-009',
    username: 'businessuser_wealth',
    name: 'Business User - Asset & Wealth',
    email: 'businessuser.wealth@gpaas.com',
    role: 'business_user',
    department: 'Asset & Wealth Management',
    avatar: 'BW',
    account: 'wealth_management',
    division: 'Asset & Wealth Management',
    password: 'gpaas'
  },
  auditor: {
    id: 'usr-010',
    username: 'auditor',
    name: 'Compliance Auditor',
    email: 'auditor@gpaas.com',
    role: 'auditor',
    department: 'Compliance',
    avatar: 'AU',
    account: 'all',
    division: 'all',
    password: 'gpaas'
  }
};

export const UserProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const login = (username, password) => {
    // Simulate authentication
    const user = MOCK_USERS[username];
    if (user && (user.password === password || password === 'sso')) {
      const { password: _, ...userWithoutPassword } = user;
      setCurrentUser(userWithoutPassword);
      setIsAuthenticated(true);
      return true;
    }
    return false;
  };

  const logout = () => {
    setCurrentUser(null);
    setIsAuthenticated(false);
  };

  const hasPermission = (permission) => {
    if (!currentUser) return false;
    
    // Permissions based on Access Control Matrix
    const permissions = {
      admin: [
        'ingest_data',
        'query_platform',
        'view_datasets',
        'delete_data',
        'manage_users',
        'view_audit_logs',
        'run_ai_workflows',
        'export_results',
        'configure_platform',
        'view_governance',
        'use_tools_summarization'
      ],
      data_owner: [
        'ingest_data',
        'query_platform',
        'view_datasets',
        'run_ai_workflows',
        'export_results',
        'use_tools_summarization'
      ],
      business_user: [
        'query_platform',
        'view_datasets',
        'run_ai_workflows',
        'export_results',
        'use_tools_summarization'
      ],
      auditor: [
        'query_platform',
        'view_datasets',
        'view_audit_logs',
        'export_results',
        'view_governance'
      ]
    };
    
    return permissions[currentUser.role]?.includes(permission) || false;
  };

  const value = {
    currentUser,
    isAuthenticated,
    login,
    logout,
    hasPermission
  };

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
};
