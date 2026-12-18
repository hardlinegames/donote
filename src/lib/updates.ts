import type { UpdateInfo } from './types';

export type UpdateCheckResult = { ok: true; info: UpdateInfo } | { ok: false; error: string };

function bridge() {
  return typeof window !== 'undefined' ? window.donote : undefined;
}

export async function checkForUpdate(): Promise<UpdateCheckResult> {
  const api = bridge();
  if (!api?.checkUpdates) return { ok: false, error: 'desktopOnly' };
  try {
    return await api.checkUpdates();
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'unknown' };
  }
}

export async function downloadAndInstallUpdate(info: UpdateInfo, onProgress: (fraction: number) => void): Promise<boolean> {
  const api = bridge();
  if (!api?.downloadUpdate) return false;
  if (api.onUpdateProgress) {
    api.onUpdateProgress((fraction) => onProgress(fraction));
  }
  try {
    return await api.downloadUpdate(info);
  } catch {
    return false;
  }
}
