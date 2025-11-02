import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useUser } from './context/UserContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import UserProfile from './components/UserSwitcher.jsx';
import Dashboard from './pages/Dashboard.jsx';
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
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 ml-64">
        {/* Top Bar with User Profile */}
        <div className="fixed top-0 right-0 left-64 bg-white/80 backdrop-blur-sm shadow-sm z-20 px-6 py-3 flex justify-end">
          <UserProfile />
        </div>
        
        {/* Main Content */}
        <main className="pt-20 px-6 pb-6">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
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