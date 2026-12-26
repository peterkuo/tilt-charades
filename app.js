'use strict';

const el = id => document.getElementById(id);

const STORAGE_LANG = 'tilt-charades.language';
const STORAGE_PREFS = 'tilt-charades.prefs';
const STORAGE_CUSTOM = 'tilt-charades.customWords';

const DEFAULT_PREFS = {
  pack: 'mix',
  mode: 'talk',
  duration: 60,
  control: 'tilt',
  sound: true
};

// Exposed globally so site.js can check whether an installed-app reload is safe.
var roundState = 'setup'; // 'setup' | 'countdown' | 'play' | 'summary'

const language = el('language');
const dialog = el('helpDialog');

const PACK_META = {
  mix: { key: 'packMix', svg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>' },
  food: { key: 'packFood', svg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M7 19h10"/><path d="M9 4v4"/><path d="M12 3v5"/><path d="M15 4v4"/></svg>' },
  animals: { key: 'packAnimals', svg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6.5" cy="9.5" r="2"/><circle cx="11" cy="6" r="2"/><circle cx="16" cy="7.5" r="2"/><circle cx="18.5" cy="12" r="2"/><path d="M7.5 17.5c0-3 2.5-5.5 5-5.5s4.5 2.5 4.5 5.5c0 2-1.8 3-4.5 3s-5-1-5-3Z"/></svg>' },
  media: { key: 'packMedia', svg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3V9Z"/></svg>' },
  objects: { key: 'packObjects', svg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v4"/><path d="m5.6 5.6 2.8 2.8"/><path d="M18.4 5.6 15.6 8.4"/><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 7a5 5 0 0 0-3 9c.6.5 1 1.2 1 2h4c0-.8.4-1.5 1-2a5 5 0 0 0-3-9Z"/></svg>' },
  work: { key: 'packWork', svg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>' },
  idioms: { key: 'packIdioms', svg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2Z"/><path d="M8 7h7"/><path d="M8 11h5"/></svg>' },
  custom: { key: 'packCustom', svg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>' }
};

const MODE_META = {
  talk: { key: 'modeTalk', hint: 'modeHintTalk' },
  mime: { key: 'modeMime', hint: 'modeHintMime' },
  sfx: { key: 'modeSfx', hint: 'modeHintSfx' },
  taboo: { key: 'modeTaboo', hint: 'modeHintTaboo' }
};

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(STORAGE_LANG)); } catch {}

let prefs = loadPrefs();
let customWords = loadCustomWords();

let sensorState = 'unknown'; // 'unknown' | 'needs-perm' | 'pending' | 'ready' | 'denied' | 'unsupported'
let orientationBound = false;
let sensorWatchTimer = null;
let smoothTilt = 0;
let hasTiltSample = false;
let tiltArmed = true;
let awaitingTiltLevel = false;
let activeControl = 'tilt';

let audioCtx = null;
let wakeLock = null;
let toastTimer = null;
let toastUndoAction = null;
let countdownTimer = null;
let tickTimer = null;
let rafId = null;
let feedbackTimer = null;

const sessionPools = new Map();
let sessionRounds = [];
let activePackId = 'mix';
let activePackLang = 'en';
let currentCard = null;
let cardStartedAt = 0;
let roundEndAt = 0;
let roundDurationMs = 60000;
let played = [];
let correctCount = 0;
let inFeedback = false;

el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function t(key) {
  const code = currentLang();
  return messages[code]?.[key] ?? messages.en[key] ?? key;
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PREFS };
    return {
      pack: ['mix', 'custom', ...PACK_IDS].includes(parsed.pack) ? parsed.pack : 'mix',
      mode: Object.hasOwn(MODE_META, parsed.mode) ? parsed.mode : 'talk',
      duration: parsed.duration === 90 ? 90 : 60,
      control: parsed.control === 'touch' ? 'touch' : 'tilt',
      sound: parsed.sound !== false
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs() {
  try { localStorage.setItem(STORAGE_PREFS, JSON.stringify(prefs)); } catch {}
}

function loadCustomWords() {
  try {
    const raw = localStorage.getItem(STORAGE_CUSTOM);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(item => item && typeof item.word === 'string' && item.word.trim())
      .slice(0, 200)
      .map(item => ({
        word: item.word.trim().slice(0, 60),
        taboos: Array.isArray(item.taboos)
          ? item.taboos.filter(s => typeof s === 'string' && s.trim()).slice(0, 3).map(s => s.trim().slice(0, 24))
          : []
      }));
  } catch {
    return [];
  }
}

function saveCustomWords(list) {
  customWords = list;
  try {
    if (list.length) localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(list));
    else localStorage.removeItem(STORAGE_CUSTOM);
  } catch {}
}

function parseCustomText(raw) {
  const out = [];
  const seen = new Set();
  for (const line of String(raw || '').split(/\r?\n/)) {
    const parts = line.split(/[\/|｜,，\t]/).map(s => s.trim()).filter(Boolean);
    if (!parts.length) continue;
    const word = parts[0].slice(0, 60);
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ word, taboos: parts.slice(1, 4).map(s => s.slice(0, 24)) });
    if (out.length >= 200) break;
  }
  return out;
}

function customToText(list) {
  return list.map(item => [item.word, ...(item.taboos || [])].join(' / ')).join('\n');
}

function hideToast() {
  const node = el('toast');
  clearTimeout(toastTimer);
  toastTimer = null;
  toastUndoAction = null;
  el('toastUndo').hidden = true;
  node.classList.remove('has-action');
  if (typeof node.hidePopover === 'function') {
    try { node.hidePopover(); } catch {}
  }
  node.hidden = true;
}

function showToast(msg, opts = null) {
  const node = el('toast');
  const msgEl = el('toastMsg');
  const undoBtn = el('toastUndo');
  msgEl.textContent = msg;
  const hasUndo = Boolean(opts && typeof opts.onUndo === 'function');
  toastUndoAction = hasUndo ? opts.onUndo : null;
  undoBtn.hidden = !hasUndo;
  undoBtn.textContent = opts?.undoLabel || t('undo');
  node.classList.toggle('has-action', hasUndo);
  node.hidden = false;
  if (typeof node.showPopover === 'function') {
    try { node.showPopover(); } catch {}
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, hasUndo ? 4500 : 2100);
}

// ==================== PURE WEBAUDIO SYNTHESIS ====================
function ensureAudio() {
  if (!prefs.sound) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try { audioCtx = new Ctx(); } catch { return null; }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function tone(freq, startOffset, dur, gainPeak, type = 'sine', slideTo = null) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.03);
}

function soundCountdown(isGo) {
  if (isGo) {
    tone(587.33, 0, 0.16, 0.14, 'triangle');
    tone(880, 0.08, 0.34, 0.18, 'sine');
  } else {
    tone(440, 0, 0.1, 0.1, 'triangle');
  }
}

function soundCorrect() {
  // Crisp brass gong / table-bell chime (two harmonic partials)
  tone(587.33, 0, 0.42, 0.16, 'triangle');
  tone(880, 0.04, 0.48, 0.18, 'sine');
  tone(1174.66, 0.04, 0.36, 0.09, 'sine');
}

function soundSkip() {
  // Muted downward slide tone
  tone(330, 0, 0.2, 0.12, 'sine', 180);
}

function soundEnd() {
  tone(659.25, 0, 0.2, 0.13, 'triangle');
  tone(523.25, 0.18, 0.32, 0.14, 'triangle');
  tone(392, 0.36, 0.55, 0.15, 'sine');
}

function vibrate(pattern) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {}
}

// ==================== WAKE LOCK ====================
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; }, { once: true });
    }
  } catch {}
}

