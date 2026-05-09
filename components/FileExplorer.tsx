import React, { useState, useEffect, useRef } from 'react';
import { FileSystemNode, FileType } from '../types';
import { ChevronRight, ChevronDown, FileCode, Folder, FolderOpen, FilePlus, FolderPlus, Trash2, Edit2, File } from 'lucide-react';

interface FileExplorerProps {
  nodes: FileSystemNode[];
  activeFileId: string | null;
  onNodeClick: (node: FileSystemNode) => void;
  onToggleFolder: (id: string) => void;
  onCreateNode: (parentId: string, type: FileType, name: string) => void;
  onDeleteNode: (id: string) => void;
  onRenameNode: (id: string, newName: string) => void;
}

const NodeInput: React.FC<{
    type: FileType;
    onCommit: (name: string) => void;
    onCancel: () => void;
}> = ({ type, onCommit, onCancel }) => {
    const [name, setName] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const timer = setTimeout(() => inputRef.current?.focus(), 50);
        return () => clearTimeout(timer);
    }, []);

    const handleBlur = () => {
        if (name.trim()) {
            onCommit(name.trim());
        } else {
            onCancel();
        }
    };

    return (
        <div className="flex items-center gap-1 px-2 py-0.5 ml-4 animate-in fade-in duration-100">
           <span className="text-gray-400">
             {type === FileType.FOLDER ? <Folder size={14} /> : <File size={14} />}
           </span>
           <input 
                ref={inputRef}
                type="text"
                className="bg-[#3c3c3c] text-white text-xs border border-blue-500 outline-none w-full px-1 py-0.5 rounded-sm"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={handleBlur}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        if (name.trim()) onCommit(name.trim());
                        else onCancel();
                    }
                    if (e.key === 'Escape') onCancel();
                }}
                placeholder={type === FileType.FILE ? "name.ext" : "folder_name"}
                onClick={(e) => e.stopPropagation()} 
            />
        </div>
    );
};

