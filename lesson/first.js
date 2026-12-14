// Lesson 1. Run this file with "npm run lesson".
const { app, BrowserWindow, session } = require('electron')

app.whenReady().then(() => {
  const pages = session.fromPartition('lesson')
  pages.setPermissionRequestHandler((_page, _name, reply) => reply(false))
  pages.setPermissionCheckHandler(() => false)
  pages.on('will-download', event => event.preventDefault())

  const window = new BrowserWindow({
    width: 1000, height: 700,
    webPreferences: {
      session: pages, sandbox: true, contextIsolation: true, nodeIntegration: false
    }
  })
  const page = window.webContents
  page.setWindowOpenHandler(() => ({ action: 'deny' }))
  page.on('will-navigate', event => event.preventDefault())
  page.on('will-redirect', event => event.preventDefault())
  window.loadURL('https://example.com/').catch(console.error)
})
app.on('window-all-closed', () => app.quit())
