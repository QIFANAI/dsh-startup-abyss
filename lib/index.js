/* ============================================================================
 * dsh-startup-abyss — Host 半侧
 * ----------------------------------------------------------------------------
 * 1) 路由：/dsh-abyss/{splash.js, splash.css, index.html, assets/*}
 *    assets 支持 Range（启动动画是双视频同步，seek 必需 206）
 * 2) tapIndex：把启动层 div + 脚本注入宿主首屏
 * 3) 浏览器侧全部逻辑在 lib/splash.js 与 lib/splash/index.html
 * ========================================================================== */

import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'

const PACKAGE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SPLASH_ROOT = path.join(PACKAGE_ROOT, 'lib', 'splash')
const UI_ASSET_ROOT = path.join(PACKAGE_ROOT, 'lib', 'assets')
const DSH_HOME = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')

const NS = 'dsh-startup-abyss'
const ROUTE_BASE = '/dsh-abyss'
const ASSET_PREFIX = ROUTE_BASE + '/assets/'
const UI_ASSET_PREFIX = ROUTE_BASE + '/ui-assets/'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.m4a': 'audio/mp4'
}

const CONFIG_FILE = path.join(DSH_HOME, 'dsh-startup-abyss.json')

const DEFAULT_SKIN = {
  enabled: true,
  level: 'glass',
  preset: 'abyss',
  composition: 'guardian',
  background: 'clear',
  bgOpacity: 70,
  bgBrightness: 74,
  focusX: 84,
  focusY: 68,
  glass: 62,
  blur: 26,
  grain: 24,
  caustics: 30,
  scanlines: 6,
  motion: 'full',
  parallax: true,
  focusDim: true,
  chatFlow: true,
  breath: true,
  rotate: true,
  hudCorners: true,
  lightMode: 'shallow',
  followSystem: false
}

const DEFAULTS = {
  enabled: true,
  mode: 'session',
  speed: 100,
  sound: true,
  volume: 70,
  allowSkip: true,
  reduceMotion: false,
  skin: DEFAULT_SKIN
}
const BOOL_KEYS = ['enabled', 'sound', 'allowSkip', 'reduceMotion']
const ENUMS = { mode: ['session', 'daily', 'always'] }
const SKIN_BOOL_KEYS = ['enabled', 'parallax', 'focusDim', 'chatFlow', 'breath', 'rotate', 'hudCorners', 'followSystem']
const SKIN_ENUMS = {
  level: ['glass', 'full', 'accent', 'off'],
  preset: ['abyss', 'ice', 'noir'],
  composition: ['guardian', 'immersive', 'stage'],
  background: ['clear', 'ambient', 'poster', 'off'],
  motion: ['full', 'reduced', 'off'],
  lightMode: ['shallow', 'off']
}
const SKIN_RANGES = {
  bgOpacity: [0, 100], bgBrightness: [20, 120], focusX: [60, 92], focusY: [50, 80],
  glass: [0, 100], blur: [0, 40], grain: [0, 100], caustics: [0, 100], scanlines: [0, 100]
}

function clampNum(v, lo, hi, d) {
  const n = Number(v)
  if (!Number.isFinite(n)) return d
  return Math.min(hi, Math.max(lo, n))
}

function normalizeSkin(input) {
  const out = { ...DEFAULT_SKIN }
  const src = input && typeof input === 'object' ? input : {}
  for (const key of Object.keys(DEFAULT_SKIN)) {
    const v = src[key]
    if (v === undefined || v === null) continue
    if (SKIN_BOOL_KEYS.includes(key)) out[key] = v === true || v === 'true' || v === 1 || v === '1'
    else if (SKIN_ENUMS[key]) out[key] = SKIN_ENUMS[key].includes(v) ? v : DEFAULT_SKIN[key]
    else if (SKIN_RANGES[key]) out[key] = Math.round(clampNum(v, SKIN_RANGES[key][0], SKIN_RANGES[key][1], DEFAULT_SKIN[key]))
  }
  return out
}

function normalizeConfig(input) {
  const out = { ...DEFAULTS, skin: { ...DEFAULT_SKIN } }
  const src = input && typeof input === 'object' ? input : {}
  for (const key of Object.keys(DEFAULTS)) {
    if (key === 'skin') continue
    const v = src[key]
    if (v === undefined || v === null) continue
    if (BOOL_KEYS.includes(key)) out[key] = v === true || v === 'true' || v === 1 || v === '1'
    else if (ENUMS[key]) out[key] = ENUMS[key].includes(v) ? v : DEFAULTS[key]
    else if (key === 'speed') { const n = Math.round(Number(v)); out[key] = Number.isFinite(n) ? Math.min(140, Math.max(60, n)) : 100 }
    else if (key === 'volume') { const n = Math.round(Number(v)); out[key] = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 70 }
  }
  out.skin = normalizeSkin(src.skin)
  return out
}

function readConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8')
    return normalizeConfig(JSON.parse(raw))
  } catch (err) {
    return { ...DEFAULTS }
  }
}

function writeConfig(next) {
  const cfg = normalizeConfig(next)
  const body = JSON.stringify(cfg, null, 2)
  let tmp = ''
  try {
    fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true })
    tmp = CONFIG_FILE + '.tmp-' + process.pid + '-' + Date.now()
    fs.writeFileSync(tmp, body, 'utf8')
    try {
      if (fs.existsSync(CONFIG_FILE)) fs.copyFileSync(CONFIG_FILE, CONFIG_FILE + '.bak')
    } catch (err) { /* bak 失败不阻断主写 */ }
    try {
      fs.renameSync(tmp, CONFIG_FILE)
    } catch (err) {
      // Windows 上目标被占用时 rename 可能失败，退回覆盖写；保留 tmp 清理
      fs.writeFileSync(CONFIG_FILE, body, 'utf8')
      try { fs.unlinkSync(tmp) } catch (e) { /* noop */ }
    }
  } catch (err) {
    try { if (tmp) fs.unlinkSync(tmp) } catch (e) { /* noop */ }
    // P5：写失败必须回执给前端（原来静默吞掉，设置页看不到失败）
    const e = new Error('配置写入失败：' + String((err && err.message) || err))
    e.status = 500
    e.code = (err && err.code) || 'EWRITE'
    throw e
  }
  return cfg
}

function readFacts() {
  return {
    platform: process.platform,
    arch: process.arch,
    profile: process.env.DSH_PROFILE || '',
    node: process.versions.node,
    pluginVersion: PLUGIN_VERSION,
    configFile: CONFIG_FILE,
    logFile: path.join(DSH_HOME, 'dsh-startup-abyss.log')
  }
}

const PLUGIN_VERSION = (() => {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, 'package.json'), 'utf8'))
    return String(pkg.version || '').trim() || '0.0.0'
  } catch (err) {
    return '0.0.0'
  }
})()

function readText(rel) {
  try {
    return fs.readFileSync(path.join(SPLASH_ROOT, rel), 'utf8')
  } catch (err) {
    return ''
  }
}

function appendLog(line) {
  try {
    fs.appendFileSync(path.join(DSH_HOME, 'dsh-startup-abyss.log'),
      new Date().toISOString() + '\t' + line + '\n')
  } catch (err) { /* noop */ }
}

function readLib(rel) {
  try {
    return fs.readFileSync(path.join(PACKAGE_ROOT, 'lib', rel), 'utf8')
  } catch (err) {
    return ''
  }
}

function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim())
  if (!m) return null
  let start
  let end
  if (m[1] === '' && m[2] === '') return { invalid: true }
  if (m[1] === '') {
    const suffix = parseInt(m[2], 10)
    if (!Number.isFinite(suffix) || suffix <= 0) return { invalid: true }
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = parseInt(m[1], 10)
    end = m[2] === '' ? size - 1 : parseInt(m[2], 10)
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) {
    return { invalid: true }
  }
  return { start, end: Math.min(end, size - 1) }
}

const name = NS
const inject = ['webServer', 'connection']

function resolveWebServer(ctx) {
  try {
    if (typeof ctx.get === 'function') {
      const viaGet = ctx.get('webServer')
      if (viaGet) return viaGet
    }
  } catch (err) { /* noop */ }
  return ctx.webServer
}

