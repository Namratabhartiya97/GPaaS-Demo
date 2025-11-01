import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar.jsx';
import Datasets from './pages/Datasets.jsx';
import Workflows from './pages/Workflows.jsx';
import Tools from './pages/Tools.jsx';

function App() {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-6">
        <Routes>
          <Route path="/" element={<Navigate to="/datasets" replace />} />
          <Route path="/datasets" element={<Datasets />} />
          <Route path="/workflows/:datasetId" element={<Workflows />} />
          <Route path="/tools" element={<Tools />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;