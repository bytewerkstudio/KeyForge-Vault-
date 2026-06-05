const { app, BrowserWindow, clipboard, dialog, ipcMain, shell } = require('electron');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');

const PRODUCT_NAME = 'KeyForge Vault';
const FILE_FORMAT = 'studio.bytewerk.keyforge-vault';
const FILE_VERSION = 1;
const DEFAULT_ITERATIONS = 600000;
const FILE_FILTERS = [{ name: 'KeyForge Vault', extensions: ['kfvault'] }];

let mainWindow = null;
let session = null;
let clipboardTimer = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1080,
    minHeight: 720,
    title: PRODUCT_NAME,
    backgroundColor: '#101522',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('mailto:')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  app.setAppUserModelId('studio.bytewerk.keyforgevault');
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  clearClipboardTimer();
  lockSession();
});

function ok(value = {}) {
  return { ok: true, ...value };
}

function fail(message, code = 'APP_ERROR') {
  return { ok: false, code, message };
}

function requireUnlocked() {
  if (!session || !session.key || !session.filePath || !session.data) {
    throw new Error('The vault is locked.');
  }
}

function normalizeText(value, max = 5000) {
  if (typeof value !== 'string') return '';
  return value.slice(0, max);
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) return [];
  return tags
    .map((tag) => normalizeText(tag, 36).trim())
    .filter(Boolean)
    .slice(0, 24);
}

function normalizeRecord(record) {
  const now = new Date().toISOString();
  const id = normalizeText(record.id, 80) || crypto.randomUUID();

  return {
    id,
    title: normalizeText(record.title, 160).trim() || 'Untitled login',
    username: normalizeText(record.username, 260).trim(),
    password: normalizeText(record.password, 4096),
    url: normalizeText(record.url, 500).trim(),
    category: normalizeText(record.category, 80).trim() || 'Personal',
    tags: normalizeTags(record.tags),
    notes: normalizeText(record.notes, 5000),
    favorite: Boolean(record.favorite),
    createdAt: normalizeText(record.createdAt, 40) || now,
    updatedAt: normalizeText(record.updatedAt, 40) || now,
    passwordUpdatedAt: normalizeText(record.passwordUpdatedAt, 40) || now,
    lastUsedAt: normalizeText(record.lastUsedAt, 40)
  };
}

function normalizeSettings(settings = {}) {
  const autoLockMinutes = Number(settings.autoLockMinutes);
  const clipboardClearSeconds = Number(settings.clipboardClearSeconds);
  const auditStaleDays = Number(settings.auditStaleDays);

  return {
    autoLockMinutes: clampInteger(autoLockMinutes, 1, 120, 10),
    clipboardClearSeconds: clampInteger(clipboardClearSeconds, 5, 120, 20),
    auditStaleDays: clampInteger(auditStaleDays, 30, 730, 180),
    defaultCategory: normalizeText(settings.defaultCategory, 80).trim() || 'Personal',
    defaultPreset: normalizeText(settings.defaultPreset, 40).trim() || 'strong'
  };
}

