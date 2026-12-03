// The only bridge between the app's screens and the main process.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const call = (ch, ...args) => ipcRenderer.invoke(ch, ...args).then(r => { if (!r.ok) throw new Error(r.error); return r.data; });

contextBridge.exposeInMainWorld('ds', {
  info: () => call('app:info'),
  scan: {
    start: opts => call('scan:start', opts),
    cancel: id => call('scan:cancel', id),
    list: () => call('scan:list'),
    get: (site, id) => call('scan:get', site, id),
    remove: (site, id) => call('scan:delete', site, id),
    onProgress: fn => { const h = (_e, p) => fn(p); ipcRenderer.on('scan:progress', h); return () => ipcRenderer.removeListener('scan:progress', h); },
    onDone: fn => { const h = (_e, p) => fn(p); ipcRenderer.on('scan:done', h); return () => ipcRenderer.removeListener('scan:done', h); }
  },
  fix: {
    set: (site, id, key, patch) => call('fix:set', site, id, key, patch),
    preview: (wcId, css) => call('fix:preview', wcId, css),
    unpreview: (wcId, key) => call('fix:unpreview', wcId, key),
    ai: (site, id, key, ctx) => call('fix:ai', site, id, key, ctx)
  },
  review: {
    run: (site, id, page) => call('review:run', site, id, page),
    copy: (site, id, page) => call('review:copy', site, id, page),
    test: () => call('ai:test')
  },
  kb: {
    list: () => call('kb:list'),
    add: (url, title) => call('kb:add', url, title),
    addFile: () => call('kb:addFile'),
    brand: (id, on) => call('kb:brand', id, on),
    remove: id => call('kb:remove', id),
    fetch: id => call('kb:fetch', id),
    preview: id => call('kb:preview', id)
  },
  settings: {
    get: () => call('settings:get'),
    save: patch => call('settings:save', patch),
    setSecret: (name, value) => call('secret:set', name, value),
    pickServiceAccount: () => call('secret:pickFile')
  },
  session: {
    signIn: url => call('session:signin', url),
    clear: () => call('session:clear')
  },
  report: {
    exportScan: (site, id, format) => call('report:export', site, id, format),
    list: () => call('report:list'),
    open: f => call('report:open', f),
    reveal: f => call('report:reveal', f),
    saveAs: f => call('report:saveAs', f)
  },
  focus: { plan: messages => call('focus:plan', messages) },
  local: {
    pick: kind => call('local:pick', kind),
    import: paths => call('local:import', paths),
    // dropped files: their real path on disk
    pathFor: file => webUtils.getPathForFile(file)
  },
  update: {
    check: () => call('update:check'),
    state: () => call('update:state'),
    download: () => call('update:download'),
    install: () => call('update:install'),
    onStatus: fn => { const h = (_e, p) => fn(p); ipcRenderer.on('update:status', h); return () => ipcRenderer.removeListener('update:status', h); },
    onProgress: fn => { const h = (_e, p) => fn(p); ipcRenderer.on('update:progress', h); return () => ipcRenderer.removeListener('update:progress', h); }
  },
  storage: {
    usage: () => call('storage:usage'),
    open: () => call('storage:open'),
    clear: what => call('storage:clear', what)
  },
  about: () => call('about:info'),
  openExternal: url => call('open:external', url)
});
