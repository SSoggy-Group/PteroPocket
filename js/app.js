/* Pteropocket — mobile Pterodactyl/Hydrodactyl client (PWA).
 * Vanilla JS, no build step. Talks to the panel Client API with a client API key.
 */
(function () {
'use strict';

/* ---------------- utils ---------------- */
function $(s, el) { return (el || document).querySelector(s); }
function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function fmtBytes(n) {
  n = Number(n) || 0;
  if (n < 1024) return n + ' B';
  const units = ['KB', 'MB', 'GB', 'TB'];
  let i = -1;
  do { n /= 1024; i++; } while (n >= 1024 && i < units.length - 1);
  return n.toFixed(n >= 100 ? 0 : 1) + ' ' + units[i];
}
function fmtUptime(ms) {
  if (!ms || ms <= 0) return '—';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  if (d) return d + 'd ' + h + 'h ' + m + 'm';
  if (h) return h + 'h ' + m + 'm';
  return m + 'm ' + (s % 60) + 's';
}
function timeAgo(iso) {
  const t = Date.parse(iso);
  if (!t) return '';
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  return Math.floor(s / 86400) + 'd ago';
}
function stripAnsi(s) { return String(s).replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, ''); }

let toastTimer = null;
function toast(msg, kind) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = kind || '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.className = 'hidden'; }, 3200);
}

/* bottom sheet */
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheet-card').innerHTML = ''; }
function openSheet(title, items) {
  const card = $('#sheet-card');
  let html = '<div class="sheet-title">' + esc(title) + '</div>';
  items.forEach(function (it, i) {
    html += '<button class="sheet-btn' + (it.danger ? ' danger' : '') + '" data-i="' + i + '">' + esc(it.label) + '</button>';
  });
  html += '<button class="sheet-btn cancel" data-i="cancel">Cancel</button>';
  card.innerHTML = html;
  $('#sheet').classList.remove('hidden');
  $$('.sheet-btn', card).forEach(function (b) {
    b.addEventListener('click', function () {
      const i = b.getAttribute('data-i');
      closeSheet();
      if (i !== 'cancel') items[Number(i)].action && items[Number(i)].action();
    });
  });
}
function openPrompt(title, placeholder, initial, cb) {
  const card = $('#sheet-card');
  card.innerHTML =
    '<div class="sheet-title">' + esc(title) + '</div>' +
    '<input class="sheet-input" id="sheet-input" placeholder="' + esc(placeholder || '') + '" value="' + esc(initial || '') + '">' +
    '<button class="sheet-btn primary" id="sheet-ok" style="margin-top:10px">OK</button>' +
    '<button class="sheet-btn cancel" id="sheet-cancel">Cancel</button>';
  $('#sheet').classList.remove('hidden');
  const input = $('#sheet-input');
  input.focus();
  function done() {
    const v = input.value.trim();
    closeSheet();
    if (v) cb(v);
  }
  $('#sheet-ok').addEventListener('click', done);
  $('#sheet-cancel').addEventListener('click', closeSheet);
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(); });
}
$('#sheet').addEventListener('click', function (e) { if (e.target === $('#sheet')) closeSheet(); });

/* ---------------- storage / state ---------------- */
const LS_ACCOUNTS = 'pteropocket.accounts';
const LS_SESSION = 'pteropocket.session';

function loadAccounts() {
  try { return JSON.parse(localStorage.getItem(LS_ACCOUNTS) || '[]'); } catch (e) { return []; }
}
function saveAccounts(a) { localStorage.setItem(LS_ACCOUNTS, JSON.stringify(a)); }

const state = {
  account: null,       // {base, key, proxy, label, demo}
  api: null,
  servers: [],
  res: {},             // serverId -> resources attributes
  pollTimer: null,
  consoleConn: null,
  consoleServer: null,
  fileDirs: {},        // serverId -> current directory
  editing: null,       // {path}
  cmdHistory: [],
  cmdIndex: -1,
  route: { name: 'login' },
};

function setSession(acc) {
  state.account = acc;
  localStorage.setItem(LS_SESSION, JSON.stringify(acc));
  state.api = acc.demo ? PP.DemoApi.create() : PP.makeApi(acc);
}
function restoreSession() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_SESSION) || 'null');
    if (s && s.base && (s.demo || s.key)) setSession(s);
  } catch (e) { /* ignore */ }
}

/* ---------------- api helpers ---------------- */
function attrs(obj) { return (obj && obj.attributes) || obj || {}; }
function serverIdOf(s) { const a = attrs(s); return a.identifier || a.uuid; }
function statusOf(id) {
  const r = state.res[id];
  if (!r) return { state: '…', suspended: false };
  return { state: r.is_suspended ? 'suspended' : (r.current_state || 'offline'), suspended: !!r.is_suspended };
}

