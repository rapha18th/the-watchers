/*
 * THE WATCHERS: the view.
 * Every ghost on screen is drawn from a real hooked event. Nothing is staged.
 * Lives in a closed shadow root so the page cannot read or restyle it.
 */
(function () {
  'use strict';
  var W = window.__WATCHERS__;
  if (!W || window.__WATCHERS_VIEW__) return;
  window.__WATCHERS_VIEW__ = true;

  var BEAT = 320;        // the ghost types one beat behind you
  var CHAR_MS = 55;      // and this fast once it starts
  var host, root, layer, svg, chip, log, toast;
  var ghosts = {};       // fieldId|watcherKey -> ghost
  var cursors = {};      // watcherKey -> cursor
  var badges = {};       // watcherKey -> badge element
  var order = [];        // watcher keys in order of first appearance
  var rejected = false;

  var CSS = [
    ':host{all:initial}',
    '.layer{position:fixed;inset:0;pointer-events:none;z-index:2147483646;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
    'svg.tethers{position:fixed;inset:0;width:100vw;height:100vh;overflow:visible}',
    'svg.tethers line{stroke:rgba(190,210,255,.35);stroke-width:1;stroke-dasharray:3 4;animation:flow 1.2s linear infinite}',
    'svg.tethers line.red{stroke:rgba(255,77,94,.55)}',
    '@keyframes flow{to{stroke-dashoffset:-14}}',
    '.ghost{position:fixed;box-sizing:border-box;white-space:pre;overflow:visible;color:rgba(214,228,255,.92);',
    '  text-shadow:0 0 6px rgba(150,185,255,.95),0 0 18px rgba(120,160,255,.6);background:linear-gradient(90deg,rgba(14,18,38,.78),rgba(14,18,38,.55));backdrop-filter:blur(2px);box-shadow:0 0 28px rgba(120,150,255,.35);',
    '  border:1px solid rgba(190,210,255,.28);border-radius:8px;opacity:0;transition:opacity .9s ease, color .4s, border-color .4s;filter:blur(.15px)}',
    '.ghost.on{opacity:1}',
    '.ghost.on.dim{opacity:.45}',
    '.ghost.red{color:rgba(255,120,130,.98);text-shadow:0 0 8px rgba(255,60,80,.9),0 0 22px rgba(255,40,60,.5);border-color:rgba(255,77,94,.6)}',
    '.ghost .txt{position:absolute;left:0;top:0;bottom:0;display:flex;align-items:center}',
    '.hand{position:absolute;width:26px;height:30px;top:55%;margin-left:-4px;opacity:.85;transition:left .05s;animation:hover 2.4s ease-in-out infinite}',
    '.hand.tap{animation:tap .14s ease-out}',
    '@keyframes hover{50%{transform:translateY(-2px)}}',
    '@keyframes tap{50%{transform:translateY(4px) scale(.96)}}',
    '.label{position:fixed;font-size:12px;letter-spacing:.01em;color:rgba(214,228,255,.95);background:rgba(10,12,24,.82);',
    '  border:1px solid rgba(190,210,255,.25);padding:5px 9px;border-radius:6px;white-space:nowrap;backdrop-filter:blur(6px);line-height:1.55;',
    '  transform-origin:top left;animation:drip .9s cubic-bezier(.2,.9,.3,1.2) both}',
    '.label b{font-weight:600;color:#fff}',
    '.label .leak{color:#ff8893;font-weight:600;margin-top:3px}',
    '.label .leak-to{color:#ffd5d9}',
    '.label small{opacity:.7}',
    '.label .late{color:#ff6b78;font-weight:600;margin-top:4px}',
    '.eye{width:16px;height:16px;flex:none}',
    '.label.red{border-color:rgba(255,77,94,.7);color:#ffd5d9}',
    
    '@keyframes drip{0%{opacity:0;transform:translateY(-10px) scaleY(.6);filter:blur(3px)}60%{opacity:1;transform:translateY(2px) scaleY(1.05);filter:blur(0)}100%{transform:none}}',
    '.cursor{position:fixed;width:18px;height:24px;margin:-2px 0 0 -2px;opacity:0;transition:left .38s ease-out,top .38s ease-out,opacity .8s;filter:drop-shadow(0 0 6px rgba(150,185,255,.9))}',
    '.cursor.on{opacity:.7}',
    '.badges{position:fixed;top:14px;right:14px;display:flex;flex-direction:column;align-items:flex-end;gap:6px}',
    '.badge{font-size:12px;color:#e8eeff;background:rgba(10,12,24,.86);border:1px solid rgba(190,210,255,.3);border-radius:999px;padding:5px 11px 5px 9px;',
    '  display:flex;align-items:center;gap:7px;animation:drip .9s both;backdrop-filter:blur(6px)}',
    '.badge.red{border-color:rgba(255,77,94,.8)}',
    '.badge .eye{width:14px;height:14px}',
    '.badge small{opacity:.6}',
    '.chip{position:fixed;right:14px;bottom:14px;pointer-events:auto;cursor:pointer;font-size:13px;color:#fff;background:#0b0e1c;',
    '  border:1px solid rgba(190,210,255,.35);border-radius:999px;padding:8px 14px;display:none;align-items:center;gap:8px;box-shadow:0 6px 24px rgba(0,0,0,.35)}',
    '.chip.on{display:flex}',
    '.toast{position:fixed;left:50%;top:18px;transform:translateX(-50%);font-size:13px;color:#fff;background:rgba(10,12,24,.9);',
    '  border:1px solid rgba(255,77,94,.6);border-radius:8px;padding:9px 14px;opacity:0;transition:opacity .6s}',
    '.toast.on{opacity:1}',
    '.log{z-index:5;position:fixed;top:0;right:0;bottom:0;width:380px;max-width:92vw;pointer-events:auto;background:#0b0e1c;color:#e8eeff;',
    '  border-left:1px solid rgba(190,210,255,.2);transform:translateX(105%);transition:transform .45s cubic-bezier(.2,.8,.2,1);overflow:auto;padding:26px 22px}',
    '.log.on{transform:none}',
    '.log h1{font:italic 600 24px Georgia,"Times New Roman",serif;margin:0 0 4px}',
    '.log .sub{font-size:12px;opacity:.6;margin-bottom:20px}',
    '.log .w{border-top:1px solid rgba(190,210,255,.14);padding:14px 0}',
    '.log .w h2{font-size:15px;margin:0 0 2px;font-weight:600}',
    '.log .w .k{font-size:12px;opacity:.6;margin-bottom:8px}',
    '.log .w .row{font-size:13px;line-height:1.6}',
    '.log .w .bad{color:#ff6b78;font-weight:600}',
    '.log .close{position:absolute;top:18px;right:18px;cursor:pointer;opacity:.6;font-size:13px}',
    '.log .foot{font-size:12px;opacity:.5;margin-top:18px}'
  ].join('\n');

  var EYE = '<svg class="eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1.5 12S5.5 4.5 12 4.5 22.5 12 22.5 12 18.5 19.5 12 19.5 1.5 12 1.5 12Z"/><circle cx="12" cy="12" r="3.2"/></svg>';
  var HAND = '<svg viewBox="0 0 26 30"><defs><radialGradient id="g" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="#eef3ff" stop-opacity=".95"/><stop offset="1" stop-color="#9fb6ff" stop-opacity=".25"/></radialGradient></defs>' +
    '<path fill="url(#g)" stroke="rgba(220,230,255,.8)" stroke-width=".8" d="M6 2.5c1.3 0 2.2 1 2.2 2.3v9.2l1-.2V3.6c0-1.3 1-2.2 2.2-2.2s2.2 1 2.2 2.2v10l1 .1V5.2c0-1.2 1-2.1 2.1-2.1s2.1.9 2.1 2.1v9.6l.9.3V8.4c0-1.1.9-2 2-2s2 .9 2 2v10.8c0 5.6-3.6 9.6-9.1 9.6-3.6 0-6.1-1.6-8-4.7L1.2 18.2c-.6-1-.3-2.2.7-2.8.9-.5 2-.3 2.6.6l1.3 2V4.8C3.8 3.5 4.7 2.5 6 2.5Z"/></svg>';
  var ARROW = '<svg viewBox="0 0 18 24"><path fill="rgba(225,235,255,.85)" stroke="rgba(120,150,255,.9)" stroke-width="1" d="M1 1v19l5-4.6 3.4 7.6 3-1.3-3.3-7.4H16Z"/></svg>';

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function mount() {
    if (host) return;
    host = document.createElement('watchers-layer');
    root = host.attachShadow({ mode: 'closed' });
    var style = el('style'); style.textContent = CSS; root.appendChild(style);
    layer = el('div', 'layer'); root.appendChild(layer);
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'tethers'); layer.appendChild(svg);
    layer.appendChild(el('div', 'badges'));
    chip = el('div', 'chip', EYE + '<span></span>'); layer.appendChild(chip);
    W.addListener(chip, 'click', function () { toggleLog(true); });
    toast = el('div', 'toast'); layer.appendChild(toast);
    log = el('div', 'log'); layer.appendChild(log);
    document.documentElement.appendChild(host);
    requestAnimationFrame(tick);
  }

  function name(w) { return w.owner || w.key; }

  function fieldLabel(f) {
    var e = f.el, t = (e.type || '').toLowerCase();
    var hint = ((e.name || '') + ' ' + (e.id || '') + ' ' + (e.placeholder || '') + ' ' + (e.autocomplete || '') + ' ' + t).toLowerCase();
    if (/mail/.test(hint)) return 'email';
    if (/pass/.test(hint)) return 'password';
    if (/(phone|tel)/.test(hint)) return 'phone number';
    if (/(card|cc-)/.test(hint)) return 'card number';
    if (/(name)/.test(hint)) return 'name';
    if (/(address|street|postal|zip|city)/.test(hint)) return 'address';
    return 'words';
  }

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  // ---- badges and the chip --------------------------------------------------
  function badge(w) {
    if (!badges[w.key]) {
      order.push(w.key);
      var b = el('div', 'badge', EYE + '<span></span>');
      root.querySelector('.badges').appendChild(b);
      badges[w.key] = b;
      // Only a count crosses to the toolbar badge. No names, no values.
      window.postMessage({ __watchers: 'count', n: order.length }, location.origin === 'null' ? '*' : location.origin);
    }
    var b2 = badges[w.key];
    b2.querySelector('span').innerHTML = '<b>' + esc(name(w)) + '</b> <small>' + esc(w.key) + '</small>';
    b2.classList.toggle('red', w.leaks.length > 0);
    chip.classList.add('on');
    chip.querySelector('span').textContent = plural(order.length, 'watcher', 'watchers') + '. Open the Possession Log';
    return b2;
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---- ghosts on fields -------------------------------------------------------
  // One ghost per field. It types what the keystroke watchers heard, and its label
  // names every watcher that heard or took that field.
  var activeField = null;

  function ghostFor(field) {
    if (ghosts[field.id]) return ghosts[field.id];
    var g = { field: field, heard: {}, took: {}, lines: {}, shown: '', target: '', timer: null };
    g.box = el('div', 'ghost');
    g.txt = el('div', 'txt'); g.box.appendChild(g.txt);
    g.hand = el('div', 'hand', HAND); g.box.appendChild(g.hand);
    g.label = el('div', 'label');
    layer.appendChild(g.box);
    layer.appendChild(g.label);
    var cs = getComputedStyle(field.el);
    ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing'].forEach(function (p) { g.box.style[p] = cs[p]; });
    g.txt.style.paddingLeft = cs.paddingLeft;
    ghosts[field.id] = g;
    requestAnimationFrame(function () { g.box.classList.add('on'); });
    return g;
  }

  function tether(g, w) {
    if (g.lines[w.key]) return;
    var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    svg.appendChild(line);
    g.lines[w.key] = line;
  }

  function typeToward(g) {
    if (g.timer) return;
    var step = function () {
      if (g.shown === g.target) { g.timer = null; return; }
      if (g.target.indexOf(g.shown) === 0) g.shown = g.target.slice(0, g.shown.length + 1);
      else g.shown = g.shown.slice(0, -1);
      g.txt.textContent = g.shown;
      g.hand.classList.remove('tap'); void g.hand.offsetWidth; g.hand.classList.add('tap');
      g.timer = setTimeout(step, CHAR_MS);
    };
    g.timer = setTimeout(step, BEAT);
  }

  function writeLabel(g) {
    var html = '';
    var keys = Object.keys(g.heard);
    keys.forEach(function (k) {
      var w = g.heard[k];
      html += '<div><b>' + esc(w.key) + '</b> heard ' + plural(w.keys, 'keystroke', 'keystrokes') + (w.moves ? ' · ' + plural(w.moves, 'mouse move', 'mouse moves') : '') + (w.copiesPage ? ' · took a copy of this page' : '') + '</div>';
    });
    var took = Object.keys(g.took);
    if (took.length) {
      html += '<div class="leak">Your ' + fieldLabel(g.field) + ' left before Submit.</div>';
      took.forEach(function (k) {
        var l = g.took[k];
        html += '<div class="leak-to">→ ' + esc(k) + ' <small>' + (l.form === 'plain' ? 'as typed' : esc(l.form)) + ', by ' + esc(l.channel) + '</small></div>';
      });
    }
    var late = keys.concat(took).some(function (k) {
      var w = g.heard[k] || (g.took[k] && g.took[k].w);
      return w && (w.afterReject.keys || w.afterReject.requests);
    });
    if (rejected && late) html += '<div class="late">Still watching after Reject all</div>';
    g.label.innerHTML = html;
    var red = took.length > 0;
    g.label.classList.toggle('red', red);
    g.box.classList.toggle('red', red);
    Object.keys(g.lines).forEach(function (k) { g.lines[k].setAttribute('class', g.took[k] ? 'red' : ''); });
  }

  function place() {
    Object.keys(ghosts).forEach(function (id) {
      var g = ghosts[id];
      var r = g.field.el.getBoundingClientRect();
      var visible = r.width > 0 && r.bottom > 0 && r.top < innerHeight && g.field.el.isConnected;
      var active = g.field === activeField;
      g.box.style.display = visible ? '' : 'none';
      g.label.style.display = visible && active ? '' : 'none';
      g.box.classList.toggle('dim', !active);
      Object.keys(g.lines).forEach(function (k) { g.lines[k].style.display = visible && active ? '' : 'none'; });
      if (!visible) return;
      var dx = 12, dy = Math.round(r.height * 0.55);
      g.box.style.left = (r.left + dx) + 'px';
      g.box.style.top = (r.top + dy) + 'px';
      g.box.style.width = r.width + 'px';
      g.box.style.height = r.height + 'px';
      g.hand.style.left = (parseFloat(g.txt.style.paddingLeft) || 0) + measure(g) + 'px';
      // The label sits to the right of the field when there is room, else below the ghost.
      var lw = g.label.offsetWidth || 320;
      var lx, ly;
      if (r.right + dx + 24 + lw < innerWidth - 8) { lx = r.right + dx + 24; ly = r.top + dy; }
      else { lx = r.left + dx; ly = r.top + dy + r.height + 10; }
      g.label.style.left = lx + 'px';
      g.label.style.top = ly + 'px';
      Object.keys(g.lines).forEach(function (k) {
        var b = badges[k];
        if (!b) return;
        var br = b.getBoundingClientRect();
        g.lines[k].setAttribute('x1', lx + lw / 2); g.lines[k].setAttribute('y1', ly);
        g.lines[k].setAttribute('x2', br.left + 10); g.lines[k].setAttribute('y2', br.top + br.height / 2);
      });
    });
    Object.keys(cursors).forEach(function (k) {
      var c = cursors[k], b = badges[k];
      if (!b) return;
      var br = b.getBoundingClientRect();
      c.line.setAttribute('x1', c.x + 4); c.line.setAttribute('y1', c.y + 4);
      c.line.setAttribute('x2', br.left + 10); c.line.setAttribute('y2', br.top + br.height / 2);
    });
  }

  var ctx;
  function measure(g) {
    ctx = ctx || document.createElement('canvas').getContext('2d');
    var cs = g.box.style;
    ctx.font = (cs.fontWeight || '400') + ' ' + (cs.fontSize || '14px') + ' ' + (cs.fontFamily || 'sans-serif');
    return ctx.measureText(g.shown).width;
  }

  var dirty = false;
  function dirtyAll() { dirty = true; }
  function tick() {
    if (dirty) { dirty = false; Object.keys(ghosts).forEach(function (id) { writeLabel(ghosts[id]); }); }
    place();
    requestAnimationFrame(tick);
  }

  // ---- ghost cursors ----------------------------------------------------------
  function cursorFor(w) {
    if (cursors[w.key]) return cursors[w.key];
    var c = { el: el('div', 'cursor', ARROW), x: 0, y: 0 };
    c.line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    svg.appendChild(c.line);
    layer.appendChild(c.el);
    cursors[w.key] = c;
    return c;
  }

  // ---- the Possession Log ------------------------------------------------------
  function renderLog() {
    var ws = W.watchers();
    var html = '<div class="close">Close</div><h1>Possession Log</h1><div class="sub">' + esc(location.host) + ' · ' + plural(ws.length, 'watcher', 'watchers') + '</div>';
    ws.forEach(function (w) {
      html += '<div class="w"><h2>' + esc(name(w)) + '</h2><div class="k">' + esc(w.key) + ' · ' + esc(w.kind) + '</div>';
      html += '<div class="row">Heard ' + plural(w.keys, 'keystroke', 'keystrokes') + ', ' + plural(w.moves, 'mouse move', 'mouse moves') + ', ' + plural(w.other, 'click or scroll', 'clicks and scrolls') + '</div>';
      if (w.copiesPage) html += '<div class="row">Copied this page as it changed</div>';
      html += '<div class="row">Received ' + plural(w.requests, 'request', 'requests') + ', ' + Math.round(w.bytes / 1024 * 10) / 10 + ' KB</div>';
      var tally = {};
      w.leaks.forEach(function (l) {
        var line = 'Took your ' + fieldLabel(l.field) + (l.form === 'plain' ? '' : ' as ' + l.form) + ' by ' + l.channel;
        tally[line] = (tally[line] || 0) + 1;
      });
      Object.keys(tally).forEach(function (line) {
        html += '<div class="row bad">' + esc(line) + (tally[line] > 1 ? ', ' + tally[line] + ' times' : '') + '</div>';
      });
      var a = w.afterReject;
      if (rejected && (a.keys || a.moves || a.requests)) html += '<div class="row bad">After Reject all: ' + plural(a.keys, 'keystroke', 'keystrokes') + ', ' + plural(a.moves, 'move', 'moves') + ', ' + plural(a.requests, 'request', 'requests') + '</div>';
      html += '</div>';
    });
    html += '<div class="foot">Kept in this tab only. Nothing in this log ever leaves your browser.</div>';
    log.innerHTML = html;
    W.addListener(log.querySelector('.close'), 'click', function () { toggleLog(false); });
  }

  var logOpen = false, logTimer = null;
  function toggleLog(on) {
    logOpen = on == null ? !logOpen : on;
    if (logOpen) renderLog();
    log.classList.toggle('on', logOpen);
  }
  function refreshLogSoon() {
    if (!logOpen || logTimer) return;
    logTimer = setTimeout(function () { logTimer = null; if (logOpen) renderLog(); }, 250);
  }

  // ---- wiring -------------------------------------------------------------------
  function ready(fn) {
    if (document.documentElement) fn(); else W.addListener(document, 'readystatechange', fn);
  }

  ready(mount);

  W.on(function (type, d) {
    if (!root) mount();
    if (type === 'watcher' || type === 'update') { badge(d); refreshLogSoon(); return; }
    if (type === 'saw-key') {
      badge(d.watcher);
      var g = ghostFor(d.field);
      g.heard[d.watcher.key] = d.watcher;
      tether(g, d.watcher);
      activeField = d.field;
      g.target = d.value;
      typeToward(g);
      dirtyAll();
    } else if (type === 'saw-move') {
      var c = cursorFor(d.watcher);
      c.x = d.x; c.y = d.y;
      c.el.style.left = d.x + 'px'; c.el.style.top = d.y + 'px';
      c.el.classList.add('on');
      dirtyAll();
    } else if (type === 'leak') {
      badge(d.watcher);
      var g2 = ghostFor(d.leak.field);
      g2.took[d.watcher.key] = { form: d.leak.form, channel: d.leak.channel, w: d.watcher };
      tether(g2, d.watcher);
      if (!g2.target) {
        var v = d.leak.field.values[d.leak.field.values.length - 1] || '';
        g2.target = d.leak.field.secret ? v.replace(/./g, '•') : v;
        typeToward(g2);
      }
      if (!activeField) activeField = d.leak.field;
      dirtyAll();
    } else if (type === 'reject') {
      rejected = true;
      toast.textContent = 'You clicked Reject all. Watching who keeps listening.';
      toast.classList.add('on');
      setTimeout(function () { toast.classList.remove('on'); }, 3200);
      dirtyAll();
    } else if (type === 'sent') {
      dirtyAll();
    }
    refreshLogSoon();
  });

  // The toolbar button and Alt+Shift+W open the log.
  W.addListener(window, 'message', function (e) {
    if (e.source === window && e.data && e.data.__watchers === 'toggle-log') toggleLog();
  });
  W.addListener(window, 'keydown', function (e) {
    if (e.altKey && e.shiftKey && (e.key === 'W' || e.key === 'w')) toggleLog();
  }, true);
})();


