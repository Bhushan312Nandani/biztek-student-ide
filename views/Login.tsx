import React, { useState } from 'react';
import { Lock, ShieldCheck, Terminal } from 'lucide-react';

interface LoginProps {
  onLogin: () => void;
  onBack: () => void;
}

const Login: React.FC<LoginProps> = ({ onLogin, onBack }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      // NOTE: Credentials are validated server-side via WebSocket ADMIN_AUTH message.
      // The server checks against environment variables, NOT hardcoded strings.
      const res = await fetch('/api/auth/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.ok) {
        onLogin();
      } else {
        setError('Invalid credentials. Access Denied.');
        setPassword('');
      }
    } catch {
      setError('Cannot reach server. Is it running?');
    }
  };

  return (
    <div className="h-screen bg-[#0d1117] flex flex-col items-center justify-center text-white p-4">
      <div className="w-full max-w-md bg-[#161b22] border border-[#30363d] rounded-lg shadow-xl p-8">
        <div className="flex justify-center mb-6 text-blue-400">
          <ShieldCheck size={48} />
        </div>
        
        <h2 className="text-2xl font-bold text-center mb-2">Server Access</h2>
        <p className="text-center text-gray-400 text-sm mb-8">Restricted Area. Authorized Personnel Only.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Username</label>
            <div className="relative">
               <input 
                type="text" 
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded p-2 pl-3 text-white focus:border-blue-500 outline-none transition-colors"
                placeholder="Identify yourself"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-400 uppercase mb-1">Password</label>
             <div className="relative">
               <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded p-2 pl-3 text-white focus:border-blue-500 outline-none transition-colors"
                placeholder="••••••••••"
              />
              <Lock size={14} className="absolute right-3 top-3 text-gray-500" />
            </div>
          </div>

          {error && (
            <div className="bg-red-900/30 border border-red-900 text-red-400 text-xs p-2 rounded flex items-center gap-2">
               <Terminal size={12} /> {error}
            </div>
          )}

          <button 
            type="submit" 
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded transition-all mt-4"
          >
            Authenticate
          </button>
        </form>

        <button 
            onClick={onBack}
            className="w-full mt-4 text-xs text-gray-500 hover:text-gray-300"
        >
            Return to Landing
        </button>
      </div>
    </div>
  );
};

export default Login;