async function refreshResources(id) {
  try {
    const d = await state.api.resources(id);
    state.res[id] = attrs(d);
    return state.res[id];
  } catch (e) { return null; }
}

/* ---------------- router ---------------- */
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/').filter(Boolean);
  if (parts[0] === 'servers') return { name: 'servers' };
  if (parts[0] === 's' && parts[1]) return { name: 'server', id: decodeURIComponent(parts[1]), tab: parts[2] || 'console' };
  return { name: state.account ? 'servers' : 'login' };
}
window.addEventListener('hashchange', render);

function render() {
  stopPolling();
  closeConsole();
  state.route = parseHash();
  if (state.route.name === 'servers' && !state.account) state.route = { name: 'login' };
  if (state.route.name === 'login') renderLogin();
  else if (state.route.name === 'servers') renderServers();
  else if (state.route.name === 'server') renderServer(state.route.id, state.route.tab);
}

/* ---------------- login ---------------- */
const LOGO_SVG = '<svg viewBox="0 0 64 64" fill="none"><defs><linearGradient id="g" x1="0" y1="0" x2="64" y2="64"><stop stop-color="#5b8cff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="#0b111d"/><path d="M32 10c7 9.5 13 16.6 13 24a13 13 0 1 1-26 0c0-7.4 6-14.5 13-24z" fill="url(#g)"/></svg>';

function renderLogin() {
  const accounts = loadAccounts();
  $('#app').innerHTML =
    '<div class="login-wrap">' +
      '<div class="logo">' + LOGO_SVG + '</div>' +
      '<h1>Pteropocket</h1>' +
      '<p class="tagline">Your Pterodactyl / Hydrodactyl servers, in your pocket.</p>' +
      '<div class="field"><label>Panel URL</label><input id="f-base" inputmode="url" placeholder="https://panel.example.com" autocomplete="off"></div>' +
      '<div class="field"><label>Client API key</label><input id="f-key" type="password" placeholder="ptlc_…" autocomplete="off"></div>' +
      '<div class="field"><label>CORS proxy URL — optional</label><input id="f-proxy" inputmode="url" placeholder="https://pteropocket-proxy.your.workers.dev" autocomplete="off"></div>' +
      '<button class="btn primary block" id="b-connect">Connect</button>' +
      '<button class="btn ghost block" id="b-demo">Preview demo mode</button>' +
      (accounts.length ? '<div class="saved-list" id="saved"></div>' : '') +
      '<p class="hint">Create a <b>client</b> API key in your panel: top-right avatar → <b>API Credentials</b> → <b>Create Credentials</b>. ' +
      'The key is stored only in this browser and sent only to your panel (or your own proxy). ' +
      'If the panel blocks browser requests, set <b>APP_CORS_ALLOWED_ORIGINS</b> in its <i>.env</i>, or deploy the included proxy worker — see README.</p>' +
    '</div>';

  const saved = $('#saved');
  if (saved) {
    accounts.forEach(function (a) {
      const div = document.createElement('div');
      div.className = 'saved-item';
      div.innerHTML = '<span class="dot"></span><div><div class="lbl">' + esc(a.label || 'Account') + '</div><div class="url">' + esc(a.base) + '</div></div>';
      div.addEventListener('click', function () {
        setSession(a);
        location.hash = '#/servers';
      });
      saved.appendChild(div);
    });
  }

  $('#b-demo').addEventListener('click', function () {
    setSession({ demo: true, base: 'https://demo.panel', key: '', proxy: '', label: 'demo_admin' });
    location.hash = '#/servers';
  });

  $('#b-connect').addEventListener('click', async function () {
    const base = $('#f-base').value.trim();
    const key = $('#f-key').value.trim();
    const proxy = $('#f-proxy').value.trim();
    if (!base || !key) { toast('Enter panel URL and API key', 'err'); return; }
    const btn = $('#b-connect');
    btn.disabled = true; btn.textContent = 'Connecting…';
    try {
      const api = PP.makeApi({ base: base, key: key, proxy: proxy });
      const acc = await api.account();
      const label = attrs(acc).username || 'Account';
      const account = { base: api.base, key: key, proxy: proxy, label: label };
      const accounts = loadAccounts().filter(function (a) { return a.base !== account.base; });
      accounts.unshift(account);
      saveAccounts(accounts);
      setSession(account);
      toast('Connected as ' + label, 'ok');
      location.hash = '#/servers';
    } catch (e) {
      toast(e.message || 'Connection failed', 'err');
      btn.disabled = false; btn.textContent = 'Connect';
    }
  });
}

