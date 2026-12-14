// This file runs in the local window. There is no Node.js access here.
const $ = id => document.getElementById(id)
const send = window.orbit.send
let state, current, panel = '', editing = false, timer
const paths = {
  back: 'M20 12H4m7-7-7 7 7 7', forward: 'M4 12h16m-7-7 7 7-7 7',
  reload: 'M20 10a8 8 0 1 0 0 5M20 4v6h-6', x: 'M6 6l12 12M6 18 18 6',
  home: 'M3 10l9-8 9 8v10h-6v-7H9v7H3z', search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
  star: 'm12 2 3.1 6.24L22 9.25l-5 4.87L18.18 21 12 17.75 5.82 21 7 14.12 2 9.25l6.9-1.01z',
  bookmark: 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z',
  history: 'M3 10a9 9 0 1 1 1 7M3 4v6h6m3-3v6l3 2',
  settings: 'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18',
  edit: 'm4 15 11-11q2-2 4 0t0 4L8 19l-5 1zm9-9 4 4',
  plus: 'M5 12h14M12 5v14', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7'
}
function element(tag, cls, text) {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text) el.textContent = text
  return el
}
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const line = document.createElementNS(svg.namespaceURI, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  line.setAttribute('d', paths[name])
  line.setAttribute('fill', 'none')
  line.setAttribute('stroke', 'currentColor')
  line.setAttribute('stroke-width', '1.85')
  line.setAttribute('stroke-linecap', 'round')
  line.setAttribute('stroke-linejoin', 'round')
  svg.append(line)
  return svg
}
function button(title, symbol, action) {
  const el = element('button')
  el.title = title
  el.setAttribute('aria-label', title)
  if (symbol) el.append(icon(symbol))
  el.onclick = action
  return el
}
for (const el of document.querySelectorAll('[data-icon]')) {
  el.append(icon(el.dataset.icon))
  if (el.title) el.setAttribute('aria-label', el.title)
}
for (const el of document.querySelectorAll('[data-do]')) el.onclick = () => send(el.dataset.do)
for (const el of document.querySelectorAll('[data-panel]')) el.onclick = () => showPanel(el.dataset.panel)

// Build a small, repeatable silhouette of pine trees on the lake shore.
for (let i = 0; i < 125; i++) {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  const random = (Math.sin(i * 62.72) * 4831.193) % 1
  const right = i % 2, x = 5.25 * Math.floor(i / 2) + random * 3
  const h = (42 + 92 * Math.abs(random)) * (1 - x / 355)
  const y = (right ? 258 : 289) + x * (right ? .39 : .32) + 12
  p.setAttribute('d', 'M0 0L-6 24L-3 22L-10 42L-6 40L-13 59L-8 56L-16 78L-11 75L-19 96H-2V112H2V96H19L11 75L16 78L8 56L13 59L6 40L10 42L3 22L6 24Z')
  p.setAttribute('transform', 'translate(' + (right ? 1440 - x : x) + ' ' + (y - h) + ') scale(' + h / 100 + ')')
  $('forest').append(p)
}

