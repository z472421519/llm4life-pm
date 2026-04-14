
import { FileNode, FileType } from '../types';

// ─── IndexedDB persistence for directory handle ───────────────────────────────
const DB_NAME = 'repomanager';
const STORE   = 'handles';
const KEY     = 'lastDirectory';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
}

async function saveHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx  = db.transaction(STORE, 'readwrite');
    const req = tx.objectStore(STORE).put(handle, KEY);
    req.onsuccess = () => resolve();
    req.onerror   = () => reject(req.error);
  });
}

async function loadHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx  = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror   = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

// ─── Build FileNode tree from a directory handle ─────────────────────────────
async function buildTree(dirHandle: FileSystemDirectoryHandle): Promise<FileNode> {
  const processHandle = async (handle: any, path: string): Promise<FileNode> => {
    const isDir = handle.kind === 'directory';
    let type = FileType.UNKNOWN;

    if (isDir) {
      type = FileType.FOLDER;
    } else if (handle.name.toLowerCase().endsWith('.md')) {
      type = FileType.MARKDOWN;
    } else if (/\.(png|jpg|jpeg|gif|svg|webp)$/i.test(handle.name)) {
      type = FileType.IMAGE;
    }

    const node: FileNode = {
      id: crypto.randomUUID(),
      name: handle.name,
      type,
      path,
      handle,
    };

    if (isDir) {
      node.children = [];
      for await (const entry of handle.values()) {
        if (entry.name.startsWith('.')) continue;
        if (['node_modules', '.git'].includes(entry.name)) continue;
        node.children.push(await processHandle(entry, `${path}/${entry.name}`));
      }
      node.children.sort((a, b) => {
        if (a.type === FileType.FOLDER && b.type !== FileType.FOLDER) return -1;
        if (a.type !== FileType.FOLDER && b.type === FileType.FOLDER) return 1;
        return a.name.localeCompare(b.name);
      });
    } else if (type === FileType.MARKDOWN) {
      try {
        const file = await handle.getFile();
        node.content = await file.text();
      } catch (e) {
        console.error(`Failed to read ${handle.name}`, e);
        node.content = 'Error reading file.';
      }
    }

    return node;
  };

  return processHandle(dirHandle, dirHandle.name);
}

// ─── Try to restore last directory on startup ─────────────────────────────────
export async function restoreLastDirectory(): Promise<FileNode | null> {
  const handle = await loadHandle();
  if (!handle) return null;
  try {
    // Ask permission (silent if already granted, one-click prompt otherwise)
    const permission = await (handle as any).requestPermission({ mode: 'read' });
    if (permission !== 'granted') return null;
    return buildTree(handle);
  } catch {
    return null;
  }
}

export async function openDirectory(): Promise<FileNode> {
  if (!('showDirectoryPicker' in window)) {
    throw new Error('File System Access API is not supported in this browser.');
  }

  const dirHandle = await (window as any).showDirectoryPicker();
  await saveHandle(dirHandle);
  return buildTree(dirHandle);
}
