import React, { useState, useCallback } from 'react';
import { Tab, AnalysisType } from './types';
import Header from './components/Header';
import Tabs from './components/Tabs';
import TranscriptionView from './components/TranscriptionView';
import AnalysisView from './components/AnalysisView';
import { transcribeAudio, editText, analyzeText } from './services/geminiService';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.Transcription);
  const [transcription, setTranscription] = useState<string>('');
  const [editedTranscription, setEditedTranscription] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<string>('');
  const [analysisTitle, setAnalysisTitle] = useState<string>('Analysis Results');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [error, setError] = useState<string>('');

  const handleError = (err: unknown) => {
    let message = 'An unknown error occurred.';
    if (err instanceof Error) {
      message = err.message;
    }
    // Provide a more user-friendly message for API key errors
    if (message.includes('API_KEY')) {
        message = "Gemini API key not configured. Please ensure the API_KEY is set up correctly in your environment and refresh the page.";
    }
    setError(message);
  }

  const handleTranscription = useCallback(async (file: File) => {
    setIsLoading(true);
    setLoadingMessage('Transcribing audio...');
    setError('');
    setTranscription('');
    setEditedTranscription('');
    setAnalysisResult('');

    try {
      const result = await transcribeAudio(file);
      setTranscription(result);
      setEditedTranscription(result);
    } catch (err) {
      handleError(err);
      setTranscription('');
      setEditedTranscription('');
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  }, []);

  const handleEdit = useCallback(async (prompt: string) => {
    if (!transcription) {
      setError('No transcription available to edit.');
      return;
    }
    setIsLoading(true);
    setLoadingMessage('Applying AI edits...');
    setError('');
    
    try {
      const result = await editText(editedTranscription, prompt);
      setEditedTranscription(result);
    } catch (err) {
      handleError(err);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  }, [transcription, editedTranscription]);

  const handleAnalysis = useCallback(async (type: AnalysisType) => {
    const textToAnalyze = editedTranscription || transcription;
    if (!textToAnalyze) {
      setError('No transcription available to analyze.');
      return;
    }
    setIsLoading(true);
    setLoadingMessage(`Performing ${type}...`);
    setError('');
    setAnalysisResult('');
    setAnalysisTitle(type);
    setActiveTab(Tab.Analysis);

    try {
      const result = await analyzeText(textToAnalyze, type);
      setAnalysisResult(result);
    } catch (err) {
      handleError(err);
      setAnalysisResult('');
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  }, [transcription, editedTranscription]);

  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 flex flex-col items-center p-4 sm:p-6 md:p-8">
      <div className="w-full max-w-7xl mx-auto">
        <Header />
        <Tabs activeTab={activeTab} setActiveTab={setActiveTab} />
        
        {error && (
            <div className="bg-red-900 border border-red-700 text-red-200 px-4 py-3 rounded-lg relative my-4" role="alert">
                <strong className="font-bold">Error: </strong>
                <span className="block sm:inline">{error}</span>
                <button onClick={() => setError('')} className="absolute top-0 bottom-0 right-0 px-4 py-3" aria-label="Close">
                    <span className="text-2xl" aria-hidden="true">&times;</span>
                </button>
            </div>
        )}

        <main className="bg-gray-800/50 border border-gray-700 rounded-lg p-6 md:p-8 mt-8 shadow-2xl shadow-black/20">
          <div style={{ display: activeTab === Tab.Transcription ? 'block' : 'none' }}>
            <TranscriptionView
              onTranscript={handleTranscription}
              onEdit={handleEdit}
              transcription={transcription}
              editedTranscription={editedTranscription}
              setEditedTranscription={setEditedTranscription}
              isLoading={isLoading}
              loadingMessage={loadingMessage}
              setError={setError}
            />
          </div>
          <div style={{ display: activeTab === Tab.Analysis ? 'block' : 'none' }}>
            <AnalysisView
              onAnalyze={handleAnalysis}
              result={analysisResult}
              title={analysisTitle}
              hasTranscription={!!(transcription)}
              isLoading={isLoading}
              loadingMessage={loadingMessage}
            />
          </div>
        </main>

        <footer className="mt-8 flex items-center justify-center text-xs text-gray-500">
           <p>BRAINMARK LAB | DIGITALMAKERS</p>
        </footer>
      </div>
    </div>
  );
};

export default App;