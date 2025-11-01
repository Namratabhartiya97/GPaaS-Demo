import React from 'react';
import { NavLink } from 'react-router-dom';

function Sidebar() {
  const linkClass = ({ isActive }) =>
    `flex items-center px-4 py-2 rounded-lg mt-2 transition-colors ${
      isActive ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
    }`;
  return (
    <aside className="w-64 bg-white shadow-md">
      <div className="px-4 py-6 text-2xl font-bold text-blue-600 border-b">GPaaS <p className="text-blue-700 text-sm">Generative AI Platform as a Service</p></div>
      <nav className="mt-4 px-2">
        <NavLink to="/datasets" className={linkClass}>Datasets</NavLink> 
        {/* Note: Workflows link defaults to first dataset; actual dataset selection happens on datasets page */}
        <NavLink to="/workflows/edgar_10k_2024" className={linkClass}>Workflows</NavLink>
        <NavLink to="/tools" className={linkClass}>Tools</NavLink>
      </nav>
    </aside>
  );
}

export default Sidebar;