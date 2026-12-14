const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { engines, isAllowed, destination } = require('../lib/navigation')
const { profile } = require('../lib/profile')

test('a bare domain uses HTTPS and preserves the path', () => {
  assert.equal(destination(' Example.com/read me?q=a&b=2 '), 'https://example.com/read%20me?q=a&b=2')
  assert.equal(destination('www.example.com:443'), 'https://www.example.com/')
})
test('phrases and special characters remain one search term', () => {
  for (const [engine, site] of Object.entries(engines)) {
    const text = 'C++ & Java ? #1 मराठी'
    const result = new URL(destination(text, engine))
    assert.equal(result.origin, new URL(site).origin)
    assert.deepEqual([...result.searchParams], [['q', text]])
  }
})
test('local development servers can use HTTP', () => {
  assert.equal(destination('localhost:8000'), 'http://localhost:8000/')
  assert.equal(destination('127.0.0.1:3000/demo'), 'http://127.0.0.1:3000/demo')
  assert.equal(destination('[::1]:5500'), 'http://[::1]:5500/')
})
test('unsupported schemes, empty text, and credentials are rejected', () => {
  for (const bad of [' ', null, {}, 'https://', 'file:///tmp/demo', 'data:text/plain,hi',
    'javascript:alert(1)', 'mailto:person@example.com', 'https://u:p@example.com',
    '/Users/notes.txt', 'http://example.com', 'http://localhost.example.com', 'x'.repeat(5000)]) {
    assert.equal(destination(bad), null, String(bad))
  }
})
test('shortcuts must be sites and unknown search engines fall back to Google', () => {
  assert.equal(destination('just words', 'Bing', false), null)
  assert.equal(destination('example.com', 'Google', false), 'https://example.com/')
  assert.equal(new URL(destination('hello', 'toString')).hostname, 'www.google.com')
  assert.equal(isAllowed('orbit://ui'), false)
})
function temporaryFile(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-unit-'))
  const file = path.join(dir, 'profile.json')
  t.after(() => {
    if (fs.existsSync(file)) fs.unlinkSync(file)
    fs.rmdirSync(dir)
  })
  return file
}
test('recent pages are de-duplicated, limited and persisted', t => {
  const file = temporaryFile(t)
  const store = profile(file)
  for (let i = 0; i < 320; i++) store.visit('https://example.com/' + i, 'Page ' + i)
  store.visit('https://example.com/25', 'Read again')
  store.visit('file:///test', 'Ignored')
  store.state.theme = 'Lagoon'
  store.save()
  const next = profile(file).state
  assert.equal(next.history.length, 300)
  assert.equal(next.history[0].title, 'Read again')
  assert.equal(next.history.filter(item => item.url.endsWith('/25')).length, 1)
  assert.equal(next.theme, 'Lagoon')
})
test('discard unsupported settings and saved addresses', t => {
  const file = temporaryFile(t)
  fs.writeFileSync(file, JSON.stringify({ theme: '?', engine: 'bad',
    bookmarks: [{ title: 'Unsafe', url: 'file:///test' }] }))
  const prefs = profile(file).state
  assert.deepEqual(prefs.bookmarks, [])
  assert.equal(prefs.engine, 'Google')
  assert.equal(prefs.theme, 'Sunrise')
})
