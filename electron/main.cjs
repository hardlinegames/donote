'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, nativeImage, net, protocol, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { execFile } = require('node:child_process');
const { spawn } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);

app.setName('Donote');

const MEDIA_SCHEME = 'donote-asset';
const ALLOWED_EXTENSIONS = new Map([
  ['.png', 'png'],
  ['.jpg', 'jpg'],
  ['.jpeg', 'jpg'],
  ['.webp', 'webp'],
  ['.gif', 'gif'],
  ['.avif', 'avif'],
]);
const IMAGE_FILTER_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif'];
const SAMPLES = {
  'aurora.jpg': 'Aurora-Tal.jpg',
  'hanging-gardens.jpg': 'Hängende Gärten.jpg',
};
const UPDATE_REPO = 'hardlinegames/donote';

protocol.registerSchemesAsPrivileged([
  {
    scheme: MEDIA_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
    },
  },
]);

let mainWindow = null;
let allowClose = false;

const userDataDir = () => app.getPath('userData');
const mediaDir = () => path.join(userDataDir(), 'media');
const dataFile = () => path.join(userDataDir(), 'workspace.json');

async function readImageSize(filePath) {
  try {
    const image = nativeImage.createFromPath(filePath);
    if (image.isEmpty()) return { width: 0, height: 0 };
    return image.getSize();
  } catch {
    return { width: 0, height: 0 };
  }
}

/**
 * Copies an image into the app's own media folder byte for byte.
 * The original file stays untouched and the board keeps full resolution.
 */
async function importImageFile(filePath, displayName) {
  const ext = path.extname(filePath).toLowerCase();
  const normalized = ALLOWED_EXTENSIONS.get(ext);
  if (!normalized) return null;

  let stat;
  try {
    stat = await fs.stat(filePath);
  } catch {
    return null;
  }
  if (!stat.isFile()) return null;

  const key = `${crypto.randomUUID()}.${normalized}`;
  const target = path.join(mediaDir(), key);
  await fs.mkdir(mediaDir(), { recursive: true });
  // Read + write instead of copyFile so sources inside the packaged app.asar
  // are copied byte for byte as well.
  const bytes = await fs.readFile(filePath);
  await fs.writeFile(target, bytes);

  const size = await readImageSize(filePath);
  return {
    key,
    name: displayName || path.basename(filePath),
    width: size.width,
    height: size.height,
    bytes: stat.size,
  };
}

async function importImagePaths(filePaths, names) {
  const result = [];
  const list = Array.isArray(filePaths) ? filePaths : [];
  for (let index = 0; index < list.length; index += 1) {
    try {
      const imported = await importImageFile(list[index], names ? names[index] : undefined);
      if (imported) result.push(imported);
    } catch (error) {
      console.error('Bild konnte nicht importiert werden:', error);
    }
  }
  return result;
}

