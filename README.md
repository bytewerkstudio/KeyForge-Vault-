# KeyForge Vault

**KeyForge Vault** is a premium offline password generator and encrypted Windows vault
created by **Bytewerk Studio**.

It helps users generate strong passwords, store login records in a local encrypted vault
file, and keep that vault wherever they prefer: on a PC, USB stick, external drive, or a
trusted synced folder.

## Highlights

- Offline-first Windows desktop app with no account or cloud requirement.
- Portable `.kfvault` files that can be stored on local or removable drives.
- Password generator with Easy, Balanced, Strong, Fortress, and Custom presets.
- Login management with search, categories, tags, favorites, edit, duplicate, and delete.
- Security audit for weak, reused, stale, and incomplete entries.
- Password strength scoring with entropy display.
- Auto-lock and timed clipboard clearing.
- Modern dark interface designed for a polished commercial product.
- Windows setup installer through Electron Builder and NSIS.

## Security Model

KeyForge Vault is designed around local encrypted storage.

- Vault encryption: AES-256-GCM
- Key derivation: PBKDF2-HMAC-SHA256
- Default iterations: 600,000
- Salt: 256-bit random value per vault
- IV: 96-bit random value per save
- Master password: never stored

If the master password is forgotten, the encrypted vault cannot be recovered. Users
should keep backups of their `.kfvault` files and use a strong master password.

## Screenshots

![KeyForge Vault dashboard](docs/keyforge-vault-dashboard.png)

The screenshot above was captured by the automated desktop smoke test.

## Development

Install dependencies:

```powershell
& 'C:\Program Files\nodejs\npm.cmd' install
```

Run the app:

```powershell
& 'C:\Program Files\nodejs\npm.cmd' start
```

Validate the project:

```powershell
& 'C:\Program Files\nodejs\npm.cmd' run lint
```

Run the desktop smoke test:

```powershell
& 'C:\Program Files\nodejs\npm.cmd' run smoke
```

Build the Windows setup installer:

```powershell
& 'C:\Program Files\nodejs\npm.cmd' run dist
```

The installer is written to:

```text
release/KeyForge-Vault-Setup-1.0.0.exe
```

## Publishing Notes

For a paid public release, sign the Windows installer with a commercial code-signing
certificate. The app can run without signing, but unsigned installers may trigger
Windows SmartScreen warnings for new users.

The `release`, `.cache`, `.tmp`, and `node_modules` folders are intentionally ignored by
Git. Publish the setup file as a GitHub Release asset or through the Bytewerk Studio
website.

## License

Commercial software. See [LICENSE.txt](LICENSE.txt).