function releaseWakeLock() {
  try {
    if (wakeLock) {
      const lock = wakeLock;
      wakeLock = null;
      lock.release().catch(() => {});
    }
  } catch {}
}

// ==================== SENSOR / TILT PHYSICS ====================
function detectInitialSensorState() {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
    return 'unsupported';
  }
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    return 'needs-perm';
  }
  return 'pending';
}

function computeForeheadTilt(event) {
  if (typeof event.beta !== 'number' || typeof event.gamma !== 'number') return null;
  if (!Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return null;
  // Gimbal-safe pitch of screen normal relative to gravity (+Z = sky, -Z = floor).
  // Upright vertical on forehead (landscape-left, landscape-right, or portrait) => 0 deg.
  // Forward nod (screen faces floor) => negative deg (<= -32 = CORRECT).
  // Backward tilt (screen faces ceiling) => positive deg (>= +32 = SKIP).
  const b = event.beta * Math.PI / 180;
  const g = event.gamma * Math.PI / 180;
  const zn = Math.max(-1, Math.min(1, Math.cos(b) * Math.cos(g)));
  return Math.asin(zn) * 180 / Math.PI;
}

function updateTiltArmHint() {
  const hint = el('tiltArmHint');
  if (!hint) return;
  hint.hidden = !(roundState === 'play' && activeControl === 'tilt' && awaitingTiltLevel);
}

function handleOrientation(event) {
  const deg = computeForeheadTilt(event);
  if (deg === null) return;
  if (!hasTiltSample) {
    hasTiltSample = true;
    smoothTilt = deg;
    if (sensorState !== 'ready') {
      sensorState = 'ready';
      renderSensorStatus();
      if (roundState === 'play' && prefs.control === 'tilt') applyPlayControlLayout();
    }
    if (roundState === 'play' && activeControl === 'tilt' && Math.abs(deg) > 16) {
      tiltArmed = false;
      awaitingTiltLevel = true;
      updateTiltArmHint();
    }
  } else {
    smoothTilt = smoothTilt * 0.72 + deg * 0.28;
  }
  if (roundState === 'play' && activeControl === 'tilt') {
    updateTiltGauge(smoothTilt);
    if (inFeedback) return;
    if (!tiltArmed) {
      if (Math.abs(smoothTilt) <= 16) {
        tiltArmed = true;
        if (awaitingTiltLevel) {
          awaitingTiltLevel = false;
          updateTiltArmHint();
        }
      }
      return;
    }
    if (smoothTilt <= -32) {
      tiltArmed = false;
      scoreCard('correct');
    } else if (smoothTilt >= 32) {
      tiltArmed = false;
      scoreCard('skip');
    }
  }
}

function updateTiltGauge(deg) {
  const needle = el('tiltNeedle');
  if (!needle) return;
  // Map +45 deg (Skip / left) .. 0 deg (center) .. -45 deg (Correct / right)
  const clamped = Math.max(-45, Math.min(45, deg));
  const pct = 50 - (clamped / 45) * 46;
  needle.style.left = pct.toFixed(1) + '%';
}

function bindOrientation() {
  if (orientationBound || typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return;
  window.addEventListener('deviceorientation', handleOrientation);
  orientationBound = true;
}

function unbindOrientation() {
  clearTimeout(sensorWatchTimer);
  sensorWatchTimer = null;
  if (!orientationBound) return;
  window.removeEventListener('deviceorientation', handleOrientation);
  orientationBound = false;
}

async function requestMotionPermission() {
  if (typeof DeviceOrientationEvent === 'undefined') {
    sensorState = 'unsupported';
    renderSensorStatus();
    return false;
  }
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res === 'granted') {
        sensorState = 'pending';
        bindOrientation();
        renderSensorStatus();
        return true;
      }
      sensorState = 'denied';
      prefs.control = 'touch';
      savePrefs();
      renderControls();
      renderSensorStatus();
      return false;
    } catch {
      sensorState = 'denied';
      prefs.control = 'touch';
      savePrefs();
      renderControls();
      renderSensorStatus();
      return false;
    }
  }
  bindOrientation();
  return true;
}

