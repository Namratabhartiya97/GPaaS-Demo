import React, { useState } from 'react';
import { useUser } from '../context/UserContext';
import { useNavigate } from 'react-router-dom';

function UserProfile() {
  const { currentUser, logout } = useUser();
  const [showMenu, setShowMenu] = useState(false);
  const navigate = useNavigate();

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  // Format role display name
  const getRoleDisplayName = (role) => {
    const roleNames = {
      'admin': 'Platform Admin',
      'data_owner': 'Data Owner',
      'business_user': 'Business User',
      'auditor': 'Auditor'
    };
    return roleNames[role] || role;
  };

  // Get role badge color
  const getRoleBadgeColor = (role) => {
    const colors = {
      'admin': 'bg-purple-100 text-purple-700',
      'data_owner': 'bg-blue-100 text-blue-700',
      'business_user': 'bg-green-100 text-green-700',
      'auditor': 'bg-orange-100 text-orange-700'
    };
    return colors[role] || 'bg-gray-100 text-gray-700';
  };

  if (!currentUser) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setShowMenu(!showMenu)}
        className="flex items-center gap-3 w-full px-3 py-2 hover:bg-blue-800/50 rounded-lg transition-colors"
      >
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-400 to-blue-500 flex items-center justify-center text-white font-semibold flex-shrink-0 shadow-md">
          {currentUser.avatar}
        </div>
        <div className="flex-1 text-left min-w-0">
          <span className="text-sm font-medium text-white block truncate">{currentUser.name}</span>
          <span className="text-xs text-blue-200 block truncate">{getRoleDisplayName(currentUser.role)}</span>
        </div>
        <svg
          className={`w-4 h-4 text-blue-200 transition-transform flex-shrink-0 ${showMenu ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {showMenu && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setShowMenu(false)}
          />
          <div className="absolute bottom-full left-0 mb-2 w-64 bg-white rounded-lg shadow-xl border border-gray-200 py-2 z-40">
            <div className="px-4 py-3 border-b border-gray-100">
              <p className="text-sm font-semibold text-gray-800">{currentUser.name}</p>
              <p className="text-xs text-gray-500 mt-1">{currentUser.email}</p>
              <div className="flex items-center gap-2 mt-2">
                <span className={`text-xs px-2 py-1 rounded-md font-medium ${getRoleBadgeColor(currentUser.role)}`}>
                  {getRoleDisplayName(currentUser.role)}
                </span>
                <span className="text-xs text-gray-500">{currentUser.department}</span>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2 mt-1"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign Out
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default UserProfile;
