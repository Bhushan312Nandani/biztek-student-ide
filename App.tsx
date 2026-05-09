

import React, { useState, useEffect } from 'react';
import StudentIDE from './views/StudentIDE';
import ServerDashboard from './views/ServerDashboard';
import Login from './views/Login';
import { Question } from './types';
import { socketService } from './services/socketService';
import { loadSession, clearSession, createSession } from './services/sessionService';

const App: React.FC = () => {
  const [view, setView] = useState<'landing' | 'student' | 'login' | 'server'>('landing');
  
  const [isActive, setIsActive] = useState(false);
  const [endTime, setEndTime] = useState<number | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [timeLeftFormatted, setTimeLeftFormatted] = useState('00:00:00');
  const [teamName, setTeamName] = useState('');
  const [serverUrl, setServerUrl] = useState('localhost:8080');
  const [sessionToken, setSessionToken] = useState<string>('');

  // Auto-detect Server URL and Check for Session
  useEffect(() => {
    // 1. Auto-detect URL
    const hostname = window.location.hostname;
    let detectedUrl = 'localhost:8080';
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
        detectedUrl = `${hostname}:8080`;
        setServerUrl(detectedUrl);
    }

    // 2. Check for existing session (Crash Recovery)
    const savedSession = loadSession();
    if (savedSession) {
        const oneDay = 24 * 60 * 60 * 1000;
        if (Date.now() - savedSession.lastUpdated < oneDay) {
            console.log("Restoring previous session...", savedSession);
            setTeamName(savedSession.teamName);
            setServerUrl(savedSession.serverUrl);
            setSessionToken(savedSession.token);
            
            // Connect socket immediately
            const url = savedSession.serverUrl.includes('localhost') || savedSession.serverUrl === 'local' ? 'local' : savedSession.serverUrl;
            socketService.connect(url);
            
            setView('student');
        } else {
            clearSession();
        }
    }
  }, []);

  // Timer Logic
  useEffect(() => {
    if (!isActive || !endTime) return;

    const tick = () => {
      const now = Date.now();
      const diff = endTime - now;

      if (diff <= 0) {
        setIsActive(false);
        setTimeLeftFormatted("00:00:00");
        return;
      }

      const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeftFormatted(
        `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
      );
    };

    tick();
    const interval = setInterval(tick, 1000);

    return () => clearInterval(interval);
  }, [isActive, endTime]);

  // Listen for global socket events
  useEffect(() => {
    const handleStart = (payload: any) => {
      console.log("Competition Started", payload);
      setQuestions(payload.questions || []);
      setEndTime(payload.startTime + payload.duration * 60 * 1000);
      setIsActive(true);
    };

    const handleStop = () => {
      setIsActive(false);
      setEndTime(null);
    };
    
    const handleSync = (payload: any) => {
        if (payload.competitionState && payload.competitionState.isActive) {
            setQuestions(payload.currentQuestions || []);
            const dur = payload.competitionState.duration;
            const start = payload.competitionState.startTime;
            const calculatedEnd = start + dur * 60 * 1000;
            
            if (calculatedEnd > Date.now()) {
                setEndTime(calculatedEnd);
                setIsActive(true);
            } else {
                setIsActive(false);
                setEndTime(null);
            }
        } else {
            setIsActive(false);
        }
    };

    socketService.on('START_COMPETITION', handleStart);
    socketService.on('STOP_COMPETITION', handleStop);
    socketService.on('SYNC_STATE', handleSync);

    return () => {
        socketService.off('START_COMPETITION', handleStart);
        socketService.off('STOP_COMPETITION', handleStop);
        socketService.off('SYNC_STATE', handleSync);
    };
  }, []);

  const handleStudentJoin = () => {
      if (!teamName) return;
      
      // Create new session
      const session = createSession(teamName, serverUrl);
      setSessionToken(session.token);

      const url = serverUrl.includes('localhost') || serverUrl === 'local' ? 'local' : serverUrl;
      socketService.connect(url);
      setView('student');
  };

  if (view === 'landing') {
    return (
      <div className="h-screen bg-[#1e1e1e] flex flex-col items-center justify-center text-white">
        <div className="text-center max-w-lg w-full px-4 space-y-8">
           <h1 className="text-5xl font-bold text-blue-500 mb-2">BizTek <span className="text-white">Challenge</span></h1>
           <p className="text-gray-400">Professional Competitive Programming Environment</p>
           
           <div className="bg-[#252526] p-8 rounded-xl shadow-2xl border border-[#333] space-y-4 text-left">
              <div>
                  <label className="text-xs font-bold text-gray-500 uppercase">Team Name</label>
                  <input 
                    type="text" 
                    placeholder="Enter Team Name" 
                    className="w-full p-3 mt-1 rounded bg-[#1e1e1e] border border-[#333] text-white outline-none focus:border-blue-500 transition-all"
                    value={teamName}
                    onChange={e => setTeamName(e.target.value)}
                  />
              </div>
              
              <div>
                  <label className="text-xs font-bold text-gray-500 uppercase">Server IP & Port</label>
                  <input 
                    type="text" 
                    placeholder="localhost:8080" 
                    className="w-full p-3 mt-1 rounded bg-[#1e1e1e] border border-[#333] text-white outline-none focus:border-blue-500 transition-all"
                    value={serverUrl}
                    onChange={e => setServerUrl(e.target.value)}
                  />
                  <p className="text-[10px] text-gray-500 mt-1">Auto-detected from browser URL.</p>
              </div>

              <button 
                onClick={handleStudentJoin}
                className="w-full bg-blue-600 hover:bg-blue-700 p-3 rounded font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-4"
                disabled={!teamName}
              >
                Join as Student
              </button>
              
              <div className="relative flex py-2 items-center">
                <div className="flex-grow border-t border-gray-600"></div>
                <span className="flex-shrink mx-4 text-gray-600 text-xs">ADMINISTRATOR</span>
                <div className="flex-grow border-t border-gray-600"></div>
              </div>
              
              <button 
                onClick={() => setView('login')}
                className="w-full bg-[#3c3c3c] hover:bg-[#4c4c4c] p-3 rounded font-bold text-gray-300 transition-all"
              >
                Open Admin Dashboard
              </button>
           </div>
           <p className="text-xs text-gray-600 mt-8">BizTek System v4.0 (Stable)</p>
        </div>
      </div>
    );
  }

  if (view === 'login') {
      return <Login onLogin={() => setView('server')} onBack={() => setView('landing')} />;
  }

  if (view === 'server') {
    return (
      <ServerDashboard 
        isActive={isActive}
        timeLeft={timeLeftFormatted}
        onLogout={() => {
            socketService.disconnect();
            clearSession();
            setView('landing');
        }}
      />
    );
  }

  return (
    <StudentIDE 
      questions={questions}
      timeLeft={timeLeftFormatted}
      isActive={isActive}
      teamName={teamName}
      serverUrl={serverUrl}
      sessionToken={sessionToken}
    />
  );
};

export default App;