const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('uniplay', {
  getEnv: () => ipcRenderer.invoke('get-env'),
  openFilesDialog: () => ipcRenderer.invoke('open-files-dialog'),
  openFolderDialog: () => ipcRenderer.invoke('open-folder-dialog'),
  openSubtitleDialog: () => ipcRenderer.invoke('open-subtitle-dialog'),
  resolvePaths: (paths) => ipcRenderer.invoke('resolve-paths', paths),
  probeMedia: (filePath) => ipcRenderer.invoke('probe-media', filePath),
  buildMediaUrl: (endpoint, params) => ipcRenderer.invoke('build-media-url', endpoint, params),
  saveScreenshot: (dataUrl, name) => ipcRenderer.invoke('save-screenshot', dataUrl, name),
  revealInFolder: (filePath) => ipcRenderer.invoke('reveal-in-folder', filePath),

  // Electron 32+ safe File -> disk path helper for Drag & Drop
  getPathForFile: (file) => {
    try {
      return webUtils.getPathForFile(file);
    } catch (_) {
      return file.path || '';
    }
  },

  // Window controls
  winMinimize: () => ipcRenderer.invoke('win-minimize'),
  winMaximize: () => ipcRenderer.invoke('win-maximize'),
  winClose: () => ipcRenderer.invoke('win-close'),
  toggleFullscreen: () => ipcRenderer.invoke('win-toggle-fullscreen'),
  setAlwaysOnTop: (flag) => ipcRenderer.invoke('win-always-on-top', flag),

  // Main -> Renderer events
  onOpenExternalFiles: (cb) => {
    const listener = (_ev, files) => cb(files);
    ipcRenderer.on('open-external-files', listener);
    return () => ipcRenderer.removeListener('open-external-files', listener);
  },
  onMenuAction: (cb) => {
    const listener = (_ev, action) => cb(action);
    ipcRenderer.on('menu-action', listener);
    return () => ipcRenderer.removeListener('menu-action', listener);
  },
  onWindowState: (cb) => {
    const listener = (_ev, state) => cb(state);
    ipcRenderer.on('window-state', listener);
    return () => ipcRenderer.removeListener('window-state', listener);
  }
});
