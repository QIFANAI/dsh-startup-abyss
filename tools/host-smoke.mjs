#!/usr/bin/env node
/* =============================================================================
 * 深海回响 ABYSS 0.8.1 — Host 挂载烟测（跨平台，纯 Node，无依赖）
 *
 * 用假的 ctx / webServer 加载「已安装副本」的 lib/index.js，断言：
 *   - 10 条路由全部注册（含 /dsh-abyss/config、/index.html、/assets、/ui-assets）
 *   - tapIndex 注入启动层（data-abyss-bootstrap + 版本号）
 *   - webserver/index-inject 监听器能 push 一行（桌面宿主真正走这条）
 *   - /dsh-abyss/config 返回 ok + version
 *   - /dsh-abyss/index.html 读得到、版本占位符已替换
 *   - 11 个素材文件存在且非空（hero 1080p60 / edge / ambience / bg / poster / 字体 / 品牌）
 *
 * 用法： node tools/host-smoke.mjs "<已安装的 dsh-startup-abyss 目录>"
 * 退出码：0 全通过；1 有失败；2 参数/环境问题
 * ========================================================================== */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const dir = path.resolve(process.argv[2] || '.')
const EXPECT_VERSION = '0.8.1'
const checks = []
const add = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail: String(detail) })
}

if (!fs.existsSync(path.join(dir, 'package.json'))) {
  console.error('FAIL  目录里没有 package.json：' + dir)
  process.exit(2)
}

// 隔离 host 侧日志/配置副作用：插件在 import 时读取 DSH_HOME
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'abyss-smoke-'))
process.env.DSH_HOME = sandbox

let pkg
try {
  pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
} catch (err) {
  console.error('FAIL  package.json 无法解析：' + String(err && err.message || err))
  process.exit(2)
}
add('package 名', pkg.name === 'dsh-startup-abyss', pkg.name)
add('版本 0.8.1', String(pkg.version) === EXPECT_VERSION, pkg.version)

const assets = [
  'lib/splash/assets/media/hero.mp4',
  'lib/splash/assets/media/hero_edge.mp4',
  'lib/splash/assets/media/ambience.m4a',
  'lib/splash/assets/fonts/montserrat-light.woff2',
  'lib/splash/assets/fonts/montserrat-medium.woff2',
  'lib/splash/assets/fonts/montserrat-regular.woff2',
  'lib/splash/assets/brand.svg',
  'lib/assets/bg-1080.mp4',
  'lib/assets/bg-ambient.mp4',
  'lib/assets/bg-poster.jpg',
  'lib/assets/bg-poster-blur.jpg'
]
let assetOk = 0
for (const rel of assets) {
  const full = path.join(dir, rel)
  try {
    const st = fs.statSync(full)
    if (st.isFile() && st.size > 0) assetOk++
    else add('素材 ' + rel, false, 'size=' + st.size)
  } catch {
    add('素材 ' + rel, false, 'missing')
  }
}
add('11 个素材非空', assetOk === assets.length, assetOk + '/' + assets.length)

// MP4/M4A 容器头（offset 4 = 'ftyp'）
for (const rel of ['lib/splash/assets/media/hero.mp4', 'lib/splash/assets/media/hero_edge.mp4', 'lib/splash/assets/media/ambience.m4a', 'lib/assets/bg-1080.mp4', 'lib/assets/bg-ambient.mp4']) {
  try {
    const fd = fs.openSync(path.join(dir, rel), 'r')
    const buf = Buffer.alloc(12)
    fs.readSync(fd, buf, 0, 12, 0)
    fs.closeSync(fd)
    add('容器头 ' + path.basename(rel), buf.toString('ascii', 4, 8) === 'ftyp', buf.toString('ascii', 4, 8))
  } catch (err) {
    add('容器头 ' + path.basename(rel), false, String(err && err.message || err))
  }
}

let mod
try {
  mod = await import(pathToFileURL(path.join(dir, 'lib', 'index.js')).href)
} catch (err) {
  add('import lib/index.js', false, String(err && err.stack || err))
}
if (!mod || typeof mod.apply !== 'function') {
  add('导出 apply', false, typeof (mod && mod.apply))
} else {
  add('导出 apply', true, 'function')
  add('inject 含 webServer', Array.isArray(mod.inject) && mod.inject.includes('webServer'), JSON.stringify(mod.inject))
}

