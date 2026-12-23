// Keep Me Coding - Workspace Files Hook
// Manages challenge file state, tracking modifications and providing reset operations

import { useState, useCallback, useMemo, useEffect } from 'react';
import { ChallengeFile } from '@/lib/types/challenge';
import { clearDraft, saveDraft } from '@/lib/storage/drafts';

export interface UseWorkspaceFilesReturn {
  files: ChallengeFile[];
  activeFilePath: string;
  activeFile: ChallengeFile | undefined;
  setActiveFilePath: (path: string) => void;
  updateFileContent: (path: string, content: string) => void;
  isDirty: boolean;
  draftSaveFailed: boolean;
  isFileDirty: (path: string) => boolean;
  resetFile: (path: string) => void;
  resetAllFiles: () => void;
}

export function useWorkspaceFiles(initialFiles: ChallengeFile[], draftKey: string | null = null): UseWorkspaceFilesReturn {
  const [prevInitialFiles, setPrevInitialFiles] = useState(initialFiles);
  const [files, setFiles] = useState<ChallengeFile[]>(() =>
    (initialFiles || []).map((f) => ({
      ...f,
      startContent: f.startContent ?? f.content,
    }))
  );

  // Default active file is the first editable file, or first file
  const [activeFilePath, setActiveFilePath] = useState<string>(() => {
    const firstEditable = (initialFiles || []).find((f) => f.isEditable);
    return firstEditable?.path || initialFiles?.[0]?.path || '';
  });

  // Synchronize internal state whenever initialFiles prop identity changes during render
  if (initialFiles !== prevInitialFiles) {
    setPrevInitialFiles(initialFiles);
    setFiles(
      (initialFiles || []).map((f) => ({
        ...f,
        startContent: f.startContent ?? f.content,
      }))
    );
    const firstEditable = (initialFiles || []).find((f) => f.isEditable);
    setActiveFilePath(firstEditable?.path || initialFiles?.[0]?.path || '');
  }

  const activeFile = useMemo(() => {
    if (!files || files.length === 0) return undefined;
    return files.find((f) => f.path === activeFilePath) || files[0];
  }, [files, activeFilePath]);

  const updateFileContent = useCallback((path: string, newContent: string) => {
    setFiles((prev) =>
      prev.map((f) => {
        if (f.path === path) {
          return { ...f, content: newContent };
        }
        return f;
      })
    );
  }, []);

  const isFileDirty = useCallback(
    (path: string) => {
      const target = files.find((f) => f.path === path);
      if (!target) return false;
      return target.content !== target.startContent;
    },
    [files]
  );

  const isDirty = useMemo(() => {
    return files.some((f) => f.content !== f.startContent);
  }, [files]);

  const [draftSaveFailed, setDraftSaveFailed] = useState(false);

  // Autosave: debounce edits into a local draft so a refresh or tab close does not lose work
  useEffect(() => {
    if (!draftKey) return;
    const timer = window.setTimeout(() => {
      if (isDirty) {
        const ok = saveDraft(draftKey, files);
        setDraftSaveFailed(!ok);
      } else {
        clearDraft(draftKey);
        setDraftSaveFailed(false);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [draftKey, files, isDirty]);

  // Flush pending edits on unload; warn only when they could not be written to the draft
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (draftKey && saveDraft(draftKey, files)) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [draftKey, files, isDirty]);

  const resetFile = useCallback((path: string) => {
    setFiles((prev) =>
      prev.map((f) => {
        if (f.path === path) {
          return { ...f, content: f.startContent };
        }
        return f;
      })
    );
  }, []);

  const resetAllFiles = useCallback(() => {
    setFiles((prev) =>
      prev.map((f) => ({
        ...f,
        content: f.startContent,
      }))
    );
  }, []);

  return {
    files,
    activeFilePath,
    activeFile,
    setActiveFilePath,
    updateFileContent,
    isDirty,
    draftSaveFailed,
    isFileDirty,
    resetFile,
    resetAllFiles,
  };
}