function accountSheet() {
  const items = [
    { label: 'Switch / add account', action: function () { localStorage.removeItem(LS_SESSION); state.account = null; state.api = null; location.hash = ''; render(); } },
  ];
  if (state.account && !state.account.demo) {
    items.push({
      label: 'Remove saved key & log out', danger: true,
      action: function () {
        const accounts = loadAccounts().filter(function (a) { return a.base !== state.account.base; });
        saveAccounts(accounts);
        localStorage.removeItem(LS_SESSION);
        state.account = null; state.api = null;
        location.hash = ''; render();
        toast('Logged out', 'ok');
      },
    });
  } else if (state.account && state.account.demo) {
    items.push({ label: 'Exit demo mode', danger: true, action: function () { localStorage.removeItem(LS_SESSION); state.account = null; state.api = null; location.hash = ''; render(); } });
  }
  openSheet('Account', items);
}

/* ---------------- servers list ---------------- */
async function renderServers() {
  const acc = state.account;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

  $('#app').innerHTML =
    '<header class="topbar">' +
      '<div class="brand">' + LOGO_SVG + 'Pteropocket</div>' +
      '<div class="spacer"></div>' +
      '<button class="icon-btn hidden" id="b-install" title="Install app">⤓ Install</button>' +
      '<button class="chip" id="b-account">' + (acc.demo ? '🎮 <b>demo</b>' : '👤 <b>' + esc(acc.label) + '</b>') + '</button>' +
    '</header>' +
    (isIOS && !standalone ? '<div class="ios-hint">📲 Tap <b>Share ⎋</b> → <b>Add to Home Screen</b> to install Pteropocket on your iPhone.</div>' : '') +
    '<main><div class="list-wrap">' +
      '<div class="search-box"><input id="f-search" placeholder="Search servers…"></div>' +
      '<div id="list"><div class="spinner"></div></div>' +
    '</div></main>';

  $('#b-account').addEventListener('click', accountSheet);
  if (deferredPrompt) $('#b-install').classList.remove('hidden');
  $('#b-install').addEventListener('click', async function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $('#b-install').classList.add('hidden');
  });

  $('#f-search').addEventListener('input', function () { drawServerList(this.value.trim().toLowerCase()); });

  try {
    state.servers = await state.api.servers();
  } catch (e) {
    $('#list').innerHTML = '<div class="empty">⚠️ ' + esc(e.message) + '</div>';
    return;
  }
  drawServerList('');
  // fetch live status for each server
  state.servers.forEach(function (s) { refreshResources(serverIdOf(s)).then(function () { drawServerList($('#f-search').value.trim().toLowerCase()); }); });
  startPolling(function () {
    Promise.all(state.servers.map(function (s) { return refreshResources(serverIdOf(s)); })).then(function () {
      drawServerList($('#f-search').value.trim().toLowerCase());
    });
  }, 15000);
}

function drawServerList(filter) {
  const el = $('#list');
  if (!el) return;
  const q = filter || '';
  const items = state.servers.filter(function (s) {
    const a = attrs(s);
    return !q || (a.name || '').toLowerCase().indexOf(q) !== -1 || (a.node || '').toLowerCase().indexOf(q) !== -1 || (a.identifier || '').toLowerCase().indexOf(q) !== -1;
  });
  if (!items.length) { el.innerHTML = '<div class="empty">No servers found.</div>'; return; }
  el.innerHTML = items.map(function (s) {
    const a = attrs(s);
    const id = serverIdOf(s);
    const st = statusOf(id);
    const r = state.res[id] && state.res[id].resources;
    const meta = r
      ? '<span>CPU <b>' + (r.cpu_absolute != null ? Math.round(r.cpu_absolute) + '%' : '—') + '</b></span>' +
        '<span>RAM <b>' + fmtBytes(r.memory_bytes) + (a.limits && a.limits.memory ? ' / ' + fmtBytes(a.limits.memory * 1024 * 1024) : '') + '</b></span>' +
        '<span>Disk <b>' + fmtBytes(r.disk_bytes) + (a.limits && a.limits.disk ? ' / ' + fmtBytes(a.limits.disk * 1024 * 1024) : '') + '</b></span>'
      : '<span>' + esc(a.node || '') + '</span>';
    return '<div class="card server-card" data-id="' + esc(id) + '">' +
      '<div class="row"><span class="status-dot ' + esc(st.state) + '"></span>' +
      '<div style="min-width:0"><div class="name">' + esc(a.name || id) + '</div>' +
      '<div class="sub">' + esc(a.node || '') + ' · ' + esc(a.identifier || '') + '</div></div>' +
      '<span class="badge ' + esc(st.state) + '">' + esc(st.state) + '</span></div>' +
      '<div class="meta">' + meta + '</div></div>';
  }).join('');
  $$('.server-card', el).forEach(function (c) {
    c.addEventListener('click', function () { location.hash = '#/s/' + encodeURIComponent(c.getAttribute('data-id')) + '/console'; });
  });
}

