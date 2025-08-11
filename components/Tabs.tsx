
import React from 'react';
import { Tab } from '../types';
import { DocumentTextIcon, SparklesIcon } from './Icons';

interface TabsProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
}

const Tabs: React.FC<TabsProps> = ({ activeTab, setActiveTab }) => {
  const tabData = [
    { id: Tab.Transcription, label: 'Transcription & Editing', icon: <DocumentTextIcon className="w-6 h-6" /> },
    { id: Tab.Analysis, label: 'Audio Analysis', icon: <SparklesIcon className="w-6 h-6" /> },
  ];

  return (
    <nav>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {tabData.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`p-4 flex items-center justify-center space-x-3 rounded-lg transition-all duration-200 ease-in-out border
              ${activeTab === tab.id
                ? 'bg-gray-700/80 border-cyan-500 text-cyan-400 shadow-lg shadow-cyan-500/10'
                : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700/60 hover:border-gray-600'
              }`}
          >
            {tab.icon}
            <span className="font-semibold">{tab.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
};

export default Tabs;
