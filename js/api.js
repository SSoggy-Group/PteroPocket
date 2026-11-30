/* Pteropocket — Pterodactyl / Hydrodactyl Client API wrapper.
 *
 * All REST calls go to  <panel>/api/client/*  with  Authorization: Bearer <client API key>.
 * If a CORS proxy URL is configured, requests are routed through  <proxy>?url=<encoded target>
 * (see proxy/worker.js). The console WebSocket connects directly to the panel (WebSockets
 * are not subject to CORS), using a short-lived token obtained via REST.
 */
window.PP = window.PP || {};

PP.normalizeBase = function (base) {
  if (!base) throw new Error('Panel URL is required');
  if (!/^https?:\/\//i.test(base)) base = 'https://' + base;
  return base.replace(/\/+$/, '');
};

PP.makeApi = function (opts) {
  const base = PP.normalizeBase(opts.base);
  const key = (opts.key || '').trim();
  const proxy = (opts.proxy || '').trim().replace(/\/+$/, '');

  async function raw(path, options) {
    options = options || {};
    const url = base + '/api/client' + path;
    const target = proxy ? proxy + '?url=' + encodeURIComponent(url) : url;
    const headers = Object.assign(
      { Accept: 'application/json', Authorization: 'Bearer ' + key },
      options.headers || {}
    );
    if (typeof options.body === 'string' && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    let res;
    try {
      res = await fetch(target, {
        method: options.method || 'GET',
        headers: headers,
        body: options.body,
        redirect: 'follow',
      });
    } catch (e) {
      const err = new Error(
        'Network error. Check the panel URL' +
          (proxy ? ' and proxy URL' : ' and CORS (APP_CORS_ALLOWED_ORIGINS)') +
          ' — ' + e.message
      );
      err.network = true;
      throw err;
    }
    if (res.status === 204) return { status: res.status, data: null, text: '' };
    const text = await res.text();
    let data = text;
    try { data = text ? JSON.parse(text) : null; } catch (e) { /* raw text */ }
    if (!res.ok) {
      let msg = 'HTTP ' + res.status;
      if (data && data.errors && data.errors[0]) {
        msg = data.errors[0].detail || data.errors[0].code || msg;
      } else if (typeof data === 'string' && data.length && data.length < 300) {
        msg = data;
      }
      const err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return { status: res.status, data: data, text: text };
  }

  return {
    base: base,
    key: key,
    proxy: proxy,
    raw: raw,
    req: function (path, options) { return raw(path, options).then(function (r) { return r.data; }); },
    account: function () { return this.req(''); },
    servers: function () {
      return this.req('/servers?per_page=100&include=allocations').then(function (d) {
        return (d && d.data) || [];
      });
    },
    server: function (id) { return this.req('/servers/' + encodeURIComponent(id)); },
    resources: function (id) { return this.req('/servers/' + encodeURIComponent(id) + '/resources'); },
    power: function (id, action) {
      return this.req('/servers/' + encodeURIComponent(id) + '/power', {
        method: 'POST', body: JSON.stringify({ action: action }),
      });
    },
    websocket: function (id) { return this.req('/servers/' + encodeURIComponent(id) + '/websocket'); },
    listFiles: function (id, directory) {
      return this.req('/servers/' + encodeURIComponent(id) + '/files/list?directory=' + encodeURIComponent(directory));
    },
    fileContents: function (id, file) {
      return raw.call(this, '/servers/' + encodeURIComponent(id) + '/files/contents?file=' + encodeURIComponent(file))
        .then(function (r) { return r.text; });
    },
    writeFile: function (id, file, content) {
      return raw.call(this, '/servers/' + encodeURIComponent(id) + '/files/write?file=' + encodeURIComponent(file), {
        method: 'POST', body: content, headers: { 'Content-Type': 'text/plain' },
      });
    },
    deleteFiles: function (id, root, files) {
      return this.req('/servers/' + encodeURIComponent(id) + '/files/delete', {
        method: 'POST', body: JSON.stringify({ root: root, files: files }),
      });
    },
    renameFile: function (id, root, from, to) {
      return this.req('/servers/' + encodeURIComponent(id) + '/files/rename', {
        method: 'POST', body: JSON.stringify({ root: root, files: [{ from: from, to: to }] }),
      });
    },
    createFolder: function (id, root, name) {
      return this.req('/servers/' + encodeURIComponent(id) + '/files/create-folder', {
        method: 'POST', body: JSON.stringify({ root: root, name: name }),
      });
    },
    compress: function (id, root, files) {
      return this.req('/servers/' + encodeURIComponent(id) + '/files/compress', {
        method: 'POST', body: JSON.stringify({ root: root, files: files }),
      });
    },
    decompress: function (id, root, file) {
      return this.req('/servers/' + encodeURIComponent(id) + '/files/decompress', {
        method: 'POST', body: JSON.stringify({ root: root, file: file }),
      });
    },
    chmod: function (id, root, file, mode) {
      return this.req('/servers/' + encodeURIComponent(id) + '/files/chmod', {
        method: 'POST', body: JSON.stringify({ root: root, files: [{ file: file, mode: mode }] }),
      });
    },
    downloadUrl: function (id, file) {
      return this.req('/servers/' + encodeURIComponent(id) + '/files/download?file=' + encodeURIComponent(file))
        .then(function (d) { return d.attributes.url; });
    },
    uploadUrl: function (id, directory) {
      return this.req('/servers/' + encodeURIComponent(id) + '/files/upload?directory=' + encodeURIComponent(directory))
        .then(function (d) { return d.attributes.url; });
    },
    uploadFiles: function (uploadUrl, files) {
      // uploadUrl is a pre-signed URL on the panel/wings; route through proxy if set.
      const target = proxy ? proxy + '?url=' + encodeURIComponent(uploadUrl) : uploadUrl;
      const fd = new FormData();
      for (let i = 0; i < files.length; i++) fd.append('files', files[i], files[i].name);
      return fetch(target, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key }, // do NOT set Content-Type (multipart boundary)
        body: fd,
      }).then(function (res) {
        if (!res.ok) throw new Error('Upload failed: HTTP ' + res.status);
        return res;
      });
    },
    backups: function (id) { return this.req('/servers/' + encodeURIComponent(id) + '/backups'); },
    createBackup: function (id) {
      return this.req('/servers/' + encodeURIComponent(id) + '/backups', { method: 'POST', body: '{}' });
    },
    deleteBackup: function (id, uuid) {
      return this.req('/servers/' + encodeURIComponent(id) + '/backups/' + encodeURIComponent(uuid), { method: 'DELETE' });
    },
    backupDownloadUrl: function (id, uuid) {
      return this.req('/servers/' + encodeURIComponent(id) + '/backups/' + encodeURIComponent(uuid) + '/download')
        .then(function (d) { return d.attributes.url; });
    },
    schedules: function (id) { return this.req('/servers/' + encodeURIComponent(id) + '/schedules'); },
    runSchedule: function (id, sid) {
      return this.req('/servers/' + encodeURIComponent(id) + '/schedules/' + encodeURIComponent(sid) + '/run', { method: 'POST' });
    },
  };
};

/* Open the live console WebSocket for a server. Returns { send(cmd), close() }. */
PP.connectConsole = function (api, serverId, handlers) {
  let ws = null;
  let closed = false;
  let reconnectTimer = null;

  async function open() {
    let data;
    try {
      data = (await api.websocket(serverId)).data;
    } catch (e) {
      handlers.onError && handlers.onError('Could not get console token: ' + e.message);
      if (!closed) reconnectTimer = setTimeout(open, 5000);
      return;
    }
    try { ws = new WebSocket(data.socket); } catch (e) { return; }
    ws.onopen = function () {
      ws.send(JSON.stringify({ event: 'auth', args: [data.token] }));
    };
    ws.onmessage = async function (ev) {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      const name = msg.event;
      const args = msg.args || [];
      if (name === 'auth success') handlers.onReady && handlers.onReady();
      else if (name === 'status') handlers.onStatus && handlers.onStatus(args[0]);
      else if (name === 'console output') handlers.onOutput && handlers.onOutput(String(args[0] == null ? '' : args[0]));
      else if (name === 'stats') handlers.onStats && handlers.onStats(args[0] || {});
      else if (name === 'token expiring') {
        try {
          const d = (await api.websocket(serverId)).data;
          if (ws && ws.readyState === 1) ws.send(JSON.stringify({ event: 'auth', args: [d.token] }));
        } catch (e) { /* ignore */ }
      } else if (name === 'token expired') {
        if (!closed) { try { ws.close(); } catch (e) {} open(); }
      } else if (name === 'daemon error') {
        handlers.onError && handlers.onError((args[0] && (args[0].message || JSON.stringify(args[0]))) || 'Daemon error');
      }
    };
    ws.onclose = function () {
      handlers.onClose && handlers.onClose();
      if (!closed) reconnectTimer = setTimeout(open, 3000);
    };
    ws.onerror = function () { /* onclose follows */ };
  }

  open();
  return {
    send: function (cmd) {
      if (ws && ws.readyState === 1) ws.send(JSON.stringify({ event: 'send command', args: [cmd] }));
    },
    close: function () {
      closed = true;
      clearTimeout(reconnectTimer);
      try { ws && ws.close(); } catch (e) {}
    },
  };
};
