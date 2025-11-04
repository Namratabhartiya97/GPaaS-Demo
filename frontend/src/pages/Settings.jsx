import React, { useState } from 'react';

function Settings() {
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gpt-3.5-turbo');
  const [embedModel, setEmbedModel] = useState('text-embedding-ada-002');

  const handleSave = () => {
    // In a real app, this would save to localStorage or send to backend
    alert('Settings saved successfully!');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-blue-600 mb-8">Settings</h1>
      
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">API Configuration</h2>
        
        <div className="space-y-4">
          <div>
            <label htmlFor="apiKey" className="block text-sm font-medium text-gray-700 mb-2">
              OpenAI API Key
            </label>
            <input
              type="password"
              id="apiKey"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-sm text-gray-500 mt-1">
              Your OpenAI API key for embeddings and chat completions
            </p>
          </div>

          <div>
            <label htmlFor="model" className="block text-sm font-medium text-gray-700 mb-2">
              Chat Model
            </label>
            <select
              id="model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
              <option value="gpt-4">GPT-4</option>
              <option value="gpt-4-turbo">GPT-4 Turbo</option>
            </select>
            <p className="text-sm text-gray-500 mt-1">
              Model used for generating responses and summaries
            </p>
          </div>

          <div>
            <label htmlFor="embedModel" className="block text-sm font-medium text-gray-700 mb-2">
              Embedding Model
            </label>
            <select
              id="embedModel"
              value={embedModel}
              onChange={(e) => setEmbedModel(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="text-embedding-ada-002">text-embedding-ada-002</option>
              <option value="text-embedding-3-small">text-embedding-3-small</option>
              <option value="text-embedding-3-large">text-embedding-3-large</option>
            </select>
            <p className="text-sm text-gray-500 mt-1">
              Model used for generating text embeddings
            </p>
          </div>
        </div>

        <div className="mt-6">
          <button
            onClick={handleSave}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Save Settings
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6 mt-6">
        <h2 className="text-xl font-semibold text-gray-800 mb-4">About GPaaS</h2>
        <div className="text-gray-600 space-y-2">
          <p>
            <strong>GPaaS</strong> - Generative AI Platform as a Service
          </p>
          <p>
            This platform showcases how you can expose vectorised datasets and run complex AI workflows 
            using an agent-based Retrieval-Augmented Generation (RAG) pipeline.
          </p>
          <p className="text-sm text-gray-500 mt-4">
            Version 0.1.0 - Demo Application
          </p>
        </div>
      </div>
      </div>
    </div>
  );
}

export default Settings;