import type { ImportedImage, PersistedData } from '../lib/types';

interface DonoteBridge {
  isDesktop: boolean;
  platform: string;
  load: () => Promise<PersistedData | null>;
  save: (payload: PersistedData) => Promise<boolean>;
  pickImages: () => Promise<ImportedImage[]>;
  importImagePaths: (files: FileList | File[]) => Promise<ImportedImage[]>;
  importSample: (fileName: string) => Promise<ImportedImage | null>;
  openDataFolder: () => Promise<boolean>;
  onFlush: (handler: () => Promise<void> | void) => void;
}

declare global {
  interface Window {
    donote?: DonoteBridge;
  }
}

export {};
