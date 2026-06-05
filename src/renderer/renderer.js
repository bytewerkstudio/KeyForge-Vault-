const api = window.keyforge;
const $ = (id) => document.getElementById(id);

const elements = {
  lockScreen: $('lockScreen'),
  appShell: $('appShell'),
  openTab: $('openTab'),
  createTab: $('createTab'),
  openVaultForm: $('openVaultForm'),
  createVaultForm: $('createVaultForm'),
  openVaultPath: $('openVaultPath'),
  createVaultPath: $('createVaultPath'),
  openMasterPassword: $('openMasterPassword'),
  newVaultName: $('newVaultName'),
  newMasterPassword: $('newMasterPassword'),
  confirmMasterPassword: $('confirmMasterPassword'),
  masterHint: $('masterHint'),
  viewTitle: $('viewTitle'),
  vaultPathLabel: $('vaultPathLabel'),
  totalItemsMetric: $('totalItemsMetric'),
  weakMetric: $('weakMetric'),
  reusedMetric: $('reusedMetric'),
  staleMetric: $('staleMetric'),
  recentList: $('recentList'),
  dashboardGeneratedPassword: $('dashboardGeneratedPassword'),
  dashboardStrengthLabel: $('dashboardStrengthLabel'),
  dashboardStrengthFill: $('dashboardStrengthFill'),
  generatedPassword: $('generatedPassword'),
  strengthLabel: $('strengthLabel'),
  strengthFill: $('strengthFill'),
  passwordLength: $('passwordLength'),
  passwordLengthValue: $('passwordLengthValue'),
  useLowercase: $('useLowercase'),
  useUppercase: $('useUppercase'),
  useNumbers: $('useNumbers'),
  useSymbols: $('useSymbols'),
  avoidAmbiguous: $('avoidAmbiguous'),
  recordSearch: $('recordSearch'),
  categoryFilter: $('categoryFilter'),
  recordList: $('recordList'),
  recordForm: $('recordForm'),
  detailTitle: $('detailTitle'),
  deleteRecord: $('deleteRecord'),
  duplicateRecord: $('duplicateRecord'),
  recordTitle: $('recordTitle'),
  recordCategory: $('recordCategory'),
  recordUsername: $('recordUsername'),
  recordUrl: $('recordUrl'),
  recordPassword: $('recordPassword'),
  recordTags: $('recordTags'),
  recordNotes: $('recordNotes'),
  recordFavorite: $('recordFavorite'),
  recordStrengthLabel: $('recordStrengthLabel'),
  recordStrengthFill: $('recordStrengthFill'),
  autoLockMinutes: $('autoLockMinutes'),
  clipboardClearSeconds: $('clipboardClearSeconds'),
  auditStaleDays: $('auditStaleDays'),
  defaultCategory: $('defaultCategory'),
  auditSummary: $('auditSummary'),
  auditList: $('auditList'),
  masterPasswordForm: $('masterPasswordForm'),
  currentMasterPassword: $('currentMasterPassword'),
  nextMasterPassword: $('nextMasterPassword'),
  repeatNextMasterPassword: $('repeatNextMasterPassword')
};

const categories = ['Personal', 'Work', 'Finance', 'Shopping', 'Servers', 'Other'];

const presets = {
  easy: {
    length: 12,
    lowercase: true,
    uppercase: true,
    numbers: true,
    symbols: false,
    avoidAmbiguous: true
  },
  balanced: {
    length: 16,
    lowercase: true,
    uppercase: true,
    numbers: true,
    symbols: true,
    avoidAmbiguous: true
  },
  strong: {
    length: 20,
    lowercase: true,
    uppercase: true,
    numbers: true,
    symbols: true,
    avoidAmbiguous: true
  },
  fortress: {
    length: 28,
    lowercase: true,
    uppercase: true,
    numbers: true,
    symbols: true,
    avoidAmbiguous: false
  }
};

const state = {
  mode: 'open',
  view: 'dashboard',
  vault: null,
  data: null,
  records: [],
  selectedId: '',
  preset: 'strong',
  generatedPassword: '',
  passwordVisible: false,
  autoLockTimer: null
};

document.addEventListener('DOMContentLoaded', init);

