const fs = require('node:fs')
const { engines, isAllowed } = require('./navigation')
const themes = ['Sunrise', 'Lagoon', 'Midnight']
const defaults = [
  { title: 'YouTube', url: 'https://www.youtube.com/' },
  { title: 'GitHub', url: 'https://github.com/' },
  { title: 'Wikipedia', url: 'https://www.wikipedia.org/' },
  { title: 'Reddit', url: 'https://www.reddit.com/' }
]

function profile(file) {
  let data = {}
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8')) || {}
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Could not read profile:', error.message)
  }
  function list(key, limit, fallback = []) {
    return Array.isArray(data[key]) ? data[key].filter(item =>
      item && isAllowed(item.url) && typeof item.title === 'string'
    ).slice(0, limit) : fallback.map(item => ({ ...item }))
  }
  const state = {
    engine: Object.hasOwn(engines, data.engine) ? data.engine : 'Google',
    theme: themes.includes(data.theme) ? data.theme : 'Sunrise',
    bookmarks: list('bookmarks', 500),
    history: list('history', 300),
    shortcuts: list('shortcuts', 7, defaults)
  }
  function save() {
    // Replace the old file only after the new contents are on disk.
    fs.writeFileSync(file + '.tmp', JSON.stringify(state, null, 2), { mode: 0o600 })
    fs.renameSync(file + '.tmp', file)
  }
  function visit(url, title) {
    if (!isAllowed(url)) return
    state.history = state.history.filter(item => item.url !== url)
    state.history.unshift({ url, title: title.slice(0, 160), date: Date.now() })
    state.history.length = Math.min(state.history.length, 300)
  }
  return { state, save, visit }
}
module.exports = { profile, themes }