function renderSensorStatus() {
  const badge = el('sensorStatus');
  const permBtn = el('btnSensorPerm');
  badge.classList.remove('ok', 'warn');
  permBtn.hidden = true;

  if (prefs.control === 'touch') {
    badge.textContent = t('touchReady');
    return;
  }
  if (sensorState === 'ready') {
    badge.textContent = t('sensorReady');
    badge.classList.add('ok');
  } else if (sensorState === 'needs-perm') {
    badge.textContent = t('sensorPending');
    permBtn.hidden = false;
  } else if (sensorState === 'denied') {
    badge.textContent = t('sensorDenied');
    badge.classList.add('warn');
  } else if (sensorState === 'unsupported') {
    badge.textContent = t('sensorUnsupported');
    badge.classList.add('warn');
  } else {
    badge.textContent = t('sensorPending');
  }
}

// ==================== TRANSLATION & UI SYNC ====================
function translate() {
  const code = currentLang();
  const dict = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = dict.appTitle;
  el('appTitle').textContent = dict.appTitle;
  const appleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  const appMeta = document.querySelector('meta[name="application-name"]');
  if (appleMeta) appleMeta.content = dict.appTitle;
  if (appMeta) appMeta.content = dict.appTitle;

  language.options[0].textContent = dict.auto;
  language.value = choice || 'auto';
  el('language').setAttribute('aria-label', dict.language);
  el('help').setAttribute('aria-label', dict.help);
  el('close').setAttribute('aria-label', dict.close);
  el('btnShareTop').setAttribute('aria-label', dict.share);
  el('btnCancelCountdown').setAttribute('aria-label', dict.cancel);
  el('btnEndRound').setAttribute('aria-label', dict.endRound);
  el('zoneSkip').setAttribute('aria-label', dict.skip);
  el('zoneCorrect').setAttribute('aria-label', dict.correct);

  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = dict[node.dataset.text] ?? messages.en[node.dataset.text] ?? '';
  }
  for (const node of document.querySelectorAll('[data-placeholder]')) {
    node.placeholder = dict[node.dataset.placeholder] ?? messages.en[node.dataset.placeholder] ?? '';
  }

  renderSoundButton();
  renderPackGrid();
  renderModes();
  renderControls();
  renderSensorStatus();
  renderCustomCount();
  updateActiveModeBadges();
  if (roundState === 'play' && currentCard) renderCard(currentCard);
  if (roundState === 'summary') renderSummary();
}

