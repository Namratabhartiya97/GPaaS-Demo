import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useUser } from './context/UserContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import UserProfile from './components/UserSwitcher.jsx';
import Dashboard from './pages/Dashboard.jsx';
import About from './pages/About.jsx';
import Datasets from './pages/Datasets.jsx';
import UseCases from './pages/UseCases.jsx';
import Tools from './pages/Tools.jsx';
import Login from './pages/Login.jsx';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useUser();
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function App() {
  const { isAuthenticated } = useUser();

  if (!isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 overflow-x-hidden">
      <Sidebar />
      <div className="flex-1 ml-64 overflow-x-hidden">
        {/* Top Bar with User Profile */}
        <div className="fixed top-0 right-0 left-64 bg-gradient-to-r from-white/95 via-blue-50/95 to-white/95 backdrop-blur-md shadow-sm border-b border-slate-200 z-20 px-6 py-3.5 flex justify-end">
          <UserProfile />
        </div>
        
        {/* Main Content */}
        <main className="pt-20 px-6 pb-6 overflow-x-hidden">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/about" element={<ProtectedRoute><About /></ProtectedRoute>} />
            <Route path="/datasets" element={<ProtectedRoute><Datasets /></ProtectedRoute>} />
            <Route path="/use-cases/:datasetId" element={<ProtectedRoute><UseCases /></ProtectedRoute>} />
            <Route path="/tools" element={<ProtectedRoute><Tools /></ProtectedRoute>} />
            <Route path="/login" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default App;