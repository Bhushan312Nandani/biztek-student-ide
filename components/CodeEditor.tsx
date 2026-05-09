
import React, { useEffect, useRef } from 'react';

interface CodeEditorProps {
  fileId: string; // New prop to track file switching
  content: string;
  language: string;
  onChange: (newContent: string) => void;
}

const CodeEditor: React.FC<CodeEditorProps> = ({ fileId, content, language, onChange }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<any>(null);
  const onChangeRef = useRef(onChange);
  const currentFileIdRef = useRef(fileId);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Map our internal languages to Monaco's languages
  const getMonacoLanguage = (lang: string) => {
      switch(lang) {
          case 'python': return 'python';
          case 'javascript': return 'javascript';
          case 'nodejs': return 'javascript'; // Fix for nodejs mapping
          case 'cpp': return 'cpp';
          case 'c': return 'c';
          case 'java': return 'java';
          case 'php': return 'php';
          default: return 'plaintext';
      }
  };

  useEffect(() => {
    const loadMonaco = () => {
        if ((window as any).monaco) {
            initEditor();
        } else if ((window as any).require) {
            (window as any).require.config({ paths: { 'vs': 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.45.0/min/vs' }});
            (window as any).require(['vs/editor/editor.main'], () => {
                initEditor();
            });
        }
    };

    const initEditor = () => {
        if (!containerRef.current) return;

        // Dispose previous instance if exists to prevent memory leaks
        if (editorRef.current) {
            editorRef.current.dispose();
        }

        editorRef.current = (window as any).monaco.editor.create(containerRef.current, {
            value: content,
            language: getMonacoLanguage(language),
            theme: 'vs-dark',
            automaticLayout: true,
            minimap: { enabled: false },
            fontSize: 14,
            fontFamily: "'Consolas', 'Monaco', 'Courier New', monospace",
            scrollBeyondLastLine: false,
            tabSize: 4,
            insertSpaces: true,
            suggestOnTriggerCharacters: true,
            acceptSuggestionOnEnter: "on",
            quickSuggestions: true
        });

        // Handle typing events
        editorRef.current.onDidChangeModelContent(() => {
            const value = editorRef.current.getValue();
            if (onChangeRef.current) {
                onChangeRef.current(value);
            }
        });
        
        currentFileIdRef.current = fileId;
    };

    loadMonaco();

    return () => {
        if (editorRef.current) {
            editorRef.current.dispose();
        }
    };
  }, []); // Init once on mount

  // Watch for File Switches or Language Changes
  useEffect(() => {
      if (editorRef.current && (window as any).monaco) {
          const model = editorRef.current.getModel();
          if (model) {
              // Update Language
              (window as any).monaco.editor.setModelLanguage(model, getMonacoLanguage(language));
              
              // CRITICAL FIX: Only overwrite content if the fileId has changed.
              // If fileId is the same, it means the update is coming from the user typing,
              // so we should NOT overwrite the editor (which would reset cursor/undo stack).
              if (currentFileIdRef.current !== fileId) {
                  editorRef.current.setValue(content);
                  currentFileIdRef.current = fileId;
              }
          }
      }
  }, [fileId, language]); // Only re-run when fileId or language changes, NOT content.

  return (
    <div ref={containerRef} className="w-full h-full overflow-hidden" />
  );
};

export default CodeEditor;
