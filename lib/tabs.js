const { WebContentsView, Menu, clipboard } = require('electron')
const { isAllowed } = require('./navigation')

class Tabs {
  constructor(win, pages, update, signal, visit) {
    Object.assign(this, { win, pages, update, signal, visit })
    this.items = []
    this.closed = []
    this.serial = 0
    this.top = 96
    this.side = 0
    this.attached = null
    pages.setPermissionRequestHandler((_wc, _name, reply) => reply(false))
    pages.setPermissionCheckHandler(() => false)
    pages.setDevicePermissionHandler(() => false)
    pages.on('will-download', event => {
      event.preventDefault()
      signal('notice', 'Downloads are disabled in this learning build.')
    })
    pages.webRequest.onBeforeRequest((details, respond) => {
      const blocked = details.resourceType === 'mainFrame' && !isAllowed(details.url)
      respond({ cancel: blocked })
    })
  }

  // Views stay alive in memory when you switch tabs. Only one is visible.
  layout(size) {
    if (Number.isInteger(size?.top) && size.top >= 80 && size.top <= 200) this.top = size.top
    if (Number.isInteger(size?.side) && size.side >= 0 && size.side <= 380) this.side = size.side
    const view = this.current?.error ? null : this.current?.view
    if (view !== this.attached) {
      if (this.attached) this.win.contentView.removeChildView(this.attached)
      if (view) this.win.contentView.addChildView(view)
      this.attached = view
    }
    if (view) {
      const [w, h] = this.win.getContentSize()
      view.setBounds({ x: 0, y: this.top, width: w - this.side, height: h - this.top })
    }
  }

  snapshot() {
    return this.items.map(({ view, ...tab }) => {
      const history = view?.webContents.navigationHistory
      return { ...tab, back: !!history?.canGoBack(), forward: !!history?.canGoForward() }
    })
  }

  add(url) {
    const tab = { id: ++this.serial, url: '', title: 'New Tab', loading: false, error: '', view: null }
    this.items.push(tab)
    this.select(tab.id)
    if (url) this.load(tab, url)
    else this.signal('address')
  }
  select(id) {
    const tab = this.items.find(item => item.id === id)
    if (!tab) return
    this.current = tab
    this.layout()
    this.update()
    if (this.attached) this.attached.webContents.focus()
    else this.win.webContents.focus()
  }
  cycle(step) {
    const n = this.items.length
    this.select(this.items[(this.items.indexOf(this.current) + n + step) % n].id)
  }
  close(id) {
    const index = this.items.findIndex(tab => tab.id === id)
    if (index === -1) return
    const [old] = this.items.splice(index, 1)
    if (old.url) {
      this.closed.unshift(old.url)
      this.closed.splice(20)
    }
    if (!this.items.length) this.add()
    else if (this.current === old) this.select(this.items[Math.min(index, this.items.length - 1)].id)
    else this.update()
    old.view?.webContents.close()
  }
  restore() {
    if (this.closed.length) this.add(this.closed.shift())
    else this.signal('notice', 'No recently closed pages')
  }
  destroy() {
    const old = this.items.splice(0)
    for (const tab of old) tab.view?.webContents.close()
  }

  // A blank new tab is just local HTML. Allocate Chromium content on first use.
  load(tab, url) {
    if (!isAllowed(url)) return
    if (!tab.view) tab.view = this.createView(tab)
    tab.error = ''
    tab.loading = true
    if (!tab.url || !tab.view.webContents.getURL()) {
      tab.url = url
      tab.title = new URL(url).hostname
    }
    this.layout()
    this.update()
    const page = tab.view.webContents
    page.loadURL(url).catch(error => {
      if (error.code !== 'ERR_ABORTED' && !tab.error && this.items.includes(tab) && !page.isLoading()) {
        this.fail(tab, url, error.code || 'Could not load this page')
      }
    })
    if (this.current === tab) page.focus()
  }
  fail(tab, url, message) {
    if (!this.items.includes(tab)) return
    if (isAllowed(url)) tab.url = url
    tab.title = 'Page unavailable'
    tab.error = message
    tab.loading = false
    this.layout()
    this.update()
  }