const FileTreeItem: React.FC<{
  node: FileSystemNode;
  level: number;
  activeFileId: string | null;
  onNodeClick: (node: FileSystemNode) => void;
  onToggleFolder: (id: string) => void;
  onCreateNode: (parentId: string, type: FileType, name: string) => void;
  onDeleteNode: (id: string) => void;
  onRenameNode: (id: string, newName: string) => void;
}> = ({ node, level, activeFileId, onNodeClick, onToggleFolder, onCreateNode, onDeleteNode, onRenameNode }) => {
  
  const [isCreating, setIsCreating] = useState<{ type: FileType } | null>(null);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(node.name);

  const isFolder = node.type === FileType.FOLDER;
  const isActive = node.id === activeFileId;
  const isRoot = level === 0;

  const handleCreate = (e: React.MouseEvent, type: FileType) => {
      e.stopPropagation();
      if (!node.isOpen) onToggleFolder(node.id);
      setIsCreating({ type });
  };

  if (isRenaming) {
      return (
        <div className="flex items-center gap-1 px-2 py-0.5" style={{ paddingLeft: `${level * 12 + 12}px` }}>
            <input 
                autoFocus
                className="bg-[#3c3c3c] text-white text-xs border border-blue-500 outline-none w-full px-1 py-0.5 rounded-sm"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onBlur={() => {
                    if(renameValue.trim() && renameValue.trim() !== node.name) onRenameNode(node.id, renameValue);
                    setIsRenaming(false);
                }}
                onKeyDown={(e) => {
                    if(e.key === 'Enter') {
                        if(renameValue.trim() && renameValue.trim() !== node.name) onRenameNode(node.id, renameValue);
                        setIsRenaming(false);
                    }
                    if(e.key === 'Escape') setIsRenaming(false);
                }}
            />
        </div>
      );
  }

  return (
    <div>
      <div 
        className={`group flex items-center py-0.5 px-2 cursor-pointer text-[13px] border-l-2 border-transparent select-none transition-colors
            ${isActive ? 'bg-[#37373d] text-white border-blue-500' : 'text-[#cccccc] hover:bg-[#2a2d2e]'}
        `}
        style={{ paddingLeft: `${level * 10 + 6}px` }}
        onClick={(e) => {
            e.stopPropagation();
            if (isFolder) onToggleFolder(node.id);
            else onNodeClick(node);
        }}
      >
        <span className="mr-1 opacity-80 shrink-0 w-[16px] flex justify-center text-gray-400 hover:text-white transition-colors">
          {isFolder && (
            node.isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />
          )}
        </span>
        
        <span className="mr-1.5 shrink-0">
          {isFolder ? (
             node.isOpen ? <FolderOpen size={16} className="text-[#E8D44D]" /> : <Folder size={16} className="text-[#E8D44D]" />
          ) : (
             <FileCode size={16} className="text-[#4FC1FF]" />
          )}
        </span>
        
        <span className="truncate flex-1 font-medium">{node.name}</span>

        {/* Quick Actions */}
        <div className="hidden group-hover:flex gap-0.5 ml-2">
            {isFolder && (
                <>
                    <button onClick={(e) => handleCreate(e, FileType.FILE)} className="p-0.5 hover:bg-[#454545] rounded text-gray-300" title="New File"><FilePlus size={13} /></button>
                    <button onClick={(e) => handleCreate(e, FileType.FOLDER)} className="p-0.5 hover:bg-[#454545] rounded text-gray-300" title="New Folder"><FolderPlus size={13} /></button>
                </>
            )}
            {!isRoot && (
                <>
                    <button onClick={(e) => { e.stopPropagation(); setIsRenaming(true); }} className="p-0.5 hover:bg-[#454545] rounded text-gray-300" title="Rename"><Edit2 size={13} /></button>
                    <button onClick={(e) => { e.stopPropagation(); onDeleteNode(node.id); }} className="p-0.5 hover:bg-red-900/50 hover:text-red-400 rounded text-gray-300" title="Delete"><Trash2 size={13} /></button>
                </>
            )}
        </div>
      </div>

      {isCreating && (
        <div style={{ paddingLeft: `${(level + 1) * 12}px` }}>
            <NodeInput 
                type={isCreating.type}
                onCommit={(name) => {
                    onCreateNode(node.id, isCreating.type, name);
                    setIsCreating(null);
                }}
                onCancel={() => setIsCreating(null)}
            />
        </div>
      )}

      {isFolder && node.isOpen && node.children && (
        <div>
          {node.children.map(child => (
            <FileTreeItem 
              key={child.id} 
              node={child} 
              level={level + 1} 
              activeFileId={activeFileId}
              onNodeClick={onNodeClick}
              onToggleFolder={onToggleFolder}
              onCreateNode={onCreateNode}
              onDeleteNode={onDeleteNode}
              onRenameNode={onRenameNode}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const FileExplorer: React.FC<FileExplorerProps> = (props) => {
  const rootNode = props.nodes[0]; 
  const [isCreatingRoot, setIsCreatingRoot] = useState<{ type: FileType } | null>(null);

  const handleRootCreate = (type: FileType, name: string) => {
      if (rootNode) {
          props.onCreateNode(rootNode.id, type, name);
      }
      setIsCreatingRoot(null);
  };

  return (
    <div className="h-full flex flex-col bg-[#252526] select-none">
       {/* Header */}
       <div className="px-3 py-2 text-[11px] font-bold text-gray-400 uppercase flex justify-between items-center tracking-wider bg-[#252526] border-b border-[#1e1e1e] group shrink-0">
           <span>EXPLORER</span>
           <div className="flex gap-1 opacity-100 transition-opacity">
               <button onClick={() => setIsCreatingRoot({ type: FileType.FILE })} className="hover:bg-[#3c3c3c] p-1 rounded transition-colors text-white" title="New File"><FilePlus size={14} /></button>
               <button onClick={() => setIsCreatingRoot({ type: FileType.FOLDER })} className="hover:bg-[#3c3c3c] p-1 rounded transition-colors text-white" title="New Folder"><FolderPlus size={14} /></button>
           </div>
       </div>

       <div className="flex-1 overflow-y-auto py-2 custom-scrollbar">
          {rootNode ? (
              <FileTreeItem 
                node={rootNode} 
                level={0} 
                {...props} 
              />
          ) : (
             <div className="text-gray-500 text-xs p-4 italic">
                 Initializing Workspace...
             </div>
          )}

          {isCreatingRoot && (
              <div className="pl-4">
                  <NodeInput 
                    type={isCreatingRoot.type}
                    onCommit={(name) => handleRootCreate(isCreatingRoot.type, name)}
                    onCancel={() => setIsCreatingRoot(null)}
                  />
              </div>
          )}
       </div>
    </div>
  );
};

export default FileExplorer;