import React from 'react';

/**
 * Display the status of an agent within a workflow.
 *
 * @param {Object} props
 * @param {string} props.label - The name of the agent.
 * @param {"pending"|"processing"|"completed"} props.status - Current status.
 */
function ProgressBar({ label, status }) {
  let icon;
  let textColor;
  if (status === 'completed') {
    icon = (
      <svg
        className="h-5 w-5 text-green-500"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M5 13l4 4L19 7"
        />
      </svg>
    );
    textColor = 'text-green-700';
  } else if (status === 'processing') {
    icon = (
      <svg
        className="h-5 w-5 animate-spin text-blue-500"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 4v4m0 8v4m8-8h-4m-8 0H4"
        />
      </svg>
    );
    textColor = 'text-blue-700';
  } else {
    icon = (
      <svg
        className="h-5 w-5 text-gray-400"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <circle cx="12" cy="12" r="10" />
      </svg>
    );
    textColor = 'text-gray-600';
  }
  return (
    <div className="flex items-center gap-3 py-1">
      {icon}
      <span className={`text-sm ${textColor}`}>{label}</span>
    </div>
  );
}

export default ProgressBar;