function renderSoundButton() {
  el('iconSoundOn').hidden = !prefs.sound;
  el('iconSoundOff').hidden = prefs.sound;
  el('btnSound').setAttribute('aria-pressed', String(prefs.sound));
  el('btnSound').setAttribute('aria-label', t(prefs.sound ? 'soundOn' : 'soundOff'));
}

function openCustomEditor() {
  el('customWordsInput').value = customToText(customWords);
  el('customStatus').textContent = '';
  renderCustomCount();
  dialog.showModal();
  el('customWordsInput').focus();
}

function renderPackGrid() {
  const grid = el('packGrid');
  const lang = currentLang();
  const ids = ['mix', ...PACK_IDS, 'custom'];
  if (prefs.pack === 'custom' && !customWords.length) {
    prefs.pack = 'mix';
    savePrefs();
  }
  grid.replaceChildren();
  const totalBuiltIn = getPackItems('mix', lang, customWords).length;
  el('deckCountMeta').textContent = `${totalBuiltIn} ${t('cardsUnit')}`;

  for (const id of ids) {
    const meta = PACK_META[id];
    const count = getPackItems(id, lang, customWords).length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pack-card' + (prefs.pack === id ? ' active' : '');
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(prefs.pack === id));
    btn.dataset.pack = id;
    btn.innerHTML = `<div class="pack-card-top"><span class="pack-icon">${meta.svg}</span><span class="pack-count">${count}</span></div><span class="pack-name"></span>`;
    btn.querySelector('.pack-name').textContent = t(meta.key);
    btn.addEventListener('click', () => {
      if (id === 'custom' && !customWords.length) {
        openCustomEditor();
        return;
      }
      prefs.pack = id;
      savePrefs();
      renderPackGrid();
    });

    if (id === 'custom' && customWords.length > 0) {
      const wrap = document.createElement('div');
      wrap.className = 'pack-card-wrap has-edit';
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'pack-edit-btn';
      editBtn.setAttribute('aria-label', t('editCustom'));
      editBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
      editBtn.addEventListener('click', openCustomEditor);
      wrap.append(btn, editBtn);
      grid.append(wrap);
    } else {
      grid.append(btn);
    }
  }
}

