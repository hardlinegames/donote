'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('donote', {
  isDesktop: true,
  platform: process.platform,
  appVersion: process.env.npm_package_version || '',
  load: () => ipcRenderer.invoke('workspace:load'),
  save: (payload) => ipcRenderer.invoke('workspace:save', payload),
  pickImages: () => ipcRenderer.invoke('images:pick'),
  importImagePaths: (files) => {
    const paths = [];
    for (const file of Array.from(files || [])) {
      try {
        const filePath = webUtils.getPathForFile(file);
        if (filePath) paths.push(filePath);
      } catch {
        // The file has no local path (for example, a browser-generated blob).
      }
    }
    return ipcRenderer.invoke('images:import', paths);
  },
  importSample: (fileName) => ipcRenderer.invoke('samples:import', fileName),
  openDataFolder: () => ipcRenderer.invoke('app:open-data-folder'),
  saveTextFile: (defaultName, content) => ipcRenderer.invoke('files:save-text', defaultName, content),
  openTextFile: () => ipcRenderer.invoke('files:open-text'),
  readImageBase64: (key) => ipcRenderer.invoke('media:read-base64', key),
  importImageData: (payload) => ipcRenderer.invoke('media:import-data', payload),
  checkUpdates: () => ipcRenderer.invoke('updates:check'),
  downloadUpdate: (info) => ipcRenderer.invoke('updates:download', info),
  onUpdateProgress: (handler) => {
    ipcRenderer.removeAllListeners('updates:progress');
    ipcRenderer.on('updates:progress', (_event, fraction) => handler(Number(fraction) || 0));
  },
  onFlush: (handler) => {
    ipcRenderer.removeAllListeners('app:flush');
    ipcRenderer.on('app:flush', async () => {
      try {
        await handler();
      } finally {
        ipcRenderer.send('app:flush-done');
      }
    });
  },
});