async function init() {
  bindEvents();
  setAccessMode('open');
  applyPreset('strong');
  fillEmptyRecordForm();
  generateAndRenderPassword();

  const response = await api.getSettings();
  if (response.ok && response.settings.lastVaultPath) {
    elements.openVaultPath.value = response.settings.lastVaultPath;
  }
}

function bindEvents() {
  elements.openTab.addEventListener('click', () => setAccessMode('open'));
  elements.createTab.addEventListener('click', () => setAccessMode('create'));
  $('browseOpenVault').addEventListener('click', browseOpenVault);
  $('browseCreateVault').addEventListener('click', browseCreateVault);
  elements.openVaultForm.addEventListener('submit', unlockVault);
  elements.createVaultForm.addEventListener('submit', createVault);

  document.querySelectorAll('.nav-button').forEach((button) => {
    button.addEventListener('click', () => setView(button.dataset.view));
  });
  document.querySelectorAll('[data-jump-view]').forEach((button) => {
    button.addEventListener('click', () => setView(button.dataset.jumpView));
  });

  $('lockVault').addEventListener('click', lockVault);
  $('saveVaultCopy').addEventListener('click', saveVaultCopy);
  $('copyVaultPath').addEventListener('click', copyVaultPath);

  $('dashboardGenerate').addEventListener('click', generateAndRenderPassword);
  $('dashboardCopyGenerated').addEventListener('click', () => copyText(state.generatedPassword, 'Password copied.'));
  $('generatePassword').addEventListener('click', generateAndRenderPassword);
  $('refreshGenerated').addEventListener('click', generateAndRenderPassword);
  $('copyGenerated').addEventListener('click', () => copyText(state.generatedPassword, 'Password copied.'));
  $('saveGenerated').addEventListener('click', saveGeneratedPassword);

  document.querySelectorAll('.preset-card').forEach((button) => {
    button.addEventListener('click', () => applyPreset(button.dataset.preset));
  });

  [
    elements.passwordLength,
    elements.useLowercase,
    elements.useUppercase,
    elements.useNumbers,
    elements.useSymbols,
    elements.avoidAmbiguous
  ].forEach((input) => {
    input.addEventListener('input', () => {
      markCustomPreset();
      renderPasswordControls();
    });
  });

  $('newRecord').addEventListener('click', () => {
    state.selectedId = '';
    fillEmptyRecordForm(state.generatedPassword);
    setView('vault');
  });
  elements.recordSearch.addEventListener('input', renderRecordList);
  elements.categoryFilter.addEventListener('change', renderRecordList);
  elements.recordForm.addEventListener('submit', saveRecordFromForm);
  elements.deleteRecord.addEventListener('click', deleteSelectedRecord);
  elements.duplicateRecord.addEventListener('click', duplicateSelectedRecord);
  $('toggleRecordPassword').addEventListener('click', toggleRecordPassword);
  $('copyRecordPassword').addEventListener('click', () => copyText(elements.recordPassword.value, 'Entry password copied.'));
  elements.recordPassword.addEventListener('input', () => {
    updateStrengthDisplay(elements.recordPassword.value, elements.recordStrengthLabel, elements.recordStrengthFill);
  });

  $('refreshAudit').addEventListener('click', renderAudit);
  $('saveSettings').addEventListener('click', saveSettings);
  elements.masterPasswordForm.addEventListener('submit', changeMasterPassword);

  ['click', 'keydown', 'input', 'mousemove'].forEach((eventName) => {
    window.addEventListener(eventName, resetAutoLockTimer, { passive: true });
  });
}

function setAccessMode(mode) {
  state.mode = mode;
  const opening = mode === 'open';
  elements.openTab.classList.toggle('active', opening);
  elements.createTab.classList.toggle('active', !opening);
  elements.openVaultForm.classList.toggle('hidden', !opening);
  elements.createVaultForm.classList.toggle('hidden', opening);
}

async function browseOpenVault() {
  const response = await api.openVaultDialog();
  if (response.ok && response.filePath) {
    elements.openVaultPath.value = response.filePath;
  }
}

async function browseCreateVault() {
  const response = await api.saveVaultDialog();
  if (response.ok && response.filePath) {
    elements.createVaultPath.value = response.filePath;
  }
}

