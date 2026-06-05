const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, payload) => ipcRenderer.invoke(channel, payload);

contextBridge.exposeInMainWorld('keyforge', {
  getSettings: () => invoke('app:getSettings'),
  openVaultDialog: () => invoke('dialog:openVault'),
  saveVaultDialog: () => invoke('dialog:saveVault'),
  createVault: (payload) => invoke('vault:create', payload),
  unlockVault: (payload) => invoke('vault:unlock', payload),
  saveVault: (payload) => invoke('vault:save', payload),
  saveVaultAs: (payload) => invoke('vault:saveAs', payload),
  changeMasterPassword: (payload) => invoke('vault:changeMasterPassword', payload),
  lockVault: () => invoke('vault:lock'),
  copySecret: (payload) => invoke('clipboard:copySecret', payload)
});
