// Only the local toolbar gets this bridge. Pages never get a preload script.
const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('orbit', {
  send: (command, value) => ipcRenderer.send('orbit:command', command, value),
  onState: callback => ipcRenderer.on('orbit:state', (_event, state) => callback(state)),
  onAction: callback => ipcRenderer.on('orbit:action', (_event, action, value) => callback(action, value))
})