function renderModes() {
  for (const btn of document.querySelectorAll('#modeGroup .seg-btn')) {
    const active = btn.dataset.mode === prefs.mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
  el('modeHintText').textContent = t(MODE_META[prefs.mode].hint);
}

function renderControls() {
  for (const btn of document.querySelectorAll('#durationGroup .pill-btn')) {
    const active = Number(btn.dataset.duration) === prefs.duration;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
  for (const btn of document.querySelectorAll('#controlGroup .pill-btn')) {
    const active = btn.dataset.control === prefs.control;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
}

function renderCustomCount() {
  el('customCountLabel').textContent = `${customWords.length} ${t('cardsUnit')}`;
}

function updateActiveModeBadges() {
  const label = t(MODE_META[prefs.mode].key);
  for (const id of ['countdownMode', 'playModeBadge']) {
    const chip = el(id);
    chip.className = 'mode-chip mode-' + prefs.mode;
    chip.textContent = label;
  }
  el('countdownHint').textContent = t(activeControl === 'touch' ? 'touchHoldHint' : 'holdHint');
}

// ==================== SCREEN SWITCHING ====================
function setScreen(next) {
  roundState = next;
  document.body.classList.toggle('in-play', next === 'countdown' || next === 'play');
  el('screenSetup').hidden = next !== 'setup';
  el('screenCountdown').hidden = next !== 'countdown';
  el('screenPlay').hidden = next !== 'play';
  el('screenSummary').hidden = next !== 'summary';
}

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function clearCustomPool() {
  for (const key of sessionPools.keys()) {
    if (key.endsWith(':custom')) sessionPools.delete(key);
  }
}

function nextCardFromDeck() {
  const items = getPackItems(activePackId, activePackLang, customWords);
  if (!items.length) return null;
  const key = `${activePackLang}:${activePackId}`;
  let pool = sessionPools.get(key);
  if (!pool) {
    pool = { queue: shuffle(items), cycled: false };
    sessionPools.set(key, pool);
  }
  if (!pool.queue.length) {
    const fresh = shuffle(items);
    if (fresh.length > 1 && currentCard && fresh[fresh.length - 1].word === currentCard.word) {
      [fresh[0], fresh[fresh.length - 1]] = [fresh[fresh.length - 1], fresh[0]];
    }
    pool.queue = fresh;
    if (pool.cycled) showToast(t('poolReshuffled'));
  }
  pool.cycled = true;
  return pool.queue.pop();
}

function renderCard(card) {
  const wordEl = el('cardWord');
  wordEl.textContent = card.word;
  wordEl.classList.remove('len-md', 'len-lg');
  const len = [...card.word].length;
  const isLatin = /[A-Za-z]/.test(card.word);
  if ((isLatin && len >= 18) || (!isLatin && len >= 7)) wordEl.classList.add('len-lg');
  else if ((isLatin && len >= 12) || (!isLatin && len >= 5)) wordEl.classList.add('len-md');

  const tabooBox = el('cardTaboos');
  const showTaboos = prefs.mode === 'taboo' && Array.isArray(card.taboos) && card.taboos.length > 0;
  tabooBox.hidden = !showTaboos;
  if (showTaboos) {
    tabooBox.replaceChildren();
    const prefix = document.createElement('span');
    prefix.className = 'taboo-label';
    prefix.textContent = t('tabooPrefix');
    tabooBox.append(prefix);
    for (const kw of card.taboos) {
      const chip = document.createElement('span');
      chip.className = 'taboo-chip';
      chip.textContent = kw;
      tabooBox.append(chip);
    }
  }
}

function applyPlayControlLayout() {
  const useTouch = activeControl === 'touch';
  el('touchZones').hidden = !useTouch;
  el('manualControls').hidden = useTouch;
  el('tiltGauge').hidden = useTouch || sensorState !== 'ready';
}

function clearTimers() {
  clearInterval(countdownTimer);
  countdownTimer = null;
  clearInterval(tickTimer);
  tickTimer = null;
  clearTimeout(feedbackTimer);
  feedbackTimer = null;
  clearTimeout(sensorWatchTimer);
  sensorWatchTimer = null;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

async function startFlow() {
  if (roundState === 'countdown' || roundState === 'play') return;
  const items = getPackItems(prefs.pack, currentLang(), customWords);
  if (!items.length) {
    showToast(t('emptyCustom'));
    return;
  }
  ensureAudio();

  if (prefs.control === 'tilt') {
    if (sensorState === 'needs-perm') {
      await requestMotionPermission();
    } else if (sensorState !== 'unsupported' && sensorState !== 'denied') {
      bindOrientation();
    }
    activeControl = (sensorState === 'denied' || sensorState === 'unsupported') ? 'touch' : 'tilt';
  } else {
    activeControl = 'touch';
  }

  activePackId = prefs.pack;
  activePackLang = currentLang();
  played = [];
  correctCount = 0;
  inFeedback = false;
  tiltArmed = false;
  awaitingTiltLevel = false;

  requestWakeLock();
  updateActiveModeBadges();
  setScreen('countdown');

  let remaining = 3;
  el('countdownNum').textContent = String(remaining);
  soundCountdown(false);

  countdownTimer = setInterval(() => {
    remaining -= 1;
    if (remaining > 0) {
      el('countdownNum').textContent = String(remaining);
      soundCountdown(false);
    } else {
      clearInterval(countdownTimer);
      countdownTimer = null;
      soundCountdown(true);
      beginRound();
    }
  }, 800);
}

function beginRound() {
  roundDurationMs = prefs.duration * 1000;
  roundEndAt = performance.now() + roundDurationMs;
  el('playScore').textContent = '0';
  el('wordCard').classList.remove('fb-correct', 'fb-skip');
  el('cardFeedback').hidden = true;

  // Hold-to-arm safety gate: if the phone is still tilted (>16 deg) after countdown,
  // wait until the player holds it upright on their forehead before arming tilt triggers.
  if (activeControl === 'tilt' && hasTiltSample && Math.abs(smoothTilt) > 16) {
    tiltArmed = false;
    awaitingTiltLevel = true;
  } else {
    tiltArmed = true;
    awaitingTiltLevel = false;
  }

  applyPlayControlLayout();
  setScreen('play');
  updateTiltArmHint();

  // If Tilt mode was selected but no sensor data arrives quickly (desktop/sensorless), fall back gracefully.
  if (activeControl === 'tilt' && !hasTiltSample) {
    clearTimeout(sensorWatchTimer);
    sensorWatchTimer = setTimeout(() => {
      if (roundState === 'play' && !hasTiltSample && activeControl === 'tilt') {
        sensorState = 'unsupported';
        activeControl = 'touch';
        awaitingTiltLevel = false;
        updateTiltArmHint();
        applyPlayControlLayout();
        renderSensorStatus();
        showToast(t('sensorAutoTouch'));
      }
    }, 1400);
  }

  currentCard = nextCardFromDeck();
  if (currentCard) {
    renderCard(currentCard);
    cardStartedAt = performance.now();
  }
  updateClock();
  tickTimer = setInterval(updateClock, 100);
  const loop = () => {
    if (roundState !== 'play') return;
    updateClock();
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);
}

function updateClock() {
  if (roundState !== 'play') return;
  const remMs = Math.max(0, roundEndAt - performance.now());
  const secs = Math.ceil(remMs / 1000);
  const timerEl = el('playTimer');
  const barEl = el('timerBarFill');
  timerEl.textContent = String(secs);
  const ratio = roundDurationMs > 0 ? remMs / roundDurationMs : 0;
  barEl.style.transform = `scaleX(${ratio.toFixed(4)})`;

  timerEl.classList.toggle('danger', secs <= 5);
  timerEl.classList.toggle('warn', secs > 5 && secs <= 15);
  barEl.classList.toggle('danger', secs <= 5);
  barEl.classList.toggle('warn', secs > 5 && secs <= 15);

  if (remMs <= 0) finishRound(true);
}

function scoreCard(status) {
  if (roundState !== 'play' || inFeedback || !currentCard) return;
  inFeedback = true;
  const now = performance.now();
  const durationMs = Math.max(100, Math.round(now - cardStartedAt));
  played.push({
    word: currentCard.word,
    status,
    durationMs
  });
  if (status === 'correct') {
    correctCount += 1;
    el('playScore').textContent = String(correctCount);
    soundCorrect();
    vibrate(45);
  } else {
    soundSkip();
    vibrate([25, 35, 25]);
  }

  const cardEl = el('wordCard');
  cardEl.classList.remove('fb-correct', 'fb-skip');
  cardEl.classList.add(status === 'correct' ? 'fb-correct' : 'fb-skip');
  el('fbIconOk').hidden = status !== 'correct';
  el('fbIconSkip').hidden = status !== 'skip';
  el('fbLabel').textContent = t(status === 'correct' ? 'correct' : 'skip');
  el('cardFeedback').hidden = false;

  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    if (roundState !== 'play') return;
    cardEl.classList.remove('fb-correct', 'fb-skip');
    el('cardFeedback').hidden = true;
    inFeedback = false;
    currentCard = nextCardFromDeck();
    if (currentCard) {
      renderCard(currentCard);
      cardStartedAt = performance.now();
    }
  }, 580);
}

function finishRound(playAudio = true) {
  if (roundState === 'summary' || roundState === 'setup') return;
  clearTimers();
  releaseWakeLock();
  inFeedback = false;
  awaitingTiltLevel = false;
  updateTiltArmHint();
  el('wordCard').classList.remove('fb-correct', 'fb-skip');
  el('cardFeedback').hidden = true;
  if (playAudio) soundEnd();
  sessionRounds.push({ correct: correctCount, total: played.length, pack: prefs.pack });
  renderSummary();
  setScreen('summary');
}

function cancelToSetup() {
  clearTimers();
  releaseWakeLock();
  inFeedback = false;
  awaitingTiltLevel = false;
  updateTiltArmHint();
  el('wordCard').classList.remove('fb-correct', 'fb-skip');
  el('cardFeedback').hidden = true;
  renderPackGrid();
  renderSensorStatus();
  setScreen('setup');
}

function renderRelayBar() {
  const bar = el('relayBar');
  const chips = el('relayChips');
  if (!bar || !chips) return;
  if (!sessionRounds.length) {
    bar.hidden = true;
    chips.replaceChildren();
    return;
  }
  bar.hidden = false;
  chips.replaceChildren();
  for (let i = 0; i < sessionRounds.length; i++) {
    const chip = document.createElement('span');
    chip.className = 'relay-chip' + (i === sessionRounds.length - 1 ? ' is-current' : '');
    chip.textContent = `R${i + 1}: ${sessionRounds[i].correct}`;
    chips.append(chip);
  }
}

function formatSec(ms) {
  return (ms / 1000).toFixed(1) + 's';
}

function renderSummary() {
  renderRelayBar();
  const skipped = played.length - correctCount;
  el('sumCorrect').textContent = String(correctCount);
  el('sumSkipped').textContent = String(skipped);
  el('sumTotal').textContent = String(played.length);
  const packName = t(PACK_META[prefs.pack]?.key || 'packMix');
  const modeName = t(MODE_META[prefs.mode]?.key || 'modeTalk');
  el('sumMeta').textContent = `${packName} · ${modeName} · ${prefs.duration}s`;

  const list = el('summaryList');
  const empty = el('summaryEmpty');
  const longestBox = el('longestCard');
  list.replaceChildren();

  if (!played.length) {
    empty.hidden = false;
    longestBox.hidden = true;
    return;
  }
  empty.hidden = true;

  let longestIdx = 0;
  let maxMs = played[0].durationMs;
  for (let i = 1; i < played.length; i++) {
    if (played[i].durationMs > maxMs) {
      maxMs = played[i].durationMs;
      longestIdx = i;
    }
  }
  const longest = played[longestIdx];
  longestBox.hidden = false;
  el('longestWord').textContent = longest.word;
  el('longestTime').textContent = formatSec(longest.durationMs);
  const lStatus = el('longestStatus');
  lStatus.className = 'status-pill ' + (longest.status === 'correct' ? 'ok' : 'skip');
  lStatus.textContent = t(longest.status === 'correct' ? 'correct' : 'skip');

  for (let i = 0; i < played.length; i++) {
    const item = played[i];
    const row = document.createElement('li');
    row.className = 'summary-row' + (i === longestIdx ? ' is-longest' : '');

    const wordWrap = document.createElement('div');
    wordWrap.className = 'row-word-wrap';
    const badge = document.createElement('span');
    badge.className = 'status-pill ' + (item.status === 'correct' ? 'ok' : 'skip');
    badge.textContent = t(item.status === 'correct' ? 'correct' : 'skip');
    const wordSpan = document.createElement('span');
    wordSpan.className = 'row-word';
    wordSpan.textContent = item.word;
    wordWrap.append(badge, wordSpan);

    const track = document.createElement('div');
    track.className = 'row-bar-track';
    const fill = document.createElement('div');
    fill.className = 'row-bar-fill ' + (item.status === 'correct' ? 'ok' : 'skip');
    fill.style.width = Math.max(6, Math.round((item.durationMs / maxMs) * 100)) + '%';
    track.append(fill);

    const sec = document.createElement('span');
    sec.className = 'row-sec';
    sec.textContent = formatSec(item.durationMs);

    row.append(wordWrap, track, sec);
    list.append(row);
  }
}

async function shareText(text) {
  try {
    if (navigator.share) {
      await navigator.share({ title: t('appTitle'), text });
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(t('copied'));
      return;
    }
  } catch {}
  showToast(text.slice(0, 60));
}

function shareUrl() {
  const url = location.protocol === 'file:' ? 'https://peterkuo.github.io/tilt-charades/' : location.origin + location.pathname;
  shareText(`${t('appTitle')} — ${url}`);
}

function shareRecap() {
  const skipped = played.length - correctCount;
  const lines = [
    `${t('appTitle')} (${t(MODE_META[prefs.mode].key)} · ${prefs.duration}s)`,
    `${t('sumCorrect')}: ${correctCount} · ${t('sumSkipped')}: ${skipped}`
  ];
  if (played.length) {
    const longest = played.reduce((a, b) => (b.durationMs > a.durationMs ? b : a), played[0]);
    lines.push(`${t('longestTitle')}: ${longest.word} (${formatSec(longest.durationMs)})`);
  }
  const url = location.protocol === 'file:' ? 'https://peterkuo.github.io/tilt-charades/' : location.origin + location.pathname;
  lines.push(url);
  shareText(lines.join('\n'));
}

// ==================== EVENT WIRING ====================
language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(STORAGE_LANG, choice);
    else localStorage.removeItem(STORAGE_LANG);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!choice) translate();
});

