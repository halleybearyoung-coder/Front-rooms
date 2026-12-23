// the only things the game can ask the app for
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('theApp', { full: () => ipcRenderer.send('full'), quit: () => ipcRenderer.send('quit'), isFull: () => ipcRenderer.invoke('is-full'), onFull: (f) => ipcRenderer.on('full', (e, v) => f(v)) });
