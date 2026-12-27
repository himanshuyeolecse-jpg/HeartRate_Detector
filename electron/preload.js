const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vaultAPI', {
  checkConfig: () => ipcRenderer.invoke('vault:check-config'),
  startSession: () => ipcRenderer.invoke('vault:start-session'),
  stopSession: () => ipcRenderer.invoke('vault:stop-session'),
  onMetrics: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, metrics) => callback(metrics);
    ipcRenderer.on('vault:metrics', handler);
    return () => ipcRenderer.removeListener('vault:metrics', handler);
  },
  onStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const handler = (_event, status) => callback(status);
    ipcRenderer.on('vault:status', handler);
    return () => ipcRenderer.removeListener('vault:status', handler);
  }
});