let routes = []
const listeners = Object.create(null)
let tap = null
const webServer = {
  register(route) {
    routes.push(route)
    return () => {}
  },
  tapIndex(fn) {
    tap = fn
    return () => {}
  }
}
const ctx = {
  get(name) { return name === 'webServer' ? webServer : undefined },
  webServer,
  logger: { warn() {} },
  on(name, fn) { (listeners[name] = listeners[name] || []).push(fn) },
  effect() {}
}

try {
  mod.apply(ctx)
  add('apply 不抛错', true)
} catch (err) {
  add('apply 不抛错', false, String(err && err.message || err))
}

const paths = routes.map((r) => String(r.path) + '[' + String(r.kind) + ']')
const expected = [
  '/dsh-abyss/splash.js[exact]',
  '/dsh-abyss/splash.css[exact]',
  '/dsh-abyss/skin.js[exact]',
  '/dsh-abyss/skin.css[exact]',
  '/dsh-abyss/config[exact]',
  '/dsh-abyss/client.js[exact]',
  '/dsh-abyss/index.html[exact]',
  '/dsh-abyss/assets[prefix]',
  '/dsh-abyss/ui-assets[prefix]',
  '/dsh-abyss/diag[exact]'
]
const missing = expected.filter((x) => !paths.includes(x))
add('10 条路由', missing.length === 0 && routes.length === 10, routes.length + ' 条' + (missing.length ? '，缺 ' + missing.join(',') : ''))

const tapped = typeof tap === 'function' ? tap('<!doctype html><html><head></head><body></body></html>') : ''
add('tapIndex 注入启动层', tapped.includes('data-abyss-bootstrap') && tapped.includes('__DSH_ABYSS_VERSION__'), tapped.length + ' B')
add('tapIndex 版本', tapped.includes('"0.8.1"'), '')

const injectFns = listeners['webserver/index-inject'] || []
const table = []
try {
  if (injectFns.length) injectFns[0](table)
  add('index-inject 监听器', injectFns.length > 0, injectFns.length + ' 个')
  add('index-inject push 一行', table.length === 1 && table[0].kind === 'script' && String(table[0].text).includes('0.8.1'), table.length + ' 行')
} catch (err) {
  add('index-inject push 一行', false, String(err && err.message || err))
}

// /dsh-abyss/config GET
try {
  const route = routes.find((r) => r.path === '/dsh-abyss/config')
  let body = ''
  const res = { writeHead() {}, end(x) { body = x == null ? '' : String(x) } }
  route.handler({ method: 'GET', url: '/dsh-abyss/config', headers: {} }, res)
  const cfg = JSON.parse(body)
  add('config 路由 GET', cfg.ok === true && cfg.version === '0.8.1', 'version=' + cfg.version)
  add('config 默认值完整', cfg.defaults && Object.keys(cfg.defaults).length === 8 && cfg.defaults.skin && Object.keys(cfg.defaults.skin).length === 23, 'top=' + (cfg.defaults ? Object.keys(cfg.defaults).length : 0) + ' skin=' + (cfg.defaults && cfg.defaults.skin ? Object.keys(cfg.defaults.skin).length : 0))
} catch (err) {
  add('config 路由 GET', false, String(err && err.message || err))
}

// /dsh-abyss/index.html
try {
  const route = routes.find((r) => r.path === '/dsh-abyss/index.html')
  let html = ''
  route.handler({ method: 'GET', url: '/dsh-abyss/index.html', headers: {} }, { writeHead() {}, end(x) { html = x == null ? '' : String(x) } })
  add('启动页 HTML', html.length > 30000 && html.includes('id="hero"') && html.includes('id="edge"'), html.length + ' B')
  add('启动页媒体引用', html.includes('hero.mp4') && html.includes('hero_edge.mp4') && html.includes('ambience.m4a'), '')
} catch (err) {
  add('启动页 HTML', false, String(err && err.message || err))
}

const failed = checks.filter((c) => !c.ok)
for (const c of checks) {
  const mark = c.ok ? 'PASS' : 'FAIL'
  console.log(mark.padEnd(5) + c.name + (c.detail ? '  ' + c.detail : ''))
}
console.log('')
console.log(JSON.stringify({ dir, checks: checks.length, failed: failed.length, version: pkg.version }, null, 2))

try { fs.rmSync(sandbox, { recursive: true, force: true }) } catch {}
process.exit(failed.length ? 1 : 0)
