'use strict';

const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  nativeImage,
  net,
  protocol,
  shell,
} = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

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
  await fs.writeFile(target, await fs.readFile(filePath));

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

  ipcMain.handle('app:open-data-folder', async () => {
    await fs.mkdir(userDataDir(), { recursive: true });
    await shell.openPath(userDataDir());
    return true;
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