/* ---------------- server screen ---------------- */
async function renderServer(id, tab) {
  if (!['console', 'files', 'backups', 'info'].includes(tab)) tab = 'console';
  let server;
  try { server = await state.api.server(id); } catch (e) { toast(e.message, 'err'); }
  const a = attrs(server);
  if (!state.fileDirs[id]) state.fileDirs[id] = '/';

  $('#app').innerHTML =
    '<header class="topbar">' +
      '<button class="icon-btn back-btn" id="b-back">‹</button>' +
      '<div class="server-head"><div class="name">' + esc(a.name || id) + '</div>' +
      '<div class="sub">' + esc(a.node || '') + ' · ' + esc(a.identifier || id) + (state.account.demo ? ' · 🎮 demo' : '') + '</div></div>' +
      '<span class="badge" id="b-status">…</span>' +
    '</header>' +
    '<div class="powerbar">' +
      '<button class="btn" id="p-start"><span class="ic">▶</span>Start</button>' +
      '<button class="btn" id="p-stop"><span class="ic">⏹</span>Stop</button>' +
      '<button class="btn" id="p-restart"><span class="ic">⟳</span>Restart</button>' +
      '<button class="btn danger" id="p-kill"><span class="ic">✕</span>Kill</button>' +
    '</div>' +
    '<div class="statgrid" id="statgrid"></div>' +
    '<nav class="tabs">' +
      '<button data-tab="console">Console</button><button data-tab="files">Files</button><button data-tab="backups">Backups</button><button data-tab="info">Info</button>' +
    '</nav>' +
    '<main style="display:flex;min-height:0;overflow:hidden"><div id="view" style="flex:1;min-height:0;overflow-y:auto"></div></main>';

  $('#b-back').addEventListener('click', function () { location.hash = '#/servers'; });
  $$('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () { location.hash = '#/s/' + encodeURIComponent(id) + '/' + b.getAttribute('data-tab'); });
  });
  $$('.tabs button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === tab); });

  ['start', 'stop', 'restart', 'kill'].forEach(function (act) {
    $('#p-' + act).addEventListener('click', function () { powerAction(id, act); });
  });

  await refreshResources(id);
  updateServerChrome(id, a);

  startPolling(function () { refreshResources(id).then(function () { updateServerChrome(id, a); }); }, 5000);

  if (tab === 'console') renderConsoleTab(id);
  else if (tab === 'files') renderFilesTab(id);
  else if (tab === 'backups') renderBackupsTab(id);
  else renderInfoTab(id, server);
}

function updateServerChrome(id, a) {
  const st = statusOf(id);
  const badge = $('#b-status');
  if (badge) { badge.textContent = st.state; badge.className = 'badge ' + st.state; }
  const en = powerEnabled(st.state, st.suspended);
  [['start', '#p-start'], ['stop', '#p-stop'], ['restart', '#p-restart'], ['kill', '#p-kill']].forEach(function (p) {
    const b = $(p[1]); if (b) b.disabled = !en[p[0]];
  });
  const r = state.res[id] && state.res[id].resources;
  const grid = $('#statgrid');
  if (grid && r) {
    grid.innerHTML =
      statCell('CPU', Math.round(r.cpu_absolute || 0) + '<small>%</small>') +
      statCell('Memory', fmtBytes(r.memory_bytes) + (a.limits && a.limits.memory ? '<small> / ' + fmtBytes(a.limits.memory * 1024 * 1024) + '</small>' : '')) +
      statCell('Disk', fmtBytes(r.disk_bytes) + (a.limits && a.limits.disk ? '<small> / ' + fmtBytes(a.limits.disk * 1024 * 1024) + '</small>' : '')) +
      statCell('Net ↓', fmtBytes(r.network_rx_bytes)) +
      statCell('Net ↑', fmtBytes(r.network_tx_bytes)) +
      statCell('Uptime', fmtUptime(r.uptime));
  }
}
function statCell(k, v) { return '<div class="stat"><div class="k">' + esc(k) + '</div><div class="v">' + v + '</div></div>'; }

function powerEnabled(st, suspended) {
  if (suspended) return { start: false, stop: false, restart: false, kill: false };
  if (st === 'running') return { start: false, stop: true, restart: true, kill: true };
  if (st === 'offline') return { start: true, stop: false, restart: false, kill: false };
  return { start: false, stop: false, restart: false, kill: true };
}

async function powerAction(id, action) {
  const st = statusOf(id);
  const labels = { start: 'Start', stop: 'Stop', restart: 'Restart', kill: 'Kill' };
  openSheet(labels[action] + ' server?', [
    {
      label: labels[action], danger: action === 'kill' || action === 'stop',
      action: async function () {
        try {
          await state.api.power(id, action);
          toast(labels[action] + ' command sent', 'ok');
          setTimeout(function () { refreshResources(id).then(function () { const s = state.servers.find(function (x) { return serverIdOf(x) === id; }); updateServerChrome(id, s ? attrs(s) : {}); }); }, 1500);
        } catch (e) { toast(e.message, 'err'); }
      },
    },
  ]);
}

/* ---------------- console tab ---------------- */
function renderConsoleTab(id) {
  const view = $('#view');
  view.style.overflow = 'hidden';
  view.innerHTML =
    '<div class="console-wrap">' +
      '<div class="console-scroll" id="cscroll"><div class="console" id="console"></div></div>' +
      '<button class="btn small hidden" id="b-jump" style="position:absolute;right:18px;bottom:70px;z-index:5">↓ latest</button>' +
      '<form class="cmdbar" id="cmdbar"><input id="cmd" placeholder="Send command…" autocomplete="off" autocapitalize="off"><button class="btn primary" type="submit">➤</button></form>' +
    '</div>';

  const cEl = $('#console');
  const sc = $('#cscroll');
  const jump = $('#b-jump');
  let stick = true;

  sc.addEventListener('scroll', function () {
    stick = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 60;
    jump.classList.toggle('hidden', stick);
  });
  jump.addEventListener('click', function () { sc.scrollTop = sc.scrollHeight; stick = true; jump.classList.add('hidden'); });

  function append(line, cls) {
    const div = document.createElement('div');
    if (cls) div.className = cls;
    div.textContent = stripAnsi(line);
    cEl.appendChild(div);
    while (cEl.children.length > 900) cEl.removeChild(cEl.firstChild);
    if (stick) sc.scrollTop = sc.scrollHeight;
  }
  append('— connecting to console —', 't-dim');

  const handlers = {
    onReady: function () { append('— console connected —', 't-ok'); },
    onStatus: function (s) { refreshResources(id).then(function () { const sv = state.servers.find(function (x) { return serverIdOf(x) === id; }); updateServerChrome(id, sv ? attrs(sv) : {}); }); },
    onOutput: function (line) { append(line); },
    onStats: function () { refreshResources(id).then(function () { const sv = state.servers.find(function (x) { return serverIdOf(x) === id; }); updateServerChrome(id, sv ? attrs(sv) : {}); }); },
    onError: function (m) { append('⚠ ' + m, 't-err'); },
    onClose: function () {},
  };

  if (state.account.demo) state.consoleConn = PP.DemoApi.console(id, handlers);
  else state.consoleConn = PP.connectConsole(state.api, id, handlers);
  state.consoleServer = id;
  state.appendConsole = append;

  $('#cmdbar').addEventListener('submit', function (e) {
    e.preventDefault();
    const input = $('#cmd');
    const cmd = input.value.trim();
    if (!cmd) return;
    input.value = '';
    state.cmdHistory.push(cmd);
    state.cmdIndex = state.cmdHistory.length;
    if (state.consoleConn) state.consoleConn.send(cmd);
  });
  $('#cmd').addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (state.cmdIndex > 0) { state.cmdIndex--; this.value = state.cmdHistory[state.cmdIndex] || ''; }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (state.cmdIndex < state.cmdHistory.length) { state.cmdIndex++; this.value = state.cmdHistory[state.cmdIndex] || ''; }
    }
  });
}

function closeConsole() {
  if (state.consoleConn) { try { state.consoleConn.close(); } catch (e) {} }
  state.consoleConn = null;
  state.consoleServer = null;
}

/* ---------------- files tab ---------------- */
function fileIcon(f) {
  if (!f.is_file) return '📁';
  const m = f.mimetype || '';
  if (m.indexOf('image') === 0) return '🖼️';
  if (m.indexOf('text') === 0 || /\.(txt|log|json|ya?ml|xml|cfg|ini|properties|sh|md)$/i.test(f.name)) return '📄';
  if (/\.(zip|tar|gz|jar|7z|rar)$/i.test(f.name) || m.indexOf('zip') !== -1 || m.indexOf('compressed') !== -1 || m.indexOf('archive') !== -1) return '📦';
  if (m.indexOf('audio') === 0) return '🎵';
  if (m.indexOf('video') === 0) return '🎬';
  return '📄';
}

async function renderFilesTab(id) {
  const view = $('#view');
  view.style.overflow = '';
  const dir = state.fileDirs[id] || '/';
  view.innerHTML =
    '<div class="crumb" id="crumb"></div>' +
    '<div class="file-toolbar">' +
      '<button class="btn small" id="f-up">⬆ Up</button>' +
      '<button class="btn small" id="f-mkdir">📁 New folder</button>' +
      '<button class="btn small primary" id="f-upload">⤒ Upload</button>' +
      '<input type="file" id="f-files" multiple class="hidden">' +
      '<button class="btn small" id="f-refresh">⟳</button>' +
    '</div>' +
    '<div class="file-list" id="flist"><div class="spinner"></div></div>';

  drawCrumb(id, dir);

  $('#f-up').addEventListener('click', function () {
    if (dir === '/') return;
    const parts = dir.replace(/\/$/, '').split('/');
    parts.pop();
    state.fileDirs[id] = parts.length ? parts.join('/') : '/';
    renderFilesTab(id);
  });
  $('#f-refresh').addEventListener('click', function () { renderFilesTab(id); });
  $('#f-mkdir').addEventListener('click', function () {
    openPrompt('New folder in ' + dir, 'folder name', '', async function (name) {
      try { await state.api.createFolder(id, dir, name); toast('Folder created', 'ok'); renderFilesTab(id); }
      catch (e) { toast(e.message, 'err'); }
    });
  });
  $('#f-upload').addEventListener('click', function () { $('#f-files').click(); });
  $('#f-files').addEventListener('change', async function () {
    const files = Array.prototype.slice.call(this.files);
    if (!files.length) return;
    this.value = '';
    toast('Uploading ' + files.length + ' file(s)…');
    try {
      const url = await state.api.uploadUrl(id, dir);
      await state.api.uploadFiles(url, files);
      toast('Upload complete', 'ok');
      renderFilesTab(id);
    } catch (e) { toast(e.message, 'err'); }
  });

  await loadFiles(id, dir);
}

function drawCrumb(id, dir) {
  const crumb = $('#crumb');
  if (!crumb) return;
  const parts = dir.split('/').filter(Boolean);
  let html = '<button data-p="/">/</button>';
  let cur = '';
  parts.forEach(function (p) {
    cur += '/' + p;
    html += '<span class="sep">›</span><button data-p="' + esc(cur) + '">' + esc(p) + '</button>';
  });
  crumb.innerHTML = html;
  $$('button', crumb).forEach(function (b) {
    b.addEventListener('click', function () { state.fileDirs[id] = b.getAttribute('data-p'); renderFilesTab(id); });
  });
}

async function loadFiles(id, dir) {
  const flist = $('#flist');
  try {
    const d = await state.api.listFiles(id, dir);
    const entries = (d.data || []).map(attrs).sort(function (a, b) {
      if (a.is_file !== b.is_file) return a.is_file ? 1 : -1;
      return (a.name || '').localeCompare(b.name || '');
    });
    if (!flist) return;
    if (!entries.length) { flist.innerHTML = '<div class="empty">Empty folder</div>'; return; }
    flist.innerHTML = entries.map(function (f, i) {
      return '<div class="file-row" data-i="' + i + '">' +
        '<span class="fic">' + fileIcon(f) + '</span>' +
        '<div style="min-width:0"><div class="fname">' + esc(f.name) + '</div>' +
        '<div class="fsub">' + (f.is_file ? fmtBytes(f.size) + ' · ' + esc(f.mode || '') + ' · ' + timeAgo(f.modified_at) : 'folder') + '</div></div>' +
        '<button class="more">⋯</button></div>';
    }).join('');
    flist._entries = entries;
    $$('.file-row', flist).forEach(function (row) {
      const f = entries[Number(row.getAttribute('data-i'))];
      row.addEventListener('click', function (e) {
        if (e.target.classList.contains('more')) return;
        if (f.is_file) openFile(id, dir, f);
        else { state.fileDirs[id] = (dir === '/' ? '' : dir) + '/' + f.name; renderFilesTab(id); }
      });
      $('.more', row).addEventListener('click', function () { fileSheet(id, dir, f); });
    });
  } catch (e) {
    if (flist) flist.innerHTML = '<div class="empty">⚠️ ' + esc(e.message) + '</div>';
  }
}

