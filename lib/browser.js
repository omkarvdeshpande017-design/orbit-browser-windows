const { app, BrowserWindow, Menu, ipcMain, session, dialog } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { destination, engines } = require('./navigation')
const { profile, themes } = require('./profile')
const { Tabs } = require('./tabs')
const { productName } = require('../package.json')

function launch() {
  const store = profile(path.join(app.getPath('userData'), 'orbit-profile.json'))
  const prefs = store.state
  const toolbarFile = path.join(__dirname, '../ui/index.html')
  const toolbarURL = pathToFileURL(toolbarFile).href
  const mac = process.platform === 'darwin'
  const win = new BrowserWindow({
    icon: path.join(__dirname, '../ui/Orbit.ico'),
    title: productName, width: 1240, height: 820, minWidth: 760, minHeight: 540,
    backgroundColor: '#e7eafb', show: false,
    ...(mac ? { titleBarStyle: 'hidden', trafficLightPosition: { x: 16, y: 16 } } : {}),
    webPreferences: {
      preload: path.join(__dirname, '../preload.js'),
      sandbox: true, contextIsolation: true, nodeIntegration: false,
      webSecurity: true, navigateOnDragDrop: false, partition: 'toolbar'
    }
  })
  const shell = win.webContents
  shell.on('will-navigate', event => event.preventDefault())
  shell.on('will-redirect', event => event.preventDefault())
  shell.setWindowOpenHandler(() => ({ action: 'deny' }))
  shell.on('page-title-updated', event => event.preventDefault())
  shell.session.setPermissionRequestHandler((_wc, _perm, respond) => respond(false))
  const pages = session.fromPartition('persist:sites')
  let ready = false

  function signal(action, value) {
    if (!ready || win.isDestroyed()) return
    if (['address', 'find', 'panel'].includes(action)) shell.focus()
    shell.send('orbit:action', action, value)
  }
  function notify(message) { signal('notice', message) }
  function update() {
    if (!ready || win.isDestroyed()) return
    win.setTitle(tabs.current.title + ' — ' + productName)
    shell.send('orbit:state', {
      name: productName, mac, active: tabs.current.id, tabs: tabs.snapshot(),
      ...prefs, themes, engines: Object.keys(engines),
      version: process.versions.chrome
    })
  }
  function save() {
    try { store.save() } catch { notify('Could not save your profile to disk.') }
    update()
  }
  const tabs = new Tabs(win, pages, update, signal, (url, title) => {
    store.visit(url, title)
    save()
  })

  // All commands from the toolbar and the native menu meet here.
  async function command(key, value) {
    if (win.isDestroyed()) return
    const tab = tabs.current
    const page = tab.view?.webContents
    const history = page?.navigationHistory
    switch (key) {
      case 'ready': ready = true; update(); return
      case 'layout': return tabs.layout(value)
      case 'new': return tabs.add()
      case 'select': return tabs.select(value)
      case 'close': return tabs.close(value ?? tab.id)
      case 'restore': return tabs.restore()
      case 'next': return tabs.cycle(1)
      case 'previous': return tabs.cycle(-1)
      case 'go': {
        const url = destination(value, prefs.engine)
        if (!url) return notify('Enter an HTTPS site, localhost address or search phrase.')
        return tabs.load(tab, url)
      }
      case 'back': if (history?.canGoBack()) history.goBack(); return
      case 'forward': if (history?.canGoForward()) history.goForward(); return
      case 'stop': return page?.stop()
      case 'reload':
        if (tab.error) return tabs.load(tab, tab.url)
        return page?.reload()
      case 'address': return signal('address')
      case 'find': if (page && !tab.error) signal('find'); return
      case 'query':
        if (!page) return
        if (!value?.text) return page.stopFindInPage('clearSelection')
        if (typeof value.text === 'string' && value.text.length <= 300) {
          page.findInPage(value.text, { forward: !value.back, findNext: !value.next })
        }
        return
      case 'zoom':
        if (page && [-1, 0, 1].includes(value)) {
          page.setZoomLevel(value ? Math.max(-4, Math.min(6, page.getZoomLevel() + value)) : 0)
          notify('Zoom ' + Math.round(page.getZoomFactor() * 100) + '%')
        }
        return
      case 'panel': return signal('panel', value)
      case 'bookmark': {
        if (!tab.url || tab.error || tab.loading) return
        const index = prefs.bookmarks.findIndex(item => item.url === tab.url)
        if (index >= 0) prefs.bookmarks.splice(index, 1)
        else if (prefs.bookmarks.length < 500) prefs.bookmarks.unshift({ title: tab.title, url: tab.url })
        else return notify('Your bookmark list is full.')
        notify(index >= 0 ? 'Bookmark removed' : 'Bookmark saved')
        return save()
      }
      case 'remove':
        if (['bookmarks', 'shortcuts', 'history'].includes(value?.list)) {
          prefs[value.list] = prefs[value.list].filter(item => item.url !== value.url)
          return save()
        }
        return
      case 'shortcut': {
        const url = destination(value?.url, prefs.engine, false)
        const title = typeof value?.title === 'string' && value.title.trim().slice(0, 24)
        if (!url || !title) return signal('shortcutError', 'Use a name and a valid HTTPS site.')
        if (prefs.shortcuts.some(item => item.url === url)) return signal('shortcutError', 'That shortcut already exists.')
        if (prefs.shortcuts.length >= 7) return signal('shortcutError', 'Remove a shortcut first.')
        prefs.shortcuts.push({ title, url })
        save()
        return signal('shortcutSaved')
      }
      case 'engine': if (Object.hasOwn(engines, value)) { prefs.engine = value; save() } return
      case 'theme': if (themes.includes(value)) { prefs.theme = value; save() } return
      case 'clear': {
        if (!['history', 'sites'].includes(value)) return
        const eraseHistory = value === 'history'
        const result = await dialog.showMessageBox(win, {
          type: 'question', buttons: ['Cancel', 'Clear'], defaultId: 0, cancelId: 0,
          message: eraseHistory ? 'Clear browsing history?' : 'Clear cookies and site data?',
          detail: eraseHistory ? 'Clears the saved list and recently closed tabs. Open tabs keep their Back and Forward entries.' :
            'This can sign you out. Open sites may create new cookies. Bookmarks and history will stay.'
        })
        if (result.response !== 1 || win.isDestroyed()) return
        if (eraseHistory) { prefs.history = []; tabs.closed = []; save() }
        else await pages.clearData()
        return notify(eraseHistory ? 'History cleared' : 'Site data cleared')
      }
    }
  }
  function dispatch(key, value) {
    command(key, value).catch(error => { console.error(error); notify('That action failed. Please try again.') })
  }
  function receive(event, key, value) {
    // Check both the sender and its frame before honoring any command.
    if (event.sender !== shell || event.senderFrame !== shell.mainFrame ||
        event.senderFrame.url !== toolbarURL) return
    dispatch(key, value)
  }
  ipcMain.on('orbit:command', receive)
  const item = (label, accelerator, key, value) => ({
    label, accelerator, click: () => dispatch(key, value)
  })
  const menu = [
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: 'File', submenu: [
      item('New Tab', 'CmdOrCtrl+T', 'new'), item('Close Tab', 'CmdOrCtrl+W', 'close'),
      item('Reopen Closed Tab', 'CmdOrCtrl+Shift+T', 'restore'),
      { type: 'separator' }, { role: mac ? 'close' : 'quit', accelerator: 'CmdOrCtrl+Shift+W' }
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: [
      item('Focus Address Bar', 'CmdOrCtrl+L', 'address'), item('Find in Page', 'CmdOrCtrl+F', 'find'),
      item('Reload', 'CmdOrCtrl+R', 'reload'), item('Zoom In', 'CmdOrCtrl+=', 'zoom', 1),
      item('Zoom Out', 'CmdOrCtrl+-', 'zoom', -1), item('Actual Size', 'CmdOrCtrl+0', 'zoom', 0),
      { role: 'togglefullscreen' }
    ] },
    { label: 'Tabs', submenu: [
      item('Next Tab', 'Control+Tab', 'next'), item('Previous Tab', 'Control+Shift+Tab', 'previous'),
      item('Back', mac ? 'Cmd+[' : 'Alt+Left', 'back'), item('Forward', mac ? 'Cmd+]' : 'Alt+Right', 'forward')
    ] },
    { label: 'Library', submenu: [
      item('Toggle Bookmark', 'CmdOrCtrl+D', 'bookmark'),
      item('Bookmarks', 'CmdOrCtrl+Shift+B', 'panel', 'bookmarks'),
      item('History', mac ? 'Cmd+Y' : 'Ctrl+H', 'panel', 'history'),
      item('Settings', 'CmdOrCtrl+,', 'panel', 'settings')
    ] }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(menu))
  win.on('resize', () => tabs.layout())
  win.on('closed', () => {
    ready = false
    ipcMain.removeListener('orbit:command', receive)
    tabs.destroy()
  })
  win.once('ready-to-show', () => win.show())
  tabs.add()
  shell.loadFile(toolbarFile).catch(console.error)
  return { win, tabs, store, command }
}
module.exports = { launch }