el('btnSound').addEventListener('click', () => {
  prefs.sound = !prefs.sound;
  savePrefs();
  renderSoundButton();
  if (prefs.sound) soundCountdown(false);
});

el('btnShareTop').addEventListener('click', shareUrl);
el('btnShareSummary').addEventListener('click', shareRecap);

el('help').addEventListener('click', () => {
  el('customWordsInput').value = customToText(customWords);
  el('customStatus').textContent = '';
  renderCustomCount();
  dialog.showModal();
});

for (const btn of document.querySelectorAll('#modeGroup .seg-btn')) {
  btn.addEventListener('click', () => {
    prefs.mode = btn.dataset.mode;
    savePrefs();
    renderModes();
  });
}

for (const btn of document.querySelectorAll('#durationGroup .pill-btn')) {
  btn.addEventListener('click', () => {
    prefs.duration = Number(btn.dataset.duration) === 90 ? 90 : 60;
    savePrefs();
    renderControls();
  });
}

for (const btn of document.querySelectorAll('#controlGroup .pill-btn')) {
  btn.addEventListener('click', () => {
    prefs.control = btn.dataset.control === 'touch' ? 'touch' : 'tilt';
    savePrefs();
    renderControls();
    if (prefs.control === 'tilt' && sensorState === 'pending') bindOrientation();
    renderSensorStatus();
  });
}