function layout() {
  send('layout', { top: $('chrome').offsetHeight, side: $('panel').offsetWidth })
}
function showPanel(name) {
  panel = name === panel ? '' : name
  $('panel').hidden = !panel
  $('library').hidden = panel === 'settings'
  $('settings').hidden = panel !== 'settings'
  $('filter').value = ''
  $('heading').textContent = { history: 'History', bookmarks: 'Bookmarks', settings: 'Settings' }[panel] || ''
  document.querySelectorAll('nav [data-panel]').forEach(el => el.classList.toggle('selected', el.dataset.panel === panel))
  if (panel) drawPanel()
  layout()
}
function drawPanel() {
  if (panel === 'settings') {
    const select = $('engine')
    select.replaceChildren(...state.engines.map(name => new Option(name, name)))
    select.value = state.engine
    $('themes').replaceChildren(...state.themes.map(name => {
      const choice = button(name, null, () => send('theme', name))
      choice.className = 'choice' + (state.theme === name ? ' active' : '')
      choice.textContent = name
      return choice
    }))
    $('aboutName').textContent = state.name
    $('version').textContent = 'Chromium ' + state.version
    return
  }
  if (!panel) return
  const term = $('filter').value.toLowerCase()
  const items = state[panel].filter(item => (item.title + ' ' + item.url).toLowerCase().includes(term))
  $('clear').hidden = panel !== 'history' || !state.history.length
  $('entries').replaceChildren(...items.map(item => {
    const line = element('div', 'entry')
    const site = button(item.url, null, () => { showPanel(''); go(item.url) })
    const time = item.date ? new Date(item.date).toLocaleDateString() + ' · ' : ''
    site.append(element('span', '', item.title), element('small', '', time + new URL(item.url).host))
    const remove = button('Remove ' + item.title, 'x', () => send('remove', { list: panel, url: item.url }))
    line.append(site, remove)
    return line
  }))
  if (!items.length) $('entries').append(element('p', '', term ? 'No matching pages.' :
    panel === 'history' ? 'Pages you visit will appear here.' : 'Select the star in the address bar to save a page.'))
}
function drawTabs(changed) {
  const area = $('tabs')
  const scroll = area.scrollLeft
  area.replaceChildren(...state.tabs.map(tab => {
    const el = element('div', 'tab' + (current.id === tab.id ? ' current' : ''))
    el.title = tab.title
    el.tabIndex = 0
    el.setAttribute('role', 'tab')
    el.setAttribute('aria-selected', tab.id === current.id)
    const mark = element('img')
    mark.src = 'mark.svg'
    mark.alt = ''
    el.append(tab.url ? icon('globe') : mark, element('span', 'tabName', tab.title),
      button('Close tab', 'x', event => { event.stopPropagation(); send('close', tab.id) }))
    el.onclick = () => send('select', tab.id)
    el.onauxclick = event => { if (event.button === 1) send('close', tab.id) }
    el.onkeydown = event => { if (event.target === el && event.key === 'Enter') send('select', tab.id) }
    return el
  }))
  area.scrollLeft = scroll
  if (changed) area.querySelector('.current').scrollIntoView({ inline: 'nearest' })
}

function drawShortcuts() {
  $('shortcuts').replaceChildren()
  for (const item of state.shortcuts) {
    const wrap = element('div', 'shortcut')
    const site = button(item.url, null, () => go(item.url))
    site.className = 'site'
    const host = new URL(item.url).hostname.replace(/^www\./, '')
    const badge = element('span', 'badge', item.title[0].toUpperCase())
    badge.dataset.host = host
    if (host === 'youtube.com') badge.textContent = '▶'
    if (host === 'github.com') badge.textContent = 'GH'
    if (host === 'reddit.com') badge.textContent = 'r/'
    site.append(badge, element('span', 'label', item.title))
    const remove = button('Remove ' + item.title, 'x', () => send('remove', { list: 'shortcuts', url: item.url }))
    remove.className = 'remove'
    wrap.append(site, remove)
    $('shortcuts').append(wrap)
  }
  if (state.shortcuts.length < 7) {
    const add = button('Add shortcut', null, () => {
      $('shortcutForm').reset()
      $('validation').textContent = ''
      $('editor').showModal()
    })
    const plus = element('span', 'badge add')
    plus.append(icon('plus'))
    add.append(plus, element('span', 'label', 'Add shortcut'))
    add.className = 'site'
    const wrap = element('div', 'shortcut')
    wrap.append(add)
    $('shortcuts').append(wrap)
  }
}

