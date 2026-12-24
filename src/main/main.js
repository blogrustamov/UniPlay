const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { MediaServer } = require('./mediaServer');
const {
  VIDEO_EXTS,
  IMAGE_EXTS,
  AUDIO_EXTS,
  SUBTITLE_EXTS,
  getMediaType,
  isSupportedMedia
} = require('./formats');

let mainWindow = null;
let mediaServer = null;
let pendingOpenFiles = [];

// Extract file paths passed via CLI (Windows / Linux double-click or "Open With")
function extractFileArgs(argv) {
  const files = [];
  const startIdx = app.isPackaged ? 1 : 2;
  for (let i = startIdx; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg || arg.startsWith('-')) continue;
    try {
      const resolved = path.resolve(arg);
      if (fs.existsSync(resolved)) {
        files.push(resolved);
      }
    } catch (_) {}
  }
  return files;
}

// Single-instance lock so opening a second file reuses the existing window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const files = extractFileArgs(commandLine);
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      if (files.length > 0) {
        mainWindow.webContents.send('open-external-files', files);
      }
    } else if (files.length > 0) {
      pendingOpenFiles.push(...files);
    }
  });
}

// macOS "Open With" / Dock drop handler
app.on('open-file', (event, filePath) => {
  event.preventDefault();
  if (mainWindow && mainWindow.webContents && !mainWindow.webContents.isLoading()) {
    mainWindow.webContents.send('open-external-files', [filePath]);
  } else {
    pendingOpenFiles.push(filePath);
  }
});

function buildMediaItem(filePath) {
  const stat = fs.statSync(filePath);
  const type = getMediaType(filePath);
  return {
    filePath,
    name: path.basename(filePath),
    dir: path.dirname(filePath),
    ext: path.extname(filePath).replace(/^\./, '').toLowerCase(),
    type,
    size: stat.size,
    mtimeMs: stat.mtimeMs
  };
}

function collectMediaFromPaths(inputPaths, recursive = true, maxFiles = 1500) {
  const results = [];
  const seen = new Set();

  function walk(targetPath, depth) {
    if (results.length >= maxFiles) return;
    let stat;
    try {
      stat = fs.statSync(targetPath);
    } catch (_) {
      return;
    }

    if (stat.isFile()) {
      const norm = path.resolve(targetPath);
      if (!seen.has(norm) && isSupportedMedia(norm)) {
        seen.add(norm);
        results.push(buildMediaItem(norm));
      }
    } else if (stat.isDirectory() && (recursive || depth === 0) && depth <= 5) {
      let entries;
      try {
        entries = fs.readdirSync(targetPath, { withFileTypes: true });
      } catch (_) {
        return;
      }
      entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
      for (const entry of entries) {
        if (results.length >= maxFiles) break;
        if (entry.name.startsWith('.')) continue;
        walk(path.join(targetPath, entry.name), depth + 1);
      }
    }
  }

  for (const p of inputPaths) {
    walk(p, 0);
  }
  return results;
}

function scanSiblingMedia(filePath) {
  const dir = path.dirname(filePath);
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (_) {
    return isSupportedMedia(filePath) ? [buildMediaItem(filePath)] : [];
  }
  entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  const items = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const full = path.join(dir, entry.name);
    if (isSupportedMedia(full)) {
      try {
        items.push(buildMediaItem(full));
      } catch (_) {}
    }
    if (items.length >= 1000) break;
  }
  return items;
}

function createMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    }] : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Open Files...',
          accelerator: 'CmdOrCtrl+O',
          click: () => mainWindow && mainWindow.webContents.send('menu-action', 'open-files')
        },
        {
          label: 'Open Folder...',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => mainWindow && mainWindow.webContents.send('menu-action', 'open-folder')
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'toggleDevTools' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow() {
  const isMac = process.platform === 'darwin';
  const iconPath = path.join(__dirname, '..', '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 820,
    minHeight: 540,
    backgroundColor: '#09090a',
    show: false,
    frame: isMac,
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    trafficLightPosition: isMac ? { x: 14, y: 13 } : undefined,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    const initialFiles = [...pendingOpenFiles, ...extractFileArgs(process.argv)];
    pendingOpenFiles = [];
    if (initialFiles.length > 0) {
      mainWindow.webContents.send('open-external-files', initialFiles);
    }
  });

  mainWindow.on('maximize', () => mainWindow.webContents.send('window-state', { maximized: true }));
  mainWindow.on('unmaximize', () => mainWindow.webContents.send('window-state', { maximized: false }));
  mainWindow.on('enter-full-screen', () => mainWindow.webContents.send('window-state', { fullscreen: true }));
  mainWindow.on('leave-full-screen', () => mainWindow.webContents.send('window-state', { fullscreen: false }));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

function registerIpc() {
  ipcMain.handle('get-env', () => ({
    platform: process.platform,
    version: app.getVersion(),
    serverBase: mediaServer.getBaseUrl(),
    serverToken: mediaServer.token
  }));

  ipcMain.handle('open-files-dialog', async () => {
    const allExts = [...VIDEO_EXTS, ...IMAGE_EXTS, ...AUDIO_EXTS];
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'All Media (Video, Image, Music)', extensions: allExts },
        { name: 'Video', extensions: [...VIDEO_EXTS] },
        { name: 'Images', extensions: [...IMAGE_EXTS] },
        { name: 'Music / Audio', extensions: [...AUDIO_EXTS] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });
    if (res.canceled || !res.filePaths.length) return [];
    return res.filePaths;
  });

  ipcMain.handle('open-folder-dialog', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory']
    });
    if (res.canceled || !res.filePaths.length) return [];
    return collectMediaFromPaths(res.filePaths, true);
  });

  ipcMain.handle('open-subtitle-dialog', async () => {
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [
        { name: 'Subtitles', extensions: [...SUBTITLE_EXTS] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });
    if (res.canceled || !res.filePaths.length) return null;
    const subPath = res.filePaths[0];
    return {
      filePath: subPath,
      name: path.basename(subPath),
      url: mediaServer.buildUrl('/subtitle', { path: subPath })
    };
  });

  ipcMain.handle('resolve-paths', async (_ev, rawPaths) => {
    if (!Array.isArray(rawPaths) || rawPaths.length === 0) return { items: [], focusPath: null };
    // If user opened a single file, include its sibling media files so Prev/Next works seamlessly!
    if (rawPaths.length === 1) {
      try {
        const p = path.resolve(rawPaths[0]);
        if (fs.existsSync(p) && fs.statSync(p).isFile()) {
          const siblings = scanSiblingMedia(p);
          if (siblings.length > 0) {
            return { items: siblings, focusPath: p };
          }
          // Even if extension was unknown, still return item so FFmpeg probe can try to open it!
          return {
            items: [{
              filePath: p,
              name: path.basename(p),
              dir: path.dirname(p),
              ext: path.extname(p).replace(/^\./, '').toLowerCase(),
              type: getMediaType(p),
              size: fs.statSync(p).size,
              mtimeMs: fs.statSync(p).mtimeMs
            }],
            focusPath: p
          };
        }
      } catch (_) {}
    }
    const items = collectMediaFromPaths(rawPaths, true);
    return { items, focusPath: items.length > 0 ? items[0].filePath : null };
  });

  ipcMain.handle('probe-media', async (_ev, filePath) => {
    return mediaServer.probeMedia(filePath);
  });

  ipcMain.handle('build-media-url', (_ev, endpoint, params) => {
    return mediaServer.buildUrl(endpoint, params);
  });

  ipcMain.handle('save-screenshot', async (_ev, dataUrl, suggestedName) => {
    const defaultDir = path.join(os.homedir(), 'Pictures', 'UniPlay');
    try { fs.mkdirSync(defaultDir, { recursive: true }); } catch (_) {}
    const res = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(defaultDir, suggestedName || `UniPlay-${Date.now()}.png`),
      filters: [{ name: 'PNG Image', extensions: ['png'] }]
    });
    if (res.canceled || !res.filePath) return { saved: false };
    const base64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');
    fs.writeFileSync(res.filePath, Buffer.from(base64, 'base64'));
    return { saved: true, filePath: res.filePath };
  });

  ipcMain.handle('reveal-in-folder', (_ev, filePath) => {
    if (filePath && fs.existsSync(filePath)) {
      shell.showItemInFolder(filePath);
    }
  });

  ipcMain.handle('win-minimize', () => mainWindow && mainWindow.minimize());
  ipcMain.handle('win-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle('win-close', () => mainWindow && mainWindow.close());
  ipcMain.handle('win-toggle-fullscreen', () => {
    if (!mainWindow) return false;
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    return next;
  });
  ipcMain.handle('win-always-on-top', (_ev, flag) => {
    if (!mainWindow) return false;
    mainWindow.setAlwaysOnTop(Boolean(flag));
    return mainWindow.isAlwaysOnTop();
  });
}

app.whenReady().then(async () => {
  mediaServer = new MediaServer();
  await mediaServer.start();
  createMenu();
  registerIpc();
  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  if (mediaServer) {
    mediaServer.stop();
  }
});
