

import { StudentSession, FileSystemNode, FileType } from "../types";

const SESSION_KEY = 'bittech_student_session_v1';

// Safe ID generator for non-secure contexts (HTTP LAN)
export const generateId = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
  });
};

export const saveSession = (session: StudentSession) => {
  try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (e) {
      console.error("Failed to save session", e);
  }
};

export const loadSession = (): StudentSession | null => {
  try {
      const data = localStorage.getItem(SESSION_KEY);
      if (!data) return null;
      return JSON.parse(data) as StudentSession;
  } catch (e) {
      return null;
  }
};

export const clearSession = () => {
  localStorage.removeItem(SESSION_KEY);
};

export const updateSessionFiles = (files: FileSystemNode[], activeFileId: string | null) => {
  const current = loadSession();
  if (current) {
      current.files = files;
      current.activeFileId = activeFileId;
      current.lastUpdated = Date.now();
      saveSession(current);
  }
};

export const updateSubmissionStatus = (status: boolean) => {
    const current = loadSession();
    if (current) {
        current.hasSubmitted = status;
        saveSession(current);
    }
}

export const createSession = (teamName: string, serverUrl: string): StudentSession => {
  // CRITICAL FIX: Initialize with a Root Folder
  const rootNode: FileSystemNode = {
      id: 'root',
      name: teamName || 'WORKSPACE',
      type: FileType.FOLDER,
      isOpen: true,
      children: []
  };

  const session: StudentSession = {
      token: generateId(),
      teamName,
      serverUrl,
      files: [rootNode], 
      activeFileId: null,
      openFiles: [],
      currentProblemIndex: 0,
      logs: [],
      lastUpdated: Date.now(),
      hasSubmitted: false
  };
  saveSession(session);
  return session;
};