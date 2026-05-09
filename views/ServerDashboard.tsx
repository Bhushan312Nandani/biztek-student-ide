import React, { useState, useEffect } from 'react';
import { Question } from '../types';
import { generateCompetitionQuestion } from '../services/geminiService';
import { socketService } from '../services/socketService';
import { Terminal, Users, Cpu, Zap, PlayCircle, StopCircle, Download, LogOut, Plus, Trash2, List, CheckCircle, CheckSquare, Square, Wifi, Clock, RefreshCw } from 'lucide-react';

interface ServerDashboardProps {
  isActive: boolean;
  timeLeft: string;
  onLogout: () => void;
}

const ServerDashboard: React.FC<ServerDashboardProps> = ({ isActive, timeLeft, onLogout }) => {
  const [mode, setMode] = useState<'MANUAL' | 'AI'>('MANUAL');
  
  // Initial state empty, will be populated by server
  const [questionBank, setQuestionBank] = useState<Question[]>([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formInput, setFormInput] = useState('');
  const [formOutput, setFormOutput] = useState('');
  const [formSampleIn, setFormSampleIn] = useState('');
  const [formSampleOut, setFormSampleOut] = useState('');

  const [duration, setDuration] = useState(60);
  const [connectedTeams, setConnectedTeams] = useState<string[]>([]);
  const [submissions, setSubmissions] = useState<{team: string, time: string, fileName: string}[]>([]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiDiff, setAiDiff] = useState('Medium');
  
  const [socketConnected, setSocketConnected] = useState(socketService.isConnected());

  // Ensure connection on mount
  useEffect(() => {
    const connect = () => {
        if (!socketService.isConnected()) {
            console.log("Admin connecting to socket...");
            socketService.connect('localhost:8080');
        } else {
            // Already connected, just register
            socketService.send('REGISTER', { role: 'ADMIN', teamName: 'ServerHost' });
        }
    };

    connect();
    
    // Safety check interval
    const interval = setInterval(() => {
        setSocketConnected(socketService.isConnected());
        if (!socketService.isConnected()) {
             socketService.connect('localhost:8080');
        }
    }, 3000);

    const handleConnect = () => {
         console.log("Admin Socket Connected");
         setSocketConnected(true);
         socketService.send('REGISTER', { role: 'ADMIN', teamName: 'ServerHost' });
    };

    const handleDisconnect = () => {
        setSocketConnected(false);
    }

    const handleTeams = (teams: string[]) => setConnectedTeams(teams);
    const handleSubmission = (data: any) => {
        setSubmissions(prev => [data, ...prev]);
    };

    // Sync Question Bank from Server (DB)
    const handleUpdateBank = (questions: Question[]) => {
        console.log("Received Question Bank from DB:", questions);
        setQuestionBank(questions);
    };

    socketService.on('CONNECTED', handleConnect);
    socketService.on('DISCONNECTED', handleDisconnect);
    socketService.on('UPDATE_TEAMS', handleTeams);
    socketService.on('NEW_SUBMISSION', handleSubmission);
    socketService.on('UPDATE_QUESTION_BANK', handleUpdateBank);

    return () => {
        socketService.off('CONNECTED', handleConnect);
        socketService.off('DISCONNECTED', handleDisconnect);
        socketService.off('UPDATE_TEAMS', handleTeams);
        socketService.off('NEW_SUBMISSION', handleSubmission);
        socketService.off('UPDATE_QUESTION_BANK', handleUpdateBank);
        clearInterval(interval);
    };
  }, []);

  const generateId = (): string => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
  };

  const handleAddManualQuestion = () => {
      if(!formTitle) return;
      const newQ: Question = {
          id: generateId(),
          title: formTitle,
          description: formDesc,
          inputFormat: formInput,
          outputFormat: formOutput,
          sampleInput: formSampleIn,
          sampleOutput: formSampleOut
      };
      
      // Send to server to save in DB
      socketService.send('ADD_QUESTION', newQ);
      
      // Clear form
      setFormTitle('');
      setFormDesc('');
  };

  const handleDeleteQuestion = (id: string) => {
      // Send delete request to server
      socketService.send('DELETE_QUESTION', { id });
      
      // Local UI update handles via socket response, but also clear selection
      setSelectedQuestionIds(selectedQuestionIds.filter(qid => qid !== id));
  };

  const toggleQuestionSelection = (id: string) => {
      if (isActive) return; // Lock selection during active round
      if (selectedQuestionIds.includes(id)) {
          setSelectedQuestionIds(selectedQuestionIds.filter(qid => qid !== id));
      } else {
          setSelectedQuestionIds([...selectedQuestionIds, id]);
      }
  };

  const handleSelectAll = () => {
      if (isActive) return;
      if (selectedQuestionIds.length === questionBank.length) {
          setSelectedQuestionIds([]);
      } else {
          setSelectedQuestionIds(questionBank.map(q => q.id));
      }
  };

  const handleGenerate = async () => {
    if (!aiTopic) {
        alert("Please enter a topic first.");
        return;
    }
    setIsGenerating(true);
    try {
        const question = await generateCompetitionQuestion(aiTopic, aiDiff);
        if (question) {
            // Send generated question to server DB
            socketService.send('ADD_QUESTION', question);
        } else {
            alert("Failed to generate question. Please check API Key or try again.");
        }
    } catch (e) {
        console.error(e);
        alert("Error generating question.");
    } finally {
        setIsGenerating(false);
    }
  };

  const handleStart = () => {
      if (!socketConnected) {
          alert("Socket disconnected. Please wait for reconnection.");
          return;
      }
      if (selectedQuestionIds.length === 0) {
          alert("Please select at least one question.");
          return;
      }
      
      const questionsToPlay = questionBank.filter(q => selectedQuestionIds.includes(q.id));
      
      const payload = {
          duration,
          questions: questionsToPlay,
          startTime: Date.now() + 5000 // Add 5 second buffer for countdown
      };
      
      console.log("Starting competition with:", payload);
      socketService.send('START_COMPETITION', payload);
  };

  const handleStop = () => {
      if(confirm("Are you sure you want to end the round? All timers will stop.")) {
          socketService.send('STOP_COMPETITION', {});
      }
  };

  return (
    <div className="min-h-screen bg-[#0d1117] text-gray-300 font-sans flex flex-col">
      <header className="bg-[#161b22] border-b border-[#30363d] p-4 flex items-center justify-between sticky top-0 z-50">
         <div className="flex items-center gap-4">
             <Terminal className="text-blue-500" size={24} />
             <div>
                 <h1 className="text-lg font-bold text-white leading-none">BizTek Admin</h1>
                 <p className="text-xs text-gray-500">Challenge Control Center</p>
             </div>
         </div>
         <div className="flex items-center gap-6">
             {/* Connection Status Indicator */}
            <div className={`flex items-center gap-2 px-2 py-1 rounded text-xs border ${socketConnected ? 'border-green-900 bg-green-900/20 text-green-400' : 'border-red-900 bg-red-900/20 text-red-400'}`}>
                <Wifi size={14} /> {socketConnected ? 'Online' : 'Disconnected'}
            </div>

            <div className="flex items-center gap-2 bg-[#0d1117] px-3 py-1 rounded border border-[#30363d]">
                <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                <span className={`text-xs font-bold ${isActive ? 'text-green-400' : 'text-gray-400'}`}>
                    {isActive ? 'LIVE ROUND' : 'OFFLINE'}
                </span>
            </div>
            {isActive && (
                <div className="flex items-center gap-2 px-3 py-1 bg-black/30 rounded border border-blue-900 text-blue-400 font-mono font-bold">
                    <Clock size={14} />
                    {timeLeft}
                </div>
            )}
            <button onClick={onLogout} className="text-gray-400 hover:text-red-400 transition-colors">
                <LogOut size={18} />
            </button>
         </div>
      </header>

      <main className="flex-1 p-6 grid grid-cols-12 gap-6 overflow-hidden h-[calc(100vh-64px)]">
          
          <div className="col-span-8 flex flex-col gap-6 overflow-y-auto pr-2">
              
              <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-5 shadow-xl">
                  <h2 className="text-white font-bold mb-4 flex items-center gap-2"><Zap size={18} className="text-yellow-500"/> Session Controls</h2>
                  <div className="flex items-end gap-4">
                        <div className="flex-1">
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Timer (Minutes)</label>
                            {isActive ? (
                                <div className="w-full bg-[#0d1117] border border-[#30363d] text-green-400 font-mono font-bold text-xl p-2 rounded flex items-center justify-center">
                                    {timeLeft}
                                </div>
                            ) : (
                                <input 
                                    type="number" 
                                    value={duration}
                                    onChange={(e) => setDuration(Number(e.target.value))}
                                    className="w-full bg-[#0d1117] border border-[#30363d] text-white p-2 rounded focus:border-blue-500 outline-none"
                                />
                            )}
                        </div>
                        {isActive ? (
                            <button onClick={handleStop} className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded font-bold flex items-center gap-2">
                                <StopCircle size={18} /> End Round
                            </button>
                        ) : (
                            <button onClick={handleStart} className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded font-bold flex items-center gap-2">
                                <PlayCircle size={18} /> Start Round ({selectedQuestionIds.length} Selected)
                            </button>
                        )}
                  </div>
              </div>

              <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-5 shadow-xl flex-1 flex flex-col">
                   <div className="flex items-center justify-between mb-4">
                       <div className="flex gap-4">
                           <button onClick={() => setMode('MANUAL')} className={`pb-1 text-sm font-bold ${mode === 'MANUAL' ? 'text-blue-400 border-b-2 border-blue-400' : 'text-gray-500'}`}>
                               Manual Entry
                           </button>
                           <button onClick={() => setMode('AI')} className={`pb-1 text-sm font-bold ${mode === 'AI' ? 'text-purple-400 border-b-2 border-purple-400' : 'text-gray-500'}`}>
                               AI Generator
                           </button>
                       </div>
                   </div>

                   {!isActive && (mode === 'MANUAL' ? (
                       <div className="grid grid-cols-2 gap-4 mb-6 border-b border-[#30363d] pb-6">
                           <div className="col-span-2"><input placeholder="Question Title" className="w-full bg-[#0d1117] border border-[#30363d] p-2 rounded text-white text-sm" value={formTitle} onChange={e => setFormTitle(e.target.value)} /></div>
                           <div className="col-span-2"><textarea placeholder="Description" className="w-full bg-[#0d1117] border border-[#30363d] p-2 rounded text-white text-sm h-20" value={formDesc} onChange={e => setFormDesc(e.target.value)} /></div>
                           <textarea placeholder="Input Format" className="bg-[#0d1117] border border-[#30363d] p-2 rounded text-white text-xs h-16 font-mono" value={formInput} onChange={e => setFormInput(e.target.value)} />
                           <textarea placeholder="Output Format" className="bg-[#0d1117] border border-[#30363d] p-2 rounded text-white text-xs h-16 font-mono" value={formOutput} onChange={e => setFormOutput(e.target.value)} />
                           <textarea placeholder="Sample Input" className="bg-[#0d1117] border border-[#30363d] p-2 rounded text-white text-xs h-16 font-mono" value={formSampleIn} onChange={e => setFormSampleIn(e.target.value)} />
                           <textarea placeholder="Sample Output" className="bg-[#0d1117] border border-[#30363d] p-2 rounded text-white text-xs h-16 font-mono" value={formSampleOut} onChange={e => setFormSampleOut(e.target.value)} />
                           <div className="col-span-2 flex justify-end"><button onClick={handleAddManualQuestion} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded text-sm flex items-center gap-2"><Plus size={14} /> Add</button></div>
                       </div>
                   ) : (
                       <div className="mb-6 border-b border-[#30363d] pb-6 flex items-end gap-4">
                            <div className="flex-1"><input placeholder="Topic (e.g. Dynamic Programming)" className="w-full bg-[#0d1117] border border-[#30363d] p-2 rounded text-white text-sm" value={aiTopic} onChange={e => setAiTopic(e.target.value)} /></div>
                            <div className="w-32"><select className="w-full bg-[#0d1117] border border-[#30363d] p-2 rounded text-white text-sm" value={aiDiff} onChange={e => setAiDiff(e.target.value)}><option>Easy</option><option>Medium</option><option>Hard</option></select></div>
                            <button onClick={handleGenerate} disabled={isGenerating} className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded text-sm flex items-center gap-2 min-w-[120px] justify-center">{isGenerating ? 'Thinking...' : <><Cpu size={14}/> Generate</>}</button>
                       </div>
                   ))}

                   <div className="flex items-center justify-between mb-2">
                       <h3 className="text-xs font-bold text-gray-500 uppercase flex items-center gap-2"><List size={12} /> Question Bank ({questionBank.length})</h3>
                       {!isActive && (
                           <button onClick={handleSelectAll} className="text-xs text-blue-400 hover:underline">
                               {selectedQuestionIds.length === questionBank.length && questionBank.length > 0 ? 'Deselect All' : 'Select All'}
                           </button>
                       )}
                   </div>
                   
                   <div className="flex-1 overflow-y-auto space-y-2">
                       {questionBank.length === 0 && <div className="text-center text-gray-600 py-8 text-sm">No questions in Database. Add Manually or use AI.</div>}
                       {questionBank.map(q => (
                           <div 
                            key={q.id} 
                            onClick={() => toggleQuestionSelection(q.id)}
                            className={`p-3 rounded border cursor-pointer flex items-center justify-between group select-none transition-colors ${selectedQuestionIds.includes(q.id) ? 'bg-blue-900/20 border-blue-500' : 'bg-[#0d1117] border-[#30363d] hover:border-gray-500'} ${isActive ? 'cursor-default opacity-80' : ''}`}
                           >
                               <div className="flex items-center gap-3">
                                   {selectedQuestionIds.includes(q.id) ? <CheckSquare size={18} className="text-blue-500" /> : <Square size={18} className="text-gray-600" />}
                                   <div>
                                        <div className="font-bold text-sm text-white">{q.title}</div>
                                        <div className="text-xs text-gray-500 line-clamp-1">{q.description}</div>
                                   </div>
                               </div>
                               {!isActive && (
                                <button onClick={(e) => { e.stopPropagation(); handleDeleteQuestion(q.id); }} className="text-gray-600 hover:text-red-400 p-1"><Trash2 size={14} /></button>
                               )}
                           </div>
                       ))}
                   </div>
              </div>
          </div>

          <div className="col-span-4 flex flex-col gap-6 h-full">
              <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-4 shadow-xl flex-1 flex flex-col min-h-0">
                  <h2 className="text-white font-bold mb-4 flex items-center gap-2"><Download size={18} className="text-green-500"/> Live Submissions</h2>
                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                      {submissions.map((sub, i) => (
                          <div key={i} className="bg-[#0d1117] p-3 rounded border border-[#30363d] flex flex-col gap-1 animate-in fade-in slide-in-from-right-4">
                              <div className="flex justify-between items-center">
                                  <span className="font-bold text-white text-sm">{sub.team}</span>
                                  <span className="text-xs text-gray-500">{sub.time}</span>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-400 bg-black/30 p-1.5 rounded">
                                  <CheckCircle size={12} className="text-green-500" />
                                  <span className="truncate">{sub.fileName}</span>
                              </div>
                              <a 
                                  href={`/submissions/${encodeURIComponent(sub.fileName)}`} 
                                  download
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-2 text-[10px] bg-[#1f6feb] hover:bg-[#1f6feb]/80 text-white text-center py-1 rounded transition-colors flex items-center justify-center gap-1"
                              >
                                  <Download size={10} /> Download ZIP
                              </a>
                          </div>
                      ))}
                  </div>
              </div>

              <div className="bg-[#161b22] border border-[#30363d] rounded-lg p-4 shadow-xl h-1/3 flex flex-col">
                  <h2 className="text-white font-bold mb-4 flex items-center gap-2"><Users size={18} className="text-blue-500"/> Connected Teams ({connectedTeams.length})</h2>
                  <div className="flex-1 overflow-y-auto space-y-1">
                      {connectedTeams.length === 0 && <p className="text-xs text-gray-600 p-2 italic">Waiting for teams to join...</p>}
                      {connectedTeams.map((team, idx) => (
                          <div key={idx} className="flex items-center gap-2 text-sm text-gray-300 px-2 py-1">
                              <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                              {team}
                          </div>
                      ))}
                  </div>
              </div>
          </div>
      </main>
    </div>
  );
};

export default ServerDashboard;