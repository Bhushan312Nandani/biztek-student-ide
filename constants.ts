
import { FileSystemNode, FileType, Question } from './types';

export const INITIAL_FILE_SYSTEM: FileSystemNode[] = [
  {
    id: 'root',
    name: 'TEAM_NAME',
    type: FileType.FOLDER,
    isOpen: true,
    children: []
  }
];

export const DEMO_FILE_SYSTEM: FileSystemNode[] = [
  {
    id: 'root',
    name: 'DEMO_WORKSPACE',
    type: FileType.FOLDER,
    isOpen: true,
    children: [
        {
            id: 'demo_1',
            name: 'demo.py',
            type: FileType.FILE,
            content: '# Demo: Read Name and Print Hello\nimport sys\n\n# Read from Standard Input (The Input Tab)\nname = sys.stdin.read().strip()\n\nif name:\n    print(f"Hello, {name}!")\nelse:\n    print("Hello, BitTech!")\n',
            language: 'python'
        }
    ]
  }
];

export const DEMO_QUESTION: Question = {
  id: 'demo',
  title: 'Demo: Welcome to BitTech IDE',
  description: 'Welcome to the competition environment!\n\nThis is a DEMO mode. You can explore the IDE features before the round starts.\n\nTASK:\n1. Navigate to the "INPUT (STDIN)" tab at the bottom.\n2. Type your name (e.g., "John").\n3. Click the "RUN" button.\n4. Check the "TERMINAL" tab to see the greeting.\n\nWhen the competition starts, this workspace will be wiped and real questions will appear.',
  inputFormat: 'A single string (name).',
  outputFormat: 'Print "Hello, {name}!"',
  sampleInput: 'John',
  sampleOutput: 'Hello, John!'
};