  createView(tab) {
    const view = new WebContentsView({
      webPreferences: {
        session: this.pages, sandbox: true, contextIsolation: true, nodeIntegration: false,
        webSecurity: true, allowRunningInsecureContent: false, webviewTag: false,
        navigateOnDragDrop: false, disableDialogs: true
      }
    })
    const page = view.webContents
    const alive = () => this.items.includes(tab) && !page.isDestroyed()
    const blocked = () => this.signal('notice', 'This browser accepts HTTPS sites and local development servers.')
    const guard = event => {
      if (event.isMainFrame && !isAllowed(event.url)) {
        event.preventDefault()
        blocked()
      }
    }
    page.on('will-frame-navigate', guard)
    page.on('will-redirect', guard)
    page.setWindowOpenHandler(({ url, disposition }) => {
      if (alive() && isAllowed(url) && ['foreground-tab', 'background-tab', 'new-window'].includes(disposition)) {
        setImmediate(() => { if (alive() && this.current === tab) this.add(url) })
      } else if (alive()) blocked()
      return { action: 'deny' }
    })
    // The displayed address tracks the committed page, including redirects.
    const commit = url => {
      if (!alive() || !isAllowed(url)) return
      tab.url = url
      tab.error = ''
      tab.title = page.getTitle().slice(0, 160) || new URL(url).hostname
      this.layout()
      this.update()
    }
    page.on('did-start-loading', () => {
      if (alive()) { tab.loading = true; this.update() }
    })
    page.on('did-navigate', (_event, url) => commit(url))
    page.on('did-navigate-in-page', (_event, url, main) => {
      if (main && alive() && isAllowed(url)) { commit(url); this.visit(url, tab.title) }
    })
    page.on('did-finish-load', () => {
      const url = page.getURL()
      if (alive() && !tab.error && isAllowed(url)) {
        commit(url)
        this.visit(url, tab.title)
      }
    })
    page.on('page-title-updated', (_event, title) => {
      if (alive() && !tab.error && title) { tab.title = title.slice(0, 160); this.update() }
    })
    page.on('did-stop-loading', () => {
      if (!alive()) return
      tab.loading = false
      if (!tab.error && !page.getURL()) this.fail(tab, tab.url, 'Loading stopped')
      else this.update()
    })
    page.on('did-fail-load', (_event, code, reason, url, main) => {
      if (main && code !== -3) this.fail(tab, url, reason || 'Connection failed')
    })
    page.on('render-process-gone', () => this.fail(tab, tab.url, 'Page process stopped'))
    page.on('found-in-page', (_event, result) => {
      if (alive() && this.current === tab) this.signal('matches', [result.activeMatchOrdinal, result.matches])
    })
    page.on('context-menu', (_event, params) => {
      const menu = []
      const link = params.linkURL
      if (isAllowed(link)) menu.push(
        { label: 'Open Link in New Tab', click: () => this.add(link) },
        { label: 'Copy Link Address', click: () => clipboard.writeText(link) },
        { type: 'separator' }
      )
      if (params.isEditable) menu.push({ role: 'cut' }, { role: 'copy' }, { role: 'paste' })
      else if (params.selectionText) menu.push({ role: 'copy' })
      else menu.push(
        { label: 'Back', enabled: page.navigationHistory.canGoBack(), click: () => page.navigationHistory.goBack() },
        { label: 'Forward', enabled: page.navigationHistory.canGoForward(), click: () => page.navigationHistory.goForward() },
        { label: 'Reload', click: () => page.reload() }
      )
      Menu.buildFromTemplate(menu).popup({ window: this.win })
    })
    return view
  }
}
module.exports = { Tabs }