async function unlockVault(event) {
  event.preventDefault();
  const response = await api.unlockVault({
    filePath: elements.openVaultPath.value.trim(),
    masterPassword: elements.openMasterPassword.value
  });
  if (!response.ok) return showToast(response.message, 'error');
  openVaultSession(response.vault);
  elements.openMasterPassword.value = '';
  showToast('Vault unlocked.', 'success');
}

async function createVault(event) {
  event.preventDefault();
  const masterPassword = elements.newMasterPassword.value;
  const confirmation = elements.confirmMasterPassword.value;

  if (masterPassword !== confirmation) {
    showToast('The master passwords do not match.', 'error');
    return;
  }

  const response = await api.createVault({
    filePath: elements.createVaultPath.value.trim(),
    vaultName: elements.newVaultName.value.trim(),
    masterPassword,
    masterHint: elements.masterHint.value.trim()
  });

  if (!response.ok) return showToast(response.message, 'error');
  openVaultSession(response.vault);
  elements.newMasterPassword.value = '';
  elements.confirmMasterPassword.value = '';
  showToast('New encrypted vault created.', 'success');
}

function openVaultSession(vault) {
  state.vault = vault;
  state.data = clone(vault.data);
  state.records = [...state.data.records].sort(sortRecords);
  state.selectedId = state.records[0]?.id || '';
  state.passwordVisible = false;

  elements.lockScreen.classList.add('hidden');
  elements.appShell.classList.remove('hidden');
  elements.vaultPathLabel.textContent = vault.filePath;
  applySettingsToForm();
  if (state.selectedId) fillRecordForm(state.selectedId);
  else fillEmptyRecordForm();
  setView('dashboard');
  generateAndRenderPassword();
  renderAll();
  resetAutoLockTimer();
}

function setView(view) {
  state.view = view;
  document.querySelectorAll('.nav-button').forEach((button) => {
    button.classList.toggle('active', button.dataset.view === view);
  });
  document.querySelectorAll('.view').forEach((section) => {
    section.classList.toggle('active-view', section.id === `${view}View`);
  });
  const titles = {
    dashboard: 'Dashboard',
    generator: 'Generator',
    vault: 'Vault',
    audit: 'Security Audit',
    settings: 'Settings'
  };
  elements.viewTitle.textContent = titles[view] || 'KeyForge Vault';
  if (view === 'audit') renderAudit();
}

function applyPreset(preset) {
  state.preset = preset;
  const options = presets[preset] || presets.strong;
  elements.passwordLength.value = options.length;
  elements.useLowercase.checked = options.lowercase;
  elements.useUppercase.checked = options.uppercase;
  elements.useNumbers.checked = options.numbers;
  elements.useSymbols.checked = options.symbols;
  elements.avoidAmbiguous.checked = options.avoidAmbiguous;
  updatePresetButtons();
  renderPasswordControls();
}

function markCustomPreset() {
  state.preset = 'custom';
  updatePresetButtons();
}

function updatePresetButtons() {
  document.querySelectorAll('.preset-card').forEach((button) => {
    button.classList.toggle('active', button.dataset.preset === state.preset);
  });
}

function renderPasswordControls() {
  elements.passwordLengthValue.textContent = elements.passwordLength.value;
}

function readGeneratorOptions() {
  return {
    length: Number(elements.passwordLength.value),
    lowercase: elements.useLowercase.checked,
    uppercase: elements.useUppercase.checked,
    numbers: elements.useNumbers.checked,
    symbols: elements.useSymbols.checked,
    avoidAmbiguous: elements.avoidAmbiguous.checked
  };
}

