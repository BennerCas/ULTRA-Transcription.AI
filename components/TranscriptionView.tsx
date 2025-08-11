import React, { useState, useRef, useCallback, useEffect } from 'react';
import { UploadIcon, PencilSquareIcon, MicrophoneIcon, StopCircleIcon, LanguageIcon, SpeakerWaveIcon, SpeakerXMarkIcon, ArrowDownTrayIcon } from './Icons';
import Spinner from './Spinner';
import { translateText } from '../services/geminiService';

interface TranscriptionViewProps {
  onTranscript: (file: File) => void;
  onEdit: (prompt: string) => void;
  transcription: string;
  editedTranscription: string;
  setEditedTranscription: (text: string) => void;
  isLoading: boolean;
  loadingMessage: string;
  setError: (message: string) => void;
}

const LANGUAGES: { [key: string]: string } = {
  'English': 'en-US',
  'Español': 'es-ES',
  'Français': 'fr-FR',
  'Deutsch': 'de-DE',
  '日本語': 'ja-JP',
  'Português': 'pt-BR'
};

const TranscriptionView: React.FC<TranscriptionViewProps> = ({
  onTranscript,
  onEdit,
  transcription,
  editedTranscription,
  setEditedTranscription,
  isLoading,
  loadingMessage,
  setError,
}) => {
  const [fileName, setFileName] = useState<string>('');
  const [editPrompt, setEditPrompt] = useState<string>('');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingTime, setRecordingTime] = useState<number>(0);

  const [targetLanguage, setTargetLanguage] = useState<string>('English');
  const [translatedText, setTranslatedText] = useState<string>('');
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isDownloadingAudio, setIsDownloadingAudio] = useState<boolean>(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const [transcriptionViewFormat, setTranscriptionViewFormat] = useState<'text' | 'srt'>('text');
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [srtContent, setSrtContent] = useState<string>('');


  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const generateSrtContent = (text: string, duration: number): string => {
      if (!text || duration <= 0) return '';
      
      const sentences = text.match(/[^.!?]+[.!?\n]+/g) || text.split('\n').filter(line => line.trim() !== '');
      if (sentences.length === 0) return '';

      const totalLength = sentences.reduce((acc, s) => acc + s.length, 0);
      
      const formatSrtTime = (seconds: number): string => {
          const hh = Math.floor(seconds / 3600).toString().padStart(2, '0');
          const mm = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
          const ss = Math.floor(seconds % 60).toString().padStart(2, '0');
          const ms = Math.round((seconds - Math.floor(seconds)) * 1000).toString().padStart(3, '0');
          return `${hh}:${mm}:${ss},${ms}`;
      };

      let srtContent = '';
      let currentTime = 0;

      for (let i = 0; i < sentences.length; i++) {
          const sentence = sentences[i].trim();
          if (!sentence) continue;

          const sentenceDuration = (sentence.length / totalLength) * duration;
          const startTime = currentTime;
          const endTime = currentTime + sentenceDuration;

          srtContent += `${i + 1}\n`;
          srtContent += `${formatSrtTime(startTime)} --> ${formatSrtTime(endTime)}\n`;
          srtContent += `${sentence}\n\n`;
          
          currentTime = endTime;
      }

      return srtContent;
  };

  useEffect(() => {
    if (editedTranscription && audioDuration > 0) {
      const srt = generateSrtContent(editedTranscription, audioDuration);
      setSrtContent(srt);
    } else {
      setSrtContent('');
    }
  }, [editedTranscription, audioDuration]);


  useEffect(() => {
    const loadVoices = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      if (availableVoices.length > 0) {
        setVoices(availableVoices);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const cleanupRecorder = () => {
    if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    setIsRecording(false);
    setRecordingTime(0);
  };
  
  useEffect(() => {
    return () => {
      cleanupRecorder();
    };
  }, []);
  
  const getAudioDuration = (file: File) => {
      const audio = document.createElement('audio');
      audio.src = URL.createObjectURL(file);
      audio.onloadedmetadata = () => {
        setAudioDuration(audio.duration);
        URL.revokeObjectURL(audio.src);
      };
      audio.onerror = () => {
         console.error("Error loading audio metadata.");
         setAudioDuration(0);
         URL.revokeObjectURL(audio.src);
      }
    };

  const startRecording = async () => {
    setFileName('');
    setAudioDuration(0);
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorderRef.current = new MediaRecorder(stream);
        audioChunksRef.current = [];

        mediaRecorderRef.current.ondataavailable = (event) => {
            audioChunksRef.current.push(event.data);
        };

        mediaRecorderRef.current.onstop = () => {
            const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            const audioFile = new File([audioBlob], `recording-${Date.now()}.webm`, { type: 'audio/webm' });
            setFileName(audioFile.name);
            getAudioDuration(audioFile);
            onTranscript(audioFile);
            stream.getTracks().forEach(track => track.stop());
            cleanupRecorder();
        };
        
        mediaRecorderRef.current.start();
        setIsRecording(true);
        timerIntervalRef.current = setInterval(() => {
            setRecordingTime(prev => prev + 1);
        }, 1000);

    } catch (err) {
        console.error("Error accessing microphone:", err);
        setError("Microphone access was denied. Please allow microphone access in your browser settings.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setFileName(file.name);
      setAudioDuration(0);
      getAudioDuration(file);
      onTranscript(file);
    }
  };

  const handleUploadClick = () => {
    if (isRecording || isLoading) return;
    fileInputRef.current?.click();
  };
  
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editPrompt.trim()) {
      onEdit(editPrompt);
    }
  };

  const textForTranslation = transcriptionViewFormat === 'srt' ? srtContent : editedTranscription;

  const handleTranslate = async () => {
    if (!textForTranslation.trim()) {
      setError("There is no text to translate. Please ensure the editor has content.");
      return;
    }
    setIsTranslating(true);
    setError('');
    setTranslatedText('');

    try {
      const result = await translateText(textForTranslation, targetLanguage);
      setTranslatedText(result);
    } catch (err) {
      if (err instanceof Error) setError(err.message);
      else setError('An unknown translation error occurred.');
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSpeak = () => {
    if (!translatedText || voices.length === 0) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(translatedText);
    const languageCode = LANGUAGES[targetLanguage];
    utterance.voice = voices.find(v => v.lang.startsWith(languageCode)) || voices.find(v => v.lang.split('-')[0] === languageCode.split('-')[0]) || null;
    utterance.lang = languageCode;

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = (event) => {
      console.error('SpeechSynthesisUtterance.onerror', event);
      setError(`Could not play audio for ${targetLanguage}. Your browser may not support this voice.`);
      setIsSpeaking(false);
    };

    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
  };
  
  const handleDownloadAudio = async () => {
    if (!translatedText) return;
    
    setIsDownloadingAudio(true);
    setError('');

    try {
      const langCode = LANGUAGES[targetLanguage].split('-')[0];
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(translatedText)}&tl=${langCode}&client=tw-ob`;

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error('Failed to fetch audio from the translation service.');
      }
      
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `translation-${langCode}.mp3`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);

    } catch (err) {
      console.error('Audio download error:', err);
      setError(err instanceof Error ? err.message : 'Could not download the audio file.');
    } finally {
      setIsDownloadingAudio(false);
    }
  };
  
  const downloadFile = (content: string, filename: string, mimeType: string) => {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

  const handleDownloadTxt = () => {
    downloadFile(editedTranscription, 'transcription.txt', 'text/plain;charset=utf-8');
  };

  const handleDownloadSrt = () => {
    downloadFile(srtContent, 'transcription.srt', 'application/x-subrip;charset=utf-8');
  };


  const isBusy = isLoading || isRecording;
  const isInteractingWithAudio = isSpeaking || isDownloadingAudio || isTranslating;

  return (
    <div className="flex flex-col space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Left Column: Input & Transcription */}
        <div className="flex flex-col space-y-4">
          <h3 className="font-semibold text-white text-lg">1. Provide Audio</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-900/50 border border-gray-600 rounded-lg p-6 flex flex-col justify-center items-center text-center">
                   <button
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={isLoading}
                      className={`w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 ${isRecording ? 'bg-red-600 hover:bg-red-500' : 'bg-cyan-600 hover:bg-cyan-500'} disabled:bg-gray-700 disabled:cursor-not-allowed`}
                      aria-label={isRecording ? 'Stop Recording' : 'Start Recording'}
                   >
                      {isRecording ? <StopCircleIcon className="w-8 h-8 text-white"/> : <MicrophoneIcon className="w-8 h-8 text-white" />}
                   </button>
                   <p className="mt-4 font-semibold text-gray-300">{isRecording ? `Recording... ${formatTime(recordingTime)}` : "Record Audio"}</p>
                   <p className="text-xs text-gray-500 mt-1">Click to start/stop</p>
              </div>
              <div 
                className={`relative group bg-gray-900/50 border-2 border-dashed border-gray-600 rounded-lg p-6 flex flex-col justify-center items-center text-center transition-colors duration-300 ${isBusy ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-cyan-500 hover:bg-gray-800/50'}`}
                onClick={handleUploadClick}
              >
                <UploadIcon className="w-10 h-10 text-gray-500 group-hover:text-cyan-400 transition-colors" />
                <p className="mt-4 text-gray-300"><span className="font-semibold text-cyan-400">Click to upload</span></p>
                <p className="text-xs text-gray-500 mt-1">Or drag and drop a file</p>
                <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="audio/*" disabled={isBusy} />
              </div>
          </div>
          <p className="text-sm text-center text-gray-400 h-5">{fileName || 'No file selected or recorded yet.'}</p>
          <div className="bg-gray-900/70 border border-gray-700 rounded-lg p-4 min-h-[14rem] overflow-y-auto">
            {isLoading && loadingMessage.includes('Transcribing') ? (
               <div className="flex flex-col items-center justify-center h-full text-gray-400"><Spinner /><p className="mt-4">{loadingMessage}</p></div>
            ) : transcription ? (
              <p className="text-gray-300 whitespace-pre-wrap">{transcription}</p>
            ) : (
              <p className="text-gray-500">Upload or record an audio file to see the transcription here.</p>
            )}
          </div>
        </div>

        {/* Right Column: AI Editor */}
        <div className="flex flex-col space-y-4">
          <h3 className="font-semibold text-white text-lg">2. AI Editor</h3>
          <div className="bg-gray-900/70 border border-gray-700 rounded-lg p-4 h-[19.5rem] flex flex-col">
              {isLoading && loadingMessage.includes('edit') ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-400"><Spinner /><p className="mt-4">{loadingMessage}</p></div>
              ) : transcriptionViewFormat === 'text' ? (
                  <textarea
                      value={editedTranscription}
                      onChange={(e) => setEditedTranscription(e.target.value)}
                      className="w-full h-full bg-transparent text-gray-300 resize-none focus:outline-none placeholder-gray-500"
                      placeholder="The editable transcription will appear here..."
                      disabled={!transcription || isLoading}
                  />
              ) : (
                <pre className="w-full h-full bg-transparent text-gray-300 whitespace-pre-wrap font-sans overflow-y-auto text-sm">
                    {srtContent || "SRT content will be generated here once there is a transcription and audio duration."}
                </pre>
              )}
          </div>
           <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center space-x-1 bg-gray-900/70 p-1 rounded-lg border border-gray-700">
                    <button onClick={() => setTranscriptionViewFormat('text')} className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${transcriptionViewFormat === 'text' ? 'bg-cyan-600 text-white' : 'text-gray-400 hover:bg-gray-700'}`}>Text</button>
                    <button onClick={() => setTranscriptionViewFormat('srt')} disabled={!srtContent} className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${transcriptionViewFormat === 'srt' ? 'bg-cyan-600 text-white' : 'text-gray-400 hover:bg-gray-700'} disabled:opacity-50 disabled:cursor-not-allowed`}>SRT</button>
                </div>
                <div className="flex items-center space-x-2">
                    <button onClick={handleDownloadTxt} disabled={!editedTranscription || isLoading} className="bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2 px-3 rounded-lg flex items-center transition-colors text-xs">
                        <ArrowDownTrayIcon className="w-4 h-4 mr-2"/><span>Download .txt</span>
                    </button>
                    <button onClick={handleDownloadSrt} disabled={!srtContent || isLoading} className="bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2 px-3 rounded-lg flex items-center transition-colors text-xs">
                        <ArrowDownTrayIcon className="w-4 h-4 mr-2"/><span>Download .srt</span>
                    </button>
                </div>
            </div>
          <form onSubmit={handleEditSubmit} className="flex items-center space-x-2">
            <input type="text" value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} className="w-full bg-gray-900 border border-gray-600 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-colors" placeholder="e.g., 'Fix typos and summarize in 3 bullet points'" disabled={!transcription || isLoading || transcriptionViewFormat === 'srt'} />
            <button type="submit" className="bg-cyan-600 hover:bg-cyan-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-semibold py-2 px-4 rounded-lg flex items-center transition-colors" disabled={!transcription || isLoading || !editPrompt.trim() || transcriptionViewFormat === 'srt'}>
              <PencilSquareIcon className="w-5 h-5 mr-2"/><span>Modify</span>
            </button>
          </form>
        </div>
      </div>

      {/* Translation Section */}
      <div className="border-t border-gray-700 pt-8">
        <div className="flex items-center space-x-3 mb-4">
          <LanguageIcon className="w-6 h-6 text-cyan-400" />
          <h3 className="font-semibold text-white text-lg">3. Translation & Voice-over</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
          <div className="md:col-span-1">
            <label htmlFor="language-select" className="block text-sm font-medium text-gray-400 mb-2">Translate to</label>
            <select id="language-select" value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)} disabled={isLoading || isInteractingWithAudio} className="w-full bg-gray-900 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition-colors">
              {Object.keys(LANGUAGES).map(lang => (<option key={lang} value={lang}>{lang}</option>))}
            </select>
          </div>
          <div className="md:col-span-2">
            <button onClick={handleTranslate} disabled={!textForTranslation.trim() || isLoading || isTranslating} className="w-full md:w-auto bg-cyan-600 hover:bg-cyan-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-semibold py-2 px-6 rounded-lg flex items-center justify-center transition-colors">
              {isTranslating ? <Spinner/> : <span>Translate Text</span>}
            </button>
          </div>
        </div>
        <div className="mt-4 bg-gray-900/70 border border-gray-700 rounded-lg p-4 h-[15rem] flex flex-col">
          {isTranslating ? (
             <div className="flex flex-col items-center justify-center h-full text-gray-400"><Spinner /><p className="mt-4">Translating...</p></div>
          ) : (
            <textarea readOnly value={translatedText} className="w-full h-full bg-transparent text-gray-300 resize-none focus:outline-none placeholder-gray-500" placeholder="Translated text will appear here..." />
          )}
        </div>
        <div className="mt-4 flex justify-end space-x-3">
          <button onClick={handleSpeak} disabled={!translatedText || isInteractingWithAudio} className="bg-teal-600 hover:bg-teal-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-semibold py-2 px-4 rounded-lg flex items-center transition-colors">
            {isSpeaking ? (<><SpeakerXMarkIcon className="w-5 h-5 mr-2" /><span>Stop</span></>) : (<><SpeakerWaveIcon className="w-5 h-5 mr-2" /><span>Speak</span></>)}
          </button>
          <button onClick={handleDownloadAudio} disabled={!translatedText || isInteractingWithAudio} className="bg-cyan-600 hover:bg-cyan-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-semibold py-2 px-4 rounded-lg flex items-center justify-center transition-colors min-w-[140px]">
            {isDownloadingAudio ? <Spinner/> : <><ArrowDownTrayIcon className="w-5 h-5 mr-2"/><span>Download</span></>}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TranscriptionView;