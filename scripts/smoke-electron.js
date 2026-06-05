const { app, BrowserWindow } = require('electron');
const fs = require('fs/promises');
const path = require('path');

const root = path.join(__dirname, '..');
const screenshotPath = path.join(root, 'artifacts', 'smoke-dashboard.png');

let failed = false;

function fail(message) {
  failed = true;
  console.error(message);
}

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: 1365,
    height: 900,
    show: false,
    backgroundColor: '#101522',
    webPreferences: {
      preload: path.join(__dirname, 'smoke-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  window.webContents.on('console-message', (_event, level, message) => {
    if (level >= 2) console.error(message);
  });

  await window.loadFile(path.join(root, 'src', 'renderer', 'index.html'));

  const result = await window.webContents.executeJavaScript(`
    (async () => {
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const byId = (id) => document.getElementById(id);
      const click = (id) => byId(id).click();
      const type = (id, value) => {
        const input = byId(id);
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      };

      await wait(150);
      if (!document.body.innerText.includes('KeyForge Vault')) {
        throw new Error('Brand text missing');
      }

      click('createTab');
      type('createVaultPath', 'E:\\\\\\\\Demo\\\\\\\\Bytewerk-Test.kfvault');
      type('newMasterPassword', 'CorrectHorseBatteryStaple!42');
      type('confirmMasterPassword', 'CorrectHorseBatteryStaple!42');
      document.getElementById('createVaultForm').requestSubmit();
      await wait(250);

      if (byId('appShell').classList.contains('hidden')) {
        throw new Error('App shell did not open');
      }

      click('newRecord');
      type('recordTitle', 'Bytewerk Studio');
      type('recordUsername', 'seller@example.com');
      type('recordUrl', 'https://bytewerk.example');
      type('recordPassword', byId('generatedPassword').value);
      document.getElementById('recordForm').requestSubmit();
      await wait(250);

      const listText = byId('recordList').innerText;
      const total = byId('totalItemsMetric').innerText;
      if (!listText.includes('Bytewerk Studio')) throw new Error('Saved record missing');
      if (total !== '1') throw new Error('Metric did not update');
      if (!byId('strengthLabel').innerText.includes('bits')) throw new Error('Strength meter missing');

      return {
        title: document.title,
        total,
        listText,
        visibleText: document.body.innerText.slice(0, 500)
      };
    })();
  `);

  await fs.mkdir(path.dirname(screenshotPath), { recursive: true });
  const image = await window.webContents.capturePage();
  await fs.writeFile(screenshotPath, image.toPNG());

  if (result.title !== 'KeyForge Vault') fail('Unexpected window title');
  if (result.total !== '1') fail('Smoke test did not save the test entry');

  window.destroy();
  app.exit(failed ? 1 : 0);
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