function generateAndRenderPassword() {
  try {
    state.generatedPassword = generatePassword(readGeneratorOptions());
    elements.generatedPassword.value = state.generatedPassword;
    elements.dashboardGeneratedPassword.value = state.generatedPassword;
    updateStrengthDisplay(state.generatedPassword, elements.strengthLabel, elements.strengthFill);
    updateStrengthDisplay(
      state.generatedPassword,
      elements.dashboardStrengthLabel,
      elements.dashboardStrengthFill
    );
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function generatePassword(options) {
  const groups = [];
  const ambiguous = new Set('il1Lo0O');
  const addGroup = (enabled, characters) => {
    if (!enabled) return;
    const group = options.avoidAmbiguous
      ? [...characters].filter((char) => !ambiguous.has(char)).join('')
      : characters;
    if (group) groups.push(group);
  };

  addGroup(options.lowercase, 'abcdefghijklmnopqrstuvwxyz');
  addGroup(options.uppercase, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  addGroup(options.numbers, '0123456789');
  addGroup(options.symbols, '!@#$%^&*()-_=+[]{};:,.?/|~');

  if (!groups.length) throw new Error('Choose at least one character set.');
  if (options.length < groups.length) throw new Error('Length is too short for the selected sets.');

  const allCharacters = groups.join('');
  const result = groups.map((group) => group[randomInt(group.length)]);
  while (result.length < options.length) {
    result.push(allCharacters[randomInt(allCharacters.length)]);
  }
  return shuffle(result).join('');
}

function randomInt(max) {
  if (max <= 0) return 0;
  const array = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / max) * max;
  let value;
  do {
    crypto.getRandomValues(array);
    value = array[0];
  } while (value >= limit);
  return value % max;
}

function shuffle(values) {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
  }
  return values;
}

function updateStrengthDisplay(password, labelElement, fillElement) {
  const strength = scorePassword(password);
  labelElement.textContent = `${strength.label} - ${Math.round(strength.entropy)} bits`;
  fillElement.style.width = `${strength.score}%`;
  fillElement.style.background = strength.color;
}

function scorePassword(password) {
  if (!password) {
    return { score: 0, entropy: 0, label: 'No password', color: 'var(--red)' };
  }

  let charset = 0;
  if (/[a-z]/.test(password)) charset += 26;
  if (/[A-Z]/.test(password)) charset += 26;
  if (/\d/.test(password)) charset += 10;
  if (/[^a-zA-Z0-9]/.test(password)) charset += 30;

  const entropy = password.length * Math.log2(Math.max(charset, 1));
  const repeatPenalty = repeatedCharacters(password) * 4;
  const sequencePenalty = hasSequence(password) ? 12 : 0;
  const score = clamp(Math.round((entropy - repeatPenalty - sequencePenalty) * 1.15), 0, 100);

  if (score >= 90) return { score, entropy, label: 'Fortress', color: 'var(--green)' };
  if (score >= 74) return { score, entropy, label: 'Strong', color: 'var(--teal)' };
  if (score >= 52) return { score, entropy, label: 'Fair', color: 'var(--amber)' };
  return { score, entropy, label: 'Weak', color: 'var(--red)' };
}

function repeatedCharacters(password) {
  let repeats = 0;
  for (let index = 1; index < password.length; index += 1) {
    if (password[index] === password[index - 1]) repeats += 1;
  }
  return repeats;
}

function hasSequence(password) {
  const lower = password.toLowerCase();
  const sequences = ['abcdefghijklmnopqrstuvwxyz', '0123456789', 'qwertyuiop', 'asdfghjkl'];
  for (let index = 0; index <= lower.length - 5; index += 1) {
    const chunk = lower.slice(index, index + 5);
    if (sequences.some((sequence) => sequence.includes(chunk))) return true;
  }
  return false;
}

async function saveGeneratedPassword() {
  state.selectedId = '';
  fillEmptyRecordForm(state.generatedPassword);
  setView('vault');
  showToast('Generated password placed into a new entry.', 'success');
}

function renderAll() {
  renderMetrics();
  renderRecentList();
  renderRecordList();
  renderAudit();
}

function renderMetrics() {
  const audit = buildAudit();
  elements.totalItemsMetric.textContent = String(state.records.length);
  elements.weakMetric.textContent = String(audit.weak.length);
  elements.reusedMetric.textContent = String(audit.reusedGroups.length);
  elements.staleMetric.textContent = String(audit.stale.length);
}

function renderRecentList() {
  clearElement(elements.recentList);
  const recent = [...state.records].sort(sortRecords).slice(0, 5);
  if (!recent.length) {
    elements.recentList.append(emptyState('No entries yet.'));
    return;
  }

  recent.forEach((record) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'compact-item';
    item.addEventListener('click', () => {
      selectRecord(record.id);
      setView('vault');
    });

    const title = document.createElement('strong');
    title.textContent = record.title;
    const meta = document.createElement('span');
    meta.textContent = `${record.category} - updated ${formatDate(record.updatedAt)}`;
    item.append(title, meta);
    elements.recentList.append(item);
  });
}

