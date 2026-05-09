
import React, { useEffect, useRef, useState } from 'react';

interface TerminalProps {
  logs: string[];
  onCommand: (cmd: string) => void;
}

const Terminal: React.FC<TerminalProps> = ({ logs, onCommand }) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [inputValue, setInputValue] = useState('');

  // Auto-scroll to bottom when logs change
  useEffect(() => {
    if (bottomRef.current) {
        bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (inputValue.trim()) {
          onCommand(inputValue);
      }
      setInputValue('');
  };

  return (
    <div 
        className="h-full bg-[#1e1e1e] text-gray-300 font-mono text-sm p-2 overflow-y-auto"
        onClick={() => inputRef.current?.focus()}
        style={{ scrollBehavior: 'smooth' }}
    >
      <div className="space-y-1 font-mono">
        <div className="text-green-500">➜  CodeMaster Environment initialized.</div>
        {logs.map((log, i) => (
            <div key={i} className="break-words whitespace-pre-wrap leading-relaxed">
                {log.startsWith('> [ERROR]') ? (
                     <span className="text-red-400 font-bold">{log}</span>
                ) : log.startsWith('> [OUTPUT]') ? (
                    <span className="text-white font-semibold">{log}</span>
                ) : log.startsWith('>') ? (
                    <span className="text-gray-400">{log}</span>
                ) : (
                    <span className="text-gray-300">{log}</span>
                )}
            </div>
        ))}
      </div>
      
      {/* Interactive Input Line */}
      <form onSubmit={handleSubmit} className="mt-2 flex items-center group">
        <span className="text-green-500 mr-2 shrink-0 font-bold">student@ide:~$</span>
        <input 
            ref={inputRef}
            type="text" 
            className="bg-transparent border-none outline-none text-white flex-1 font-mono w-full placeholder-gray-600"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            autoFocus
            spellCheck={false}
            autoComplete="off"
            placeholder="Type 'clear' to clean console..."
        />
      </form>
      {/* Spacer to ensure input is never hidden behind bottom edge */}
      <div ref={bottomRef} className="pb-8" />
    </div>
  );
};

export default Terminal;
