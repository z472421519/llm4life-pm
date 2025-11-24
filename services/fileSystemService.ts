
import { FileNode, FileType } from '../types';

export async function openDirectory(): Promise<FileNode> {
  // Check browser support
  if (!('showDirectoryPicker' in window)) {
    throw new Error('File System Access API is not supported in this browser.');
  }

  // Request directory access
  const dirHandle = await (window as any).showDirectoryPicker();
  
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
      id: crypto.randomUUID(), // Use random ID for local files
      name: handle.name,
      type,
      path,
      handle // Store handle for later use (lazy loading images)
    };

    if (isDir) {
      node.children = [];
      for await (const entry of handle.values()) {
        // Skip hidden files/folders
        if (entry.name.startsWith('.')) continue;
        // Skip node_modules and .git
        if (['node_modules', '.git'].includes(entry.name)) continue;

        const child = await processHandle(entry, `${path}/${entry.name}`);
        node.children.push(child);
      }
      
      // Sort: folders first, then alphabetical
      node.children.sort((a, b) => {
          if (a.type === FileType.FOLDER && b.type !== FileType.FOLDER) return -1;
          if (a.type !== FileType.FOLDER && b.type === FileType.FOLDER) return 1;
          return a.name.localeCompare(b.name);
      });

    } else if (type === FileType.MARKDOWN) {
       // Read text immediately for AI context to work
       try {
           const file = await handle.getFile();
           node.content = await file.text();
       } catch (e) {
           console.error(`Failed to read ${handle.name}`, e);
           node.content = "Error reading file.";
       }
    }

    return node;
  };

  return processHandle(dirHandle, dirHandle.name);
}
