/* ============================================================================
 * dsh-startup-abyss — 浏览器半侧（P4 设置页 + UI 调试）
 * ----------------------------------------------------------------------------
 * 1) 设置页：启动动画 / 界面皮肤 / UI 调试 / 诊断与关于
 * 2) 皮肤即时生效：window.__DSH_ABYSS_SKIN__.apply()
 * 3) 调试：叠层、选择器自检、场景强制、A/B、视频控制、复制诊断
 * 4) 配置：GET/POST /dsh-abyss/config；Host 原子写 + .bak
 * ========================================================================== */
window.__ModuleLoader__.load({
  id: 'dsh-startup-abyss',
  factory: function (require) {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    var react = require('react')
    var h = react.createElement

    var BASE = '/dsh-abyss'
    var API = BASE + '/config'
    var SPLASH_SRC = BASE + '/index.html'
    var THEME_LABEL = '深海回响 ABYSS'
    var REGISTRANT = 'dsh-startup-abyss'
    var FALLBACK_VERSION = '0.8.0'

    var FALLBACK = {
      enabled: true, mode: 'session', speed: 100, sound: true, volume: 70,
      allowSkip: true, reduceMotion: false,
      skin: {
        enabled: true, level: 'glass', preset: 'abyss', composition: 'guardian',
        background: 'clear', bgOpacity: 70, bgBrightness: 74, focusX: 84, focusY: 68,
        glass: 62, blur: 26, grain: 24, caustics: 30, scanlines: 6,
        motion: 'full', parallax: true, focusDim: true, chatFlow: true,
        breath: true, rotate: true, hudCorners: true, lightMode: 'shallow', followSystem: false
      }
    }
    var TOP_KEYS = ['enabled', 'mode', 'speed', 'sound', 'volume', 'allowSkip', 'reduceMotion']

    var MODES = [
      ['session', '每次启动', '宿主每次打开时播放（日常）'],
      ['daily', '每天一次', '同一天内只播一次'],
      ['always', '每次刷新', '刷新 Web UI 也会重播（调试用）']
    ]
    var TIERS = [
      ['glass', '全效', '视频 + 毛玻璃 + 完整装饰'],
      ['full', '标准', '保留装饰与海报，去掉视频'],
      ['accent', '极简', '只保留配色'],
      ['off', '关闭', '恢复宿主原样']
    ]
    var PRESETS = [['abyss', '深水'], ['ice', '冰层'], ['noir', '单色']]
    var COMPOSITIONS = [['guardian', '守望'], ['immersive', '沉浸'], ['stage', '舞台']]
    var BACKGROUNDS = [['clear', '清晰'], ['ambient', '氛围'], ['poster', '海报'], ['off', '关闭']]
    var MOTIONS = [['full', '全效'], ['reduced', '减弱'], ['off', '关闭']]
    var FORCES = [['hero', 'hero'], ['chat', 'chat'], ['focus', 'focus'], ['sending', 'sending'], ['streaming', 'streaming'], ['dialog', 'dialog']]

    /* ── 小工具 ─────────────────────────────────────────────────────── */
    function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)) }
    function num(v, d) { var n = Number(v); return isFinite(n) ? n : d }
    function clone(v) { try { return JSON.parse(JSON.stringify(v)) } catch (e) { return v } }
    function skinApi() { try { return window.__DSH_ABYSS_SKIN__ || null } catch (e) { return null } }
    function applySkin(skin) {
      var api = skinApi()
      if (api && typeof api.apply === 'function') {
        try { api.apply(skin); return true } catch (e) { return false }
      }
      return false
    }
    function readDiag() {
      var api = skinApi()
      if (!api || typeof api.diagnostics !== 'function') return null
      try { return api.diagnostics() } catch (e) { return null }
    }

    function loadConfig() {
      return fetch(API, { headers: { Accept: 'application/json' }, cache: 'no-store' })
        .then(function (r) { return r.json() })
        .then(function (payload) {
          if (!payload || payload.ok !== true) throw new Error((payload && payload.error) || '读取配置失败')
          return {
            config: Object.assign({}, FALLBACK, payload.config, { skin: Object.assign({}, FALLBACK.skin, payload.config && payload.config.skin) }),
            defaults: Object.assign({}, FALLBACK, payload.defaults, { skin: Object.assign({}, FALLBACK.skin, payload.defaults && payload.defaults.skin) }),
            version: payload.version || FALLBACK_VERSION,
            file: payload.file || '',
            facts: payload.facts || {}
          }
        })
    }

    function saveConfig(patch) {
      return fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patch: patch })
      }).then(function (r) { return r.json() })
    }
    function resetConfig() {
      return fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' })
      }).then(function (r) { return r.json() })
    }

    /* ── 重放 ───────────────────────────────────────────────────────── */
    var overlay = null
    function stopReplay() {
      if (!overlay) return
      var node = overlay
      overlay = null
      node.classList.remove('is-on')
      window.setTimeout(function () {
        try { node.parentNode && node.parentNode.removeChild(node) } catch (err) { /* noop */ }
      }, 520)
    }
    function startReplay(cfg, onDone) {
      stopReplay()
      var wrap = document.createElement('div')
      wrap.className = '__ab_overlay'
      var frame = document.createElement('iframe')
      frame.setAttribute('allow', 'autoplay; fullscreen')
      frame.setAttribute('scrolling', 'no')
      frame.src = SPLASH_SRC + '?embed=1&replay=1' +
        '&speed=' + encodeURIComponent(cfg.speed) +
        '&sound=' + (cfg.sound ? '1' : '0') +
        '&vol=' + encodeURIComponent(cfg.volume) +
        '&skip=' + (cfg.allowSkip ? '1' : '0') +
        '&calm=' + (cfg.reduceMotion ? '1' : '0')
      wrap.appendChild(frame)
      document.body.appendChild(wrap)
      overlay = wrap
      window.requestAnimationFrame(function () { wrap.classList.add('is-on') })
      function onMessage(event) {
        var data = event && event.data
        if (!data || typeof data !== 'object') return
        if (data.type === 'dsh-abyss:done') {
          window.removeEventListener('message', onMessage)
          stopReplay()
          if (typeof onDone === 'function') onDone()
        }
      }
      window.addEventListener('message', onMessage)
      window.setTimeout(function () {
        if (overlay === wrap) {
          window.removeEventListener('message', onMessage)
          stopReplay()
          if (typeof onDone === 'function') onDone()
        }
      }, 30000)
    }

    /* ── 样式 ───────────────────────────────────────────────────────── */
    var CSS = [
      '.__ab_root{max-width:780px;display:flex;flex-direction:column;gap:12px;font-size:13px;color:var(--dsw-alias-label-primary)}',
      '.__ab_head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}',
      '.__ab_title{font-size:15px;font-weight:600;letter-spacing:.02em}',
      '.__ab_sub{font-size:11.5px;color:var(--dsw-alias-label-tertiary);margin-top:2px}',
      '.__ab_headr{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.__ab_ver{font-family:ui-monospace,Consolas,monospace;font-size:10.5px;letter-spacing:.04em;color:var(--dsw-alias-label-tertiary);border:1px solid var(--dsw-alias-border-l2);border-radius:999px;padding:2px 9px}',
      '.__ab_group{border:1px solid var(--dsw-alias-border-l2);border-radius:12px;padding:10px 14px 4px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 82%,transparent)}',
      '.__ab_gt{font:600 10px/1.4 ui-monospace,monospace;letter-spacing:.16em;color:var(--dsw-alias-label-tertiary);text-transform:uppercase;display:flex;align-items:center;gap:8px;margin:1px 0 4px}',
      '.__ab_gt:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--dsw-alias-border-l2),transparent)}',
      '.__ab_row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:6px 0;border-bottom:1px dashed var(--dsw-alias-border-l1,#ffffff14)}',
      '.__ab_row:last-child{border-bottom:0}',
      '.__ab_row .t{flex:1;min-width:0}',
      '.__ab_row .t b{display:block;font-weight:500;font-size:12.5px;line-height:1.4}',
      '.__ab_row .t small{display:block;margin-top:1px;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:1.5}',
      '.__ab_ctl{display:flex;align-items:center;gap:8px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end}',
      '.__ab_seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2);border-radius:7px;overflow:hidden;background:var(--dsw-alias-bg-layer-3)}',
      '.__ab_seg button{border:0;background:transparent;color:var(--dsw-alias-label-tertiary);padding:4px 9px;font:500 11.5px inherit;cursor:pointer;white-space:nowrap}',
      '.__ab_seg button[data-on="1"]{background:var(--abyss-cyan,#6FE8FF);color:#06121f}',
      '.__ab_sw{width:34px;height:19px;border-radius:10px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);position:relative;cursor:pointer;flex-shrink:0;padding:0}',
      '.__ab_sw:after{content:"";position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:var(--dsw-alias-label-tertiary);transition:transform .16s ease,background .16s ease}',
      '.__ab_sw[data-on="1"]{background:var(--abyss-cyan,#6FE8FF);border-color:var(--abyss-cyan,#6FE8FF)}',
      '.__ab_sw[data-on="1"]:after{transform:translateX(15px);background:#06121f}',
      '.__ab_range{width:154px;accent-color:var(--abyss-cyan,#6FE8FF);margin:0}',
      '.__ab_read{font:500 10.5px ui-monospace,monospace;color:var(--dsw-alias-label-tertiary);min-width:44px;text-align:right;white-space:nowrap}',
      '.__ab_btn{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);border-radius:7px;padding:5px 11px;font:500 11.5px inherit;cursor:pointer;white-space:nowrap}',
      '.__ab_btn:hover:not(:disabled){border-color:var(--abyss-cyan,#6FE8FF);color:var(--abyss-cyan,#6FE8FF)}',
      '.__ab_btn.primary{background:var(--abyss-cyan,#6FE8FF);border-color:var(--abyss-cyan,#6FE8FF);color:#06121f}',
      '.__ab_btn:disabled{opacity:.45;cursor:default}',
      '.__ab_btn[data-on="1"]{border-color:var(--abyss-cyan,#6FE8FF);color:var(--abyss-cyan,#6FE8FF);background:rgba(111,232,255,.08)}',
      '.__ab_status{font:500 11px ui-monospace,monospace;color:var(--dsw-alias-label-tertiary);min-height:15px;flex:1;min-width:150px}',
      '.__ab_status.ok{color:var(--dsw-alias-state-success-primary,#61c47a)}',
      '.__ab_status.err{color:var(--dsw-alias-state-error-primary,#e0655a)}',
      '.__ab_note{font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-tertiary)}',
      '.__ab_diag{font:500 10.5px/1.65 ui-monospace,Consolas,monospace;color:var(--dsw-alias-label-tertiary);white-space:pre-wrap;word-break:break-word;background:rgba(0,0,0,.16);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:8px 10px;max-height:190px;overflow:auto}',
      '.__ab_sel{display:grid;grid-template-columns:1fr 1fr;gap:3px 10px;font:500 10.5px/1.6 ui-monospace,monospace;color:var(--dsw-alias-label-tertiary)}',
      '.__ab_sel span:before{content:"●";font-size:7px;margin-right:5px;color:var(--dsw-alias-state-success-primary,#61c47a);vertical-align:1px}',
      '.__ab_foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 0 4px;position:sticky;bottom:0;background:var(--dsw-alias-bg-layer-1);z-index:3;box-shadow:0 -10px 22px color-mix(in srgb,var(--dsw-alias-bg-layer-1) 88%,transparent),inset 0 1px 0 var(--dsw-alias-border-l2)}',
      '.__ab_overlay{position:fixed;inset:0;z-index:2147483000;background:#02060D;opacity:0;transition:opacity .5s ease}',
      '.__ab_overlay.is-on{opacity:1}',
      '.__ab_overlay iframe{position:absolute;inset:0;width:100%;height:100%;border:0}'
    ].join('\n')
    var styleInjected = false
    function ensureStyle() {
      if (styleInjected) return
      styleInjected = true
      try {
        var tag = document.createElement('style')
        tag.id = 'dsh-abyss-settings-style'
        tag.textContent = CSS
        document.head.appendChild(tag)
      } catch (err) { /* noop */ }
    }

    /* ── 控件 ───────────────────────────────────────────────────────── */
    function Group(props) {
      return h('div', { className: '__ab_group', 'data-ab-group': props.id },
        h('div', { className: '__ab_gt' }, props.title),
        props.children)
    }
    function Row(props) {
      return h('div', { className: '__ab_row', 'data-ab-field': props.field || undefined },
        h('div', { className: 't' }, h('b', null, props.title), props.hint ? h('small', null, props.hint) : null),
        h('div', { className: '__ab_ctl', 'data-ab-input': props.field || undefined }, props.children))
    }
    function Seg(props) {
      return h('div', { className: '__ab_seg' }, props.options.map(function (o) {
        return h('button', {
          key: o[0], type: 'button', 'data-value': o[0], 'data-on': props.value === o[0] ? '1' : '0',
          disabled: !!props.disabled,
          onClick: function () { if (!props.disabled) props.onChange(o[0]) }
        }, o[1])
      }))
    }
    function Switch(props) {
      return h('button', {
        type: 'button', className: '__ab_sw', role: 'switch', 'aria-checked': props.value ? 'true' : 'false',
        'data-on': props.value ? '1' : '0', disabled: !!props.disabled,
        onClick: function () { if (!props.disabled) props.onChange(!props.value) }
      })
    }
    function Range(props) {
      return h('div', { className: '__ab_ctl' },
        h('input', {
          className: '__ab_range', type: 'range', min: props.min, max: props.max, step: props.step || 1,
          value: num(props.value, props.min), disabled: !!props.disabled,
          onChange: function (ev) { props.onChange(Number(ev.target.value)) }
        }),
        h('span', { className: '__ab_read' }, props.display == null ? String(props.value) : props.display))
    }
    function Btn(props) {
      return h('button', {
        type: 'button', className: '__ab_btn' + (props.primary ? ' primary' : ''),
        'data-ab-action': props.action || undefined, 'data-on': props.on ? '1' : '0',
        disabled: !!props.disabled, onClick: props.onClick
      }, props.label)
    }

    /* ── 设置面板 ───────────────────────────────────────────────────── */
    function Panel() {
      var state = react.useState({
        cfg: null, defaults: null, version: FALLBACK_VERSION, file: '', facts: {},
        note: '', error: '', busy: false, debug: false, force: '', diag: null
      })
      var s = state[0]
      var setState = state[1]
      var timer = react.useRef(null)
      var alive = react.useRef(true)
      var lastGood = react.useRef(null)

      function patch(next) { setState(function (cur) { return Object.assign({}, cur, next) }) }

      function load(silent) {
        patch({ error: '', busy: true })
        loadConfig().then(function (res) {
          if (!alive.current) return
          lastGood.current = res.config
          patch({
            cfg: res.config, defaults: res.defaults, version: res.version, file: res.file,
            facts: res.facts, busy: false, note: silent ? '' : '已重新读取配置', error: ''
          })
          applySkin(res.config.skin)
        }).catch(function (err) {
          if (!alive.current) return
          patch({ busy: false, error: '读取配置失败：' + ((err && err.message) || err) })
        })
      }

      react.useEffect(function () {
        alive.current = true
        load(true)
        var t = setInterval(function () {
          if (!alive.current) return
          var d = readDiag()
          if (d) patch({ diag: d })
        }, 1200)
        return function () { alive.current = false; clearInterval(t); if (timer.current) clearTimeout(timer.current) }
      }, [])

      function queueSave(next) {
        if (timer.current) clearTimeout(timer.current)
        patch({ busy: true, error: '', note: '' })
        timer.current = setTimeout(function () {
          var payload = {}
          for (var i = 0; i < TOP_KEYS.length; i++) payload[TOP_KEYS[i]] = next[TOP_KEYS[i]]
          payload.skin = next.skin
          saveConfig(payload).then(function (res) {
            if (!alive.current) return
            if (!res || res.ok !== true) throw new Error((res && res.error) || '保存失败')
            var savedCfg = Object.assign({}, next, { skin: Object.assign({}, next.skin, res.config && res.config.skin) })
            lastGood.current = savedCfg
            patch({ cfg: savedCfg, busy: false, note: '已保存 · 即时生效', error: '' })
          }).catch(function (err) {
            if (!alive.current) return
            // P5：写盘失败回滚到上次成功的配置（皮肤已乐观 apply，必须撤回）
            var good = lastGood.current
            if (good && good.skin) applySkin(good.skin)
            patch({ cfg: good || s.cfg, busy: false, error: '保存失败：' + ((err && err.message) || err) + (good ? '（已回滚到上次成功配置）' : '') })
          })
        }, 220)
      }

      function setTop(key, value) {
        var next = clone(s.cfg)
        next[key] = value
        patch({ cfg: next, note: '', error: '' })
        queueSave(next)
      }
      function setSkin(key, value) {
        var next = clone(s.cfg)
        next.skin = Object.assign({}, next.skin, {})
        next.skin[key] = value
        applySkin(next.skin)
        patch({ cfg: next, note: '', error: '' })
        queueSave(next)
      }

      function doReset() {
        if (s.busy) return
        patch({ busy: true, error: '', note: '' })
        resetConfig().then(function (res) {
          if (!res || res.ok !== true) throw new Error((res && res.error) || '恢复默认失败')
          var cfg = Object.assign({}, s.defaults || FALLBACK, { skin: Object.assign({}, (s.defaults && s.defaults.skin) || FALLBACK.skin, res.config && res.config.skin) })
          applySkin(cfg.skin)
          patch({ cfg: cfg, busy: false, note: '已恢复默认并即时生效', error: '' })
        }).catch(function (err) {
          patch({ busy: false, error: '恢复默认失败：' + ((err && err.message) || err) })
        })
      }

      function doReplay() {
        if (s.busy) return
        if (!s.cfg) return
        if (s.cfg.enabled === false) { patch({ error: '启动动画已关闭：先打开「启用启动动画」再重播', note: '' }); return }
        startReplay(s.cfg, function () { /* done */ })
        patch({ note: '已重播启动动画（按保存的配置）', error: '' })
      }

      function toggleDebug() {
        var api = skinApi()
        if (!api || typeof api.setDebug !== 'function') { patch({ error: '皮肤运行时未就绪：刷新页面后再试' }); return }
        var on = !s.debug
        api.setDebug(on)
        patch({ debug: on, diag: readDiag() || s.diag })
      }
      function doForce(name) {
        var api = skinApi()
        if (!api || typeof api.forceScene !== 'function') return
        var next = s.force === name ? '' : name
        api.forceScene(next)
        patch({ force: next, diag: readDiag() || s.diag })
      }
      function doAB() {
        var api = skinApi()
        if (!api || typeof api.abToggle !== 'function') { patch({ error: '皮肤运行时未就绪' }); return }
        api.abToggle(1200)
        patch({ note: 'A/B：1.2s 后恢复皮肤', error: '' })
        setTimeout(function () { if (alive.current) patch({ diag: readDiag() || s.diag }) }, 1400)
      }
      function doVideo(paused) {
        var api = skinApi()
        if (!api || typeof api.setVideo !== 'function') return
        api.setVideo({ paused: paused })
        patch({ diag: readDiag() || s.diag })
      }
      function doSeek(t) {
        var api = skinApi()
        if (!api || typeof api.setVideo !== 'function') return
        api.setVideo({ time: t, paused: false })
        patch({ diag: readDiag() || s.diag })
      }
      function copyDiag() {
        var payload = { version: s.version, file: s.file, facts: s.facts, config: s.cfg, diagnostics: s.diag || readDiag() }
        var text = JSON.stringify(payload, null, 2)
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () { patch({ note: '诊断 JSON 已复制' }) }).catch(function () { patch({ error: '复制失败' }) })
          } else { throw new Error('no clipboard') }
        } catch (e) { patch({ error: '复制失败：浏览器不支持 clipboard' }) }
      }

      if (!s.cfg && s.error) return h('div', { className: '__ab_root' }, h('div', { className: '__ab_status err' }, s.error))
      if (!s.cfg) return h('div', { className: '__ab_root' }, h('div', { className: '__ab_note' }, '正在读取配置…'))

      var c = s.cfg
      var skin = c.skin || {}
      var diag = s.diag || {}
      var dstate = diag.state || {}
      var video = diag.video || null
      var selectors = diag.selectors || []
      var reqSel = selectors.filter(function (x) { return !x.optional })
      var optSel = selectors.filter(function (x) { return x.optional })
      var okSel = reqSel.filter(function (x) { return x.ok }).length
      var optOk = optSel.filter(function (x) { return x.ok }).length
      var modeHint = (MODES.filter(function (m) { return m[0] === c.mode })[0] || MODES[0])[2]

      var startupBody = [
        h(Row, { key: 'enabled', field: 'enabled', title: '启用启动动画', hint: '关闭后宿主启动直接进入工作区' },
          h(Switch, { value: c.enabled !== false, onChange: function (v) { setTop('enabled', v) } })),
        h(Row, { key: 'mode', field: 'mode', title: '播放时机', hint: modeHint },
          h(Seg, { value: c.mode || 'session', options: MODES.map(function (m) { return [m[0], m[1]] }), onChange: function (v) { setTop('mode', v) } })),
        h(Row, { key: 'speed', field: 'speed', title: '播放速度', hint: '100% = 18.0s；调慢不影响音画同步换算' },
          h(Range, { value: num(c.speed, 100), min: 60, max: 140, step: 5, display: c.speed + '%', onChange: function (v) { setTop('speed', v) } })),
        h(Row, { key: 'sound', field: 'sound', title: '启动声音', hint: '自动播放被拦时首次点击/按键补上' },
          h(Switch, { value: c.sound !== false, onChange: function (v) { setTop('sound', v) } })),
        h(Row, { key: 'volume', field: 'volume', title: '音量', hint: '0 – 100%' },
          h(Range, { value: num(c.volume, 70), min: 0, max: 100, step: 5, display: c.volume + '%', disabled: c.sound === false, onChange: function (v) { setTop('volume', v) } })),
        h(Row, { key: 'allowSkip', field: 'allowSkip', title: '允许跳过', hint: '点击 / Esc / 空格直接交接' },
          h(Switch, { value: c.allowSkip !== false, onChange: function (v) { setTop('allowSkip', v) } })),
        h(Row, { key: 'reduceMotion', field: 'reduceMotion', title: '减弱动态', hint: '关闭扫描与粒子，只保留淡入淡出' },
          h(Switch, { value: c.reduceMotion === true, onChange: function (v) { setTop('reduceMotion', v) } }))
      ]

      var skinBody = [
        h(Row, { key: 'sk.enabled', field: 'skin.enabled', title: '启用 ABYSS 皮肤', hint: '关闭 = 保留启动动画，界面回宿主原样（立即生效）' },
          h(Switch, { value: skin.enabled !== false, onChange: function (v) { setSkin('enabled', v) } })),
        h(Row, { key: 'sk.tier', field: 'skin.level', title: '档位', hint: '全效 / 标准 / 极简 / 关闭' },
          h(Seg, { value: skin.level || 'glass', disabled: skin.enabled === false, options: TIERS.map(function (t) { return [t[0], t[1]] }), onChange: function (v) { setSkin('level', v) } })),
        h(Row, { key: 'sk.preset', field: 'skin.preset', title: '预设', hint: '深水 / 冰层 / 单色' },
          h(Seg, { value: skin.preset || 'abyss', disabled: skin.enabled === false, options: PRESETS, onChange: function (v) { setSkin('preset', v) } })),
        h(Row, { key: 'sk.comp', field: 'skin.composition', title: '构图', hint: '守望 = 人物靠右；沉浸 = 居中；舞台 = 右侧竖幅' },
          h(Seg, { value: skin.composition || 'guardian', disabled: skin.enabled === false, options: COMPOSITIONS, onChange: function (v) { setSkin('composition', v) } })),
        h(Row, { key: 'sk.bg', field: 'skin.background', title: '背景模式', hint: '清晰 1080p / 预模糊 / 静态海报 / 关闭' },
          h(Seg, { value: skin.background || 'clear', disabled: skin.enabled === false, options: BACKGROUNDS, onChange: function (v) { setSkin('background', v) } })),
        h(Row, { key: 'sk.op', field: 'skin.bgOpacity', title: '背景不透明度', hint: '0 – 100；越大越「活」' },
          h(Range, { value: num(skin.bgOpacity, 70), min: 0, max: 100, step: 1, display: num(skin.bgOpacity, 70) + '%', disabled: skin.enabled === false, onChange: function (v) { setSkin('bgOpacity', v) } })),
        h(Row, { key: 'sk.br', field: 'skin.bgBrightness', title: '背景亮度', hint: '人物与焦散的可见度' },
          h(Range, { value: num(skin.bgBrightness, 74), min: 20, max: 120, step: 1, display: num(skin.bgBrightness, 74) + '%', disabled: skin.enabled === false, onChange: function (v) { setSkin('bgBrightness', v) } })),
        h(Row, { key: 'sk.fx', field: 'skin.focusX', title: '人物落位 X', hint: '60–92；越大越靠右，正文越干净' },
          h(Range, { value: num(skin.focusX, 84), min: 60, max: 92, step: 1, display: String(num(skin.focusX, 84)), disabled: skin.enabled === false, onChange: function (v) { setSkin('focusX', v) } })),
        h(Row, { key: 'sk.fy', field: 'skin.focusY', title: '人物落位 Y', hint: '50–80；越大越往下' },
          h(Range, { value: num(skin.focusY, 68), min: 50, max: 80, step: 1, display: String(num(skin.focusY, 68)), disabled: skin.enabled === false, onChange: function (v) { setSkin('focusY', v) } })),
        h(Row, { key: 'sk.glass', field: 'skin.glass', title: '玻璃强度', hint: '侧栏 22px / 输入卡 28px / 弹窗 36px' },
          h(Range, { value: num(skin.glass, 62), min: 0, max: 100, step: 1, display: num(skin.glass, 62) + '%', disabled: skin.enabled === false, onChange: function (v) { setSkin('glass', v) } })),
        h(Row, { key: 'sk.blur', field: 'skin.blur', title: '模糊半径', hint: '输入卡/侧栏的 backdrop 基准' },
          h(Range, { value: num(skin.blur, 26), min: 0, max: 40, step: 1, display: num(skin.blur, 26) + 'px', disabled: skin.enabled === false, onChange: function (v) { setSkin('blur', v) } })),
        h(Row, { key: 'sk.grain', field: 'skin.grain', title: '颗粒', hint: '背景噪点强度，0 关闭' },
          h(Range, { value: num(skin.grain, 24), min: 0, max: 100, step: 1, display: String(num(skin.grain, 24)), disabled: skin.enabled === false, onChange: function (v) { setSkin('grain', v) } })),
        h(Row, { key: 'sk.caustics', field: 'skin.caustics', title: '焦散', hint: '两枚低频光斑，0 关闭' },
          h(Range, { value: num(skin.caustics, 30), min: 0, max: 100, step: 1, display: String(num(skin.caustics, 30)), disabled: skin.enabled === false, onChange: function (v) { setSkin('caustics', v) } })),
        h(Row, { key: 'sk.scan', field: 'skin.scanlines', title: '扫描线', hint: '0 – 100' },
          h(Range, { value: num(skin.scanlines, 6), min: 0, max: 100, step: 1, display: String(num(skin.scanlines, 6)), disabled: skin.enabled === false, onChange: function (v) { setSkin('scanlines', v) } })),
        h(Row, { key: 'sk.motion', field: 'skin.motion', title: '动效档位', hint: '全效 / 减弱 / 关闭；不自动跟随系统' },
          h(Seg, { value: skin.motion || 'full', disabled: skin.enabled === false, options: MOTIONS, onChange: function (v) { setSkin('motion', v) } })),
        h(Row, { key: 'sk.followsys', field: 'skin.followSystem', title: '跟随系统减弱动效', hint: '开启后，系统关闭动画时自动切 poster/静态' },
          h(Switch, { value: skin.followSystem === true, disabled: skin.enabled === false, onChange: function (v) { setSkin('followSystem', v) } })),
        h(Row, { key: 'sk.parallax', field: 'skin.parallax', title: '背景视差', hint: '鼠标轻微位移；仅全效时' },
          h(Switch, { value: skin.parallax !== false, disabled: skin.enabled === false, onChange: function (v) { setSkin('parallax', v) } })),
        h(Row, { key: 'sk.dim', field: 'skin.focusDim', title: '焦点压暗', hint: '输入时背景再降一档' },
          h(Switch, { value: skin.focusDim !== false, disabled: skin.enabled === false, onChange: function (v) { setSkin('focusDim', v) } })),
        h(Row, { key: 'sk.flow', field: 'skin.chatFlow', title: '聊天框流光', hint: '环旋转 + 高光' },
          h(Switch, { value: skin.chatFlow !== false, disabled: skin.enabled === false, onChange: function (v) { setSkin('chatFlow', v) } })),
        h(Row, { key: 'sk.breath', field: 'skin.breath', title: '呼吸', hint: '环与背景的低频呼吸' },
          h(Switch, { value: skin.breath !== false, disabled: skin.enabled === false, onChange: function (v) { setSkin('breath', v) } })),
        h(Row, { key: 'sk.rotate', field: 'skin.rotate', title: '旋转', hint: '环的 conic 旋转' },
          h(Switch, { value: skin.rotate !== false, disabled: skin.enabled === false, onChange: function (v) { setSkin('rotate', v) } })),
        h(Row, { key: 'sk.corners', field: 'skin.hudCorners', title: 'HUD 角标', hint: '四角枢轴/装饰' },
          h(Switch, { value: skin.hudCorners !== false, disabled: skin.enabled === false, onChange: function (v) { setSkin('hudCorners', v) } })),
        h(Row, { key: 'sk.light', field: 'skin.lightMode', title: '浅色宿主', hint: '浅海 = 跟随浅色；暗面 = 始终暗色' },
          h(Seg, { value: skin.lightMode || 'shallow', disabled: skin.enabled === false, options: [['shallow', '浅海'], ['off', '暗面']], onChange: function (v) { setSkin('lightMode', v) } }))
      ]

      var forceButtons = h('div', { className: '__ab_ctl', 'data-ab-input': 'force' }, FORCES.map(function (f) {
        return h(Btn, { key: f[0], label: f[1], action: 'force-' + f[0], on: s.force === f[0], onClick: function () { doForce(f[0]) } })
      }))

      var debugBody = [
        h(Row, { key: 'dbg', field: 'debug', title: 'UI 调试叠层', hint: '关闭设置后显示虚线框；选择器 / FPS / 视频 / 布局在此页' },
          h(Switch, { value: s.debug, onChange: toggleDebug })),
        h(Row, { key: 'force', field: 'force', title: '场景强制', hint: '只影响测试，不落盘；再点一次取消' },
          forceButtons),
        h(Row, { key: 'ab', field: 'ab', title: 'A/B 对比', hint: '临时关闭皮肤 1.2s，看原版' },
          h(Btn, { label: 'A/B 对比', action: 'ab', onClick: doAB })),
        h(Row, { key: 'video', field: 'video', title: '背景视频', hint: video ? ('ready ' + video.readyState + ' · ' + video.currentTime + 's / ' + video.duration + 's · dropped ' + video.dropped) : '等待运行时' },
          h('div', { className: '__ab_ctl' },
            h(Btn, { label: '暂停', action: 'video-pause', onClick: function () { doVideo(true) } }),
            h(Btn, { label: '播放', action: 'video-play', onClick: function () { doVideo(false) } }),
            h(Btn, { label: '跳 1.0s', action: 'video-seek', onClick: function () { doSeek(1) } }))),
        h(Row, { key: 'metrics', field: 'metrics', title: '调试指标', hint: '一次性 rAF 采样；不是持续性能监控' },
          h('span', { className: '__ab_read', style: { minWidth: '180px', textAlign: 'right' } },
            'FPS ' + (dstate.fps == null ? '—' : dstate.fps) + ' · ' + (dstate.scene || '-') + ' · stream ' + (dstate.streaming ? '1' : '0'))),
        h(Row, { key: 'sel', field: 'selectors', title: '选择器自检', hint: okSel + '/' + reqSel.length + ' 必需命中 · ' + optOk + '/' + optSel.length + ' 可选' },
          h('div', { className: '__ab_sel', 'data-ab-input': 'selectors' }, selectors.length ? selectors.map(function (x, i) {
            return h('span', { key: i, style: x.ok ? (x.optional ? { opacity: .6 } : undefined) : { color: 'var(--dsw-alias-state-error-primary,#e0655a)' } }, (x.optional ? '可选 ' : '') + x.selector + ' · ' + x.count)
          }) : h('span', null, '开启调试叠层后更新'))),
        h(Row, { key: 'layout', field: 'layout', title: '布局零位移', hint: '开启叠层时记录基线' },
          h('span', { className: '__ab_read', style: { minWidth: '96px' } }, dstate.layoutDelta == null ? '未测' : (dstate.layoutDelta + ' px'))),
        h(Row, { key: 'diag', field: 'diag', title: '诊断 JSON', hint: '版本 / 配置 / 视频 / 选择器 / 状态' },
          h(Btn, { label: '复制诊断', action: 'copy-diag', onClick: copyDiag }))
      ]

      var aboutBody = [
        h(Row, { key: 'ver', field: 'about.version', title: '插件版本', hint: '配置文件：' + (s.file || '~/.dsh/dsh-startup-abyss.json') },
          h('span', { className: '__ab_read' }, 'v' + s.version)),
        h(Row, { key: 'facts', field: 'about.facts', title: '宿主画像', hint: '只读运行环境' },
          h('span', { className: '__ab_read', style: { minWidth: '180px', textAlign: 'right' } },
            (s.facts.profile || 'desktop') + ' · ' + (s.facts.platform || '?') + ' · node ' + (s.facts.node || '?'))),
        h(Row, { key: 'scene', field: 'about.scene', title: '当前场景', hint: '会话 / 动效 / 构图' },
          h('span', { className: '__ab_read', style: { minWidth: '180px', textAlign: 'right' } },
            (dstate.scene || '-') + ' · ' + (dstate.motion || '-') + ' · ' + (dstate.composition || '-')))
      ]

      return h('div', { className: '__ab_root', 'data-abyss-settings': '1' },
        h('div', { className: '__ab_head' },
          h('div', null,
            h('div', { className: '__ab_title' }, '深海回响 ABYSS'),
            h('div', { className: '__ab_sub' }, '启动动画 · UI 皮肤 · 三构图 · UI 调试')),
          h('div', { className: '__ab_headr' },
            h('span', { className: '__ab_ver' }, 'v' + s.version),
            h(Btn, { label: '重播启动动画', action: 'replay', onClick: doReplay }))),
        h(Group, { id: 'startup', title: '启动动画' }, startupBody),
        h(Group, { id: 'skin', title: '界面皮肤' }, skinBody),
        h(Group, { id: 'debug', title: 'UI 调试' }, debugBody),
        h(Group, { id: 'about', title: '诊断与关于' }, aboutBody),
        h('div', { key: 'footspacer', style: { height: '38px' } }),
        h('div', { className: '__ab_foot' },
          h(Btn, { label: '恢复默认', action: 'reset', onClick: doReset, disabled: s.busy }),
          h(Btn, { label: '重新读取', action: 'reload', onClick: function () { load(false) }, disabled: s.busy }),
          h('span', { className: '__ab_status ' + (s.error ? 'err' : (s.note ? 'ok' : '')) }, s.error || s.note || (s.busy ? '保存中…' : '改动即时生效'))),
        h('div', { className: '__ab_note' },
          '配置落盘 ~/.dsh/dsh-startup-abyss.json · 皮肤改动即时生效 · 启动项下次启动生效。')
      )
    }

    /* ── 注册 ───────────────────────────────────────────────────────── */
    var inject = ['slots']
    function apply(ctx) {
      ensureStyle()
      var slots = (typeof ctx.get === 'function' ? ctx.get('slots') : undefined) || ctx.slots
      if (!slots || typeof slots.inject !== 'function') return
      try {
        slots.inject('settings.section', function () {
          try {
            return slots.register(
              { name: 'settings.section', id: 'startup-abyss', order: 26, label: THEME_LABEL, registrant: REGISTRANT },
              function () { return h(Panel, {}) }
            )
          } catch (err) { return function () {} }
        })
      } catch (err) { /* noop */ }
    }

    exports.apply = apply
    exports.inject = inject
    return module.exports
  }
})