function fileSheet(id, dir, f) {
  const full = (dir === '/' ? '' : dir) + '/' + f.name;
  const items = [];
  if (f.is_file) {
    items.push({ label: '✏️ View / edit', action: function () { openFile(id, dir, f); } });
    items.push({
      label: '⤓ Download', action: async function () {
        try { const url = await state.api.downloadUrl(id, full); const a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); toast('Downloading…', 'ok'); }
        catch (e) { toast(e.message, 'err'); }
      },
    });
    items.push({ label: '✏️ Rename', action: function () { openPrompt('Rename ' + f.name, 'new name', f.name, async function (to) { try { await state.api.renameFile(id, dir, f.name, to); toast('Renamed', 'ok'); renderFilesTab(id); } catch (e) { toast(e.message, 'err'); } }); } });
    items.push({ label: '🔒 chmod 644', action: async function () { try { await state.api.chmod(id, dir, f.name, '0644'); toast('chmod 644 done', 'ok'); } catch (e) { toast(e.message, 'err'); } } });
    items.push({ label: '🔒 chmod 755', action: async function () { try { await state.api.chmod(id, dir, f.name, '0755'); toast('chmod 755 done', 'ok'); } catch (e) { toast(e.message, 'err'); } } });
  } else {
    items.push({ label: '📂 Open', action: function () { state.fileDirs[id] = full; renderFilesTab(id); } });
    items.push({ label: '✏️ Rename', action: function () { openPrompt('Rename folder', 'new name', f.name, async function (to) { try { await state.api.renameFile(id, dir, f.name, to); toast('Renamed', 'ok'); renderFilesTab(id); } catch (e) { toast(e.message, 'err'); } }); } });
  }
  items.push({
    label: '🗜 Compress', action: async function () {
      try { await state.api.compress(id, dir, [f.name]); toast('Compressed', 'ok'); renderFilesTab(id); } catch (e) { toast(e.message, 'err'); }
    },
  });
  items.push({
    label: '🗑 Delete', danger: true, action: function () {
      openSheet('Delete ' + f.name + '?', [{
        label: 'Delete permanently', danger: true, action: async function () {
          try { await state.api.deleteFiles(id, dir, [f.name]); toast('Deleted', 'ok'); renderFilesTab(id); }
          catch (e) { toast(e.message, 'err'); }
        },
      }]);
    },
  });
  openSheet(f.name, items);
}

async function openFile(id, dir, f) {
  const full = (dir === '/' ? '' : dir) + '/' + f.name;
  const view = $('#view');
  view.style.overflow = 'hidden';
  view.innerHTML =
    '<div class="editor-wrap">' +
      '<textarea id="editor" spellcheck="false"></textarea>' +
      '<div class="editor-bar"><span class="fname">' + esc(full) + '</span>' +
      '<button class="btn small" id="e-download">⤓</button>' +
      '<button class="btn small" id="e-close">Close</button>' +
      '<button class="btn small primary" id="e-save">Save</button></div>' +
    '</div>';
  const ta = $('#editor');
  ta.value = 'Loading…';
  try { ta.value = await state.api.fileContents(id, full); } catch (e) { ta.value = '⚠ ' + e.message; }
  $('#e-close').addEventListener('click', function () { renderFilesTab(id); });
  $('#e-save').addEventListener('click', async function () {
    try { await state.api.writeFile(id, full, ta.value); toast('Saved', 'ok'); }
    catch (e) { toast(e.message, 'err'); }
  });
  $('#e-download').addEventListener('click', async function () {
    try { const url = await state.api.downloadUrl(id, full); const a = document.createElement('a'); a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); }
    catch (e) { toast(e.message, 'err'); }
  });
}

/* ---------------- backups tab ---------------- */
async function renderBackupsTab(id) {
  const view = $('#view');
  view.style.overflow = '';
  view.innerHTML =
    '<div class="section">' +
      '<button class="btn primary block" id="b-backup">＋ Create backup</button>' +
      '<div id="blist"><div class="spinner"></div></div>' +
    '</div>';
  $('#b-backup').addEventListener('click', async function () {
    const btn = $('#b-backup'); btn.disabled = true; btn.textContent = 'Creating backup…';
    try { await state.api.createBackup(id); toast('Backup started', 'ok'); await loadBackups(id); }
    catch (e) { toast(e.message, 'err'); btn.disabled = false; btn.textContent = '＋ Create backup'; }
  });
  await loadBackups(id);
}

async function loadBackups(id) {
  const blist = $('#blist');
  try {
    const d = await state.api.backups(id);
    const items = (d.data || []).map(attrs);
    if (!blist) return;
    if (!items.length) { blist.innerHTML = '<div class="empty">No backups yet.</div>'; return; }
    blist.innerHTML = items.map(function (b, i) {
      return '<div class="row-item" data-i="' + i + '">' +
        '<div style="min-width:0"><div class="ttl">' + esc(b.name || b.uuid) + '</div>' +
        '<div class="sub">' + fmtBytes(b.bytes) + ' · ' + timeAgo(b.created_at) + (b.is_successful === false ? ' · ⚠️ failed' : '') + '</div></div>' +
        '<div class="acts"><button class="btn small dl">⤓</button><button class="btn small danger del">🗑</button></div></div>';
    }).join('');
    $$('.row-item', blist).forEach(function (row) {
      const b = items[Number(row.getAttribute('data-i'))];
      $('.dl', row).addEventListener('click', async function () {
        try { const url = await state.api.backupDownloadUrl(id, b.uuid); const a = document.createElement('a'); a.href = url; a.download = (b.name || b.uuid) + '.zip'; document.body.appendChild(a); a.click(); a.remove(); toast('Downloading backup…', 'ok'); }
        catch (e) { toast(e.message, 'err'); }
      });
      $('.del', row).addEventListener('click', function () {
        openSheet('Delete backup ' + (b.name || b.uuid) + '?', [{
          label: 'Delete', danger: true, action: async function () {
            try { await state.api.deleteBackup(id, b.uuid); toast('Deleted', 'ok'); loadBackups(id); }
            catch (e) { toast(e.message, 'err'); }
          },
        }]);
      });
    });
  } catch (e) {
    if (blist) blist.innerHTML = '<div class="empty">⚠️ ' + esc(e.message) + '</div>';
  }
}

