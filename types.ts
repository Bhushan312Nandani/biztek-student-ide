

export enum FileType {
  FILE = 'FILE',
  FOLDER = 'FOLDER'
}

export type ProgrammingLanguage = 'python' | 'java' | 'cpp' | 'c' | 'javascript' | 'php';

export interface FileSystemNode {
  id: string;
  name: string;
  type: FileType;
  content?: string; // Only for files
  children?: FileSystemNode[]; // Only for folders
  isOpen?: boolean; // For folder UI
  language?: ProgrammingLanguage;
}

export interface Question {
  id: string;
  title: string;
  description: string;
  inputFormat: string;
  outputFormat: string;
  sampleInput: string;
  sampleOutput: string;
}

export interface CompetitionState {
  isActive: boolean;
  startTime: number | null;
  durationMinutes: number;
  questions: Question[];
}

export interface StudentSession {
  token: string;
  teamName: string;
  serverUrl: string;
  files: FileSystemNode[];
  activeFileId: string | null;
  openFiles: string[]; 
  currentProblemIndex: number;
  logs: string[];
  lastUpdated: number;
  hasSubmitted: boolean; // New: Track submission status
}

export interface SocketMessage {
  type: string;
  payload: any;
}

export declare class JSZip {
  file(name: string, content: string): this;
  folder(name: string): JSZip | null;
  generateAsync(options: { type: 'blob' }): Promise<Blob>;
}