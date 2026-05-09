
// ... existing imports ...
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FileSystemNode, FileType, Question, ProgrammingLanguage } from '../types';
import FileExplorer from '../components/FileExplorer';
import CodeEditor from '../components/CodeEditor';
import Terminal from '../components/Terminal';
import { socketService } from '../services/socketService';
import { saveSession, loadSession, generateId, updateSubmissionStatus } from '../services/sessionService';
import { DEMO_FILE_SYSTEM, DEMO_QUESTION } from '../constants';
import { Play, Code2, X, Send, ChevronLeft, ChevronRight, Check, Wifi, Lock, Clock, AlertTriangle, PanelLeftOpen, BookOpen } from 'lucide-react';

interface StudentIDEProps {
  questions: Question[];
  timeLeft: string;
  isActive: boolean;
  teamName: string;
  serverUrl: string;
  sessionToken: string;
}

const StudentIDE: React.FC<StudentIDEProps> = ({ questions, timeLeft, isActive, teamName, serverUrl, sessionToken }) => {
  
  // --- STATE MANAGEMENT ---
  const savedSession = loadSession();
  const hasStartedRef = useRef(false); 

  const [files, setFiles] = useState<FileSystemNode[]>(() => {
      if (savedSession?.files && savedSession.files.length > 0) {
          return savedSession.files;
      }
      if (savedSession) {
          return [{
              id: 'root',
              name: teamName || 'WORKSPACE',
              type: FileType.FOLDER,
              isOpen: true,
              children: []
          }];
      }
      return DEMO_FILE_SYSTEM;
  });

  // Use a ref to always have access to the latest files in callbacks/effects without stale closures
  const filesRef = useRef(files);
  useEffect(() => {
      filesRef.current = files;
  }, [files]);
  
  const [activeFileId, setActiveFileId] = useState<string | null>(
      savedSession?.activeFileId || (files[0]?.children?.[0]?.id || null)
  );
  
  const [openFiles, setOpenFiles] = useState<string[]>(savedSession?.openFiles || (activeFileId ? [activeFileId] : []));
  const [logs, setLogs] = useState<string[]>(savedSession?.logs || []);
  const [currentProblemIndex, setCurrentProblemIndex] = useState(savedSession?.currentProblemIndex || 0);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [customInput, setCustomInput] = useState('');
  
  // Controls Sidebar Visibility
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isQuestionPanelVisible, setIsQuestionPanelVisible] = useState(true);

  // Resize State
  const [questionWidth, setQuestionWidth] = useState(400); 
  const [terminalHeight, setTerminalHeight] = useState(192);
  const isResizingQuestion = useRef(false);
  const isResizingTerminal = useRef(false);

  const [hasSubmitted, setHasSubmitted] = useState<boolean>(savedSession?.hasSubmitted || false);
  const [isAutoSubmitted, setIsAutoSubmitted] = useState(false);

  const displayQuestion = (isActive && questions.length > 0) ? questions[currentProblemIndex] : DEMO_QUESTION;

  // Re-implementing just the Socket connection effect for clarity
  useEffect(() => {
    const regPayload = { role: 'STUDENT', teamName, sessionToken };
    const onConnect = () => { setIsConnected(true); socketService.send('REGISTER', regPayload); };
    const onDisconnect = () => setIsConnected(false);

    socketService.on('CONNECTED', onConnect);
    socketService.on('DISCONNECTED', onDisconnect);
    
    if (socketService.isConnected()) onConnect();

    const interval = setInterval(() => {
        if (socketService.isConnected()) socketService.send('REQUEST_STATE', {});
    }, 5000);

    return () => {
        socketService.off('CONNECTED', onConnect);
        socketService.off('DISCONNECTED', onDisconnect);
        clearInterval(interval);
    }
  }, []);
  
  // Transition Effect
   useEffect(() => {
      if (isActive) {
          hasStartedRef.current = true;
          if (files.length > 0 && files[0].name === 'DEMO_WORKSPACE') {
              const newFS: FileSystemNode[] = [
                  {
                      id: 'root',
                      name: teamName || 'WORKSPACE',
                      type: FileType.FOLDER,
                      isOpen: true,
                      children: questions.map((q, idx) => ({
                          id: `q_${idx}`,
                          name: `QUESTION ${idx + 1}`,
                          type: FileType.FOLDER,
                          isOpen: true,
                          children: [
                              {
                                  id: `f_${idx}`,
                                  name: 'solution.py',
                                  type: FileType.FILE,
                                  language: 'python',
                                  content: `# Solution for ${q.title}\n\ndef solve():\n    # Write your code here\n    pass\n\nif __name__ == "__main__":\n    solve()`
                              }
                          ]
                      }))
                  }
              ];
              setFiles(newFS);
              setOpenFiles([]);
              setActiveFileId(null);
              setLogs(['> Competition Started! Workspace reset.', '> Good Luck!']);
          }
      }
  }, [isActive, questions, teamName]);

  // Resize Handlers
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
        if (isResizingQuestion.current) setQuestionWidth(Math.max(200, Math.min(800, e.clientX - 300)));
        if (isResizingTerminal.current) setTerminalHeight(Math.max(100, Math.min(600, window.innerHeight - e.clientY - 40)));
    };
    const handleMouseUp = () => {
        isResizingQuestion.current = false;
        isResizingTerminal.current = false;
        document.body.style.cursor = 'default';
        document.body.style.userSelect = 'auto';
    };
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // --- PERSISTENCE ---
  useEffect(() => {
    saveSession({
        token: sessionToken,
        teamName,
        serverUrl,
        files,
        activeFileId,
        openFiles,
        currentProblemIndex,
        logs,
        lastUpdated: Date.now(),
        hasSubmitted
    });
  }, [files, activeFileId, openFiles, currentProblemIndex, logs, hasSubmitted]);


  // Helper functions
  const findNode = (nodes: FileSystemNode[], id: string): FileSystemNode | null => {
    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children) {
        const found = findNode(node.children, id);
        if (found) return found;
      }
    }
    return null;
  };
  const activeFileNode = activeFileId ? findNode(files, activeFileId) : null;
  const getLanguageFromExt = (filename: string): ProgrammingLanguage => {
      const ext = filename.split('.').pop()?.toLowerCase();
      switch (ext) {
          case 'js': return 'javascript';
          case 'py': return 'python';
          case 'cpp': case 'cc': case 'cxx': return 'cpp';
          case 'c': return 'c';
          case 'java': return 'java';
          case 'php': return 'php';
          default: return 'python';
      }
  };

  // --- ACTIONS ---
  const handleFileClick = (node: FileSystemNode) => {
      if (node.type === FileType.FILE) {
          if (!openFiles.includes(node.id)) setOpenFiles([...openFiles, node.id]);
          setActiveFileId(node.id);
      }
  };
  const closeTab = (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      const newOpen = openFiles.filter(fid => fid !== id);
      setOpenFiles(newOpen);
      if (activeFileId === id) setActiveFileId(newOpen.length > 0 ? newOpen[newOpen.length - 1] : null);
  };
  const handleCreateNode = (parentId: string, type: FileType, name: string) => {
    const newNodeId = generateId();
    const newNode: FileSystemNode = {
      id: newNodeId, name, type,
      content: type === FileType.FILE ? '' : undefined,
      children: type === FileType.FOLDER ? [] : undefined,
      isOpen: true,
      language: getLanguageFromExt(name)
    };
    setFiles(prev => {
        const update = (nodes: FileSystemNode[]): FileSystemNode[] => nodes.map(node => node.id === parentId ? { ...node, children: [...(node.children || []), newNode], isOpen: true } : (node.children ? { ...node, children: update(node.children) } : node));
        return update(prev);
    });
    if (type === FileType.FILE) { setOpenFiles(prev => [...prev, newNodeId]); setActiveFileId(newNodeId); }
  };
  const handleDeleteNode = (id: string) => {
      setFiles(prev => { const remove = (nodes: FileSystemNode[]): FileSystemNode[] => nodes.filter(n => n.id !== id).map(n => ({...n, children: n.children ? remove(n.children) : undefined})); return remove(prev); });
      if (openFiles.includes(id)) { const newOpen = openFiles.filter(fid => fid !== id); setOpenFiles(newOpen); if (activeFileId === id) setActiveFileId(newOpen.length > 0 ? newOpen[0] : null); }
  };
  const handleRenameNode = (id: string, newName: string) => {
      setFiles(prev => { const update = (nodes: FileSystemNode[]): FileSystemNode[] => nodes.map(n => n.id === id ? {...n, name: newName, language: n.type === FileType.FILE ? getLanguageFromExt(newName) : n.language} : {...n, children: n.children ? update(n.children) : undefined}); return update(prev); });
  };
  const handleContentChange = useCallback((newContent: string) => {
    if (!activeFileId) return;
    setFiles(prev => { const update = (nodes: FileSystemNode[]): FileSystemNode[] => nodes.map(n => n.id === activeFileId ? {...n, content: newContent} : {...n, children: n.children ? update(n.children) : undefined}); return update(prev); });
  }, [activeFileId]);

  // --- DOCKER EXECUTION ---
  const runCode = async () => {
      if (!activeFileNode) return;
      setIsRunning(true);
      setLogs(['> Queuing execution via Docker Containers...']);
      
      let lang: string = activeFileNode.language || 'python';
      if (lang === 'c') lang = 'c';
      if (lang === 'cpp') lang = 'cpp';
      if (lang === 'javascript') lang = 'javascript'; 

      // Use the detected serverUrl to hit the local execution API
      const url = `http://${serverUrl}/api/execute`;

      try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                language: lang, 
                code: activeFileNode.content || "", 
                stdin: customInput 
            })
        });
        
        if (!response.ok) throw new Error("Server error");
        
        const data = await response.json();
        
        if (data.stderr) setLogs([`> [ERROR]\n${data.stderr}`]);
        else setLogs([`> [OUTPUT]\n${data.stdout || 'Process finished with no output.'}`]);
        
      } catch (e) {
          setLogs(['> [ERROR] Failed to reach Docker Runner. Is the server running?']);
      } finally {
          setIsRunning(false);
      }
  };

  // --- SUBMISSION LOGIC ---
  const handleSubmit = useCallback(async (forceAuto = false) => {
      if (hasSubmitted) return;
      if (!forceAuto && !window.confirm("Are you sure you want to submit? \n\nIMPORTANT: You can only submit ONCE. After submitting, your IDE will be locked.")) return;
      
      // Update state immediately for visual feedback
      if (forceAuto) setIsAutoSubmitted(true);
      setIsSubmitting(true);
      
      try {
          // Use filesRef.current to get the LATEST files state, avoiding stale closures in useEffect
          const currentFiles = filesRef.current;
          
          const JSZip = (window as any).JSZip;
          const zip = new JSZip();
          const addToZip = (folder: any, nodes: FileSystemNode[]) => {
            nodes.forEach(node => {
              if (node.type === FileType.FILE) folder.file(node.name, node.content || "");
              else if (node.children) addToZip(folder.folder(node.name), node.children);
            });
          };
          
          // Ensure we have files to submit
          if (currentFiles && currentFiles.length > 0 && currentFiles[0].children) {
              addToZip(zip, currentFiles[0].children);
          } else {
              console.warn("Submitting empty or default workspace");
              if (currentFiles[0]) zip.folder(currentFiles[0].name); // At least create the root folder
          }
          
          const timeInfo = `BizTek Challenge Submission\nTeam: ${teamName}\nTime: ${new Date().toLocaleString()}\nType: ${forceAuto ? 'AUTO' : 'MANUAL'}`;
          zip.file("time.txt", timeInfo);
          const base64Content = await zip.generateAsync({ type: "base64" });
          
          socketService.send('SUBMIT_SOLUTION', { teamName, fileData: base64Content });
          
          // Only set final submitted state after async work is queued, 
          // but UI will already show locking screen due to isSubmitting/isAutoSubmitted
          setHasSubmitted(true);
          updateSubmissionStatus(true);
      } catch (e) {
          console.error("Submission Error:", e);
          if (!forceAuto) alert("Submission failed. Check logs.");
          setIsSubmitting(false); // Only revert if failed and manual
      }
  }, [hasSubmitted, teamName]);

  // Auto-Submit when time is up
  useEffect(() => {
    // Only trigger if we have submitted start (hasStartedRef) and now inactive (time up)
    if (hasStartedRef.current && !isActive && !hasSubmitted) {
        // Trigger auto submit
        console.log("Competition Ended. Auto-submitting...");
        handleSubmit(true);
    }
  }, [isActive, hasSubmitted, handleSubmit]);

  const handlePrev = () => setCurrentProblemIndex(Math.max(0, currentProblemIndex - 1));
  const handleNext = () => setCurrentProblemIndex(Math.min(questions.length - 1, currentProblemIndex + 1));
  const startResizingQ = (e: React.MouseEvent) => { e.preventDefault(); isResizingQuestion.current = true; document.body.style.cursor = 'col-resize'; document.body.style.userSelect = 'none'; };
  const startResizingT = (e: React.MouseEvent) => { e.preventDefault(); isResizingTerminal.current = true; document.body.style.cursor = 'row-resize'; document.body.style.userSelect = 'none'; };

  const handleTerminalCommand = (cmd: string) => {
    if (cmd.trim().toLowerCase() === 'clear') {
        setLogs([]);
    } else {
        setLogs(prev => [...prev, `student@ide:~$ ${cmd}`, `bash: ${cmd}: command not found`]);
    }
  };

  // --- RENDER (Submission Screen) ---
  // Show lock screen if submitted OR if auto-submitted (even if async zip is still processing)
  if (hasSubmitted || isAutoSubmitted) {
      return (
          <div className="h-screen bg-[#0d1117] flex flex-col items-center justify-center text-white p-8">
              <div className="bg-[#161b22] p-10 rounded-xl shadow-2xl border border-[#30363d] text-center max-w-lg w-full relative overflow-hidden">
                  {isAutoSubmitted && <div className="absolute top-0 left-0 w-full bg-red-600 text-white text-xs font-bold py-1">TIME LIMIT REACHED</div>}
                  <div className="flex justify-center mb-6 mt-4">
                      <div className={`w-24 h-24 rounded-full flex items-center justify-center shadow-lg ${isAutoSubmitted ? 'bg-yellow-500/20' : 'bg-green-500/20'}`}>
                          {isAutoSubmitted ? <Clock size={48} className="text-yellow-500" /> : <Check size={48} className="text-green-500" />}
                      </div>
                  </div>
                  <h1 className="text-3xl font-bold mb-2">{isAutoSubmitted ? "Time's Up!" : "Submission Received"}</h1>
                  <p className="text-gray-400 mb-8">{isAutoSubmitted ? "Your code is being collected..." : "Thank you for participating in the BizTek Challenge."}</p>
                  <div className="mt-8 flex items-center justify-center gap-2 text-xs text-gray-600"><Lock size={12} /> Environment Securely Locked</div>
              </div>
          </div>
      )
  }

  // --- RENDER (Main IDE) ---
  return (
    <div className="flex flex-col h-screen bg-[#1e1e1e] text-[#cccccc] font-sans overflow-hidden">
        {/* HEADER */}
        <header className="h-14 bg-[#252526] border-b border-[#1e1e1e] flex items-center justify-between px-4 shrink-0 select-none relative z-10">
            <div className="flex items-center gap-4">
                <div className="text-blue-500 font-bold text-lg tracking-tight">BizTek IDE</div>
                <div className="h-5 w-[1px] bg-gray-600"></div>
                <span className="text-sm text-gray-300 font-medium">{teamName}</span>
            </div>
            <div className="absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2">
                {isActive ? (
                    <div className="flex items-center gap-3 bg-black/40 border border-green-500/50 text-green-400 px-6 py-2 rounded-lg shadow-[0_0_15px_rgba(34,197,94,0.2)]">
                        <Clock size={24} className="animate-pulse" />
                        <span className="font-mono font-bold text-2xl tracking-widest">{timeLeft}</span>
                    </div>
                ) : (
                    <div className="bg-yellow-900/20 border border-yellow-700 text-yellow-500 px-4 py-1.5 rounded text-sm font-bold tracking-wider flex items-center gap-2"><AlertTriangle size={16} /> DEMO MODE</div>
                )}
            </div>
            <div className="w-[150px]"></div>
        </header>

        {/* WORKSPACE */}
        <div className="flex-1 flex overflow-hidden">
            {/* ACTIVITY BAR */}
            <div className="w-12 bg-[#333] border-r border-[#1e1e1e] flex flex-col items-center py-2 gap-4 shrink-0 z-20">
                 <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} title="Toggle Explorer" className="bg-transparent border-none p-0 cursor-pointer"><PanelLeftOpen size={24} className={isSidebarOpen ? 'text-white' : 'text-gray-500'} /></button>
                 <button onClick={() => setIsQuestionPanelVisible(!isQuestionPanelVisible)} title="Toggle Problem" className="bg-transparent border-none p-0 cursor-pointer"><BookOpen size={24} className={isQuestionPanelVisible ? 'text-white' : 'text-gray-500'} /></button>
            </div>

            {/* SIDEBAR */}
            {isSidebarOpen && (
                <div className="w-64 bg-[#252526] flex flex-col border-r border-[#1e1e1e] shrink-0">
                    <FileExplorer 
                        nodes={files}
                        activeFileId={activeFileId}
                        onNodeClick={handleFileClick}
                        onCreateNode={handleCreateNode}
                        onDeleteNode={handleDeleteNode}
                        onRenameNode={handleRenameNode}
                        // Note: Full logic for deep toggle/rename needs recursion as per previous version
                        onToggleFolder={(id) => {
                            setFiles(prev => {
                                const toggle = (n: FileSystemNode[]): FileSystemNode[] => n.map(x => x.id === id ? {...x, isOpen: !x.isOpen} : {...x, children: x.children ? toggle(x.children) : undefined});
                                return toggle(prev);
                            })
                        }}
                    />
                </div>
            )}

            {/* SPLIT VIEW */}
            <div className="flex-1 flex min-w-0">
                {isQuestionPanelVisible && (
                    <div className="flex flex-col shrink-0 bg-[#1e1e1e] border-r border-[#333] relative" style={{ width: questionWidth, minWidth: 200, maxWidth: 800 }}>
                        <div className="h-9 bg-[#252526] flex items-center justify-between px-4 text-xs font-bold text-gray-400 uppercase border-b border-[#1e1e1e] shrink-0">
                            <span>Problem Statement</span>
                            <button onClick={() => setIsQuestionPanelVisible(false)} className="p-1 hover:bg-[#3c3c3c] rounded text-gray-400 hover:text-white"><X size={16} /></button>
                        </div>
                        {displayQuestion ? (
                            <div className="flex-1 p-6 custom-scrollbar overflow-x-auto">
                                <h2 className="text-xl font-bold text-blue-400 mb-4">{displayQuestion.title}</h2>
                                <div className="prose prose-invert prose-sm max-w-none text-gray-300 mb-8 whitespace-pre-wrap leading-relaxed">{displayQuestion.description}</div>
                                <div className="space-y-4">
                                    <div><div className="text-xs font-bold text-gray-500 mb-1 uppercase">Sample Input</div><div className="bg-[#252526] p-3 rounded border border-[#333] font-mono text-sm text-green-400 select-all overflow-x-auto">{displayQuestion.sampleInput}</div></div>
                                    <div><div className="text-xs font-bold text-gray-500 mb-1 uppercase">Sample Output</div><div className="bg-[#252526] p-3 rounded border border-[#333] font-mono text-sm text-yellow-400 select-all overflow-x-auto">{displayQuestion.sampleOutput}</div></div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex-1 flex items-center justify-center text-gray-600 text-sm">Waiting for questions...</div>
                        )}
                        <div className="absolute right-0 top-0 bottom-0 w-1 bg-transparent hover:bg-blue-500 cursor-col-resize z-50 transition-colors" onMouseDown={startResizingQ} />
                    </div>
                )}

                <div className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e]">
                    <div className="flex bg-[#252526] h-9 overflow-x-auto scrollbar-hide border-b border-[#1e1e1e] shrink-0">
                        {openFiles.map(fid => {
                            const node = findNode(files, fid);
                            if(!node) return null;
                            return (
                                <div key={fid} onClick={() => setActiveFileId(fid)} className={`flex items-center px-3 text-xs border-r border-[#1e1e1e] cursor-pointer min-w-[100px] max-w-[200px] group ${fid === activeFileId ? 'bg-[#1e1e1e] text-white border-t-2 border-t-blue-500' : 'text-gray-500 hover:bg-[#2d2d2d]'}`}>
                                    <span className="mr-2 truncate">{node.name}</span>
                                    <X size={12} className={`ml-auto hover:text-white rounded hover:bg-gray-600 p-0.5 ${fid === activeFileId ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`} onClick={(e) => closeTab(e, fid)} />
                                </div>
                            )
                        })}
                    </div>
                    <div className="flex-1 relative min-h-0">
                        {activeFileNode ? <CodeEditor fileId={activeFileNode.id} content={activeFileNode.content || ''} language={activeFileNode.language || 'python'} onChange={handleContentChange} /> : <div className="h-full flex flex-col items-center justify-center text-gray-600"><Code2 size={64} className="opacity-10 mb-4" /><p className="text-sm">Select a file to edit</p></div>}
                    </div>
                    <div className="bg-[#1e1e1e] flex flex-col shrink-0 border-t border-[#333] relative" style={{ height: terminalHeight }}>
                         <div className="absolute top-0 left-0 right-0 h-1 bg-transparent hover:bg-blue-500 cursor-row-resize z-50 transition-colors" onMouseDown={startResizingT} />
                         <div className="flex border-b border-[#333] bg-[#252526] justify-between items-center pr-2 shrink-0 select-none">
                            <div className="flex">
                                <div className="px-4 py-1 text-xs font-bold text-gray-300 border-r border-[#333] cursor-pointer bg-[#1e1e1e]">TERMINAL</div>
                            </div>
                        </div>
                        <div className="flex-1 flex overflow-hidden">
                            <div className="w-1/3 border-r border-[#333] flex flex-col"><textarea className="flex-1 bg-[#1e1e1e] text-gray-300 p-2 font-mono text-sm outline-none resize-none placeholder-gray-600 custom-scrollbar" placeholder="Standard Input (Stdin)..." value={customInput} onChange={(e) => setCustomInput(e.target.value)} /></div>
                            <div className="flex-1 bg-[#1e1e1e] p-2 custom-scrollbar overflow-x-auto"><Terminal logs={logs} onCommand={handleTerminalCommand} /></div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        {/* FOOTER */}
        <footer className="h-10 bg-[#007acc] text-white flex items-center justify-between px-3 shrink-0 select-none text-xs relative z-50">
             <div className="flex items-center gap-4">
                 <span className="flex items-center gap-1"><Wifi size={12}/> {isConnected ? 'Connected' : 'Offline'}</span>
                 {activeFileNode && <span>{activeFileNode.language?.toUpperCase()}</span>}
             </div>
             <div className="flex items-center gap-2">
                 <button onClick={handlePrev} disabled={!isActive || currentProblemIndex === 0} className="bg-black/20 hover:bg-black/40 px-3 py-1 rounded flex items-center gap-1 font-bold disabled:opacity-50"><ChevronLeft size={12} /> PREV</button>
                 <button onClick={runCode} disabled={isRunning || !activeFileNode} className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded flex items-center gap-1 font-bold shadow disabled:opacity-50 disabled:cursor-not-allowed"><Play size={12} fill="currentColor" /> {isRunning ? 'RUNNING...' : 'RUN'}</button>
                 <button onClick={() => handleSubmit(false)} disabled={isSubmitting || !isActive} title="Warning: You can only submit once. IDE will lock after submission." className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded flex items-center gap-1 font-bold shadow disabled:opacity-50 disabled:cursor-not-allowed">{isSubmitting ? <span className="animate-spin">⌛</span> : <Send size={12} />} {isSubmitting ? 'SENDING...' : 'SUBMIT'}</button>
                 <button onClick={handleNext} disabled={!isActive || currentProblemIndex === questions.length - 1} className="bg-black/20 hover:bg-black/40 px-3 py-1 rounded flex items-center gap-1 font-bold disabled:opacity-50">NEXT <ChevronRight size={12} /></button>
             </div>
        </footer>
    </div>
  );
};

export default StudentIDE;