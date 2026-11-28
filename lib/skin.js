/* ============================================================================
 * dsh-startup-abyss · ABYSS UI SKIN runtime (P1)
 * ----------------------------------------------------------------------------
 * 职责：
 *   1) 挂 html.abyss-skin / data-abyss-* 契约
 *   2) 建 #dsh-abyss-ambient（video / poster / scrim / vignette / caustics / grain / scan）
 *   3) 三种构图：guardian（默认）/ immersive / stage
 *   4) 只按“当前可见会话”写 data-abyss-scene / data-abyss-streaming
 *   5) 交接：prime()（splash 播放前）→ reveal()（splash 结束时）
 *   6) 设置页 API：window.__DSH_ABYSS_SKIN__
 * 约束：不改布局；装饰层 pointer-events:none；不读磁盘；失败不白屏。
 * ========================================================================== */
(function () {
  'use strict'
  if (window.__DSH_ABYSS_SKIN__) return

  var VERSION = window.__DSH_ABYSS_VERSION__ || '0.8.0'
  var API_BASE = '/dsh-abyss'
  var ASSET_BASE = API_BASE + '/ui-assets/'

  var DEFAULTS = {
    enabled: true,
    level: 'glass',          // glass | full | accent | off
    preset: 'abyss',         // abyss | ice | noir
    composition: 'guardian', // guardian | immersive | stage
    background: 'clear',     // clear | ambient | poster | off
    bgOpacity: 70,
    bgBrightness: 74,
    focusX: 84,
    focusY: 68,
    glass: 62,
    blur: 26,
    grain: 24,
    caustics: 30,
    scanlines: 6,
    motion: 'full',          // full | reduced | off
    parallax: true,
    focusDim: true,
    chatFlow: true,
    breath: true,
    rotate: true,
    hudCorners: true,
    lightMode: 'shallow',
    followSystem: false
  }

  var CFG = Object.assign({ skin: {} }, window.__DSH_ABYSS_CFG__ || {})
  var S = normalizeSkin(CFG.skin)
  var root = document.documentElement
  var ambient = null
  var video = null
  var poster = null
  var heroHead = null
  var observer = null
  var interval = null
  var parallaxRaf = null
  var sceneRaf = null
  var parallaxTarget = { x: 0, y: 0 }
  var parallaxNow = { x: 0, y: 0 }
  var lastScene = ''
  var lastStreaming = false
  var lastSending = false
  var lastErrorKey = ''
  var finishedTimer = null
  var errorTimer = null
  var sendTimer = null
  var debugOn = false
  var debugEl = null
  var debugTimer = null
  var debugBase = null
  var debugFrames = 0
  var debugLastFps = 0
  var debugFps = 0
  var debugRaf = null
  var debugLayoutAt = 0
  var debugLayoutValue = null
  var debugSelAt = 0
  var debugSelCache = null
  var forcedScene = ''
  var booted = false
  var mediaMode = ''
  var mediaSource = ''
  var revealed = false
  var primed = false
  var autoTimer = null
  var enterTimer = null
  var mediaTimer = null

  /* ── 小工具 ─────────────────────────────────────────────────────── */
  function n(v, d) {
    var x = Number(v)
    return isFinite(x) ? x : d
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)) }
  function bool(v, d) { return v === undefined || v === null ? d : (v === true || v === 'true' || v === 1 || v === '1') }
  function oneOf(v, list, d) { return list.indexOf(v) >= 0 ? v : d }
  function log(msg) {
    try {
      var img = new Image()
      img.src = API_BASE + '/diag?m=' + encodeURIComponent('skin ' + msg) + '&_=' + Date.now()
    } catch (e) { /* noop */ }
  }

  function normalizeSkin(input) {
    var src = input && typeof input === 'object' ? input : {}
    return {
      enabled: bool(src.enabled, DEFAULTS.enabled),
      level: oneOf(src.level, ['glass', 'full', 'accent', 'off'], DEFAULTS.level),
      preset: oneOf(src.preset, ['abyss', 'ice', 'noir'], DEFAULTS.preset),
      composition: oneOf(src.composition, ['guardian', 'immersive', 'stage'], DEFAULTS.composition),
      background: oneOf(src.background, ['clear', 'ambient', 'poster', 'off'], DEFAULTS.background),
      bgOpacity: clamp(n(src.bgOpacity, DEFAULTS.bgOpacity), 0, 100),
      bgBrightness: clamp(n(src.bgBrightness, DEFAULTS.bgBrightness), 20, 120),
      focusX: clamp(n(src.focusX, DEFAULTS.focusX), 60, 92),
      focusY: clamp(n(src.focusY, DEFAULTS.focusY), 50, 80),
      glass: clamp(n(src.glass, DEFAULTS.glass), 0, 100),
      blur: clamp(n(src.blur, DEFAULTS.blur), 0, 40),
      grain: clamp(n(src.grain, DEFAULTS.grain), 0, 100),
      caustics: clamp(n(src.caustics, DEFAULTS.caustics), 0, 100),
      scanlines: clamp(n(src.scanlines, DEFAULTS.scanlines), 0, 100),
      motion: oneOf(src.motion, ['full', 'reduced', 'off'], DEFAULTS.motion),
      parallax: bool(src.parallax, DEFAULTS.parallax),
      focusDim: bool(src.focusDim, DEFAULTS.focusDim),
      chatFlow: bool(src.chatFlow, DEFAULTS.chatFlow),
      breath: bool(src.breath, DEFAULTS.breath),
      rotate: bool(src.rotate, DEFAULTS.rotate),
      hudCorners: bool(src.hudCorners, DEFAULTS.hudCorners),
      lightMode: oneOf(src.lightMode, ['shallow', 'off'], DEFAULTS.lightMode),
      followSystem: bool(src.followSystem, DEFAULTS.followSystem)
    }
  }

  /* ── URL 覆盖：P1 调试用，P1 之后设置页走 apply() ───────────────── */
  function readUrlOverrides() {
    var p
    try { p = new URLSearchParams(location.search) } catch (e) { return }
    if (p.get('abyss-safe') === '1') S.enabled = false
    if (p.get('abyss-level')) S.level = oneOf(p.get('abyss-level'), ['glass', 'full', 'accent', 'off'], S.level)
    if (p.get('abyss-bg')) S.background = oneOf(p.get('abyss-bg'), ['clear', 'ambient', 'poster', 'off'], S.background)
    if (p.get('abyss-composition')) S.composition = oneOf(p.get('abyss-composition'), ['guardian', 'immersive', 'stage'], S.composition)
    if (p.get('abyss-preset')) S.preset = oneOf(p.get('abyss-preset'), ['abyss', 'ice', 'noir'], S.preset)
    if (p.get('abyss-motion')) S.motion = oneOf(p.get('abyss-motion'), ['full', 'reduced', 'off'], S.motion)
    if (p.get('abyss-focus-x') !== null) S.focusX = clamp(n(p.get('abyss-focus-x'), S.focusX), 60, 92)
    if (p.get('abyss-focus-y') !== null) S.focusY = clamp(n(p.get('abyss-focus-y'), S.focusY), 50, 80)
  }

  /* ── 构图变量 ───────────────────────────────────────────────────── */
  function compositionVars() {
    if (S.composition === 'stage') {
      return { scale: 1, shiftX: '0vw', shiftY: '0vh' }
    }
    if (S.composition === 'immersive') {
      return { scale: 1.04, shiftX: '0vw', shiftY: '5vh' }
    }
    var fx = S.focusX
    var fy = S.focusY
    return {
      scale: 1 + 2 * (fx - 50) / 100,
      shiftX: (fx - 50) + 'vw',
      shiftY: (fy - 50) + 'vh'
    }
  }

  /* ── 视觉变量 / 类 ─────────────────────────────────────────────── */
  function render() {
    if (!document.body) return
    if (!S.enabled) {
      stop()
      return
    }
    root.classList.add('abyss-skin')
    root.setAttribute('data-abyss-level', S.level)
    root.setAttribute('data-abyss-preset', S.preset)
    root.setAttribute('data-abyss-composition', S.composition)
    root.setAttribute('data-abyss-background', S.background)
    root.setAttribute('data-abyss-motion', S.motion)
    root.setAttribute('data-abyss-bg', S.background)

    var v = compositionVars()
    root.style.setProperty('--abyss-bg-scale', String(v.scale))
    root.style.setProperty('--abyss-shift-x', v.shiftX)
    root.style.setProperty('--abyss-shift-y', v.shiftY)
    root.style.setProperty('--abyss-bg-opacity', String(S.bgOpacity / 100))
    root.style.setProperty('--abyss-bg-brightness', String(S.bgBrightness / 100))
    root.style.setProperty('--abyss-noise', String(S.grain / 100 * .10))
    root.style.setProperty('--abyss-scan', String(S.scanlines / 100 * .10))
    root.style.setProperty('--abyss-glass-alpha', String(S.glass / 100))
    var preset = {
      abyss: ['#6FE8FF', '#2E9BFF'],
      ice: ['#DFF6FF', '#B9B9D5'],
      noir: ['#CBD5E1', '#7385BA']
    }[S.preset] || ['#6FE8FF', '#2E9BFF']
    root.style.setProperty('--abyss-cyan', preset[0])
    root.style.setProperty('--abyss-blue', preset[1])

    if (S.level === 'off') {
      stop()
      return
    }
    ensureAmbient()
    ensureHeroHead()
    updateMedia()
    if (S.level === 'accent') {
      if (ambient) ambient.style.display = 'none'
    } else if (ambient) {
      ambient.style.display = ''
    }
  }

  /* ── 背景层 ─────────────────────────────────────────────────────── */
  function ensureHeroHead() {
    if (heroHead || !document.body) return
    heroHead = document.createElement('div')
    heroHead.id = 'abyss-hero-head'
    heroHead.setAttribute('aria-hidden', 'true')
    var left = document.createElement('div')
    left.className = 'ah-left'
    var kicker = document.createElement('div')
    kicker.className = 'ah-kicker'
    kicker.textContent = 'DEEPSEEK HARNESS // ABYSS'
    var title = document.createElement('div')
    title.className = 'ah-title'
    title.textContent = 'DeepSeek Harness'
    var tabs = document.createElement('div')
    tabs.className = 'ah-tabs'
    ;['对话', '轨迹', '变更'].forEach(function (label, i) {
      var s = document.createElement('span')
      if (i === 0) s.className = 'on'
      s.textContent = label
      tabs.appendChild(s)
    })
    left.appendChild(kicker)
    left.appendChild(title)
    left.appendChild(tabs)
    heroHead.appendChild(left)
    document.body.appendChild(heroHead)
  }

  /* 背景视频失败兜底：<source> 失败时 video 的 error 事件不一定触发，
     所以除了 error 事件再加一个 6s 看门狗（本地 dsh-app:// 资源足够）。 */
  function fallbackPoster() {
    if (poster) { poster.hidden = false; poster.style.display = '' }
    if (video) video.style.display = 'none'
  }

  function ensureAmbient() {
    if (ambient || !document.body) return
    ambient = document.createElement('div')
    ambient.id = 'dsh-abyss-ambient'
    ambient.setAttribute('aria-hidden', 'true')

    video = document.createElement('video')
    video.className = 'abyss-bg-video'
    video.muted = true
    video.loop = true
    video.playsInline = true
    video.preload = 'auto'
    video.setAttribute('muted', '')
    video.setAttribute('playsinline', '')
    video.setAttribute('disablepictureinpicture', '')
    video.setAttribute('poster', ASSET_BASE + 'bg-poster.jpg')
    video.setAttribute('aria-hidden', 'true')
    video.addEventListener('error', function () {
      fallbackPoster()
      log('video error')
    })
    video.addEventListener('loadeddata', function () {
      if (!video) return
      video.style.display = ''
      if (poster) poster.hidden = true
    })
    video.addEventListener('playing', function () {
      if (!video) return
      video.style.display = ''
      if (poster) poster.hidden = true
    })

    poster = document.createElement('img')
    poster.className = 'abyss-bg-poster'
    poster.alt = ''
    poster.src = ASSET_BASE + 'bg-poster.jpg'
    poster.hidden = true
    poster.setAttribute('aria-hidden', 'true')

    var scrim = document.createElement('div'); scrim.className = 'abyss-bg-scrim'
    var vignette = document.createElement('div'); vignette.className = 'abyss-bg-vignette'
    var caustics = document.createElement('div'); caustics.className = 'abyss-bg-caustics'
    var grain = document.createElement('div'); grain.className = 'abyss-bg-grain'
    var scan = document.createElement('div'); scan.className = 'abyss-bg-scan'

    ambient.appendChild(video)
    ambient.appendChild(poster)
    ambient.appendChild(scrim)
    ambient.appendChild(vignette)
    ambient.appendChild(caustics)
    ambient.appendChild(grain)
    ambient.appendChild(scan)
    document.body.insertBefore(ambient, document.body.firstChild)
  }

  function sourceFor(mode) {
    if (mode === 'ambient') return ASSET_BASE + 'bg-ambient.mp4'
    return ASSET_BASE + 'bg-1080.mp4'
  }

  function updateMedia() {
    if (!ambient || !video) return
    if (mediaTimer) { clearTimeout(mediaTimer); mediaTimer = null }
    if (S.background === 'off' || S.level === 'accent' || S.level === 'off') {
      video.pause()
      try { if (video.getAttribute('src')) { video.removeAttribute('src'); video.load() } } catch (e) { /* noop */ }
      mediaSource = ''
      return
    }
    if (S.background === 'poster') {
      video.pause()
      video.style.display = 'none'
      if (poster) poster.hidden = false
      return
    }
    video.style.display = ''
    if (poster) poster.hidden = true
    var src = sourceFor(S.background)
    if (mediaSource !== src) {
      mediaSource = src
      video.pause()
      while (video.firstChild) video.removeChild(video.firstChild)
      var source = document.createElement('source')
      source.src = src
      source.type = 'video/mp4'
      video.appendChild(source)
      source.addEventListener('error', function () { fallbackPoster(); log('video source error') })
      try { video.load() } catch (e) { /* noop */ }
      mediaTimer = setTimeout(function () {
        mediaTimer = null
        if (!video || S.background === 'poster' || S.background === 'off') return
        if (video.readyState < 2) { fallbackPoster(); log('video watchdog ready=' + video.readyState) }
      }, 6000)
    }
    if (revealed) {
      var p = video.play()
      if (p && p.catch) p.catch(function () { /* autoplay blocked → poster */ })
    }
  }

  /* ── 交接 ───────────────────────────────────────────────────────── */
  function prime() {
    if (!S.enabled || S.level === 'off' || S.level === 'accent') return
    primed = true
    root.classList.add('abyss-booting')
    if (video) video.pause()
    log('prime')
  }

  function reveal(reason) {
    if (!S.enabled || S.level === 'off') return
    if (revealed) return
    revealed = true
    root.classList.remove('abyss-booting')
    root.classList.add('abyss-revealed')
    root.classList.add('abyss-enter')
    if (enterTimer) clearTimeout(enterTimer)
    enterTimer = setTimeout(function () { root.classList.remove('abyss-enter') }, 1700)
    if (ambient) ambient.style.display = ''
    if (video && S.background !== 'poster' && S.background !== 'off') {
      var p = video.play()
      if (p && p.catch) p.catch(function () { if (poster) poster.hidden = false })
    }
    try { updateScene() } catch (e) { /* noop */ }
    setTimeout(function () { try { updateScene() } catch (e) { /* noop */ } }, 0)
    log('reveal ' + (reason || ''))
  }

  function stop() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null }
    if (enterTimer) { clearTimeout(enterTimer); enterTimer = null }
    if (finishedTimer) { clearTimeout(finishedTimer); finishedTimer = null }
    if (errorTimer) { clearTimeout(errorTimer); errorTimer = null }
    if (sendTimer) { clearTimeout(sendTimer); sendTimer = null }
    if (mediaTimer) { clearTimeout(mediaTimer); mediaTimer = null }
    if (debugTimer) { clearInterval(debugTimer); debugTimer = null }
    stopDebugFps()
    if (debugEl && debugEl.parentNode) debugEl.parentNode.removeChild(debugEl)
    debugEl = null
    debugOn = false
    debugBase = null
    forcedScene = ''
    debugFrames = 0
    debugLastFps = 0
    debugFps = 0
    if (sceneRaf !== null) { cancelAnimationFrame(sceneRaf); sceneRaf = null }
    if (video) { try { video.pause(); video.removeAttribute('src'); video.load() } catch (e) { /* noop */ } }
    if (ambient && ambient.parentNode) ambient.parentNode.removeChild(ambient)
    if (heroHead && heroHead.parentNode) heroHead.parentNode.removeChild(heroHead)
    ambient = null
    video = null
    poster = null
    heroHead = null
    mediaSource = ''
    revealed = false
    primed = false
    root.classList.remove('abyss-skin', 'abyss-booting', 'abyss-revealed', 'abyss-enter')
    root.removeAttribute('data-abyss-level')
    root.removeAttribute('data-abyss-preset')
    root.removeAttribute('data-abyss-composition')
    root.removeAttribute('data-abyss-background')
    root.removeAttribute('data-abyss-motion')
    root.removeAttribute('data-abyss-bg')
    root.removeAttribute('data-abyss-scene')
    root.removeAttribute('data-abyss-streaming')
    root.removeAttribute('data-abyss-sending')
    root.removeAttribute('data-abyss-finished')
    root.removeAttribute('data-abyss-error')
    root.removeAttribute('data-abyss-force')
    root.removeAttribute('data-abyss-debug')
    lastScene = ''
    lastStreaming = false
    lastSending = false
    lastErrorKey = ''
    disconnect()
  }

  function exit() { stop() }

  /* ── 当前可见会话 ───────────────────────────────────────────────── */
  function visibleRoot() {
    var roots = document.querySelectorAll('[data-phase]')
    for (var i = 0; i < roots.length; i++) {
      var el = roots[i]
      var r = el.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) continue
      var cs = getComputedStyle(el)
      if (cs.display === 'none' || cs.visibility === 'hidden') continue
      return el
    }
    return null
  }

  function syncSidebar() {
    try {
      var side = document.querySelector('[class*="sidebarCol" i]')
      if (side) root.style.setProperty('--abyss-sidebar-w', side.getBoundingClientRect().width.toFixed(1) + 'px')
    } catch (e) { /* noop */ }
  }

  function flash(kind) {
    var attr = kind === 'error' ? 'data-abyss-error' : (kind === 'finished' ? 'data-abyss-finished' : (kind === 'sending' ? 'data-abyss-sending' : ''))
    if (!attr) return
    root.setAttribute(attr, '')
    var timer = kind === 'error' ? errorTimer : (kind === 'finished' ? finishedTimer : sendTimer)
    if (timer) clearTimeout(timer)
    timer = setTimeout(function () {
      try { root.removeAttribute(attr) } catch (e) { /* noop */ }
    }, kind === 'error' ? 950 : 820)
    if (kind === 'error') errorTimer = timer
    else if (kind === 'finished') finishedTimer = timer
    else sendTimer = timer
  }

  var DEBUG_SELECTORS = [
    '[data-composer-card]', '[data-composer-input]', '[data-phase]', '[data-chat-flow]',
    '[data-chat-flow-key]', '[data-chat-running]', '[data-message-bubble]',
    '[data-process-activity]', '[data-turn-process]', '[data-presented-file]',
    '[role="dialog"]', '[data-menu-material]'
  ]
  var DEBUG_BOXES = [
    ['sidebar', '[class*="sidebarCol" i]'],
    ['header', 'header[data-window-drag]'],
    ['chat', '[data-conversation-region="chat"]'],
    ['composer', '[data-composer-card]'],
    ['running', '[data-chat-running]'],
    ['dialog', '[role="dialog"]'],
    ['menu', '[role="menu"]']
  ]
  var DEBUG_OPTIONAL = {
    '[data-chat-running]': 1, '[data-presented-file]': 1,
    '[role="dialog"]': 1, '[data-menu-material]': 1
  }

  function selectorReport() {
    var out = []
    for (var i = 0; i < DEBUG_SELECTORS.length; i++) {
      var sel = DEBUG_SELECTORS[i]
      var n = 0
      try { n = document.querySelectorAll(sel).length } catch (e) { n = 0 }
      out.push({ selector: sel, count: n, ok: n > 0, optional: !!DEBUG_OPTIONAL[sel] })
    }
    return out
  }

  function layoutRects() {
    var out = {}
    for (var i = 0; i < DEBUG_BOXES.length; i++) {
      var name = DEBUG_BOXES[i][0]
      var el = null
      try { el = document.querySelector(DEBUG_BOXES[i][1]) } catch (e) { el = null }
      if (el) out[name] = el.getBoundingClientRect().toJSON()
    }
    return out
  }

  function layoutDelta() {
    if (!debugBase) return null
    var now = layoutRects()
    var max = 0
    for (var k in debugBase) {
      if (!now[k]) continue
      var d = Math.max(
        Math.abs(now[k].x - debugBase[k].x),
        Math.abs(now[k].y - debugBase[k].y),
        Math.abs(now[k].width - debugBase[k].width),
        Math.abs(now[k].height - debugBase[k].height)
      )
      if (d > max) max = d
    }
    return +max.toFixed(2)
  }

  function ensureDebug() {
    if (debugEl || !document.body) return
    debugEl = document.createElement('div')
    debugEl.id = 'abyss-debug'
    debugEl.setAttribute('aria-hidden', 'true')
    var panel = document.createElement('div')
    panel.className = 'abyss-dpanel'
    panel.innerHTML = '<div class="abyss-dh">ABYSS DEBUG</div>' +
      '<div class="abyss-dline" data-d="state"></div>' +
      '<div class="abyss-dline" data-d="video"></div>' +
      '<div class="abyss-dline" data-d="selectors"></div>' +
      '<div class="abyss-dline" data-d="layout"></div>' +
      '<div class="abyss-dline" data-d="force"></div>'
    debugEl.appendChild(panel)
    document.body.appendChild(debugEl)
  }

  function updateDebug() {
    if (!debugOn || !debugEl) return
    try {
      var now = performance.now()
      var sel = debugSelCache || selectorReport()
      var d = debugLayoutValue
      var ok = 0
      var req = 0
      var optOk = 0
      var optTotal = 0
      for (var s = 0; s < sel.length; s++) {
        if (sel[s].optional) { optTotal++; if (sel[s].ok) optOk++ }
        else { req++; if (sel[s].ok) ok++ }
      }
      var v = video
      var set = function (key, text) {
        var el = debugEl.querySelector('[data-d="' + key + '"]')
        if (el) el.textContent = text
      }
      set('state', 'SCENE ' + (root.getAttribute('data-abyss-scene') || '-') +
        ' · STREAM ' + (root.hasAttribute('data-abyss-streaming') ? '1' : '0') +
        ' · SEND ' + (root.hasAttribute('data-abyss-sending') ? '1' : '0') +
        ' · ERR ' + (root.hasAttribute('data-abyss-error') ? '1' : '0'))
      set('video', 'FPS ' + debugFps.toFixed(1) + ' · VIDEO ' +
        (v ? 'ready ' + v.readyState + ' · ' + (+v.currentTime.toFixed(1)) + 's/' + (+(v.duration || 0).toFixed(1)) + 's · drop ' +
          (v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().droppedVideoFrames : '?') : 'none'))
      set('selectors', 'SELECTORS ' + ok + '/' + req + ' required · ' + optOk + '/' + optTotal + ' optional' + (ok < req ? ' · ' + sel.filter(function (x) { return !x.ok && !x.optional }).map(function (x) { return x.selector }).join(', ') : ''))
      set('layout', 'LAYOUT Δ ' + (d === null ? 'baseline' : d + 'px'))
      set('force', 'FORCE ' + (forcedScene || 'off') + ' · COMP ' + (root.getAttribute('data-abyss-composition') || '-') + ' · MOTION ' + (root.getAttribute('data-abyss-motion') || '-'))
    } catch (e) { /* noop */ }
  }

  function sampleFps(ms) {
    stopDebugFps()
    var frames = 0
    var t0 = 0
    debugFps = 0
    function step(now) {
      if (!t0) t0 = now
      frames++
      if (now - t0 < (ms || 1000)) {
        debugRaf = requestAnimationFrame(step)
      } else {
        var span = now - t0
        debugFps = span > 0 ? Math.round((frames - 1) * 1000 / span * 10) / 10 : 0
        debugRaf = null
        updateDebug()
      }
    }
    debugRaf = requestAnimationFrame(step)
  }

  function stopDebugFps() {
    if (debugRaf !== null) { cancelAnimationFrame(debugRaf); debugRaf = null }
  }

  function setDebug(on) {
    debugOn = !!on
    if (debugOn) {
      root.setAttribute('data-abyss-debug', '')
      debugBase = layoutRects()
      debugSelCache = selectorReport()
      debugLayoutValue = layoutDelta()
      debugLayoutAt = performance.now()
      sampleFps(1000)
    } else {
      root.removeAttribute('data-abyss-debug')
      stopDebugFps()
      if (debugTimer) { clearInterval(debugTimer); debugTimer = null }
      debugEl = null
      debugBase = null
      debugSelCache = null
      debugLayoutValue = null
    }
    return debugOn
  }

  function forceScene(name) {
    forcedScene = name || ''
    if (forcedScene) root.setAttribute('data-abyss-force', forcedScene)
    else root.removeAttribute('data-abyss-force')
    updateScene()
    updateDebug()
    return forcedScene || null
  }

  function setVideo(opts) {
    if (!video) return null
    opts = opts || {}
    try {
      if (typeof opts.paused === 'boolean') {
        if (opts.paused) video.pause()
        else { var p = video.play(); if (p && p.catch) p.catch(function () { /* noop */ }) }
      }
      if (opts.time !== undefined) video.currentTime = Math.max(0, Number(opts.time) || 0)
      if (opts.rate) video.playbackRate = Math.max(.25, Math.min(2, Number(opts.rate)))
      if (opts.loop !== undefined) video.loop = !!opts.loop
    } catch (e) { /* noop */ }
    return { paused: video.paused, currentTime: +video.currentTime.toFixed(2), rate: video.playbackRate, loop: video.loop }
  }

  function abToggle(ms) {
    var wait = Math.max(200, Number(ms) || 1200)
    var snap = Object.assign({}, S)
    var wasRevealed = revealed
    var wasDebug = debugOn
    var wasForce = forcedScene
    stop()
    setTimeout(function () {
      S = snap
      CFG.skin = S
      render()
      if (!observer) start()
      if (wasRevealed) reveal('ab')
      if (wasForce) forceScene(wasForce)
      if (wasDebug) setDebug(true)
      updateDebug()
    }, wait)
    return wait
  }

  function updateScene() {
    if (!S.enabled) return
    syncSidebar()
    var force = forcedScene || root.getAttribute('data-abyss-force') || ''
    var vr = visibleRoot()
    var scene = 'chat'
    var streaming = false
    if (vr) {
      var phase = vr.getAttribute('data-phase') || 'active'
      scene = phase === 'hero' ? 'hero' : 'chat'
      streaming = vr.querySelector('[data-chat-running]') !== null
    }
    if (force === 'hero' || force === 'chat') scene = force
    if (force === 'streaming') streaming = true
    if (scene !== lastScene) {
      lastScene = scene
      root.setAttribute('data-abyss-scene', scene)
    }
    if (streaming !== lastStreaming) {
      if (lastStreaming && !streaming) flash('finished')
      lastStreaming = streaming
      if (streaming) root.setAttribute('data-abyss-streaming', '')
      else root.removeAttribute('data-abyss-streaming')
    }
    var sending = document.querySelector('[data-composer-card] [data-sending]') !== null || force === 'sending'
    if (sending !== lastSending) {
      lastSending = sending
      if (sending) root.setAttribute('data-abyss-sending', '')
      else root.removeAttribute('data-abyss-sending')
    }
    var err = vr ? vr.querySelector('[data-chat-flow-kind="turn-error"]') : null
    var errKey = err ? (err.getAttribute('data-chat-flow-key') || 'turn-error') : ''
    if (errKey && errKey !== lastErrorKey) {
      if (!lastErrorKey) lastErrorKey = errKey
      else if (Date.now() >= animateAfter) {
        lastErrorKey = errKey
        flash('error')
      }
    }
    var header = document.querySelector('header[data-window-drag]')
    if (header && !header.getAttribute('data-abyss-model')) {
      var model = (CFG.facts && CFG.facts.model) || 'deepseek-flash'
      header.setAttribute('data-abyss-model', 'MODEL // ' + String(model).toUpperCase())
    }
    if (debugOn) updateDebug()
  }

  function scheduleScene() {
    if (!document.body || sceneRaf !== null) return
    sceneRaf = requestAnimationFrame(function () {
      sceneRaf = null
      try { updateScene() } catch (e) { /* noop */ }
    })
  }

  /* ── 观察 / 生命周期 ───────────────────────────────────────────── */
  function disconnect() {
    if (observer) { try { observer.disconnect() } catch (e) { /* noop */ } observer = null }
    if (interval) { clearInterval(interval); interval = null }
  }

  var enteredRows = new WeakSet()
  var animateAfter = Date.now() + 2200

  function markEntered(mutations) {
    if (S.motion !== 'full' || Date.now() < animateAfter) return
    try {
      if (!document.querySelector('[data-chat-following-tail]')) return
      var rows = []
      for (var m = 0; m < mutations.length; m++) {
        var added = mutations[m].addedNodes
        for (var i = 0; i < added.length; i++) {
          var node = added[i]
          if (!node || node.nodeType !== 1) continue
          if (node.matches && node.matches('[data-chat-flow-key]')) rows.push(node)
          if (node.querySelectorAll) {
            var found = node.querySelectorAll('[data-chat-flow-key]')
            for (var j = 0; j < found.length; j++) rows.push(found[j])
          }
        }
      }
      for (var k = 0; k < rows.length && k < 4; k++) {
        var row = rows[k]
        if (enteredRows.has(row)) continue
        enteredRows.add(row)
        var r = row.getBoundingClientRect()
        if (r.bottom < 0 || r.top > innerHeight) continue
        row.setAttribute('data-abyss-enter', '')
        ;(function (el) {
          setTimeout(function () { try { el.removeAttribute('data-abyss-enter') } catch (e) { /* noop */ } }, 460)
        })(row)
      }
    } catch (e) { /* noop */ }
  }

  function start() {
    if (!document.body) return
    updateScene()
    try {
      observer = new MutationObserver(function (mutations) {
        markEntered(mutations)
        scheduleScene()
      })
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-phase', 'data-chat-running', 'data-content-phase', 'data-conversation-region']
      })
    } catch (e) { /* noop */ }
    interval = setInterval(function () { try { updateScene() } catch (e) { /* noop */ } }, 900)
  }

  function bindParallax() {
    if (window.__DSH_ABYSS_PARALLAX_BOUND__) return
    window.__DSH_ABYSS_PARALLAX_BOUND__ = true
    window.addEventListener('pointermove', function (e) {
      if (!S.enabled || !S.parallax || S.motion !== 'full') return
      if (!window.matchMedia || !window.matchMedia('(pointer:fine)').matches) return
      parallaxTarget.x = (e.clientX / Math.max(1, innerWidth) - .5) * 10
      parallaxTarget.y = (e.clientY / Math.max(1, innerHeight) - .5) * 6
      if (parallaxRaf === null) stepParallax()
    }, { passive: true })
    window.addEventListener('pointerleave', function () {
      parallaxTarget.x = 0
      parallaxTarget.y = 0
      if (parallaxRaf === null) stepParallax()
    }, { passive: true })
  }

  function stepParallax() {
    parallaxNow.x += (parallaxTarget.x - parallaxNow.x) * .14
    parallaxNow.y += (parallaxTarget.y - parallaxNow.y) * .14
    root.style.setProperty('--abyss-px', parallaxNow.x.toFixed(2) + 'px')
    root.style.setProperty('--abyss-py', parallaxNow.y.toFixed(2) + 'px')
    if (Math.abs(parallaxNow.x - parallaxTarget.x) > .05 || Math.abs(parallaxNow.y - parallaxTarget.y) > .05) {
      parallaxRaf = requestAnimationFrame(stepParallax)
    } else {
      parallaxRaf = null
    }
  }

  function bindVisibility() {
    if (window.__DSH_ABYSS_VIS_BOUND__) return
    window.__DSH_ABYSS_VIS_BOUND__ = true
    document.addEventListener('visibilitychange', function () {
      if (!video || !revealed || S.background === 'poster' || S.background === 'off') return
      if (document.hidden) video.pause()
      else { var p = video.play(); if (p && p.catch) p.catch(function () { /* noop */ }) }
    })
  }

  /* ── 设置页 API ─────────────────────────────────────────────────── */
  function apply(next) {
    var merged = normalizeSkin(Object.assign({}, S, next || {}))
    S = merged
    CFG.skin = S
    if (!S.enabled) { stop(); return S }
    render()
    if (!observer) start()
    try { updateScene() } catch (e) { /* noop */ }
    if (revealed) {
      root.classList.add('abyss-revealed')
      if (video && S.background !== 'poster' && S.background !== 'off') {
        var p = video.play()
        if (p && p.catch) p.catch(function () { /* noop */ })
      }
    }
    return S
  }

  function diagnostics() {
    var v = video
    return {
      version: VERSION,
      enabled: S.enabled,
      skin: S,
      state: {
        booted: booted,
        primed: primed,
        revealed: revealed,
        scene: root.getAttribute('data-abyss-scene'),
        streaming: root.hasAttribute('data-abyss-streaming'),
        sending: root.hasAttribute('data-abyss-sending'),
        error: root.hasAttribute('data-abyss-error'),
        finished: root.hasAttribute('data-abyss-finished'),
        composition: root.getAttribute('data-abyss-composition'),
        motion: root.getAttribute('data-abyss-motion'),
        force: forcedScene || root.getAttribute('data-abyss-force') || null,
        debug: debugOn,
        fps: debugFps,
        layoutDelta: layoutDelta()
      },
      selectors: selectorReport(),
      ambient: ambient ? {
        id: ambient.id,
        children: ambient.children.length,
        display: getComputedStyle(ambient).display,
        opacity: getComputedStyle(ambient).opacity,
        rect: ambient.getBoundingClientRect().toJSON()
      } : null,
      video: v ? {
        readyState: v.readyState,
        paused: v.paused,
        currentTime: +v.currentTime.toFixed(2),
        duration: +(v.duration || 0).toFixed(2),
        src: v.currentSrc,
        dropped: v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().droppedVideoFrames : null
      } : null,
      config: { version: CFG.version, file: CFG.file }
    }
  }

  function getState() { return S }

  /* ── 初始化 ─────────────────────────────────────────────────────── */
  function boot() {
    if (booted) return
    booted = true
    readUrlOverrides()
    try {
      // 默认不跟随系统：这台机器系统动画关闭时，若跟随会整片降级成静态 poster，
      // 用户明确要动效。需要跟随系统的用户在设置里打开「跟随系统减弱动效」。
      if (S.followSystem && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        if (S.motion === 'full') S.motion = 'reduced'
        if (S.background === 'clear' || S.background === 'ambient') S.background = 'poster'
      }
    } catch (e) { /* noop */ }
    bindParallax()
    bindVisibility()
    render()
    start()
    if (revealed) {
      root.classList.add('abyss-revealed')
      if (video && S.background !== 'poster' && S.background !== 'off') {
        var p0 = video.play()
        if (p0 && p0.catch) p0.catch(function () { /* noop */ })
      }
    }
    if (S.enabled && S.level !== 'off') {
      autoTimer = setTimeout(function () {
        if (!revealed && !window.__DSH_ABYSS_SPLASH_ACTIVE__) reveal('auto')
      }, 1200)
    }
    log('boot version=' + VERSION + ' composition=' + S.composition + ' bg=' + S.background)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true })
  } else {
    boot()
  }

  window.__DSH_ABYSS_SKIN__ = {
    apply: apply,
    prime: prime,
    reveal: reveal,
    enter: reveal,
    exit: exit,
    stop: stop,
    diagnostics: diagnostics,
    getState: getState,
    flash: flash,
    setDebug: setDebug,
    forceScene: forceScene,
    setVideo: setVideo,
    abToggle: abToggle,
    setComposition: function (name) { return apply({ composition: name }) },
    setBackground: function (name) { return apply({ background: name }) }
  }
  window.__DSH_ABYSS_SKIN_STATE__ = function () { return S }
})()
;




