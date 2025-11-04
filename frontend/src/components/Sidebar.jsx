import React from 'react';
import { NavLink } from 'react-router-dom';

function Sidebar() {
  const linkClass = ({ isActive }) =>
    `flex items-center px-4 py-3 rounded-lg mt-2 transition-all duration-200 font-medium ${
      isActive 
        ? 'bg-gradient-to-r from-blue-100 to-blue-200 text-blue-700 shadow-sm border border-blue-300' 
        : 'text-slate-700 hover:bg-slate-50 hover:text-blue-600'
    }`;
  return (
    <aside className="w-64 bg-white shadow-xl flex flex-col h-screen fixed left-0 top-0 z-30 border-r border-slate-200">
      <div className="px-6 py-6 text-2xl font-bold bg-gradient-to-r from-blue-50 to-slate-100 text-blue-700 border-b border-slate-200">
        GPaaS
      </div>
      <nav className="mt-6 px-3 flex-1 overflow-y-auto">
        <NavLink to="/dashboard" className={linkClass}>Dashboard</NavLink>
        <NavLink to="/datasets" className={linkClass}>Datasets</NavLink> 
        {/* Note: Use Cases link defaults to first dataset; actual dataset selection happens on datasets page */}
        <NavLink to="/use-cases/sec_filings_msft" className={linkClass}>Use Cases</NavLink>
        <NavLink to="/tools" className={linkClass}>Tools</NavLink>
        <NavLink to="/about" className={linkClass}>About</NavLink>
      </nav>
    </aside>
  );
}

export default Sidebar;