function renderRecordList() {
  clearElement(elements.recordList);
  const search = elements.recordSearch.value.trim().toLowerCase();
  const category = elements.categoryFilter.value;
  const records = state.records.filter((record) => {
    const matchesCategory = category === 'all' || record.category === category;
    const haystack = [
      record.title,
      record.username,
      record.url,
      record.category,
      record.tags.join(' '),
      record.notes
    ]
      .join(' ')
      .toLowerCase();
    return matchesCategory && (!search || haystack.includes(search));
  });

  if (!records.length) {
    elements.recordList.append(emptyState('No matching entries.'));
    return;
  }

  records.forEach((record) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `record-item${record.id === state.selectedId ? ' active' : ''}`;
    item.addEventListener('click', () => selectRecord(record.id));

    const title = document.createElement('strong');
    title.textContent = `${record.favorite ? '* ' : ''}${record.title}`;
    const meta = document.createElement('div');
    meta.className = 'record-meta';
    const user = document.createElement('span');
    user.textContent = record.username || 'No username';
    const categoryText = document.createElement('span');
    categoryText.textContent = record.category;
    meta.append(user, categoryText);
    item.append(title, meta);
    elements.recordList.append(item);
  });
}

function selectRecord(id) {
  state.selectedId = id;
  state.passwordVisible = false;
  fillRecordForm(id);
  renderRecordList();
}

function fillRecordForm(id) {
  const record = state.records.find((item) => item.id === id);
  if (!record) {
    fillEmptyRecordForm();
    return;
  }

  elements.recordForm.classList.remove('disabled');
  elements.deleteRecord.classList.remove('hidden');
  elements.duplicateRecord.classList.remove('hidden');
  elements.detailTitle.textContent = record.title;
  elements.recordTitle.value = record.title;
  elements.recordCategory.value = categories.includes(record.category) ? record.category : 'Other';
  elements.recordUsername.value = record.username;
  elements.recordUrl.value = record.url;
  elements.recordPassword.type = 'password';
  elements.recordPassword.value = record.password;
  elements.recordTags.value = record.tags.join(', ');
  elements.recordNotes.value = record.notes;
  elements.recordFavorite.checked = record.favorite;
  $('toggleRecordPassword').textContent = 'Show';
  updateStrengthDisplay(record.password, elements.recordStrengthLabel, elements.recordStrengthFill);
}

function fillEmptyRecordForm(password = '') {
  elements.recordForm.classList.remove('disabled');
  elements.deleteRecord.classList.add('hidden');
  elements.duplicateRecord.classList.add('hidden');
  elements.detailTitle.textContent = 'New entry';
  elements.recordTitle.value = '';
  elements.recordCategory.value = state.data?.settings.defaultCategory || 'Personal';
  elements.recordUsername.value = '';
  elements.recordUrl.value = '';
  elements.recordPassword.type = 'password';
  elements.recordPassword.value = password;
  elements.recordTags.value = '';
  elements.recordNotes.value = '';
  elements.recordFavorite.checked = false;
  $('toggleRecordPassword').textContent = 'Show';
  updateStrengthDisplay(password, elements.recordStrengthLabel, elements.recordStrengthFill);
}

async function saveRecordFromForm(event) {
  event.preventDefault();
  if (!state.data) return;

  const now = new Date().toISOString();
  const existing = state.records.find((item) => item.id === state.selectedId);
  const passwordChanged = !existing || existing.password !== elements.recordPassword.value;
  const record = {
    id: existing?.id || crypto.randomUUID(),
    title: elements.recordTitle.value.trim() || 'Untitled login',
    username: elements.recordUsername.value.trim(),
    password: elements.recordPassword.value,
    url: elements.recordUrl.value.trim(),
    category: elements.recordCategory.value,
    tags: elements.recordTags.value
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
    notes: elements.recordNotes.value,
    favorite: elements.recordFavorite.checked,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    passwordUpdatedAt: passwordChanged ? now : existing?.passwordUpdatedAt || now,
    lastUsedAt: existing?.lastUsedAt || ''
  };

  const index = state.records.findIndex((item) => item.id === record.id);
  if (index >= 0) state.records[index] = record;
  else state.records.unshift(record);
  state.records.sort(sortRecords);
  state.selectedId = record.id;
  await persistVault('Entry saved.');
  fillRecordForm(record.id);
  renderAll();
}

