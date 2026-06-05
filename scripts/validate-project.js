const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const requiredFiles = [
  'package.json',
  'src/main/main.js',
  'src/main/preload.js',
  'src/renderer/index.html',
  'src/renderer/renderer.js',
  'src/renderer/styles.css',
  'build/icon.ico',
  'README.md',
  'SECURITY.md',
  'LICENSE.txt'
];

let failed = false;

function check(condition, message) {
  if (!condition) {
    failed = true;
    console.error(`FAIL ${message}`);
  } else {
    console.log(`OK   ${message}`);
  }
}

for (const file of requiredFiles) {
  check(fs.existsSync(path.join(root, file)), `${file} exists`);
}

const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
check(packageJson.build?.productName === 'KeyForge Vault', 'product name configured');
check(Boolean(packageJson.build?.nsis), 'Windows NSIS installer configured');
check(packageJson.build?.win?.requestedExecutionLevel === 'asInvoker', 'installer does not request admin by default');

const mainSource = fs.readFileSync(path.join(root, 'src/main/main.js'), 'utf8');
const preloadSource = fs.readFileSync(path.join(root, 'src/main/preload.js'), 'utf8');
const rendererSource = fs.readFileSync(path.join(root, 'src/renderer/renderer.js'), 'utf8');

check(mainSource.includes('aes-256-gcm'), 'AES-256-GCM encryption is used');
check(mainSource.includes('pbkdf2') && mainSource.includes('600000'), 'PBKDF2 iteration policy is present');
check(mainSource.includes('nodeIntegration: false'), 'renderer Node integration is disabled');
check(mainSource.includes('contextIsolation: true'), 'context isolation is enabled');
check(!preloadSource.includes('send('), 'preload exposes no open-ended send channel');
check(rendererSource.includes('crypto.getRandomValues'), 'generator uses secure random values');

for (const file of ['src/main/main.js', 'src/main/preload.js', 'src/renderer/renderer.js']) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], {
    stdio: 'inherit'
  });
  check(result.status === 0, `${file} passes syntax check`);
}

if (failed) {
  process.exit(1);
}