function apply(ctx) {
  appendLog('host mount v' + PLUGIN_VERSION)
  const disposers = []
  const warned = new Set()
  const webServer = resolveWebServer(ctx)

  const warnOnce = (key, message) => {
    if (warned.has(key)) return
    warned.add(key)
    try { ctx.logger?.warn?.(`[${NS}] ${message}`) } catch (err) { /* noop */ }
  }

  if (!webServer || typeof webServer.register !== 'function' || typeof webServer.tapIndex !== 'function') {
    warnOnce('no-webserver', '当前 profile 没有 webServer，启动层跳过注入。')
    return
  }

  const sendJson = (res, code, payload) => {
    const body = Buffer.from(JSON.stringify(payload), 'utf8')
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': String(body.length)
    })
    res.end(body)
  }

  const sendText = (res, type, text, code = 200) => {
    const body = Buffer.from(text, 'utf8')
    res.writeHead(code, {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'Content-Length': String(body.length)
    })
    res.end(body)
  }

  const sendAssetFrom = (req, res, assetRoot, prefix) => {
    const method = String(req.method || 'GET').toUpperCase()
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' })
      res.end()
      return
    }
    const pathname = String(req.url || '').split('?')[0].split('#')[0]
    if (!pathname.startsWith(prefix)) {
      res.writeHead(404)
      res.end()
      return
    }
    let rel
    try {
      rel = decodeURIComponent(pathname.slice(prefix.length))
    } catch (err) {
      res.writeHead(404)
      res.end()
      return
    }
    if (!rel || rel.includes('..') || rel.includes('\\')) {
      res.writeHead(404)
      res.end()
      return
    }
    const file = path.resolve(assetRoot, rel)
    const type = MIME[path.extname(file).toLowerCase()]
    if (!type || !file.startsWith(assetRoot + path.sep)) {
      res.writeHead(404)
      res.end()
      return
    }
    let size
    try {
      const st = fs.statSync(file)
      if (!st.isFile()) throw new Error('not a file')
      size = st.size
    } catch (err) {
      res.writeHead(404)
      res.end()
      return
    }

    const range = req.headers?.range ? parseRange(req.headers.range, size) : null
    if (range && range.invalid) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}`, 'Content-Length': '0' })
      res.end()
      return
    }

    const headers = {
      'Content-Type': type,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'public, max-age=86400'
    }
    const start = range ? range.start : 0
    const end = range ? range.end : size - 1
    headers['Content-Length'] = String(end - start + 1)
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`
    res.writeHead(range ? 206 : 200, headers)
    if (method === 'HEAD') {
      res.end()
      return
    }
    const stream = fs.createReadStream(file, { start, end })
    stream.on('error', () => { try { res.destroy() } catch (err) { /* noop */ } })
    stream.pipe(res)
  }

  const sendAsset = (req, res) => sendAssetFrom(req, res, path.join(SPLASH_ROOT, 'assets'), ASSET_PREFIX)
  const sendUiAsset = (req, res) => sendAssetFrom(req, res, UI_ASSET_ROOT, UI_ASSET_PREFIX)

  const register = (route) => {
    try {
      return webServer.register(route)
    } catch (err) {
      warnOnce('register-' + route.path, `路由注册失败：${route.path}`)
      return () => {}
    }
  }

  disposers.push(register({
    kind: 'exact',
    path: ROUTE_BASE + '/splash.js',
    handler: (req, res) => {
      const text = readLib('splash.js')
      sendText(res, MIME['.js'], text)
    }
  }))

  disposers.push(register({
    kind: 'exact',
    path: ROUTE_BASE + '/splash.css',
    handler: (req, res) => {
      sendText(res, MIME['.css'], readLib('splash.css'))
    }
  }))

  disposers.push(register({
    kind: 'exact',
    path: ROUTE_BASE + '/skin.js',
    handler: (req, res) => {
      sendText(res, MIME['.js'], readLib('skin.js'))
    }
  }))

  disposers.push(register({
    kind: 'exact',
    path: ROUTE_BASE + '/skin.css',
    handler: (req, res) => {
      sendText(res, MIME['.css'], readLib('skin.css'))
    }
  }))

  disposers.push(register({
    kind: 'exact',
    path: ROUTE_BASE + '/config',
    handler: (req, res) => {
      const method = String(req.method || 'GET').toUpperCase()
      if (method === 'GET') {
        sendJson(res, 200, {
          ok: true, config: readConfig(), defaults: DEFAULTS,
          version: PLUGIN_VERSION, file: CONFIG_FILE, facts: readFacts()
        })
        return
      }
      if (method !== 'POST') { res.writeHead(405, { Allow: 'GET, POST' }); res.end(); return }
      let raw = ''
      req.on('data', (c) => { raw += c; if (raw.length > 65536) req.destroy() })
      req.on('end', () => {
        let body
        try {
          body = raw ? JSON.parse(raw) : {}
        } catch (err) {
          sendJson(res, 400, { ok: false, error: '请求体不是合法 JSON：' + String((err && err.message) || err) })
          return
        }
        try {
          const cur = readConfig()
          let cfg
          if (body && body.action === 'reset') {
            cfg = writeConfig({ ...DEFAULTS, skin: { ...DEFAULT_SKIN } })
          } else {
            const patch = Object.assign({}, body && body.patch ? body.patch : {})
            if (patch.skin && typeof patch.skin === 'object') {
              patch.skin = Object.assign({}, cur.skin, patch.skin)
            }
            cfg = writeConfig(Object.assign({}, cur, patch))
          }
          appendLog('config saved ' + JSON.stringify(cfg.skin || {}))
          sendJson(res, 200, { ok: true, config: cfg, defaults: DEFAULTS, facts: readFacts() })
        } catch (err) {
          const status = Number(err && err.status) || 500
          appendLog('config write failed ' + ((err && err.message) || err))
          sendJson(res, status, { ok: false, error: String((err && err.message) || err) })
        }
      })
    }
  }))

  disposers.push(register({
    kind: 'exact',
    path: ROUTE_BASE + '/client.js',
    handler: (req, res) => { sendText(res, MIME['.js'], readLib('client.js')) }
  }))

  disposers.push(register({
    kind: 'exact',
    path: ROUTE_BASE + '/index.html',
    handler: (req, res) => {
      let html = readText('index.html')
      if (!html) {
        sendText(res, 'text/plain; charset=utf-8', 'splash page missing', 404)
        return
      }
      html = html.replace(/__ABYSS_VERSION__/g, PLUGIN_VERSION)
      sendText(res, MIME['.html'], html)
    }
  }))

  disposers.push(register({
    kind: 'prefix',
    path: ROUTE_BASE + '/assets',
    handler: sendAsset
  }))

  disposers.push(register({
    kind: 'prefix',
    path: ROUTE_BASE + '/ui-assets',
    handler: sendUiAsset
  }))

  /* 诊断：把启动层的关键节点写进 ~/.dsh/dsh-startup-abyss.log，便于排查"没出现" */
  disposers.push(register({
    kind: 'exact',
    path: ROUTE_BASE + '/diag',
    handler: (req, res) => {
      try {
        const u = new URL('http://x' + String(req.url || '/'))
        const msg = (u.searchParams.get('m') || '').slice(0, 300)
        const line = new Date().toISOString() + '\t' + msg + '\n'
        fs.appendFileSync(path.join(DSH_HOME, 'dsh-startup-abyss.log'), line)
      } catch (err) { /* noop */ }
      res.writeHead(204, { 'Cache-Control': 'no-store' })
      res.end()
    }
  }))

  disposers.push(webServer.tapIndex((html) => {
    if (typeof html !== 'string' || html.includes('data-abyss-bootstrap')) return html
    const css = (readLib('skin.css') + '\n' + readLib('splash.css')).replace(/<\/style/gi, '<\\/style')
    const js = (readLib('skin.js') + ';\n' + readLib('splash.js') + ';\n').replace(/<\/script/gi, '<\\/script')
    if (!js.trim()) return html
    const cfg = JSON.stringify(readConfig()).replace(/</g, '\\u003c')
    const head = '<style id="dsh-abyss-bootstrap-style">' + css + '</style>'
    const body =
      '<div id="dsh-abyss-root" class="dsh-abyss-root" aria-hidden="true" data-abyss-bootstrap="1"></div>' +
      '<script>window.__DSH_ABYSS_VERSION__=' + JSON.stringify(PLUGIN_VERSION) + ';' +
      'window.__DSH_ABYSS_CFG__=' + cfg + ';' + js + '</script>'
    let out = html
    if (/<\/head>/i.test(out)) out = out.replace(/<\/head>/i, head + '</head>')
    else out = head + out
    if (/<body[^>]*>/i.test(out)) out = out.replace(/<body[^>]*>/i, (tag) => tag + body)
    else out = out + body
    appendLog('tapIndex injected skin+splash')
    return out
  }))

  /* 桌面宿主的 index.html 由 boot payload 组装，tapIndex 不执行；
     必须监听 webserver/index-inject 推一行 script。 */
  try {
    if (typeof ctx.on === 'function') {
      ctx.on('webserver/index-inject', (table) => {
        try {
          if (!table || typeof table.push !== 'function') return
          const css = (readLib('skin.css') + '\n' + readLib('splash.css')).replace(/<\/style/gi, '<\\/style')
          const js = (readLib('skin.js') + ';\n' + readLib('splash.js') + ';\n').replace(/<\/script/gi, '<\\/script')
          if (!js.trim()) return
          const cfg = JSON.stringify(readConfig()).replace(/</g, '\\u003c')
          const head =
            'window.__DSH_ABYSS_VERSION__=' + JSON.stringify(PLUGIN_VERSION) + ';' +
            'window.__DSH_ABYSS_CFG__=' + cfg + ';' +
            '(function(){try{var s=document.createElement("style");s.id="dsh-abyss-style";' +
            's.textContent=' + JSON.stringify(css) + ';' +
            '(document.head||document.documentElement).appendChild(s);}catch(e){}})();'
          table.push({ kind: 'script', placement: 'body', text: head + js })
          appendLog('index-inject row pushed (skin+splash)')
        } catch (err) {
          appendLog('index-inject push failed ' + ((err && err.message) || err))
        }
      })
      appendLog('index-inject listener registered')
    }
  } catch (err) {
    appendLog('index-inject hook failed ' + ((err && err.message) || err))
  }

  const disposeAll = () => {
    for (const dispose of disposers) {
      try { if (typeof dispose === 'function') dispose() } catch (err) { /* noop */ }
    }
  }
  if (typeof ctx.effect === 'function') ctx.effect(() => disposeAll)
}

export { apply, inject, name }


