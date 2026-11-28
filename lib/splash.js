/* dsh-startup-abyss — 浏览器侧启动层
 * 1) 按配置决定是否播放（enabled / 每次启动 / 每天一次 / 每次刷新）
 * 2) 全屏 iframe 加载启动动画，参数（速度/声音/音量/跳过/减弱动态）走 query
 * 3) 动画结束（或跳过/超时）后淡出，把界面交还宿主
 * 协议：iframe → 宿主 { type:'dsh-abyss:done', reason }
 *       宿主 → iframe { type:'dsh-abyss:skip' }
 */
(function () {
  'use strict'
  if (window.__DSH_ABYSS_BOOTED__) return
  window.__DSH_ABYSS_BOOTED__ = true

  var ROOT_ID = 'dsh-abyss-root'
  var BASE = '/dsh-abyss/index.html'
  var MAX_MS = 26000
  var FADE_MS = 620
  var SEEN_SESSION = 'dsh-abyss:seen:session'
  var SEEN_DAY = 'dsh-abyss:seen:day'

  var CFG = Object.assign({
    enabled: true, mode: 'session', speed: 100,
    sound: true, volume: 70, allowSkip: true, reduceMotion: false
  }, window.__DSH_ABYSS_CFG__ || {})

  function beacon(msg) {
    try {
      var img = new Image()
      img.src = '/dsh-abyss/diag?m=' + encodeURIComponent(msg) + '&_=' + Date.now()
    } catch (err) { /* noop */ }
  }

  function today() {
    var d = new Date()
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()
  }

  function shouldPlay() {
    if (!CFG.enabled) return false
    try {
      if (CFG.mode === 'daily') {
        if (window.localStorage.getItem(SEEN_DAY) === today()) return false
      } else if (CFG.mode === 'session') {
        if (window.sessionStorage.getItem(SEEN_SESSION) === '1') return false
      }
    } catch (err) { /* noop */ }
    return true
  }

  function markSeen() {
    try {
      if (CFG.mode === 'daily') window.localStorage.setItem(SEEN_DAY, today())
      else if (CFG.mode === 'session') window.sessionStorage.setItem(SEEN_SESSION, '1')
    } catch (err) { /* noop */ }
  }

  beacon('boot version=' + (window.__DSH_ABYSS_VERSION__ || '?') + ' mode=' + CFG.mode + ' enabled=' + CFG.enabled)

  if (!shouldPlay()) {
    window.__DSH_ABYSS_SPLASH_ACTIVE__ = false
    beacon('skipped by config')
    return
  }
  markSeen()
  window.__DSH_ABYSS_SPLASH_ACTIVE__ = true
  try {
    if (window.__DSH_ABYSS_SKIN__ && typeof window.__DSH_ABYSS_SKIN__.prime === 'function') {
      window.__DSH_ABYSS_SKIN__.prime()
    }
  } catch (err) { /* noop */ }

  var root = document.getElementById(ROOT_ID)
  if (!root) {
    root = document.createElement('div')
    root.id = ROOT_ID
    root.className = 'dsh-abyss-root'
    document.body.appendChild(root)
  }

  var finished = false
  var ready = false
  var frame = document.createElement('iframe')
  frame.className = 'dsh-abyss-frame'
  frame.setAttribute('title', 'DeepSeek Harness 启动动画')
  frame.setAttribute('scrolling', 'no')
  frame.setAttribute('allow', 'autoplay; fullscreen')
  frame.src = BASE + '?embed=1' +
    '&speed=' + encodeURIComponent(CFG.speed) +
    '&sound=' + (CFG.sound ? '1' : '0') +
    '&vol=' + encodeURIComponent(CFG.volume) +
    '&skip=' + (CFG.allowSkip ? '1' : '0') +
    '&calm=' + (CFG.reduceMotion ? '1' : '0')
  root.appendChild(frame)

  frame.addEventListener('load', function () {
    ready = true
    beacon('frame-loaded')
    root.classList.add('dsh-abyss-ready')
    document.documentElement.classList.add('dsh-abyss-booting')
  })
  window.setTimeout(function () {
    if (!ready) { beacon('frame-timeout'); finish('frame-timeout') }
  }, 8000)

  function cleanup() {
    try {
      frame.remove()
      root.remove()
      document.documentElement.classList.remove('dsh-abyss-booting')
    } catch (err) { /* noop */ }
  }

  function finish(reason) {
    if (finished) return
    finished = true
    beacon('finish ' + (reason || ''))
    try {
      if (window.__DSH_ABYSS_SKIN__ && typeof window.__DSH_ABYSS_SKIN__.reveal === 'function') {
        window.__DSH_ABYSS_SKIN__.reveal(reason || 'splash-finish')
      }
    } catch (err) { /* noop */ }
    root.classList.remove('dsh-abyss-ready')
    root.classList.add('dsh-abyss-leaving')
    window.setTimeout(cleanup, FADE_MS)
  }

  var watchdog = window.setTimeout(function () { finish('timeout') }, MAX_MS)

  window.addEventListener('message', function (event) {
    var data = event && event.data
    if (!data || typeof data !== 'object') return
    if (data.type === 'dsh-abyss:done') finish(data.reason || 'done')
    if (data.type === 'dsh-abyss:diag') beacon('page ' + String(data.m || '').slice(0, 200))
  })

  if (CFG.allowSkip) {
    function skip() {
      if (finished) return
      try { frame.contentWindow.postMessage({ type: 'dsh-abyss:skip' }, '*') } catch (err) { /* noop */ }
      window.setTimeout(function () { finish('skip') }, 1400)
    }
    root.addEventListener('pointerdown', skip, { passive: true })
    window.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' || ev.key === ' ') { ev.preventDefault(); skip() }
    })
  }
})()
;