function clampInteger(value, min, max, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function sanitizeVaultData(data = {}) {
  const now = new Date().toISOString();
  const records = Array.isArray(data.records) ? data.records.map(normalizeRecord) : [];

  return {
    vaultId: normalizeText(data.vaultId, 80) || crypto.randomUUID(),
    name: normalizeText(data.name, 120).trim() || 'My KeyForge Vault',
    createdAt: normalizeText(data.createdAt, 40) || now,
    updatedAt: now,
    masterHint: normalizeText(data.masterHint, 220).trim(),
    records,
    settings: normalizeSettings(data.settings)
  };
}

function publicSession() {
  requireUnlocked();
  return {
    filePath: session.filePath,
    envelope: {
      format: session.envelope.format,
      version: session.envelope.version,
      product: session.envelope.product,
      createdAt: session.envelope.createdAt,
      updatedAt: session.envelope.updatedAt,
      kdf: {
        algorithm: session.envelope.kdf.algorithm,
        iterations: session.envelope.kdf.iterations
      },
      cipher: {
        algorithm: session.envelope.cipher.algorithm
      }
    },
    data: session.data
  };
}

function lockSession() {
  if (session && session.key) {
    session.key.fill(0);
  }
  session = null;
}

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

async function readAppSettings() {
  try {
    const raw = await fs.readFile(settingsPath(), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      lastVaultPath: normalizeText(parsed.lastVaultPath, 2000)
    };
  } catch {
    return { lastVaultPath: '' };
  }
}

async function writeAppSettings(settings) {
  const safe = {
    lastVaultPath: normalizeText(settings.lastVaultPath, 2000)
  };
  await fs.mkdir(path.dirname(settingsPath()), { recursive: true });
  await fs.writeFile(settingsPath(), JSON.stringify(safe, null, 2), 'utf8');
}

function deriveKey(masterPassword, salt, iterations) {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(masterPassword, salt, iterations, 32, 'sha256', (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

async function encryptVaultData(data, filePath, key, kdf, envelopeMeta = {}) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const payload = Buffer.from(JSON.stringify(data), 'utf8');
  const encrypted = Buffer.concat([cipher.update(payload), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const now = new Date().toISOString();

  const envelope = {
    format: FILE_FORMAT,
    version: FILE_VERSION,
    product: PRODUCT_NAME,
    createdAt: envelopeMeta.createdAt || now,
    updatedAt: now,
    kdf: {
      algorithm: 'pbkdf2-sha256',
      iterations: kdf.iterations,
      salt: kdf.salt.toString('base64')
    },
    cipher: {
      algorithm: 'aes-256-gcm',
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64')
    },
    payload: encrypted.toString('base64')
  };

  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(envelope, null, 2), { encoding: 'utf8', mode: 0o600 });
  return envelope;
}

async function decryptVaultFile(filePath, masterPassword) {
  const raw = await fs.readFile(filePath, 'utf8');
  const envelope = JSON.parse(raw);
  validateEnvelope(envelope);

  const salt = Buffer.from(envelope.kdf.salt, 'base64');
  const key = await deriveKey(masterPassword, salt, envelope.kdf.iterations);

  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(envelope.cipher.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(envelope.cipher.authTag, 'base64'));

    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.payload, 'base64')),
      decipher.final()
    ]);

    const data = sanitizeVaultData(JSON.parse(decrypted.toString('utf8')));
    return {
      key,
      data,
      envelope,
      kdf: {
        iterations: envelope.kdf.iterations,
        salt
      }
    };
  } catch (error) {
    key.fill(0);
    throw new Error('Unlock failed. Check the selected file and master password.');
  }
}

function validateEnvelope(envelope) {
  if (!envelope || typeof envelope !== 'object') {
    throw new Error('This is not a valid KeyForge Vault file.');
  }
  if (envelope.format !== FILE_FORMAT || envelope.version !== FILE_VERSION) {
    throw new Error('This vault format is not supported by this version of KeyForge Vault.');
  }
  if (envelope.kdf?.algorithm !== 'pbkdf2-sha256') {
    throw new Error('Unsupported key derivation method.');
  }
  if (envelope.cipher?.algorithm !== 'aes-256-gcm') {
    throw new Error('Unsupported vault cipher.');
  }
  if (!envelope.kdf.salt || !envelope.cipher.iv || !envelope.cipher.authTag || !envelope.payload) {
    throw new Error('The vault file is incomplete or damaged.');
  }
}

async function persistCurrentSession() {
  requireUnlocked();
  session.data = sanitizeVaultData(session.data);
  session.envelope = await encryptVaultData(
    session.data,
    session.filePath,
    session.key,
    session.kdf,
    session.envelope
  );
  await writeAppSettings({ lastVaultPath: session.filePath });
  return publicSession();
}

function validateMasterPassword(masterPassword) {
  if (typeof masterPassword !== 'string' || masterPassword.length < 12) {
    throw new Error('Use a master password with at least 12 characters.');
  }
}

ipcMain.handle('app:getSettings', async () => ok({ settings: await readAppSettings() }));

ipcMain.handle('dialog:openVault', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Open KeyForge Vault',
    filters: FILE_FILTERS,
    properties: ['openFile']
  });

  if (result.canceled || !result.filePaths.length) {
    return ok({ filePath: '' });
  }

  return ok({ filePath: result.filePaths[0] });
});

ipcMain.handle('dialog:saveVault', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Create KeyForge Vault',
    defaultPath: 'My-KeyForge-Vault.kfvault',
    filters: FILE_FILTERS,
    properties: ['createDirectory', 'showOverwriteConfirmation']
  });

  if (result.canceled || !result.filePath) {
    return ok({ filePath: '' });
  }

  const filePath = result.filePath.endsWith('.kfvault')
    ? result.filePath
    : `${result.filePath}.kfvault`;
  return ok({ filePath });
});