el('btnSensorPerm').addEventListener('click', () => { requestMotionPermission(); });
el('btnStart').addEventListener('click', () => { startFlow(); });
el('btnCancelCountdown').addEventListener('click', cancelToSetup);
el('btnEndRound').addEventListener('click', () => finishRound(false));

el('zoneSkip').addEventListener('click', () => scoreCard('skip'));
el('zoneCorrect').addEventListener('click', () => scoreCard('correct'));
el('btnManualSkip').addEventListener('click', () => scoreCard('skip'));
el('btnManualCorrect').addEventListener('click', () => scoreCard('correct'));

el('btnPlayAgain').addEventListener('click', () => { startFlow(); });
el('btnBackSetup').addEventListener('click', cancelToSetup);

el('btnResetRelay').addEventListener('click', () => {
  if (!sessionRounds.length) return;
  const prev = sessionRounds.slice();
  sessionRounds = [];
  renderRelayBar();
  showToast(t('relayCleared'), {
    onUndo: () => {
      sessionRounds = prev;
      renderRelayBar();
      showToast(t('restored'));
    }
  });
});

el('toastUndo').addEventListener('click', () => {
  const fn = toastUndoAction;
  hideToast();
  if (typeof fn === 'function') fn();
});

el('btnSaveCustom').addEventListener('click', () => {
  const parsed = parseCustomText(el('customWordsInput').value);
  saveCustomWords(parsed);
  clearCustomPool();
  if (parsed.length) {
    prefs.pack = 'custom';
    savePrefs();
  } else if (prefs.pack === 'custom') {
    prefs.pack = 'mix';
    savePrefs();
  }
  el('customStatus').textContent = parsed.length ? `${t('customSaved')} (${parsed.length})` : t('customCleared');
  renderCustomCount();
  renderPackGrid();
});

