// App updates from GitHub Releases (the public SiteScanner repository).
// check():    asks GitHub for the latest release and compares it with this version.
// download(): saves the right installer for this computer to the Downloads folder, with progress.
// install():  Windows runs the new installer and quits; Mac opens the .dmg so you can drag the new app in.
// The Mac app isn't signed with an Apple Developer ID, so it can't replace itself silently.
const electron = () => require('electron'); // loaded when used, so the version helpers can be tested without Electron
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const pkg = require('../../package.json');

const events = new EventEmitter();
let latest = null;      // last result of check()
let downloaded = null;  // path of a finished download

function repo() {
  const url = (pkg.repository && (pkg.repository.url || pkg.repository)) || '';
  const m = String(url).match(/github\.com[/:]([^/]+)\/([^/.#]+)/i);
  if (!m) throw new Error('No GitHub repository is set in package.json, so updates are off.');
  return { owner: m[1], name: m[2] };
}

// "1.10.0" > "1.9.2"; ignores a leading v and pre-release tags.
function newer(a, b) {
  const p = v => String(v).replace(/^v/, '').split('-')[0].split('.').map(n => parseInt(n, 10) || 0);
  const x = p(a), y = p(b);
  for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return false;
}

// The installer that fits this computer, by the names electron-builder gives them (see artifactName in package.json).
function pickAsset(assets, platform = process.platform, arch = process.arch) {
  const list = assets || [];
  if (platform === 'darwin') {
    return list.find(a => a.name.endsWith(`-${arch}.dmg`)) || list.find(a => a.name.endsWith('.dmg')) || null;
  }
  if (platform === 'win32') {
    return list.find(a => /\.exe$/i.test(a.name) && !/blockmap/i.test(a.name)) || null;
  }
  return list.find(a => /\.AppImage$/i.test(a.name)) || null;
}

async function check() {
  const { app, net } = electron();
  const { owner, name } = repo();
  const res = await net.fetch(`https://api.github.com/repos/${owner}/${name}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'SiteScanner/' + app.getVersion() }
  });
  if (res.status === 404) throw new Error('No releases found. The repository may be private or have no published release yet.');
  if (!res.ok) throw new Error(`GitHub answered with HTTP ${res.status}.`);
  const r = await res.json();
  const asset = pickAsset(r.assets);
  latest = {
    current: app.getVersion(),
    version: String(r.tag_name || '').replace(/^v/, ''),
    available: newer(r.tag_name, app.getVersion()),
    name: r.name || r.tag_name,
    notes: String(r.body || '').slice(0, 4000),
    url: r.html_url,
    publishedAt: r.published_at,
    asset: asset ? { name: asset.name, size: asset.size, url: asset.browser_download_url } : null,
    checkedAt: new Date().toISOString()
  };
  downloaded = null;
  return latest;
}

async function download() {
  const { app, net } = electron();
  if (!latest || !latest.available) throw new Error('There is no update to download. Check for updates first.');
  if (!latest.asset) throw new Error('This release has no installer for your computer. Open the release page instead.');
  const dest = path.join(app.getPath('downloads'), latest.asset.name);
  const tmp = dest + '.part';
  const res = await net.fetch(latest.asset.url, { redirect: 'follow' });
  if (!res.ok || !res.body) throw new Error(`The download failed (HTTP ${res.status}).`);
  const total = Number(res.headers.get('content-length')) || latest.asset.size || 0;
  const out = fs.createWriteStream(tmp);
  let got = 0, lastSent = 0;
  const reader = res.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      if (!out.write(Buffer.from(value))) await new Promise(r => out.once('drain', r));
      const now = Date.now();
      if (now - lastSent > 200) { lastSent = now; events.emit('progress', { got, total, pct: total ? Math.round(got / total * 100) : null }); }
    }
  } catch (e) {
    out.destroy(); fs.rmSync(tmp, { force: true });
    throw e;
  }
  await new Promise((resolve, reject) => out.end(err => (err ? reject(err) : resolve())));
  if (total && got !== total) { fs.rmSync(tmp, { force: true }); throw new Error('The download was incomplete. Try again.'); }
  fs.renameSync(tmp, dest);
  downloaded = dest;
  events.emit('progress', { got, total, pct: 100, done: true, file: dest });
  return dest;
}

async function install() {
  const { app, shell } = electron();
  if (!downloaded || !fs.existsSync(downloaded)) throw new Error('Download the update first.');
  if (process.platform === 'win32') {
    // The installer asks where to install and replaces the old version; the app quits so files aren't in use.
    await shell.openPath(downloaded);
    setTimeout(() => app.quit(), 800);
    return { action: 'installer' };
  }
  if (process.platform === 'darwin') {
    await shell.openPath(downloaded); // mounts the .dmg in Finder
    return { action: 'dmg', file: downloaded };
  }
  shell.showItemInFolder(downloaded);
  return { action: 'folder', file: downloaded };
}

module.exports = { check, download, install, events, newer, pickAsset, repo, state: () => ({ latest, downloaded }) };
