// Entry point. Keep operating-system actions in the main process.
const { app } = require('electron')
const { launch } = require('./lib/browser')

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.whenReady().then(() => {
    const browser = launch()
    app.on('second-instance', () => {
      if (browser.win.isMinimized()) browser.win.restore()
      browser.win.show()
      browser.win.focus()
    })
  })
  app.on('window-all-closed', () => app.quit())
}
