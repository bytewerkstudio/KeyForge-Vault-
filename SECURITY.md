# Security Model

KeyForge Vault is designed as an offline-first password manager. It does not require a
server account and does not send vault data to Bytewerk Studio or any third party.

## Vault Encryption

- Algorithm: AES-256-GCM
- Key derivation: PBKDF2-HMAC-SHA256
- Default iterations: 600,000
- Salt: 256-bit random value per vault
- IV: 96-bit random value per save
- Authentication tag: 128-bit GCM tag

The vault file stores only encrypted payload data and public encryption metadata.

## Password Handling

- Master passwords are not saved.
- The derived key is kept only in the Electron main process while the vault is unlocked.
- Locking the app clears the in-memory key and vault state.
- Clipboard copies are routed through the main process and can be cleared automatically.

## Storage

Vault files can be saved anywhere the Windows user can write files, including removable
USB storage. Users should keep backups because encrypted vaults cannot be repaired
without both the file and the correct master password.

## Threat Model

This app protects against lost files, casual local inspection, and ordinary theft of an
encrypted vault file. It does not protect against a compromised operating system,
malware, screen capture, keyloggers, or a user who reveals the master password.