async function deleteSelectedRecord() {
  if (!state.selectedId) return;
  const record = state.records.find((item) => item.id === state.selectedId);
  if (!record) return;
  const confirmed = window.confirm(`Delete "${record.title}" from this vault?`);
  if (!confirmed) return;

  state.records = state.records.filter((item) => item.id !== state.selectedId);
  state.selectedId = state.records[0]?.id || '';
  await persistVault('Entry deleted.');
  if (state.selectedId) fillRecordForm(state.selectedId);
  else fillEmptyRecordForm();
  renderAll();
}

async function duplicateSelectedRecord() {
  const record = state.records.find((item) => item.id === state.selectedId);
  if (!record) return;
  const now = new Date().toISOString();
  const duplicate = {
    ...record,
    id: crypto.randomUUID(),
    title: `${record.title} copy`,
    createdAt: now,
    updatedAt: now
  };
  state.records.unshift(duplicate);
  state.selectedId = duplicate.id;
  await persistVault('Entry duplicated.');
  fillRecordForm(duplicate.id);
  renderAll();
}

function toggleRecordPassword() {
  state.passwordVisible = !state.passwordVisible;
  elements.recordPassword.type = state.passwordVisible ? 'text' : 'password';
  $('toggleRecordPassword').textContent = state.passwordVisible ? 'Hide' : 'Show';
}

async function persistVault(message) {
  state.data.records = state.records;
  state.data.updatedAt = new Date().toISOString();
  const response = await api.saveVault(state.data);
  if (!response.ok) {
    showToast(response.message, 'error');
    return false;
  }
  state.vault = response.vault;
  state.data = clone(response.vault.data);
  state.records = [...state.data.records].sort(sortRecords);
  elements.vaultPathLabel.textContent = response.vault.filePath;
  if (message) showToast(message, 'success');
  resetAutoLockTimer();
  return true;
}

async function saveVaultCopy() {
  const dialogResponse = await api.saveVaultDialog();
  if (!dialogResponse.ok || !dialogResponse.filePath) return;
  const response = await api.saveVaultAs({ filePath: dialogResponse.filePath });
  if (!response.ok) return showToast(response.message, 'error');
  state.vault = response.vault;
  state.data = clone(response.vault.data);
  elements.vaultPathLabel.textContent = response.vault.filePath;
  showToast('Encrypted vault copy saved.', 'success');
}

async function lockVault() {
  await api.lockVault();
  clearTimeout(state.autoLockTimer);
  state.vault = null;
  state.data = null;
  state.records = [];
  state.selectedId = '';
  elements.openMasterPassword.value = '';
  elements.lockScreen.classList.remove('hidden');
  elements.appShell.classList.add('hidden');
  setAccessMode('open');
  showToast('Vault locked.', 'success');
}

async function copyVaultPath() {
  if (!state.vault?.filePath) return;
  await copyText(state.vault.filePath, 'Vault path copied.', 8);
}

async function copyText(text, message, overrideSeconds) {
  if (!text) return showToast('Nothing to copy.', 'error');
  const seconds = overrideSeconds || state.data?.settings.clipboardClearSeconds || 20;
  const response = await api.copySecret({ text, clearAfterSeconds: seconds });
  if (!response.ok) return showToast(response.message, 'error');
  showToast(message || 'Copied.', 'success');
}

function applySettingsToForm() {
  const settings = state.data?.settings || {};
  elements.autoLockMinutes.value = settings.autoLockMinutes || 10;
  elements.clipboardClearSeconds.value = settings.clipboardClearSeconds || 20;
  elements.auditStaleDays.value = settings.auditStaleDays || 180;
  elements.defaultCategory.value = categories.includes(settings.defaultCategory)
    ? settings.defaultCategory
    : 'Personal';
}

async function saveSettings() {
  state.data.settings = {
    autoLockMinutes: clamp(Number(elements.autoLockMinutes.value), 1, 120),
    clipboardClearSeconds: clamp(Number(elements.clipboardClearSeconds.value), 5, 120),
    auditStaleDays: clamp(Number(elements.auditStaleDays.value), 30, 730),
    defaultCategory: elements.defaultCategory.value,
    defaultPreset: state.preset === 'custom' ? 'strong' : state.preset
  };
  await persistVault('Settings saved.');
  renderMetrics();
}

