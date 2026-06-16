/* ===================================================================
 * runtime.js — 微信小程序 → H5 桥接层
 * 提供全局 wx.*、Page()，并实现 setData/事件委托/渲染调度。
 * 目标：让原 index.js（app.js）业务逻辑零改动直接运行。
 * =================================================================== */
(function () {
  'use strict'

  /* ---------- overlay 容器（toast/modal/actionSheet，独立于 #app，避免被重渲染清掉） ---------- */
  function overlayRoot() {
    var el = document.getElementById('ww-overlay')
    if (!el) {
      el = document.createElement('div')
      el.id = 'ww-overlay'
      document.body.appendChild(el)
    }
    return el
  }

  /* ---------- wx.* shim ---------- */
  var wx = {
    setStorageSync: function (key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)) } catch (e) {}
    },
    getStorageSync: function (key) {
      try {
        var raw = localStorage.getItem(key)
        return raw == null ? '' : JSON.parse(raw)
      } catch (e) { return '' }
    },
    removeStorageSync: function (key) {
      try { localStorage.removeItem(key) } catch (e) {}
    },

    showToast: function (opts) {
      opts = opts || {}
      var root = overlayRoot()
      var old = root.querySelector('.ww-toast')
      if (old) old.remove()
      var t = document.createElement('div')
      t.className = 'ww-toast'
      t.textContent = opts.title || ''
      root.appendChild(t)
      // 强制重绘后加可见态做淡入
      requestAnimationFrame(function () { t.classList.add('show') })
      var dur = opts.duration || 1500
      setTimeout(function () {
        t.classList.remove('show')
        setTimeout(function () { if (t.parentNode) t.remove() }, 200)
      }, dur)
    },

    showModal: function (opts) {
      opts = opts || {}
      var root = overlayRoot()
      var mask = document.createElement('div')
      mask.className = 'ww-modal-mask'
      var showCancel = opts.showCancel !== false
      var cancelText = opts.cancelText || '取消'
      var confirmText = opts.confirmText || '确定'
      mask.innerHTML =
        '<div class="ww-modal-card">' +
        '<div class="ww-modal-title">' + esc(opts.title || '') + '</div>' +
        (opts.content ? '<div class="ww-modal-content">' + esc(opts.content) + '</div>' : '') +
        '<div class="ww-modal-actions">' +
        (showCancel ? '<button class="ww-modal-btn cancel" data-r="cancel">' + esc(cancelText) + '</button>' : '') +
        '<button class="ww-modal-btn confirm" data-r="confirm">' + esc(confirmText) + '</button>' +
        '</div></div>'
      function done(confirm) {
        if (mask.parentNode) mask.remove()
        if (typeof opts.success === 'function') opts.success({ confirm: confirm, cancel: !confirm })
      }
      mask.addEventListener('click', function (e) {
        var b = e.target.closest('[data-r]')
        if (!b) return
        done(b.getAttribute('data-r') === 'confirm')
      })
      root.appendChild(mask)
    },

    showActionSheet: function (opts) {
      opts = opts || {}
      var items = opts.itemList || []
      var root = overlayRoot()
      var mask = document.createElement('div')
      mask.className = 'ww-sheet-mask'
      var html = '<div class="ww-sheet">'
      items.forEach(function (it, i) {
        html += '<button class="ww-sheet-item" data-i="' + i + '">' + esc(it) + '</button>'
      })
      html += '<button class="ww-sheet-item cancel" data-i="-1">取消</button></div>'
      mask.innerHTML = html
      function close() { if (mask.parentNode) mask.remove() }
      mask.addEventListener('click', function (e) {
        if (e.target === mask) { close(); if (opts.fail) opts.fail({ errMsg: 'cancel' }); return }
        var b = e.target.closest('[data-i]')
        if (!b) return
        var i = Number(b.getAttribute('data-i'))
        close()
        if (i < 0) { if (opts.fail) opts.fail({ errMsg: 'cancel' }); return }
        if (typeof opts.success === 'function') opts.success({ tapIndex: i })
      })
      root.appendChild(mask)
    },

    vibrateShort: function () { try { if (navigator.vibrate) navigator.vibrate(15) } catch (e) {} },
    vibrateLong: function () { try { if (navigator.vibrate) navigator.vibrate(400) } catch (e) {} },

    setInnerAudioOption: function () { /* H5 无对应项，忽略 */ },

    createInnerAudioContext: function () {
      var audio = new Audio()
      var ctx = {
        _a: audio,
        loop: false,
        volume: 1,
        obeyMuteSwitch: true,
        set src(v) { audio.src = resolveAsset(v) },
        get src() { return audio.src },
        onEnded: function (fn) { audio.addEventListener('ended', fn) },
        onError: function (fn) { audio.addEventListener('error', function () { fn({ errMsg: 'audio error' }) }) },
        play: function () { audio.loop = this.loop; audio.volume = this.volume; var p = audio.play(); if (p && p.catch) p.catch(function () {}) },
        stop: function () { try { audio.pause(); audio.currentTime = 0 } catch (e) {} },
        seek: function (sec) { try { audio.currentTime = sec } catch (e) {} },
        destroy: function () { try { audio.pause() } catch (e) {} }
      }
      return ctx
    }
  }

  // 小程序里音频路径写作 '/assets/x.mp3'，H5 改成相对路径 'assets/x.mp3'
  function resolveAsset(p) {
    if (!p) return p
    return p.replace(/^\//, '')
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  /* ---------- Page() 运行时 ---------- */
  var __inst = null

  function Page(config) {
    var inst = {}
    // 把 config 的方法/字段拷到实例（this 指向实例）
    Object.keys(config).forEach(function (k) { inst[k] = config[k] })
    inst.data = config.data || {}
    inst.setData = function (patch, cb) {
      if (patch) {
        for (var k in patch) { if (Object.prototype.hasOwnProperty.call(patch, k)) inst.data[k] = patch[k] }
      }
      scheduleRender()
      if (typeof cb === 'function') cb()
    }
    __inst = inst
  }

  /* ---------- 渲染调度（microtask 合并） ---------- */
  var pending = false
  function scheduleRender() {
    if (pending) return
    pending = true
    Promise.resolve().then(function () { pending = false; renderNow() })
  }

  function renderNow() {
    var app = document.getElementById('app')
    if (!app || typeof window.renderApp !== 'function') return
    // 保留主表滚动位置（重建 DOM 会丢失）
    var scroller = app.querySelector('.table-scroll')
    var sl = scroller ? scroller.scrollLeft : 0
    var stp = scroller ? scroller.scrollTop : 0
    app.innerHTML = window.renderApp(__inst.data)
    var ns = app.querySelector('.table-scroll')
    if (ns) { ns.scrollLeft = sl; ns.scrollTop = stp }
  }

  /* ---------- 事件委托 ---------- */
  function buildEvent(el) {
    var ds = {}
    // dataset 里把 tap/catchtap/change 这些控制属性也带上无妨
    for (var k in el.dataset) { ds[k] = el.dataset[k] }
    return {
      currentTarget: { dataset: ds },
      target: { dataset: ds },
      detail: {},
      stopPropagation: function () {}
    }
  }

  function bindEvents() {
    var app = document.getElementById('app')

    app.addEventListener('click', function (e) {
      var el = e.target.closest('[data-tap],[data-catchtap]')
      if (!el || !app.contains(el)) return
      var fn = el.getAttribute('data-tap') || el.getAttribute('data-catchtap')
      var handler = __inst[fn]
      if (typeof handler === 'function') handler.call(__inst, buildEvent(el))
    })

    // <select> / 其它 change（发言时长选择）
    app.addEventListener('change', function (e) {
      var el = e.target.closest('[data-change]')
      if (!el) return
      var fn = el.getAttribute('data-change')
      var ev = buildEvent(el)
      ev.detail = { value: el.value }
      var handler = __inst[fn]
      if (typeof handler === 'function') handler.call(__inst, ev)
    })

    // 文本输入（玩家名/对局名，若模板用到）
    app.addEventListener('input', function (e) {
      var el = e.target.closest('[data-input]')
      if (!el) return
      var fn = el.getAttribute('data-input')
      var ev = buildEvent(el)
      ev.detail = { value: el.value }
      var handler = __inst[fn]
      if (typeof handler === 'function') handler.call(__inst, ev)
    })
  }

  /* ---------- 启动 ---------- */
  function startPage() {
    if (!__inst) { console.error('Page() 未注册'); return }
    bindEvents()
    if (typeof __inst.onLoad === 'function') __inst.onLoad()
    renderNow()
    if (typeof __inst.onShow === 'function') __inst.onShow()
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && typeof __inst.onShow === 'function') __inst.onShow()
    })
  }

  // 暴露到全局，供 app.js / index.html 使用
  window.wx = wx
  window.Page = Page
  window.__startPage = startPage
  window.__getPage = function () { return __inst }
})()
