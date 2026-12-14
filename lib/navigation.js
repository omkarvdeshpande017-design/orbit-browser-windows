// No Electron imports here. These rules can be tested with plain Node.
const engines = {
  Google: 'https://www.google.com/search',
  DuckDuckGo: 'https://duckduckgo.com/',
  Bing: 'https://www.bing.com/search'
}
const localHosts = ['localhost', '127.0.0.1', '[::1]']

// Only permit secure web addresses and development servers on this machine.
function isAllowed(value) {
  if (typeof value !== 'string' || value.length > 8192) return false
  try {
    const url = new URL(value)
    if (!url.hostname || url.username || url.password) return false
    return url.protocol === 'https:' ||
      (url.protocol === 'http:' && localHosts.includes(url.hostname))
  } catch {
    return false
  }
}

// "wikipedia.org" goes to a site. "how to make bread" becomes a search.
function destination(raw, engine = 'Google', allowSearch = true) {
  if (typeof raw !== 'string') return null
  const text = raw.trim()
  if (!text || text.length > 4096 || /[\u0000-\u001f\u007f]/.test(text)) return null
  const explicit = /^https?:\/\//i.test(text)
  const local = /^(localhost|127\.0\.0\.1|\[::1\])([:/?#]|$)/i.test(text)
  const domain = /^[^\s/?#:@]+\.[^\s/?#:@]+(?::\d+)?(?:[/?#]|$)/.test(text)
  if (explicit || local || domain) {
    const candidate = explicit ? text : (local ? 'http://' : 'https://') + text
    return isAllowed(candidate) ? new URL(candidate).href : null
  }
  // Reject instructions, local file paths and credentials instead of searching them.
  if (!allowSearch || /^[a-z][\w+.\-]*:/i.test(text) ||
      /^[\\/]|^[^\s/]+@[^\s/]+$/.test(text)) return null
  const url = new URL(Object.hasOwn(engines, engine) ? engines[engine] : engines.Google)
  url.searchParams.set('q', text)
  return isAllowed(url.href) ? url.href : null
}
module.exports = { engines, isAllowed, destination }