async function changeMasterPassword(event) {
  event.preventDefault();
  const currentPassword = elements.currentMasterPassword.value;
  const newPassword = elements.nextMasterPassword.value;
  const confirmation = elements.repeatNextMasterPassword.value;

  if (newPassword !== confirmation) {
    showToast('The new passwords do not match.', 'error');
    return;
  }

  const response = await api.changeMasterPassword({ currentPassword, newPassword });
  if (!response.ok) return showToast(response.message, 'error');
  state.vault = response.vault;
  state.data = clone(response.vault.data);
  elements.masterPasswordForm.reset();
  showToast('Master password changed and vault re-encrypted.', 'success');
}

function buildAudit() {
  const settings = state.data?.settings || { auditStaleDays: 180 };
  const weak = [];
  const stale = [];
  const missing = [];
  const passwordMap = new Map();
  const now = Date.now();
  const staleMs = settings.auditStaleDays * 24 * 60 * 60 * 1000;

  state.records.forEach((record) => {
    const strength = scorePassword(record.password);
    if (!record.password || strength.score < 74) weak.push(record);
    if (!record.username || !record.url) missing.push(record);

    const changedAt = Date.parse(record.passwordUpdatedAt || record.updatedAt || record.createdAt);
    if (Number.isFinite(changedAt) && now - changedAt > staleMs) stale.push(record);

    if (record.password) {
      const list = passwordMap.get(record.password) || [];
      list.push(record);
      passwordMap.set(record.password, list);
    }
  });

  const reusedGroups = [...passwordMap.values()].filter((list) => list.length > 1);
  return { weak, stale, missing, reusedGroups };
}

function renderAudit() {
  const audit = buildAudit();
  renderMetrics();
  clearElement(elements.auditSummary);
  clearElement(elements.auditList);

  [
    ['Weak', audit.weak.length],
    ['Reused', audit.reusedGroups.length],
    ['Stale', audit.stale.length],
    ['Incomplete', audit.missing.length]
  ].forEach(([label, count]) => {
    const chip = document.createElement('div');
    chip.className = 'audit-chip';
    const strong = document.createElement('strong');
    strong.textContent = String(count);
    const span = document.createElement('span');
    span.textContent = label;
    chip.append(strong, span);
    elements.auditSummary.append(chip);
  });

  const items = [
    ...audit.weak.map((record) => ({ record, type: 'danger', reason: 'Weak password' })),
    ...audit.stale.map((record) => ({ record, type: 'warning', reason: 'Password is stale' })),
    ...audit.missing.map((record) => ({ record, type: 'warning', reason: 'Missing username or website' }))
  ];

  audit.reusedGroups.forEach((group) => {
    group.forEach((record) => items.push({ record, type: 'danger', reason: 'Reused password' }));
  });

  if (!items.length) {
    elements.auditList.append(emptyState('No issues found.'));
    return;
  }

  const seen = new Set();
  items.forEach((item) => {
    const key = `${item.record.id}:${item.reason}`;
    if (seen.has(key)) return;
    seen.add(key);

    const entry = document.createElement('button');
    entry.type = 'button';
    entry.className = `audit-item ${item.type}`;
    entry.addEventListener('click', () => {
      selectRecord(item.record.id);
      setView('vault');
    });

    const title = document.createElement('strong');
    title.textContent = item.record.title;
    const reason = document.createElement('small');
    reason.textContent = item.reason;
    entry.append(title, reason);
    elements.auditList.append(entry);
  });
}

function resetAutoLockTimer() {
  if (!state.data) return;
  clearTimeout(state.autoLockTimer);
  const minutes = state.data.settings?.autoLockMinutes || 10;
  state.autoLockTimer = setTimeout(() => {
    lockVault();
  }, minutes * 60 * 1000);
}

function sortRecords(a, b) {
  if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
  return Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt);
}

function emptyState(message) {
  const item = document.createElement('div');
  item.className = 'compact-item';
  const span = document.createElement('span');
  span.textContent = message;
  item.append(span);
  return item;
}

function clearElement(element) {
  while (element.firstChild) element.removeChild(element.firstChild);
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'unknown';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  $('toastRegion').append(toast);
  setTimeout(() => {
    toast.remove();
  }, 3600);
}