el('btnClearCustom').addEventListener('click', () => {
  const prevWords = customWords.slice();
  const prevPack = prefs.pack;
  el('customWordsInput').value = '';
  saveCustomWords([]);
  clearCustomPool();
  if (prefs.pack === 'custom') {
    prefs.pack = 'mix';
    savePrefs();
  }
  el('customStatus').textContent = t('customCleared');
  renderCustomCount();
  renderPackGrid();
  if (prevWords.length) {
    showToast(t('customCleared'), {
      onUndo: () => {
        saveCustomWords(prevWords);
        clearCustomPool();
        if (prevPack === 'custom') {
          prefs.pack = 'custom';
          savePrefs();
        }
        el('customWordsInput').value = customToText(customWords);
        el('customStatus').textContent = `${t('customSaved')} (${customWords.length})`;
        renderCustomCount();
        renderPackGrid();
        showToast(t('restored'));
      }
    });
  }
});

document.addEventListener('keydown', event => {
  if (dialog.open) return;
  const tag = event.target?.tagName;
  if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
  if (roundState === 'countdown' && event.key === 'Escape') {
    event.preventDefault();
    cancelToSetup();
    return;
  }
  if (roundState !== 'play') return;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'Enter') {
    event.preventDefault();
    if (!event.repeat) scoreCard('correct');
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) scoreCard('skip');
  } else if (event.key === 'Escape') {
    event.preventDefault();
    finishRound(false);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (roundState === 'countdown' || roundState === 'play')) {
    requestWakeLock();
  }
});

// Initialize sensor state & UI
sensorState = detectInitialSensorState();
if (sensorState === 'unsupported' && prefs.control === 'tilt') {
  // Keep user preference displayed gracefully; show fallback status badge.
  renderSensorStatus();
}
if (prefs.control === 'tilt' && sensorState === 'pending') {
  bindOrientation();
}
translate();
setScreen('setup');