/* ---------------- info tab ---------------- */
async function renderInfoTab(id, server) {
  const view = $('#view');
  view.style.overflow = '';
  const a = attrs(server);
  const rel = (server && server.relationships) || {};
  const allocs = (rel.allocations && rel.allocations.data || []).map(attrs);
  let schedules = [];
  try { schedules = ((await state.api.schedules(id)).data || []).map(attrs); } catch (e) {}

  const lim = a.limits || {};
  view.innerHTML =
    '<div class="section">' +
      '<h3>Server</h3>' +
      kv('Name', a.name) + kv('Node', a.node) + kv('Identifier', a.identifier) + kv('UUID', a.uuid) +
      (a.description ? kv('Description', a.description) : '') +
      kv('Status', statusOf(id).state) +
      '<h3>Limits</h3>' +
      kv('Memory', lim.memory != null ? lim.memory + ' MB' : '—') +
      kv('Swap', lim.swap != null ? lim.swap + ' MB' : '—') +
      kv('Disk', lim.disk != null ? lim.disk + ' MB' : '—') +
      kv('CPU', lim.cpu != null ? lim.cpu + '%' : '—') +
      kv('Threads', lim.threads || '—') +
      '<h3>Allocations</h3>' +
      (allocs.length ? allocs.map(function (al) {
        return '<div class="row-item"><div><div class="ttl">' + esc(al.ip) + ':' + esc(al.port) + (al.is_default ? ' ⭐' : '') + '</div>' + (al.ip_alias ? '<div class="sub">' + esc(al.ip_alias) + '</div>' : '') + '</div></div>';
      }).join('') : '<div class="empty">None</div>') +
      '<h3>SFTP</h3>' +
      kv('Host', a.sftp_details ? a.sftp_details.host : '—') +
      kv('Port', a.sftp_details ? a.sftp_details.port : '—') +
      '<h3>Schedules</h3>' +
      '<div id="sched"></div>' +
    '</div>';

  function kv(k, v) { return '<div class="kv"><span class="k">' + esc(k) + '</span><span class="v">' + esc(v == null ? '—' : v) + '</span></div>'; }

  const sched = $('#sched');
  if (!schedules.length) sched.innerHTML = '<div class="empty">No schedules</div>';
  else {
    sched.innerHTML = schedules.map(function (s, i) {
      const c = s.cron || {};
      return '<div class="row-item" data-i="' + i + '"><div style="min-width:0"><div class="ttl">' + esc(s.name) + (s.is_active ? '' : ' (paused)') + '</div>' +
        '<div class="sub">cron: ' + esc([c.minute, c.hour, c.day_of_month, c.month, c.day_of_week].join(' ')) + '</div></div>' +
        '<div class="acts"><button class="btn small run">▶ Run</button></div></div>';
    }).join('');
    $$('.row-item', sched).forEach(function (row) {
      const s = schedules[Number(row.getAttribute('data-i'))];
      $('.run', row).addEventListener('click', async function () {
        try { await state.api.runSchedule(id, s.id); toast('Schedule "' + s.name + '" started', 'ok'); }
        catch (e) { toast(e.message, 'err'); }
      });
    });
  }
}

/* ---------------- polling ---------------- */
function startPolling(fn, ms) {
  stopPolling();
  state.pollTimer = setInterval(fn, ms);
}
function stopPolling() {
  if (state.pollTimer) { clearInterval(state.pollTimer); state.pollTimer = null; }
}

/* ---------------- PWA ---------------- */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  deferredPrompt = e;
  const b = $('#b-install');
  if (b && state.route.name === 'servers') b.classList.remove('hidden');
});
window.addEventListener('appinstalled', function () {
  deferredPrompt = null;
  toast('Pteropocket installed 🎉', 'ok');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () { /* optional */ });
  });
}

/* ---------------- boot ---------------- */
restoreSession();
const bootQ = new URLSearchParams(location.search);
if (bootQ.get('demo') === '1' && !state.account) {
  setSession({ demo: true, base: 'https://demo.panel', key: '', proxy: '', label: 'demo_admin' });
}
if (!location.hash) location.hash = state.account ? '#/servers' : '';
render();

})();
