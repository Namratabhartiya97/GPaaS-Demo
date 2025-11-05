import React from 'react';

function PageHeader({ title, description, actions }) {
  return (
    <div className="sticky top-0 z-50 bg-blue-900 shadow-lg mb-6 px-8 py-4 border-2 border-blue-800 rounded-xl mx-4 sm:mx-6 lg:mx-8">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">{title}</h1>
          {description && (
            <p className="text-blue-200 text-base">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex gap-3">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

export default PageHeader;
