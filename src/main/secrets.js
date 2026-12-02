// API keys and cloud credentials, encrypted with Electron safeStorage
// (macOS Keychain, Windows DPAPI, libsecret on Linux). Plain text never touches the disk.
const { safeStorage } = require('electron');
const store = require('./store');

const FILE = () => store.p('secrets.json');

function available() { return safeStorage.isEncryptionAvailable(); }

function setSecret(name, value) {
  const all = store.readJSON(FILE(), {});
  if (!value) delete all[name];
  else {
    if (!available()) throw new Error('This computer has no secure storage available, so the key cannot be saved safely.');
    all[name] = safeStorage.encryptString(String(value)).toString('base64');
  }
  store.writeJSON(FILE(), all);
}

function getSecret(name) {
  const all = store.readJSON(FILE(), {});
  if (!all[name]) return '';
  try { return safeStorage.decryptString(Buffer.from(all[name], 'base64')); } catch (e) { return ''; }
}

// For the Settings screen: which secrets are set, and a masked hint. Never the value.
function describe() {
  const all = store.readJSON(FILE(), {});
  const out = {};
  for (const k of Object.keys(all)) {
    const v = getSecret(k);
    out[k] = v ? (v.length > 10 ? v.slice(0, 7) + '…' + v.slice(-4) : 'saved') : '';
  }
  return out;
}

module.exports = { available, setSecret, getSecret, describe };
