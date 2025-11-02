import React from 'react';
import { NavLink } from 'react-router-dom';

function Sidebar() {
  const linkClass = ({ isActive }) =>
    `flex items-center px-4 py-2 rounded-lg mt-2 transition-colors ${
      isActive ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
    }`;
  return (
    <aside className="w-64 bg-white shadow-md flex flex-col h-screen fixed left-0 top-0 z-30">
      <div className="px-4 py-6 text-2xl font-bold text-blue-600 border-b">GPaaS</div>
      <nav className="mt-4 px-2 flex-1 overflow-y-auto">
        <NavLink to="/dashboard" className={linkClass}>Dashboard</NavLink>
        <NavLink to="/datasets" className={linkClass}>Datasets</NavLink> 
        {/* Note: Use Cases link defaults to first dataset; actual dataset selection happens on datasets page */}
        <NavLink to="/use-cases/sec_filings_msft" className={linkClass}>Use Cases</NavLink>
        <NavLink to="/tools" className={linkClass}>Tools</NavLink>
      </nav>
    </aside>
  );
}

export default Sidebar;