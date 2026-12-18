'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('donote', {
  isDesktop: true,
  platform: process.platform,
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
