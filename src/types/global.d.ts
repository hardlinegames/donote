import type { ImportedImage, PersistedData, UpdateInfo } from '../lib/types';

export type UpdateCheckResponse = { ok: true; info: UpdateInfo } | { ok: false; error: string };

interface DonoteBridge {
  isDesktop: boolean;
  platform: string;
  appVersion: string;
  load: () => Promise<PersistedData | null>;
  save: (payload: PersistedData) => Promise<boolean>;
  pickImages: () => Promise<ImportedImage[]>;
  importImagePaths: (files: FileList | File[]) => Promise<ImportedImage[]>;
  importSample: (fileName: string) => Promise<ImportedImage | null>;
  openDataFolder: () => Promise<boolean>;
  onFlush: (handler: () => Promise<void> | void) => void;
  saveTextFile: (defaultName: string, content: string) => Promise<boolean>;
  openTextFile: () => Promise<{ name: string; content: string } | null>;
  readImageBase64: (key: string) => Promise<string | null>;
  importImageData: (payload: { data: string; name: string; ext: string }) => Promise<ImportedImage | null>;
  checkUpdates: () => Promise<UpdateCheckResponse>;
  downloadUpdate: (info: UpdateInfo) => Promise<boolean>;
  onUpdateProgress: (handler: (fraction: number) => void) => void;
}

declare global {
  interface Window {
    donote?: DonoteBridge;
  }
}

export {};