async function readWorkspace() {
  try {
    const raw = await fs.readFile(dataFile(), 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeWorkspace(payload) {
  const file = dataFile();
  const temp = `${file}.tmp`;
  await fs.mkdir(userDataDir(), { recursive: true });
  await fs.writeFile(temp, JSON.stringify(payload), 'utf8');
  await fs.rename(temp, file);
  return true;
}

function compareVersions(a, b) {
  const left = String(a).replace(/^v/i, '').split('.').map((part) => Number.parseInt(part, 10) || 0);
  const right = String(b).replace(/^v/i, '').split('.').map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const diff = (left[index] || 0) - (right[index] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

function sendUpdateProgress(fraction) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updates:progress', Math.max(0, Math.min(1, fraction)));
  }
}

async function downloadAsset(url, targetFile) {
  const response = await net.fetch(url, { headers: { 'User-Agent': 'Donote' } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const total = Number(response.headers.get('content-length')) || 0;
  const fileHandle = await fs.open(targetFile, 'w');
  try {
    if (response.body && typeof response.body.getReader === 'function') {
      const reader = response.body.getReader();
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        await fileHandle.write(value);
        received += value.length;
        if (total > 0) sendUpdateProgress(received / total);
      }
    } else {
      const buffer = Buffer.from(await response.arrayBuffer());
      await fileHandle.write(buffer);
    }
  } finally {
    await fileHandle.close();
  }
}

async function installUpdate(info) {
  if (process.platform !== 'darwin' || !app.isPackaged || !info || !info.asset) return false;
  const asset = info.asset;
  const tempRoot = path.join(os.tmpdir(), `donote-update-${Date.now()}`);
  await fs.mkdir(tempRoot, { recursive: true });
  const downloadPath = path.join(tempRoot, path.basename(asset.name || 'update.zip'));
  await downloadAsset(asset.url, downloadPath);
  sendUpdateProgress(0.95);

  let newAppPath = '';
  if (downloadPath.toLowerCase().endsWith('.zip')) {
    const extractDir = path.join(tempRoot, 'extract');
    await execFileAsync('ditto', ['-xk', downloadPath, extractDir]);
    const entries = await fs.readdir(extractDir);
    const appEntry = entries.find((entry) => entry.endsWith('.app'));
    if (!appEntry) throw new Error('App bundle not found in update.');
    newAppPath = path.join(extractDir, appEntry);
  } else if (downloadPath.toLowerCase().endsWith('.dmg')) {
    const mountPoint = path.join(tempRoot, 'mnt');
    await fs.mkdir(mountPoint, { recursive: true });
    await execFileAsync('hdiutil', ['attach', '-nobrowse', '-noautoopen', '-mountpoint', mountPoint, downloadPath]);
    const entries = await fs.readdir(mountPoint);
    const appEntry = entries.find((entry) => entry.endsWith('.app'));
    if (!appEntry) throw new Error('App bundle not found in update.');
    newAppPath = path.join(mountPoint, appEntry);
  } else {
    throw new Error('Unknown update format.');
  }

  // process.execPath: /Applications/Donote.app/Contents/MacOS/Donote
  const currentAppPath = path.resolve(path.dirname(process.execPath), '..', '..');
  const scriptFile = path.join(tempRoot, 'install.sh');
  const script = [
    '#!/bin/bash',
    'APP_PID="$1"',
    'TARGET="$2"',
    'SOURCE="$3"',
    'while kill -0 "$APP_PID" 2>/dev/null; do sleep 0.2; done',
    'rm -rf "$TARGET"',
    'cp -R "$SOURCE" "$TARGET"',
    'xattr -dr com.apple.quarantine "$TARGET" 2>/dev/null || true',
    'if [[ "$SOURCE" == */mnt/* ]]; then hdiutil detach "$(dirname "$(dirname "$SOURCE")")/mnt" >/dev/null 2>&1 || true; fi',
    'open "$TARGET"',
    `rm -rf "${tempRoot}" >/dev/null 2>&1 || true`,
  ].join('\n');
  await fs.writeFile(scriptFile, script, { mode: 0o755 });
  sendUpdateProgress(1);

  const child = spawn('/bin/bash', [scriptFile, String(process.pid), currentAppPath, newAppPath], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  allowClose = true;
  setTimeout(() => app.quit(), 300);
  return true;
}

function registerIpc() {
  ipcMain.handle('workspace:load', () => readWorkspace());

  ipcMain.handle('workspace:save', async (_event, payload) => {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Ungültige Workspace-Daten.');
    }
    return writeWorkspace(payload);
  });

  ipcMain.handle('images:pick', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Bilder auswählen',
      buttonLabel: 'Hinzufügen',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Bilder', extensions: IMAGE_FILTER_EXTENSIONS }],
    });
    if (result.canceled) return [];
    return importImagePaths(result.filePaths);
  });

  ipcMain.handle('images:import', async (_event, filePaths) => importImagePaths(filePaths));

  ipcMain.handle('samples:import', async (_event, fileName) => {
    const displayName = SAMPLES[fileName];
    if (!displayName) return null;
    const source = path.join(__dirname, '..', 'dist', 'samples', fileName);
    const imported = await importImageFile(source, displayName);
    return imported;
  });

  ipcMain.handle('media:import-data', async (_event, payload) => {
    try {
      if (!payload || typeof payload.data !== 'string') return null;
      const normalized = ALLOWED_EXTENSIONS.get(`.${String(payload.ext || 'png').toLowerCase()}`) || 'png';
      const bytes = Buffer.from(payload.data, 'base64');
      const key = `${crypto.randomUUID()}.${normalized}`;
      await fs.mkdir(mediaDir(), { recursive: true });
      await fs.writeFile(path.join(mediaDir(), key), bytes);
      let size = { width: 0, height: 0 };
      try {
        const image = nativeImage.createFromBuffer(bytes);
        if (!image.isEmpty()) size = image.getSize();
      } catch {
        // Dimensions stay unknown.
      }
      return {
        key,
        name: payload.name || `image.${normalized}`,
        width: size.width,
        height: size.height,
        bytes: bytes.length,
      };
    } catch (error) {
      console.error('Bild konnte nicht importiert werden:', error);
      return null;
    }
  });

  ipcMain.handle('media:read-base64', async (_event, key) => {
    try {
      if (typeof key !== 'string' || !/^[a-f0-9-]+\.(png|jpe?g|webp|gif|avif)$/i.test(key)) return null;
      const bytes = await fs.readFile(path.join(mediaDir(), key));
      return bytes.toString('base64');
    } catch {
      return null;
    }
  });

  ipcMain.handle('files:save-text', async (_event, defaultName, content) => {
    try {
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Board exportieren',
        defaultPath: defaultName,
        filters: [{ name: 'Donote Board', extensions: ['json'] }],
      });
      if (result.canceled || !result.filePath) return false;
      await fs.writeFile(result.filePath, content, 'utf8');
      return true;
    } catch (error) {
      console.error('Export fehlgeschlagen:', error);
      return false;
    }
  });

  ipcMain.handle('files:open-text', async () => {
    try {
      const result = await dialog.showOpenDialog(mainWindow, {
        title: 'Board importieren',
        properties: ['openFile'],
        filters: [{ name: 'Donote Board', extensions: ['json'] }],
      });
      if (result.canceled || result.filePaths.length === 0) return null;
      const filePath = result.filePaths[0];
      const content = await fs.readFile(filePath, 'utf8');
      return { name: path.basename(filePath), content };
    } catch (error) {
      console.error('Import fehlgeschlagen:', error);
      return null;
    }
  });

  ipcMain.handle('app:open-data-folder', async () => {
    await fs.mkdir(userDataDir(), { recursive: true });
    await shell.openPath(userDataDir());
    return true;
  });

  ipcMain.handle('updates:check', async () => {
    try {
      const response = await net.fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, {
        headers: { 'User-Agent': 'Donote', Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) return { ok: false, error: `HTTP ${response.status}` };
      const data = await response.json();
      const latest = String(data.tag_name || data.name || '').replace(/^v/i, '');
      const current = app.getVersion();
      const assets = Array.isArray(data.assets) ? data.assets : [];
      const arch = process.arch === 'arm64' ? 'arm64' : 'x64';
      const pattern = new RegExp(`-${arch}\\.(zip|dmg)$`, 'i');
      const zip = assets.find((asset) => new RegExp(`-${arch}\\.zip$`, 'i').test(asset.name));
      const dmg = assets.find((asset) => new RegExp(`-${arch}\\.dmg$`, 'i').test(asset.name));
      const asset = zip || dmg || assets.find((entry) => pattern.test(entry.name)) || null;
      const hasUpdate = compareVersions(latest, current) > 0 && Boolean(asset);
      return {
        ok: true,
        info: {
          current,
          latest: latest || current,
          hasUpdate,
          url: data.html_url || `https://github.com/${UPDATE_REPO}/releases`,
          asset: asset ? { name: asset.name, url: asset.browser_download_url, size: asset.size } : null,
          notes: typeof data.body === 'string' ? data.body : '',
          publishedAt: data.published_at || '',
        },
      };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  });

  ipcMain.handle('updates:download', async (_event, info) => {
    try {
      return await installUpdate(info);
    } catch (error) {
      console.error('Update-Installation fehlgeschlagen:', error);
      return false;
    }
  });

  ipcMain.on('app:flush-done', () => {
    if (!mainWindow) return;
    allowClose = true;
    mainWindow.close();
  });
}

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [];

  if (isMac) {
    template.push({
      label: 'Donote',
      submenu: [
        { role: 'about', label: 'Über Donote' },
        { type: 'separator' },
        { role: 'hide', label: 'Donote ausblenden' },
        { role: 'hideOthers', label: 'Andere ausblenden' },
        { role: 'unhide', label: 'Alle einblenden' },
        { type: 'separator' },
        { role: 'quit', label: 'Donote beenden' },
      ],
    });
  }

  template.push({
    label: 'Bearbeiten',
    submenu: [
      { role: 'cut', label: 'Ausschneiden' },
      { role: 'copy', label: 'Kopieren' },
      { role: 'paste', label: 'Einfügen' },
      { role: 'selectAll', label: 'Alles auswählen' },
      ...(isMac ? [] : [{ type: 'separator' }, { role: 'quit', label: 'Beenden' }]),
    ],
  });

  template.push({
    label: 'Ansicht',
    submenu: [{ role: 'togglefullscreen', label: 'Vollbild' }],
  });

  template.push({
    label: 'Fenster',
    submenu: [
      { role: 'minimize', label: 'Minimieren' },
      { role: 'zoom', label: 'Zoomen' },
      ...(isMac
        ? [{ type: 'separator' }, { role: 'front', label: 'Alle nach vorne bringen' }]
        : [{ role: 'close', label: 'Schließen' }]),
    ],
  });

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1020,
    minHeight: 680,
    show: false,
    backgroundColor: '#0b0d12',
    title: 'Donote',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 18, y: 16 },
    icon: process.platform === 'linux' ? path.join(__dirname, '..', 'build', 'icon.png') : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    if (allowClose || !mainWindow) return;
    event.preventDefault();
    mainWindow.webContents.send('app:flush');
    // Never hang a quit if the renderer is not responsive.
    const win = mainWindow;
    setTimeout(() => {
      if (!allowClose && win && !win.isDestroyed()) {
        allowClose = true;
        win.close();
      }
    }, 1500);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  mainWindow.webContents.session.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false);
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    protocol.handle(MEDIA_SCHEME, async (request) => {
      try {
        const url = new URL(request.url);
        if (url.hostname !== 'media') {
          return new Response('Not found', { status: 404 });
        }
        const key = decodeURIComponent(url.pathname.replace(/^\//, ''));
        if (!/^[a-f0-9-]+\.(png|jpe?g|webp|gif|avif)$/i.test(key)) {
          return new Response('Not found', { status: 404 });
        }
        const base = mediaDir();
        const filePath = path.join(base, key);
        if (!filePath.startsWith(base + path.sep)) {
          return new Response('Not found', { status: 404 });
        }
        await fs.access(filePath);
        return net.fetch(pathToFileURL(filePath).toString());
      } catch {
        return new Response('Not found', { status: 404 });
      }
    });

    registerIpc();
    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
