
import React from 'react';
import { AnalysisType } from '../types';
import Spinner from './Spinner';

interface AnalysisViewProps {
  onAnalyze: (type: AnalysisType) => void;
  result: string;
  title: string;
  hasTranscription: boolean;
  isLoading: boolean;
  loadingMessage: string;
}

const AnalysisView: React.FC<AnalysisViewProps> = ({ 
    onAnalyze, 
    result, 
    title, 
    hasTranscription,
    isLoading,
    loadingMessage
}) => {
  const analysisButtons: { type: AnalysisType; label: string }[] = [
    { type: AnalysisType.Summary, label: 'Summarization' },
    { type: AnalysisType.Sentiment, label: 'Sentiment Analysis' },
    { type: AnalysisType.Intent, label: 'Intent Detection' },
    { type: AnalysisType.Topics, label: 'Topic Detection' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
      {/* Left Column: Analysis Options */}
      <div className="flex flex-col space-y-6">
        <div className="space-y-4">
          <h3 className="font-semibold text-white text-lg">1. Select an Analysis</h3>
          <p className="text-sm text-gray-400">
            Use the transcribed text to generate AI-powered insights. The results will appear on the right.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {analysisButtons.map(({ type, label }) => (
            <button
              key={type}
              onClick={() => onAnalyze(type)}
              disabled={!hasTranscription || isLoading}
              className="p-4 rounded-lg font-semibold text-center transition-colors duration-200 border bg-gray-800 border-gray-700 text-gray-300 hover:enabled:bg-gray-700/60 hover:enabled:border-gray-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Right Column: Analysis Results */}
      <div className="flex flex-col space-y-4">
        <h3 className="font-semibold text-white text-lg">{title}</h3>
        <div className="bg-gray-900/70 border border-gray-700 rounded-lg p-4 h-96 overflow-y-auto">
          {isLoading ? (
             <div className="flex flex-col items-center justify-center h-full text-gray-400">
                <Spinner />
                <p className="mt-4">{loadingMessage}</p>
            </div>
          ) : result ? (
            <pre className="text-left whitespace-pre-wrap font-sans text-gray-300">{result}</pre>
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-gray-500 text-center">
                {hasTranscription
                  ? 'Select an analysis to begin.'
                  : 'First, transcribe an audio file on the "Transcription" tab.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalysisView;