function render(data) {
  const changed = data.active !== current?.id
  const shortcutsChanged = JSON.stringify(data.shortcuts) !== JSON.stringify(state?.shortcuts)
  state = data
  current = data.tabs.find(tab => tab.id === data.active)
  if (changed) {
    editing = false
    $('search').value = ''
    if ($('editor').open) $('editor').close()
    if (!$('finder').hidden) endFind()
  }
  document.body.classList.toggle('mac', state.mac)
  document.body.dataset.theme = state.theme
  $('brand').textContent = state.name
  $('address').placeholder = $('search').placeholder = 'Search ' + state.engine + ' or type a URL'
  if (!editing) $('address').value = current.url
  $('back').disabled = !current.back
  $('forward').disabled = !current.forward
  $('status').replaceChildren(icon(current.url ? 'globe' : 'search'))
  $('reload').replaceChildren(icon(current.loading ? 'x' : 'reload'))
  $('reload').title = current.loading ? 'Stop' : 'Reload'
  $('reload').setAttribute('aria-label', $('reload').title)
  $('reload').disabled = !current.url
  $('progress').hidden = !current.loading
  $('star').disabled = !current.url || !!current.error || current.loading
  const saved = state.bookmarks.some(item => item.url === current.url)
  $('star').classList.toggle('saved', saved)
  $('star').title = saved ? 'Remove bookmark' : 'Bookmark this page'
  $('star').setAttribute('aria-label', $('star').title)
  $('start').hidden = !!current.url
  $('error').hidden = !current.error
  $('reason').textContent = current.error ? (new URL(current.url).hostname + ' · ' + current.error) : ''
  drawTabs(changed)
  if (shortcutsChanged) drawShortcuts()
  drawPanel()
  layout()
}

function go(text) {
  if (!text.trim()) return
  editing = false
  if (!$('finder').hidden) endFind()
  document.activeElement.blur()
  send('go', text)
}
function find(next = false, back = false) {
  if (!$('term').value) $('matches').textContent = ''
  send('query', { text: $('term').value, next, back })
}
function endFind() {
  $('term').value = ''
  $('finder').hidden = true
  find()
  layout()
}
$('addressForm').onsubmit = event => { event.preventDefault(); go($('address').value) }
$('searchForm').onsubmit = event => { event.preventDefault(); go($('search').value) }
$('address').onfocus = () => $('address').select()
$('address').oninput = () => { editing = true }
$('address').onblur = () => { editing = false; $('address').value = current?.url || '' }
$('reload').onclick = () => send(current.loading ? 'stop' : 'reload')
$('home').onclick = () => current.url ? send('new') : $('search').focus()
$('filter').oninput = drawPanel
$('clear').onclick = () => send('clear', 'history')
$('sites').onclick = () => send('clear', 'sites')
$('engine').onchange = event => send('engine', event.target.value)
$('closePanel').onclick = () => showPanel('')
$('term').oninput = () => find()
$('term').onkeydown = event => { if (event.key === 'Enter') find(true, event.shiftKey) }
$('prev').onclick = () => find(true, true)
$('next').onclick = () => find(true)
$('endFind').onclick = endFind
$('cancel').onclick = () => $('editor').close()
$('shortcutForm').onsubmit = event => {
  event.preventDefault()
  send('shortcut', { title: $('siteName').value, url: $('siteURL').value })
}
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || $('editor').open) return
  if (!$('finder').hidden) endFind()
  else if (panel) showPanel('')
  else if (document.activeElement === $('address')) $('address').blur()
  else if (current.loading) send('stop')
})

window.orbit.onState(render)
window.orbit.onAction((key, value) => {
  switch (key) {
    case 'address': $('address').focus(); $('address').select(); break
    case 'panel': showPanel(value); break
    case 'find': $('finder').hidden = false; layout(); $('term').focus(); $('term').select(); break
    case 'matches': $('matches').textContent = value[0] + ' of ' + value[1]; break
    case 'shortcutError': $('validation').textContent = value; break
    case 'shortcutSaved': $('editor').close(); break
    case 'notice':
      clearTimeout(timer)
      $('notice').textContent = value
      $('notice').hidden = false
      timer = setTimeout(() => { $('notice').hidden = true }, 2400)
      break
  }
})
send('ready')
