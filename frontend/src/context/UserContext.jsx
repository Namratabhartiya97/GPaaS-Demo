import React, { createContext, useContext, useState } from 'react';

const UserContext = createContext();

export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};

// Mock users database - Four roles with different permissions
const MOCK_USERS = {
  admin: {
    id: 'usr-001',
    username: 'admin',
    name: 'Platform Admin',
    email: 'admin@gpaas.com',
    role: 'admin',
    department: 'Platform Engineering',
    avatar: 'PA',
    password: 'gpaas' // In real implementation, this would be hashed
  },
  dataowner: {
    id: 'usr-002',
    username: 'dataowner',
    name: 'Data Owner',
    email: 'dataowner@gpaas.com',
    role: 'data_owner',
    department: 'Investment Banking',
    avatar: 'DO',
    password: 'gpaas' // In real implementation, this would be hashed
  },
  businessuser: {
    id: 'usr-003',
    username: 'businessuser',
    name: 'Business User',
    email: 'businessuser@gpaas.com',
    role: 'business_user',
    department: 'Risk Management',
    avatar: 'BU',
    password: 'gpaas' // In real implementation, this would be hashed
  },
  auditor: {
    id: 'usr-004',
    username: 'auditor',
    name: 'Auditor',
    email: 'auditor@gpaas.com',
    role: 'auditor',
    department: 'Compliance',
    avatar: 'AU',
    password: 'gpaas' // In real implementation, this would be hashed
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
        'use_tools_summarization',
        'use_tools_sql'
      ],
      data_owner: [
        'ingest_data',
        'query_platform',
        'view_datasets',
        'run_ai_workflows',
        'export_results',
        'use_tools_summarization',
        'use_tools_sql'
      ],
      business_user: [
        'query_platform',
        'view_datasets',
        'run_ai_workflows',
        'export_results',
        'use_tools_summarization',
        'use_tools_sql'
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