ipcMain.handle('vault:create', async (_event, payload) => {
  try {
    const filePath = normalizeText(payload.filePath, 2000);
    const masterPassword = normalizeText(payload.masterPassword, 4096);
    validateMasterPassword(masterPassword);
    if (!filePath) throw new Error('Choose where to save the vault file.');

    const salt = crypto.randomBytes(32);
    const key = await deriveKey(masterPassword, salt, DEFAULT_ITERATIONS);
    const data = sanitizeVaultData({
      name: normalizeText(payload.vaultName, 120) || 'My KeyForge Vault',
      masterHint: normalizeText(payload.masterHint, 220),
      records: [],
      settings: normalizeSettings()
    });
    const envelope = await encryptVaultData(
      data,
      filePath,
      key,
      { iterations: DEFAULT_ITERATIONS, salt },
      {}
    );

    lockSession();
    session = {
      filePath,
      key,
      data,
      envelope,
      kdf: { iterations: DEFAULT_ITERATIONS, salt }
    };
    await writeAppSettings({ lastVaultPath: filePath });
    return ok({ vault: publicSession() });
  } catch (error) {
    return fail(error.message, 'CREATE_VAULT_FAILED');
  }
});

ipcMain.handle('vault:unlock', async (_event, payload) => {
  try {
    const filePath = normalizeText(payload.filePath, 2000);
    const masterPassword = normalizeText(payload.masterPassword, 4096);
    if (!filePath) throw new Error('Choose a vault file.');
    if (!masterPassword) throw new Error('Enter the master password.');

    const unlocked = await decryptVaultFile(filePath, masterPassword);
    lockSession();
    session = {
      filePath,
      key: unlocked.key,
      data: unlocked.data,
      envelope: unlocked.envelope,
      kdf: unlocked.kdf
    };
    await writeAppSettings({ lastVaultPath: filePath });
    return ok({ vault: publicSession() });
  } catch (error) {
    return fail(error.message, 'UNLOCK_FAILED');
  }
});

ipcMain.handle('vault:save', async (_event, data) => {
  try {
    requireUnlocked();
    session.data = sanitizeVaultData(data);
    return ok({ vault: await persistCurrentSession() });
  } catch (error) {
    return fail(error.message, 'SAVE_FAILED');
  }
});

ipcMain.handle('vault:saveAs', async (_event, payload) => {
  try {
    requireUnlocked();
    const filePath = normalizeText(payload.filePath, 2000);
    if (!filePath) throw new Error('Choose a destination for the vault copy.');

    session.filePath = filePath.endsWith('.kfvault') ? filePath : `${filePath}.kfvault`;
    return ok({ vault: await persistCurrentSession() });
  } catch (error) {
    return fail(error.message, 'SAVE_AS_FAILED');
  }
});

ipcMain.handle('vault:changeMasterPassword', async (_event, payload) => {
  try {
    requireUnlocked();
    const currentPassword = normalizeText(payload.currentPassword, 4096);
    const newPassword = normalizeText(payload.newPassword, 4096);
    validateMasterPassword(newPassword);

    const currentKey = await deriveKey(currentPassword, session.kdf.salt, session.kdf.iterations);
    const matches = currentKey.length === session.key.length && crypto.timingSafeEqual(currentKey, session.key);
    currentKey.fill(0);
    if (!matches) throw new Error('The current master password is not correct.');

    session.key.fill(0);
    const salt = crypto.randomBytes(32);
    const key = await deriveKey(newPassword, salt, DEFAULT_ITERATIONS);
    session.key = key;
    session.kdf = { iterations: DEFAULT_ITERATIONS, salt };
    return ok({ vault: await persistCurrentSession() });
  } catch (error) {
    return fail(error.message, 'CHANGE_MASTER_FAILED');
  }
});

ipcMain.handle('vault:lock', async () => {
  lockSession();
  return ok();
});

ipcMain.handle('clipboard:copySecret', async (_event, payload) => {
  try {
    const text = normalizeText(payload.text, 20000);
    const clearAfterSeconds = clampInteger(Number(payload.clearAfterSeconds), 5, 120, 20);
    if (!text) throw new Error('Nothing to copy.');

    clipboard.writeText(text);
    clearClipboardTimer();
    clipboardTimer = setTimeout(() => {
      if (clipboard.readText() === text) {
        clipboard.clear();
      }
      clipboardTimer = null;
    }, clearAfterSeconds * 1000);
    return ok();
  } catch (error) {
    return fail(error.message, 'CLIPBOARD_FAILED');
  }
});

function clearClipboardTimer() {
  if (clipboardTimer) {
    clearTimeout(clipboardTimer);
    clipboardTimer = null;
  }
}
