/* Pteropocket — demo mode: a mock panel so you can preview the UI without connecting.
 * Exposes PP.DemoApi.create() returning the same interface as PP.makeApi(),
 * plus PP.DemoApi.console(serverId, handlers) mimicking PP.connectConsole().
 */
window.PP = window.PP || {};

PP.DemoApi = (function () {
  const servers = [
    { identifier: 'd3mo1aaa', uuid: 'd3mo1aaa-0000-4000-8000-000000000001', name: 'Survival SMP', node: 'Node EU-1', description: 'Our cozy Minecraft server', limits: { memory: 4096, swap: 0, disk: 10240, cpu: 200, threads: '0-3' }, feature_limits: { databases: 2, allocations: 2, backups: 5 }, is_suspended: false },
    { identifier: 'd3mo2bbb', uuid: 'd3mo2bbb-0000-4000-8000-000000000002', name: 'Creative Build', node: 'Node EU-1', description: 'Creative plots & worldedit', limits: { memory: 2048, swap: 0, disk: 5120, cpu: 100, threads: '0-1' }, feature_limits: { databases: 1, allocations: 1, backups: 3 }, is_suspended: false },
    { identifier: 'd3mo3ccc', uuid: 'd3mo3ccc-0000-4000-8000-000000000003', name: 'Rust Test Server', node: 'Node US-2', description: '', limits: { memory: 8192, swap: 0, disk: 20480, cpu: 400, threads: '0-7' }, feature_limits: { databases: 0, allocations: 1, backups: 10 }, is_suspended: true },
  ];
  const states = { d3mo1aaa: 'running', d3mo2bbb: 'offline', d3mo3ccc: 'offline' };
  const memUse = { d3mo1aaa: 2.4 * 1e9, d3mo2bbb: 0, d3mo3ccc: 0 };
  const fs = {
    '/': [
      { name: 'server.jar', is_file: true, size: 48211223, mode: '0755', mimetype: 'application/java-archive', modified_at: '2026-05-01T10:00:00Z' },
      { name: 'plugins', is_file: false, size: 0, mode: '0755', mimetype: 'httpd/unix-directory', modified_at: '2026-05-02T09:12:00Z' },
      { name: 'world', is_file: false, size: 0, mode: '0755', mimetype: 'httpd/unix-directory', modified_at: '2026-05-03T18:44:00Z' },
      { name: 'server.properties', is_file: true, size: 2841, mode: '0644', mimetype: 'text/plain', modified_at: '2026-04-28T22:01:00Z' },
      { name: 'logs', is_file: false, size: 0, mode: '0755', mimetype: 'httpd/unix-directory', modified_at: '2026-05-04T06:30:00Z' },
      { name: 'start.sh', is_file: true, size: 312, mode: '0755', mimetype: 'text/x-shellscript', modified_at: '2026-04-20T08:00:00Z' },
    ],
    '/plugins': [
      { name: 'worldedit.jar', is_file: true, size: 5211043, mode: '0644', mimetype: 'application/java-archive', modified_at: '2026-05-02T09:12:00Z' },
      { name: 'essentialsx.jar', is_file: true, size: 2102233, mode: '0644', mimetype: 'application/java-archive', modified_at: '2026-05-02T09:13:00Z' },
    ],
    '/world': [
      { name: 'level.dat', is_file: true, size: 18822, mode: '0644', mimetype: 'application/octet-stream', modified_at: '2026-05-03T18:44:00Z' },
      { name: 'region', is_file: false, size: 0, mode: '0755', mimetype: 'httpd/unix-directory', modified_at: '2026-05-03T18:44:00Z' },
    ],
    '/logs': [
      { name: 'latest.log', is_file: true, size: 1204552, mode: '0644', mimetype: 'text/plain', modified_at: '2026-05-04T06:30:00Z' },
    ],
  };
  const fileContents = {
    '/server.properties': '#Minecraft server properties\nmotd=Welcome to Survival SMP!\nmax-players=20\nonline-mode=true\ndifficulty=normal\n',
    '/start.sh': '#!/bin/sh\njava -Xms1G -Xmx4G -jar server.jar nogui\n',
  };
  const backups = {
    d3mo1aaa: [
      { uuid: 'bk-1', name: 'weekly-2026-05-01', bytes: 734003200, is_successful: true, created_at: '2026-05-01T03:00:00Z' },
      { uuid: 'bk-2', name: 'before-update', bytes: 701235200, is_successful: true, created_at: '2026-04-27T21:15:00Z' },
    ],
  };
  const schedules = {
    d3mo1aaa: [
      { id: 7, name: 'Daily restart', cron: { minute: '0', hour: '4', day_of_month: '*', month: '*', day_of_week: '*' }, is_active: true, only_when_online: true },
      { id: 8, name: 'Backup every 6h', cron: { minute: '0', hour: '*/6', day_of_month: '*', month: '*', day_of_week: '*' }, is_active: true, only_when_online: false },
    ],
  };

  function list(dir) {
    const entries = fs[dir] || [];
    return { object: 'list', data: entries.map(function (e) { return { object: 'file_object', attributes: Object.assign({ name: e.name }, e) }; }) };
  }

  function create() {
    const api = {
      base: 'https://demo.panel', key: 'demo', proxy: '',
      raw: function (path, options) {
        options = options || {};
        return new Promise(function (resolve) {
          setTimeout(function () {
            const body = options.body ? JSON.parse(options.body) : null;
            resolve({ status: 200, data: handle(path, options.method || 'GET', body), text: '' });
          }, 250);
        });
      },
    };
    function handle(path, method, body) {
      let m;
      if (path === '' ) return { object: 'user', attributes: { uuid: 'u1', username: 'demo_admin', email: 'demo@example.com', root_admin: true } };
      if (path === '/servers?per_page=100&include=allocations') {
        return { object: 'list', data: servers.map(function (s) { return { object: 'server', attributes: Object.assign({}, s, { sftp_details: { host: 'demo.panel', port: 2022 } }) }; }), meta: { pagination: { total: servers.length } } };
      }
      if ((m = path.match(/^\/servers\/([^/]+)$/))) {
        const s = servers.find(function (x) { return x.identifier === m[1]; });
        return { object: 'server', attributes: Object.assign({}, s, { sftp_details: { host: 'demo.panel', port: 2022 } }), relationships: { allocations: { data: [{ attributes: { ip: '95.216.0.1', ip_alias: 'mc.demo.panel', port: 25565, is_default: true } }] } } };
      }
      if ((m = path.match(/^\/servers\/([^/]+)\/resources$/))) {
        const id = m[1];
        if (states[id] === 'running') memUse[id] = Math.min(3.6e9, memUse[id] + (Math.random() - 0.45) * 2e8);
        return { object: 'stats', attributes: { current_state: states[id], is_suspended: servers.find(s => s.identifier === id).is_suspended, resources: {
          memory_bytes: states[id] === 'running' ? memUse[id] : 0,
          disk_bytes: 3.2e9 + (id === 'd3mo1aaa' ? 0 : 1e9),
          cpu_absolute: states[id] === 'running' ? Math.round(8 + Math.random() * 40) : 0,
          network_rx_bytes: 1.2e9, network_tx_bytes: 2.3e9, uptime: states[id] === 'running' ? 3 * 86400000 + 51230000 : 0,
        } } };
      }
      if ((m = path.match(/^\/servers\/([^/]+)\/power$/)) && method === 'POST') {
        const id = m[1];
        const a = body.action;
        if (a === 'start') states[id] = 'running';
        if (a === 'stop' || a === 'kill') states[id] = 'offline';
        if (a === 'restart') states[id] = 'running';
        return null;
      }
      if ((m = path.match(/^\/servers\/([^/]+)\/websocket$/))) return { data: { token: 'demo-token', socket: 'wss://demo.invalid/ws' } };
      if ((m = path.match(/^\/servers\/([^/]+)\/files\/list\?directory=(.*)$/))) return list(decodeURIComponent(m[2]));
      if ((m = path.match(/^\/servers\/([^/]+)\/files\/contents\?file=(.*)$/))) return null; // handled via fileContents
      if ((m = path.match(/^\/servers\/([^/]+)\/files\/delete$/)) && method === 'POST') {
        const dir = body.root;
        fs[dir] = (fs[dir] || []).filter(function (e) { return body.files.indexOf(e.name) === -1; });
        return null;
      }
      if ((m = path.match(/^\/servers\/([^/]+)\/files\/rename$/)) && method === 'POST') {
        const dir = body.root, f = body.files[0];
        const e = (fs[dir] || []).find(function (x) { return x.name === f.from; });
        if (e) e.name = f.to;
        return null;
      }
      if ((m = path.match(/^\/servers\/([^/]+)\/files\/create-folder$/)) && method === 'POST') {
        fs[body.root] = fs[body.root] || [];
        fs[body.root].push({ name: body.name, is_file: false, size: 0, mode: '0755', mimetype: 'httpd/unix-directory', modified_at: new Date().toISOString() });
        return null;
      }
      if ((m = path.match(/^\/servers\/([^/]+)\/backups$/))) {
        if (method === 'POST') { (backups[m[1]] = backups[m[1]] || []).unshift({ uuid: 'bk-' + Date.now(), name: 'manual-' + new Date().toISOString().slice(0, 10), bytes: 720000000, is_successful: true, created_at: new Date().toISOString() }); return { attributes: {} }; }
        return { object: 'list', data: (backups[m[1]] || []).map(function (b) { return { object: 'backup', attributes: b }; }) };
      }
      if ((m = path.match(/^\/servers\/([^/]+)\/schedules$/))) {
        return { object: 'list', data: (schedules[m[1]] || []).map(function (s) { return { object: 'schedule', attributes: s }; }) };
      }
      if ((m = path.match(/^\/servers\/([^/]+)\/schedules\/(\d+)\/run$/))) return null;
      return null;
    }
    api.req = function (path, options) { return api.raw(path, options).then(function (r) { return r.data; }); };
    api.account = function () { return api.req(''); };
    api.servers = function () { return api.req('/servers?per_page=100&include=allocations').then(function (d) { return d.data; }); };
    api.server = function (id) { return api.req('/servers/' + id); };
    api.resources = function (id) { return api.req('/servers/' + id + '/resources'); };
    api.power = function (id, action) { return api.req('/servers/' + id + '/power', { method: 'POST', body: JSON.stringify({ action: action }) }); };
    api.websocket = function (id) { return api.req('/servers/' + id + '/websocket'); };
    api.listFiles = function (id, dir) { return api.req('/servers/' + id + '/files/list?directory=' + encodeURIComponent(dir)); };
    api.fileContents = function (id, file) { return Promise.resolve(fileContents[file] || ('Demo file: ' + file + '\n(binary or empty in demo mode)')); };
    api.writeFile = function (id, file, content) { fileContents[file] = content; return Promise.resolve({ status: 204 }); };
    api.deleteFiles = function (id, root, files) { return api.req('/servers/' + id + '/files/delete', { method: 'POST', body: JSON.stringify({ root: root, files: files }) }); };
    api.renameFile = function (id, root, from, to) { return api.req('/servers/' + id + '/files/rename', { method: 'POST', body: JSON.stringify({ root: root, files: [{ from: from, to: to }] }) }); };
    api.createFolder = function (id, root, name) { return api.req('/servers/' + id + '/files/create-folder', { method: 'POST', body: JSON.stringify({ root: root, name: name }) }); };
    api.compress = function () { return Promise.resolve({ attributes: { name: 'archive.zip' } }); };
    api.decompress = function () { return Promise.resolve({}); };
    api.chmod = function () { return Promise.resolve({}); };
    api.downloadUrl = function () { return Promise.resolve('https://demo.invalid/download'); };
    api.uploadUrl = function () { return Promise.resolve('https://demo.invalid/upload'); };
    api.uploadFiles = function () { return Promise.resolve({ ok: true }); };
    api.backups = function (id) { return api.req('/servers/' + id + '/backups'); };
    api.createBackup = function (id) { return api.req('/servers/' + id + '/backups', { method: 'POST', body: '{}' }); };
    api.deleteBackup = function (id, uuid) { return api.req('/servers/' + id + '/backups/' + uuid, { method: 'DELETE' }); };
    api.backupDownloadUrl = function () { return Promise.resolve('https://demo.invalid/backup.zip'); };
    api.schedules = function (id) { return api.req('/servers/' + id + '/schedules'); };
    api.runSchedule = function (id, sid) { return api.req('/servers/' + id + '/schedules/' + sid + '/run', { method: 'POST' }); };
    return api;
  }

  /* Fake live console: prints boot log, echoes commands with canned replies. */
  function console_(serverId, handlers) {
    const boot = [
      '[Server] Starting server…',
      '[Server] Loading properties',
      '[Server] Preparing level "world"',
      '[Server] Done (4.213s)! For help, type "help"',
      '[Server] UUID of player Steve: d3mo-uuid',
    ];
    let i = 0;
    const timers = [];
    timers.push(setTimeout(function tick() {
      if (i < boot.length) { handlers.onOutput && handlers.onOutput(boot[i++]); timers.push(setTimeout(tick, 350)); }
      else timers.push(setTimeout(tick, 4000 + Math.random() * 4000));
    }, 300));
    handlers.onStatus && handlers.onStatus(states[serverId] || 'running');
    handlers.onReady && handlers.onReady();
    setTimeout(function () {
      handlers.onStats && handlers.onStats({ cpu_absolute: 12, memory_bytes: memUse[serverId] || 0, disk_bytes: 3e9, uptime: 123456000 });
    }, 800);
    return {
      send: function (cmd) {
        handlers.onOutput && handlers.onOutput('> ' + cmd);
        const reply = cmd === 'list' ? 'There are 2 of a max of 20 players online: Steve, Alex'
          : cmd === 'help' ? 'help: shows this. list: players. say <msg>: broadcast. stop: stops the server.'
          : cmd.indexOf('say ') === 0 ? '[Server] ' + cmd.slice(4)
          : 'Unknown command. Type "help" for help.';
        setTimeout(function () { handlers.onOutput && handlers.onOutput('[Server] ' + reply); }, 400);
      },
      close: function () { timers.forEach(clearTimeout); },
    };
  }

  return { create: create, console: console_ };
})();
