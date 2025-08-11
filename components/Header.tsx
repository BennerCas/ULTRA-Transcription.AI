
import React from 'react';
import { MicrophoneIcon } from './Icons';

const Header: React.FC = () => {
  return (
    <header className="flex items-center justify-between mb-8">
      <div className="flex items-center space-x-3">
        <MicrophoneIcon className="w-8 h-8 text-cyan-400" />
        <h1 className="text-2xl sm:text-3xl font-bold text-white">
          ULTRA-<span className="text-cyan-400">Transcription.AI</span>
        </h1>
      </div>
    </header>
  );
};

export default Header;