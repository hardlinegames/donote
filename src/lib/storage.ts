import type { ImportedImage, PersistedData } from './types';
import { uid } from './format';

const bridge = typeof window !== 'undefined' ? window.donote : undefined;
const DB_NAME = 'donote-media';
const STORE_NAME = 'images';
const STATE_KEY = 'donote:workspace:v1';
const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};
const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
};
const blobUrls = new Map<string, string>();
let dbPromise: Promise<IDBDatabase> | null = null;

export const isDesktop = Boolean(bridge?.isDesktop);

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB nicht verfügbar.'));
    });
  }
  return dbPromise;
}

async function idbPut(key: string, blob: Blob): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Bild konnte nicht gespeichert werden.'));
  });
}

async function idbGet(key: string): Promise<Blob | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(request.result as Blob | undefined);
    request.onerror = () => reject(request.error ?? new Error('Bild konnte nicht geladen werden.'));
  });
}

function extensionFor(file: { name?: string; type?: string }): string | null {
  if (file.type && MIME_TO_EXT[file.type]) return MIME_TO_EXT[file.type];
  const name = file.name ?? '';
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'].includes(ext)) return ext === 'jpeg' ? 'jpg' : ext;
  return null;
}

async function browserSaveBlob(blob: Blob, name: string): Promise<ImportedImage | null> {
  const ext = extensionFor({ name, type: blob.type });
  if (!ext) return null;
  const key = `${uid()}.${ext}`;
  await idbPut(key, blob);
  let width = 0;
  let height = 0;
  try {
    const bitmap = await createImageBitmap(blob);
    width = bitmap.width;
    height = bitmap.height;
    bitmap.close();
  } catch {
    // Dimensions stay unknown; the image component fills them in after loading.
  }
  return { key, name: name || 'Bild', width, height, bytes: blob.size };
}

async function browserSaveFiles(files: File[]): Promise<ImportedImage[]> {
  const results: ImportedImage[] = [];
  for (const file of files) {
    try {
      if (!file.type.startsWith('image/') && !extensionFor(file)) continue;
      const saved = await browserSaveBlob(file, file.name);
      if (saved) results.push(saved);
    } catch (error) {
      console.error('Bild konnte nicht gespeichert werden:', error);
    }
  }
  return results;
}

export async function loadPersisted(): Promise<PersistedData | null> {
  if (bridge) return bridge.load();
  try {
    const raw = localStorage.getItem(STATE_KEY);
    return raw ? (JSON.parse(raw) as PersistedData) : null;
  } catch {
    return null;
  }
}

export async function savePersisted(payload: PersistedData): Promise<void> {
  if (bridge) {
    await bridge.save(payload);
    return;
  }
  localStorage.setItem(STATE_KEY, JSON.stringify(payload));
}

export async function pickImages(): Promise<ImportedImage[]> {
  if (bridge) return bridge.pickImages();

  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif,image/avif';
    input.multiple = true;
    input.style.display = 'none';
    document.body.appendChild(input);

    let finished = false;
    const finish = (images: ImportedImage[]) => {
      if (finished) return;
      finished = true;
      input.remove();
      resolve(images);
    };

    input.addEventListener('change', async () => {
      const files = input.files ? Array.from(input.files) : [];
      finish(await browserSaveFiles(files));
    });
    input.addEventListener('cancel', () => finish([]));
    input.click();
  });
}

export async function importDroppedFiles(files: File[]): Promise<ImportedImage[]> {
  if (files.length === 0) return [];
  if (bridge) return bridge.importImagePaths(files);
  return browserSaveFiles(files);
}

export async function importSample(fileName: string, displayName?: string): Promise<ImportedImage | null> {
  try {
    if (bridge) return await bridge.importSample(fileName);
    const response = await fetch(new URL(`samples/${fileName}`, document.baseURI).toString());
    if (!response.ok) return null;
    const blob = await response.blob();
    return browserSaveBlob(blob, displayName ?? fileName);
  } catch (error) {
    console.error('Beispielbild konnte nicht geladen werden:', error);
    return null;
  }
}

export async function resolveAssetUrl(key: string): Promise<string> {
  if (bridge) return `donote-asset://media/${encodeURIComponent(key)}`;
  const cached = blobUrls.get(key);
  if (cached) return cached;
  const blob = await idbGet(key);
  if (!blob) throw new Error('Bild nicht gefunden.');
  const url = URL.createObjectURL(blob);
  blobUrls.set(key, url);
  return url;
}

export async function openDataFolder(): Promise<boolean> {
  if (!bridge) return false;
  try {
    return await bridge.openDataFolder();
  } catch {
    return false;
  }
}

function base64ToBlob(data: string, mime: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mime });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      resolve(result.includes(',') ? result.slice(result.indexOf(',') + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

/** Reads an image as base64 (for board export). */
export async function readImageBase64(key: string): Promise<string | null> {
  try {
    if (bridge?.readImageBase64) return await bridge.readImageBase64(key);
    const blob = await idbGet(key);
    if (!blob) return null;
    return await blobToBase64(blob);
  } catch {
    return null;
  }
}

/** Stores image bytes as a new media file (for board import). */
export async function importImageBase64(data: string, name: string): Promise<ImportedImage | null> {
  const ext = name.toLowerCase().split('.').pop() ?? 'png';
  const normalized = ext === 'jpeg' ? 'jpg' : ext;
  const mime = EXT_TO_MIME[normalized] ?? 'image/png';
  if (bridge?.importImageData) return await bridge.importImageData({ data, name, ext: normalized });
  return await browserSaveBlob(base64ToBlob(data, mime), name);
}

/** Saves a text file via dialog (desktop) or download (browser). */
export async function exportTextFile(defaultName: string, content: string): Promise<boolean> {
  try {
    if (bridge?.saveTextFile) return await bridge.saveTextFile(defaultName, content);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = defaultName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return true;
  } catch (error) {
    console.error('Datei konnte nicht exportiert werden:', error);
    return false;
  }
}

export interface PickedTextFile {
  name: string;
  content: string;
}

/** Opens a text file via dialog (desktop) or file input (browser). */
export async function pickTextFile(accept: string): Promise<PickedTextFile | null> {
  if (bridge?.openTextFile) return await bridge.openTextFile();
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    document.body.appendChild(input);
    let finished = false;
    const finish = (file: PickedTextFile | null) => {
      if (finished) return;
      finished = true;
      input.remove();
      resolve(file);
    };
    input.addEventListener('change', async () => {
      const selected = input.files?.[0];
      if (!selected) {
        finish(null);
        return;
      }
      finish({ name: selected.name, content: await selected.text() });
    });
    input.addEventListener('cancel', () => finish(null));
    input.click();
  });
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
