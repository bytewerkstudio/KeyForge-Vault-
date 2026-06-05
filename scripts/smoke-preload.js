const { contextBridge } = require('electron');

const now = new Date().toISOString();

function vault(data = {}) {
  return {
    filePath: 'E:\\\\Demo\\\\Bytewerk-Test.kfvault',
    envelope: {
      format: 'studio.bytewerk.keyforge-vault',
      version: 1,
      product: 'KeyForge Vault',
      createdAt: now,
      updatedAt: now,
      kdf: { algorithm: 'pbkdf2-sha256', iterations: 600000 },
      cipher: { algorithm: 'aes-256-gcm' }
    },
    data: {
      vaultId: 'smoke-vault',
      name: 'Smoke Test Vault',
      createdAt: now,
      updatedAt: now,
      masterHint: '',
      records: data.records || [],
      settings: {
        autoLockMinutes: 10,
        clipboardClearSeconds: 20,
        auditStaleDays: 180,
        defaultCategory: 'Personal',
        defaultPreset: 'strong'
      }
    }
  };
}

contextBridge.exposeInMainWorld('keyforge', {
  getSettings: async () => ({ ok: true, settings: { lastVaultPath: '' } }),
  openVaultDialog: async () => ({ ok: true, filePath: 'E:\\\\Demo\\\\Bytewerk-Test.kfvault' }),
  saveVaultDialog: async () => ({ ok: true, filePath: 'E:\\\\Demo\\\\Bytewerk-Test.kfvault' }),
  createVault: async () => ({ ok: true, vault: vault() }),
  unlockVault: async () => ({ ok: true, vault: vault() }),
  saveVault: async (data) => ({ ok: true, vault: vault(data) }),
  saveVaultAs: async () => ({ ok: true, vault: vault() }),
  changeMasterPassword: async () => ({ ok: true, vault: vault() }),
  lockVault: async () => ({ ok: true }),
  copySecret: async () => ({ ok: true })
});
