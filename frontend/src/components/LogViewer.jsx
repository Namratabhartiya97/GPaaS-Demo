import React, { useEffect, useRef, useState } from 'react';

/**
 * LogViewer Component - Real-time log streaming display
 * 
 * Displays streaming logs from backend agentic workflow execution via WebSocket.
 * Features:
 * - Real-time log streaming with timestamps
 * - Color-coded log levels (INFO, DEBUG, WARNING, ERROR)
 * - Auto-scrolling to latest logs
 * - Expandable log details
 * - Copy to clipboard functionality
 * - Download logs as text file
 */
function LogViewer({ isOpen, onClose, clientId, workflowName }) {
  const [logs, setLogs] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const logsEndRef = useRef(null);
  const wsRef = useRef(null);
  const logsContainerRef = useRef(null);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (autoScroll && logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  // Detect manual scroll to disable auto-scroll
  const handleScroll = () => {
    if (!logsContainerRef.current) return;
    
    const { scrollTop, scrollHeight, clientHeight } = logsContainerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
    
    if (!isAtBottom && autoScroll) {
      setAutoScroll(false);
    } else if (isAtBottom && !autoScroll) {
      setAutoScroll(true);
    }
  };

  // WebSocket connection management
  useEffect(() => {
    if (!isOpen || !clientId) return;

    // Connect to WebSocket
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.hostname}:8000/ws/logs/${clientId}`;
    
    console.log('[LogViewer] Connecting to WebSocket:', wsUrl);
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('[LogViewer] WebSocket connected');
      setIsConnected(true);
      setLogs(prev => [...prev, {
        timestamp: new Date().toISOString(),
        level: 'INFO',
        message: 'Connected to log stream',
        details: {}
      }]);
    };

    ws.onmessage = (event) => {
      try {
        const logData = JSON.parse(event.data);
        console.log('[LogViewer] Received log:', logData);
        
        // Handle pong messages
        if (logData.type === 'pong') {
          return;
        }
        
        setLogs(prev => [...prev, logData]);
      } catch (error) {
        console.error('[LogViewer] Error parsing log message:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('[LogViewer] WebSocket error:', error);
      setLogs(prev => [...prev, {
        timestamp: new Date().toISOString(),
        level: 'ERROR',
        message: 'WebSocket connection error',
        details: { error: error.message }
      }]);
    };

    ws.onclose = () => {
      console.log('[LogViewer] WebSocket disconnected');
      setIsConnected(false);
      setLogs(prev => [...prev, {
        timestamp: new Date().toISOString(),
        level: 'INFO',
        message: 'Disconnected from log stream',
        details: {}
      }]);
    };

    // Send periodic pings to keep connection alive
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send('ping');
      }
    }, 30000); // Ping every 30 seconds

    // Cleanup on unmount
    return () => {
      clearInterval(pingInterval);
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [isOpen, clientId]);

  // Format timestamp for display
  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour12: false, 
      hour: '2-digit', 
      minute: '2-digit', 
      second: '2-digit',
      fractionalSecondDigits: 3
    });
  };

  // Get color class for log level
  const getLevelColor = (level) => {
    switch (level) {
      case 'ERROR':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'WARNING':
        return 'text-yellow-700 bg-yellow-50 border-yellow-200';
      case 'DEBUG':
        return 'text-gray-600 bg-gray-50 border-gray-200';
      case 'INFO':
      default:
        return 'text-blue-600 bg-blue-50 border-blue-200';
    }
  };

  // Copy logs to clipboard
  const copyToClipboard = () => {
    const logText = logs.map(log => 
      `[${formatTimestamp(log.timestamp)}] ${log.level}: ${log.message}${
        Object.keys(log.details || {}).length > 0 ? '\n  Details: ' + JSON.stringify(log.details, null, 2) : ''
      }`
    ).join('\n');
    
    navigator.clipboard.writeText(logText).then(() => {
      alert('Logs copied to clipboard!');
    }).catch(err => {
      console.error('Failed to copy logs:', err);
    });
  };

  // Download logs as text file
  const downloadLogs = () => {
    const logText = logs.map(log => 
      `[${formatTimestamp(log.timestamp)}] ${log.level}: ${log.message}${
        Object.keys(log.details || {}).length > 0 ? '\n  Details: ' + JSON.stringify(log.details, null, 2) : ''
      }`
    ).join('\n');
    
    const blob = new Blob([logText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gpaas-logs-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Clear logs
  const clearLogs = () => {
    setLogs([]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-800">Workflow Execution Logs</h2>
              <p className="text-sm text-gray-500">
                {workflowName || 'Agentic Workflow'} • {isConnected ? (
                  <span className="text-green-600 font-medium">Connected</span>
                ) : (
                  <span className="text-gray-400">Disconnected</span>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-lg hover:bg-gray-100"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between px-4 py-2 bg-gray-50 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-600 font-medium">
              {logs.length} log{logs.length !== 1 ? 's' : ''}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setAutoScroll(!autoScroll)}
              className={`text-xs px-3 py-1 rounded-md transition-colors ${
                autoScroll 
                  ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' 
                  : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
              }`}
            >
              {autoScroll ? 'Auto-scroll: ON' : 'Auto-scroll: OFF'}
            </button>
            <button
              onClick={clearLogs}
              className="text-xs px-3 py-1 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors"
            >
              Clear
            </button>
            <button
              onClick={copyToClipboard}
              className="text-xs px-3 py-1 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors"
            >
              Copy
            </button>
            <button
              onClick={downloadLogs}
              className="text-xs px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              Download
            </button>
          </div>
        </div>

        {/* Logs container */}
        <div 
          ref={logsContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto p-4 bg-gray-900 font-mono text-sm"
        >
          {logs.length === 0 ? (
            <div className="text-gray-500 text-center py-8">
              <p>No logs yet. Waiting for workflow execution...</p>
            </div>
          ) : (
            <div className="space-y-2">
              {logs.map((log, index) => (
                <div
                  key={index}
                  className={`p-3 rounded-lg border ${getLevelColor(log.level)} transition-all hover:shadow-md`}
                >
                  <div className="flex items-start space-x-3">
                    <span className="text-xs font-semibold whitespace-nowrap opacity-70">
                      {formatTimestamp(log.timestamp)}
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-white bg-opacity-50">
                      {log.level}
                    </span>
                    <span className="flex-1 text-gray-800">
                      {log.message}
                    </span>
                  </div>
                  {log.details && Object.keys(log.details).length > 0 && (
                    <details className="mt-2 text-xs">
                      <summary className="cursor-pointer text-gray-600 hover:text-gray-800 font-medium">
                        View details
                      </summary>
                      <pre className="mt-2 p-2 bg-white bg-opacity-50 rounded text-gray-700 overflow-x-auto">
                        {JSON.stringify(log.details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              ))}
              <div ref={logsEndRef} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-gray-200 bg-gray-50">
          <p className="text-xs text-gray-500 text-center">
            Logs are streamed in real-time from the backend workflow execution
          </p>
        </div>
      </div>
    </div>
  );
}

export default LogViewer;
