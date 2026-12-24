import {
  supabase,
  MODE_LABELS,
  getStageMeta,
  computeBossTargetHp,
  computeBossBattleProgress,
  getDeviceTag,
  setDeviceTag,
  generateUUID,
  formatNumber,
  roundTo,
  escapeHtml,
  resolveStudentShift,
  getShiftGroupMeta,
} from './config.js';
import { soundEngine } from './sound.js';
import { getWordsForSession, buildOrderedPassageTokens } from './words.js';
import {
  KedmaneeKeyboard,
  KEDMANEE_CHAR_MAP,
  KEDMANEE_CODE_MAP,
  resolveKedmaneeChar,
  setKeyboardInteractive,
} from './keyboard.js';
import { icon } from './icons.js';
import {
  BOSS_ROSTER,
  getBossByGlobalIndex,
  renderPixelBossSvg,
  loadBossSpriteSheet,
  getCachedBossSpriteSheet,
} from './boss-sprites.js';

// Strict URL-only Teacher Touch Demo Mode isolation (?demo=1)
const isDemoMode = new URLSearchParams(window.location.search).get('demo') === '1';

const DEMO_STUDENT = {
  student_id: 'DEMO',
  student_no: 1,
  full_name: 'เด็กชายสมชาย ตัวอย่าง',
  default_shift: 1,
  pretest_net_wpm: 8.5,
  last_net_wpm: 10.2,
  last_accuracy_pct: 91.5,
  best_net_wpm: 11.4,
  boss_attempts: [],
};

const DEMO_STAGE_OPTIONS = [
  { id: 'PRETEST_A', mode: 'PRETEST', label: 'ทดสอบก่อนเรียน (Pretest — ปิดไฟนำทาง)' },
  { id: 'STAGE_1', mode: 'PRACTICE', label: 'ระยะ 1 • ด่าน 1: แป้นเหย้า (ฝึกทีละคำ)' },
  { id: 'STAGE_2', mode: 'PRACTICE', label: 'ระยะ 1 • ด่าน 2: สระ-วรรณยุกต์ (ฝึกทีละคำ)' },
  { id: 'STAGE_3', mode: 'PRACTICE', label: 'ระยะ 1 • ด่าน 3: แถวบน (ฝึกทีละคำ)' },
  { id: 'STAGE_4', mode: 'PRACTICE', label: 'ระยะ 1 • ด่าน 4: แถวล่าง (ฝึกทีละคำ)' },
  { id: 'STAGE_5', mode: 'PRACTICE', label: 'ระยะ 2 • ด่าน 5: พิมพ์ต่อเนื่องไม่ยกแคร่ (ไฟเต็ม)' },
  { id: 'STAGE_6', mode: 'PRACTICE', label: 'ระยะ 2 • ด่าน 6: ยกแคร่ Shift (ไฟเต็ม)' },
  { id: 'STAGE_7', mode: 'PRACTICE', label: 'ระยะ 2 • ด่าน 7: คำศัพท์ผสมระดับกลาง (ไฟเต็ม)' },
  { id: 'STAGE_8', mode: 'PRACTICE', label: 'ระยะ 2 • ด่าน 8: คำประสม (ไฟเฉพาะเมื่อผิด)' },
  { id: 'STAGE_9', mode: 'PRACTICE', label: 'ระยะ 3 • ด่าน 9: เรียงความชีวิตประจำวัน (ต่อเนื่อง)' },
  { id: 'STAGE_10', mode: 'PRACTICE', label: 'ระยะ 3 • ด่าน 10: เรียงความแนะนำตัว (ชื่อ-เลขที่จริง)' },
  { id: 'POSTTEST_A', mode: 'POSTTEST', label: 'ทดสอบหลังเรียน (Posttest — ปิดไฟนำทาง)' },
];

const PENDING_LOGS_KEY = 'thai_typing_pending_logs';
const BOSS_PENDING_LOGS_KEY = 'boss_pending_logs';
const COMBINING_MARKS = new Set([
  'ั', 'ิ', 'ี', 'ึ', 'ื', 'ุ', 'ู', 'ฺ',
  '่', '้', '๊', '๋', '็', '์', 'ํ',
]);
const IGNORED_KEYS = new Set([
  'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape',
  'Delete', 'Enter', 'Insert', 'Home', 'End', 'PageUp', 'PageDown',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ContextMenu', 'NumLock',
  'ScrollLock', 'Pause', 'PrintScreen', 'Dead',
]);
const MAX_OVERFLOW_CHARS = 3;
const MIN_UPCOMING_WORDS = 30;
const MIN_UPCOMING_ORDERED_TOKENS = 25;

// ============================================================================
// Thai Word-Boundary & Grapheme Cluster Segmentation (Native OpenType Safe)
// ============================================================================
const thaiSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('th', { granularity: 'grapheme' })
    : null;

const thaiWordSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('th', { granularity: 'word' })
    : null;

function segmentThaiWords(token) {
  if (!token) return [];
  if (!thaiWordSegmenter) return [token];

  const raw = [];
  for (const seg of thaiWordSegmenter.segment(token)) {
    if (seg.segment) raw.push(seg.segment);
  }
  if (raw.length <= 1) return raw.length ? raw : [token];

  // Keep mai yamok (ๆ), SARA AM (ำ), and any leading combining mark attached to preceding Thai word
  const merged = [];
  for (const seg of raw) {
    if (
      merged.length > 0 &&
      (seg === '\u0E46' || /^[\u0E31\u0E33\u0E34-\u0E3A\u0E47-\u0E4E]/.test(seg))
    ) {
      merged[merged.length - 1] += seg;
    } else {
      merged.push(seg);
    }
  }
  return merged;
}

function segmentThaiClusters(word, baseOffset = 0) {
  let rawSegments = [];
  if (thaiSegmenter) {
    for (const seg of thaiSegmenter.segment(word)) {
      rawSegments.push(seg.segment);
    }
  } else {
    const matches = word.match(/[^\u0E31\u0E34-\u0E3A\u0E47-\u0E4E][\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]*/g);
    rawSegments = matches || Array.from(word);
  }

  // Ensure standalone SARA AM (U+0E33) stays inside its preceding consonant+tone cluster
  // so OpenType ccmp/mark/mkmk renders words like "น้ำ" or "กำ" without mark collision
  const merged = [];
  for (const seg of rawSegments) {
    if (seg === '\u0E33' && merged.length > 0) {
      merged[merged.length - 1] += seg;
    } else {
      merged.push(seg);
    }
  }

  const clusters = [];
  let cursor = baseOffset;
  for (const text of merged) {
    const chars = Array.from(text);
    const startIdx = cursor;
    const endIdx = cursor + chars.length - 1;
    clusters.push({ text, chars, startIdx, endIdx });
    cursor += chars.length;
  }
  return clusters;
}

// ============================================================================
// DOM References
// ============================================================================
const screens = {
  pin: document.getElementById('screen-pin'),
  roster: document.getElementById('screen-roster'),
  game: document.getElementById('screen-game'),
  summary: document.getElementById('screen-summary'),
};

const els = {
  // Screen 1
  pinForm: document.getElementById('pin-form'),
  pinInput: document.getElementById('pin-input'),
  pinSubmitBtn: document.getElementById('pin-submit-btn'),
  pinError: document.getElementById('pin-error'),
  pinOfflineBanner: document.getElementById('pin-offline-banner'),
  pinOfflineText: document.getElementById('pin-offline-text'),
  pinOfflineRetry: document.getElementById('pin-offline-retry'),
  deviceTagBtn: document.getElementById('device-tag-btn'),
  deviceTagLabel: document.getElementById('device-tag-label'),
  deviceModal: document.getElementById('device-modal'),
  devicePresets: document.getElementById('device-presets'),
  deviceCustomInput: document.getElementById('device-custom-input'),
  deviceSaveBtn: document.getElementById('device-save-btn'),
  deviceCancelBtn: document.getElementById('device-cancel-btn'),

  // Screen 2
  rosterSessionBadge: document.getElementById('roster-session-badge'),
  rosterStageTitle: document.getElementById('roster-stage-title'),
  rosterDurationLabel: document.getElementById('roster-duration-label'),
  rosterProgressLabel: document.getElementById('roster-progress-label'),
  rosterRefreshBtn: document.getElementById('roster-refresh-btn'),
  rosterBackPinBtn: document.getElementById('roster-back-pin-btn'),
  shift1Title: document.getElementById('shift1-title'),
  shift2Title: document.getElementById('shift2-title'),
  shift1Grid: document.getElementById('shift1-grid'),
  shift2Grid: document.getElementById('shift2-grid'),
  shift1Count: document.getElementById('shift1-count'),
  shift2Count: document.getElementById('shift2-count'),
  confirmModal: document.getElementById('confirm-student-modal'),
  confirmStudentNo: document.getElementById('confirm-student-no'),
  confirmStudentName: document.getElementById('confirm-student-name'),
  confirmStudentShift: document.getElementById('confirm-student-shift'),
  confirmWarningText: document.getElementById('confirm-warning-text'),
  confirmStartBtn: document.getElementById('confirm-start-btn'),
  confirmCancelBtn: document.getElementById('confirm-cancel-btn'),

  // Screen 3
  demoControlBar: document.getElementById('demo-control-bar'),
  demoStageSelect: document.getElementById('demo-stage-select'),
  demoBossToggleBtn: document.getElementById('demo-boss-toggle-btn'),
  demoBossToggleLabel: document.getElementById('demo-boss-toggle-label'),
  demoNextBossBtn: document.getElementById('demo-next-boss-btn'),
  demoNextBossLabel: document.getElementById('demo-next-boss-label'),
  demoPoseBtn: document.getElementById('demo-pose-btn'),
  demoPoseLabel: document.getElementById('demo-pose-label'),
  demoRestartBtn: document.getElementById('demo-restart-btn'),
  demoSummaryBtn: document.getElementById('demo-summary-btn'),
  demoExitBtn: document.getElementById('demo-exit-btn'),
  hudStudentNo: document.getElementById('hud-student-no'),
  hudStudentName: document.getElementById('hud-student-name'),
  hudModeBadge: document.getElementById('hud-mode-badge'),
  hudStageBadge: document.getElementById('hud-stage-badge'),
  hudEngineBadge: document.getElementById('hud-engine-badge'),
  hudBossRoundPill: document.getElementById('hud-boss-round-pill'),
  hudBossDefeatedPill: document.getElementById('hud-boss-defeated-pill'),
  hudTimer: document.getElementById('hud-timer'),
  hudWpm: document.getElementById('hud-wpm'),
  hudAcc: document.getElementById('hud-acc'),
  hudCombo: document.getElementById('hud-combo'),
  hudDebugBtn: document.getElementById('hud-debug-btn'),
  hudMuteBtn: document.getElementById('hud-mute-btn'),
  practiceSelfRaceBar: document.getElementById('practice-self-race-bar'),
  selfRacePrevLabel: document.getElementById('self-race-prev-label'),
  selfRaceFill: document.getElementById('self-race-fill'),
  selfRaceBestLabel: document.getElementById('self-race-best-label'),
  selfRaceStatusPill: document.getElementById('self-race-status-pill'),
  gameBentoMiddle: document.getElementById('game-bento-middle'),
  bossBentoCard: document.getElementById('boss-bento-card'),
  typingBentoCol: document.getElementById('typing-bento-col'),
  bossWavePill: document.getElementById('boss-wave-pill'),
  bossSecretBadge: document.getElementById('boss-secret-badge'),
  bossMonsterName: document.getElementById('boss-monster-name'),
  bossTierBadge: document.getElementById('boss-tier-badge'),
  bossStageGlow: document.getElementById('boss-stage-glow'),
  bossSpriteWrap: document.getElementById('boss-sprite-wrap'),
  bossVfxLayer: document.getElementById('boss-vfx-layer'),
  bossAdaptiveBadge: document.getElementById('boss-adaptive-badge'),
  bossDefeatedCounter: document.getElementById('boss-defeated-counter'),
  bossTotalCounter: document.getElementById('boss-total-counter'),
  bossTierHint: document.getElementById('boss-tier-hint'),
  bossUltBarWrap: document.getElementById('boss-ult-bar-wrap'),
  bossUltCount: document.getElementById('boss-ult-count'),
  bossUltSegments: document.getElementById('boss-ult-segments'),
  bossHpFill: document.getElementById('boss-hp-fill'),
  bossHpText: document.getElementById('boss-hp-text'),
  bossDamageVal: document.getElementById('boss-damage-val'),
  langWarningBanner: document.getElementById('lang-warning-banner'),
  capsWarningBanner: document.getElementById('caps-warning-banner'),
  guideModeBadge: document.getElementById('guide-mode-badge'),
  singleWordZone: document.getElementById('single-word-zone'),
  wordCard: document.getElementById('word-card'),
  currentWordDisplay: document.getElementById('current-word-display'),
  charStepStrip: document.getElementById('char-step-strip'),
  nextWordsPreview: document.getElementById('next-words-preview'),
  singleStartHint: document.getElementById('single-start-hint'),
  multiWordZone: document.getElementById('multi-word-zone'),
  mtCharGuideBar: document.getElementById('mt-char-guide-bar'),
  typingCanvas: document.getElementById('typing-canvas'),
  mtWordsViewport: document.getElementById('mt-words-viewport'),
  mtWordsTrack: document.getElementById('mt-words-track'),
  mtCaret: document.getElementById('mt-caret'),
  typingHelperStrip: document.getElementById('typing-helper-strip'),
  helperContent: document.getElementById('helper-content'),
  startPromptHint: document.getElementById('start-prompt-hint'),
  keyboardContainer: document.getElementById('virtual-keyboard-container'),
  keyDebugBar: document.getElementById('key-debug-bar'),
  keyDebugContent: document.getElementById('key-debug-content'),
  keyDebugHistory: document.getElementById('key-debug-history'),

  // Screen 4
  summaryStandardHeader: document.getElementById('summary-standard-header'),
  summaryStars: document.getElementById('summary-stars'),
  summaryBossHero: document.getElementById('summary-boss-hero'),
  summaryBossIcon: document.getElementById('summary-boss-icon'),
  summaryBossTitle: document.getElementById('summary-boss-title'),
  summaryBossMeta: document.getElementById('summary-boss-meta'),
  summaryPracticeCompare: document.getElementById('summary-practice-compare'),
  summaryPbBadge: document.getElementById('summary-pb-badge'),
  summaryCompareGrid: document.getElementById('summary-compare-grid'),
  summaryStudentLabel: document.getElementById('summary-student-label'),
  summaryStageLabel: document.getElementById('summary-stage-label'),
  summaryNetWpm: document.getElementById('summary-net-wpm'),
  summaryCard3Label: document.getElementById('summary-card3-label'),
  summaryGrossWpm: document.getElementById('summary-gross-wpm'),
  summaryAcc: document.getElementById('summary-acc'),
  summaryCard4Label: document.getElementById('summary-card4-label'),
  summaryWords: document.getElementById('summary-words'),
  summaryCombo: document.getElementById('summary-combo'),
  summaryWarnings: document.getElementById('summary-warnings'),
  summarySaveStatus: document.getElementById('summary-save-status'),
  summaryRetryBtn: document.getElementById('summary-retry-btn'),
  logoutCountdownWrap: document.getElementById('logout-countdown-wrap'),
  logoutCountdownSec: document.getElementById('logout-countdown-sec'),
  logoutProgressBar: document.getElementById('logout-progress-bar'),
  returnRosterBtn: document.getElementById('return-roster-btn'),
  demoSummaryActions: document.getElementById('demo-summary-actions'),
  demoBackBtn: document.getElementById('demo-back-btn'),
};

// ============================================================================
// Application State
// ============================================================================
const state = {
  currentScreen: 'pin',
  pin: '',
  session: null,
  students: [],
  pendingStudent: null,
  selectedStudent: null,
  keyboard: null,

  // Gameplay state (3-Phase Dual-Engine: SINGLE_WORD Strict-Stop | MULTI_WORD Shuffled / Ordered Passage)
  isPlaying: false,
  typingStyle: 'MULTI_WORD',
  isOrderedPassage: false,
  orderedTokens: [],
  guideMode: 'FULL',
  timerStarted: false,
  timerIntervalId: null,
  startedAtMs: 0,
  words: [],
  wordIndex: 0,

  // Engine A (SINGLE_WORD) state
  currentChars: [],
  currentClusters: [],
  charIndex: 0,
  hasErrorOnChar: false,
  singleCorrectChars: 0,

  // Engine B (MULTI_WORD) state
  wordEntries: [],
  typedChars: [],
  currentScrollLines: 0,
  resizeTimer: null,
  onErrorGuideActive: false,
  completedCorrectChars: 0,
  backspaceCount: 0,

  // Shared research metrics
  errorKeystrokes: 0,
  wordsCompleted: 0,
  currentCombo: 0,
  maxCombo: 0,
  engLangWarnings: 0,
  weakKeys: {},

  langBannerTimer: null,
  capsBannerTimer: null,
  shakeTimer: null,
  shakingEl: null,
  spaceBlockedReason: null,
  spaceBlockedTimer: null,
  debugBarVisible: false,
  debugHistory: [],

  // Summary / Logout state
  demoStageId: 'STAGE_5',
  demoBossEnabled: false,
  demoBossPreviewOffset: 0,
  demoPoseIndex: -1,
  isBossMode: false,
  bossTargetHp: 50,
  bossStartingHp: 50,
  bossAttemptNumber: 1,
  bossMaxAttempts: 2,
  bossIsRematch: false,
  bossIsCarryoverHp: false,
  bossIsAdaptiveScale: false,
  bossPrevTotalDefeated: 0,
  bossDefeatedCount: 0,
  bossPeakDamage: 0,
  bossHpPct: 100,
  ultimateCharge: 0,
  bonusUltimateDamage: 0,
  ultimatesTriggered: 0,
  kruPaeErrorStrikes: 0,
  currentBossMeta: null,
  currentBossId: null,
  bossSpriteSheet: null,
  bossSpriteImgEl: null,
  bossMountToken: 0,
  bossActivePose: 'idle',
  bossPoseTimer: null,
  bossPoseLocked: false,
  bossHitTimer: null,
  bossShieldTimer: null,
  bossSwapTimer: null,
  bossUltBreakTimer: null,
  bossUltGlowTimer: null,
  kruPaeWhackTimer: null,
  lastSubmissionType: 'typing',
  lastPayload: null,
  pendingSubmitPromise: null,
  lastConfirmedBossAttempt: null,
  logoutIntervalId: null,
  logoutRemainingSec: 15,
};

// ============================================================================
// Screen Switching & Utilities
// ============================================================================
function showScreen(name) {
  state.currentScreen = name;
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle('hidden', key !== name);
  });
}

function formatTimer(seconds) {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function extractRpcErrorText(error) {
  if (!error) return '';
  return `${error.message || ''} ${error.details || ''} ${error.hint || ''}`.trim();
}

function normalizeRpcData(data) {
  if (Array.isArray(data)) return data[0] || null;
  return data;
}

// ============================================================================
// Offline Submission Queue (localStorage)
// ============================================================================
function readPendingLogs() {
  try {
    const raw = localStorage.getItem(PENDING_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingLogs(list) {
  try {
    localStorage.setItem(PENDING_LOGS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function enqueuePendingLog(payload) {
  if (isDemoMode) return;
  const list = readPendingLogs();
  const exists = list.some((item) => item.p_log_id === payload.p_log_id);
  if (!exists) {
    list.push(payload);
    writePendingLogs(list);
  }
}

function removePendingLog(logId) {
  if (isDemoMode) return;
  const list = readPendingLogs().filter((item) => item.p_log_id !== logId);
  writePendingLogs(list);
}

// Separate Offline Submission Queue for BOSS_BATTLE (Strictly Isolated from typing_logs)
function readPendingBossLogs() {
  try {
    const raw = localStorage.getItem(BOSS_PENDING_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingBossLogs(list) {
  try {
    localStorage.setItem(BOSS_PENDING_LOGS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function enqueuePendingBossLog(payload) {
  if (isDemoMode) return;
  const list = readPendingBossLogs();
  const exists = list.some((item) => item.p_log_id === payload.p_log_id);
  if (!exists) {
    list.push(payload);
    writePendingBossLogs(list);
  }
}

function removePendingBossLog(logId) {
  if (isDemoMode) return;
  const list = readPendingBossLogs().filter((item) => item.p_log_id !== logId);
  writePendingBossLogs(list);
}

async function submitSingleBossPayload(payload) {
  if (isDemoMode) {
    return { ok: false, retryable: false, code: 'DEMO_MODE_BLOCKED' };
  }
  const { data, error } = await supabase.rpc('submit_boss_log', payload);
  if (error) {
    const errText = extractRpcErrorText(error);
    if (errText.includes('ALREADY_SUBMITTED') || errText.includes('MAX_ATTEMPTS')) {
      return { ok: true, permanentStatus: 'already_submitted', errorText: errText };
    }
    if (errText.includes('SESSION_CLOSED_OR_INVALID')) {
      return { ok: false, retryable: false, code: 'SESSION_CLOSED_OR_INVALID', errorText: errText };
    }
    if (errText.includes('STUDENT_NOT_FOUND')) {
      return { ok: false, retryable: false, code: 'STUDENT_NOT_FOUND', errorText: errText };
    }
    return { ok: false, retryable: true, code: 'NETWORK_OR_SERVER', errorText: errText };
  }

  const res = normalizeRpcData(data);
  if (res && (res.status === 'saved' || res.status === 'already_saved')) {
    return { ok: true, status: res.status, attemptNo: Number(res.attempt_no) || null };
  }
  return { ok: true, status: 'saved', attemptNo: Number(res?.attempt_no) || null };
}

async function submitSinglePayload(payload) {
  if (isDemoMode) {
    return { ok: false, retryable: false, code: 'DEMO_MODE_BLOCKED' };
  }
  const { data, error } = await supabase.rpc('submit_typing_log', payload);
  if (error) {
    const errText = extractRpcErrorText(error);
    if (errText.includes('ALREADY_SUBMITTED')) {
      return { ok: true, permanentStatus: 'already_submitted', errorText: errText };
    }
    if (errText.includes('SESSION_CLOSED_OR_INVALID')) {
      return { ok: false, retryable: false, code: 'SESSION_CLOSED_OR_INVALID', errorText: errText };
    }
    if (errText.includes('STUDENT_NOT_FOUND')) {
      return { ok: false, retryable: false, code: 'STUDENT_NOT_FOUND', errorText: errText };
    }
    return { ok: false, retryable: true, code: 'NETWORK_OR_SERVER', errorText: errText };
  }

  const res = normalizeRpcData(data);
  if (res && (res.status === 'saved' || res.status === 'already_saved')) {
    return { ok: true, status: res.status, attemptNo: Number(res.attempt_no) || null };
  }
  return { ok: true, status: 'saved', attemptNo: Number(res?.attempt_no) || null };
}

async function flushPendingLogsOnStartup() {
  if (isDemoMode) return;
  const typingQueue = readPendingLogs();
  const bossQueue = readPendingBossLogs();
  const totalQueued = typingQueue.length + bossQueue.length;
  if (totalQueued === 0) {
    els.pinOfflineBanner.classList.add('hidden');
    return;
  }

  els.pinOfflineBanner.classList.remove('hidden');
  els.pinOfflineText.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>พบคะแนนค้างส่ง ${totalQueued} รายการ กำลังส่งอัตโนมัติ...</span>`;
  els.pinOfflineRetry.classList.add('hidden');

  let flushed = 0;
  for (const payload of typingQueue) {
    try {
      const result = await submitSinglePayload(payload);
      if (result.ok || result.code === 'STUDENT_NOT_FOUND') {
        removePendingLog(payload.p_log_id);
        flushed += 1;
      }
    } catch {
      // Keep in queue for later retry
    }
  }

  for (const payload of bossQueue) {
    try {
      const result = await submitSingleBossPayload(payload);
      if (result.ok || result.code === 'STUDENT_NOT_FOUND') {
        removePendingBossLog(payload.p_log_id);
        flushed += 1;
      }
    } catch {
      // Keep in queue for later retry
    }
  }

  const remaining = readPendingLogs().length + readPendingBossLogs().length;
  if (remaining === 0) {
    els.pinOfflineBanner.classList.remove('bg-amber-50', 'border-amber-200', 'text-amber-800');
    els.pinOfflineBanner.classList.add('bg-emerald-50', 'border-emerald-200', 'text-emerald-800');
    els.pinOfflineText.innerHTML = `${icon('checkCircle', 'w-4 h-4')}<span>ส่งคะแนนค้างส่งสำเร็จครบ ${flushed} รายการแล้ว</span>`;
    setTimeout(() => els.pinOfflineBanner.classList.add('hidden'), 4500);
  } else {
    els.pinOfflineBanner.classList.remove('bg-emerald-50', 'border-emerald-200', 'text-emerald-800');
    els.pinOfflineBanner.classList.add('bg-amber-50', 'border-amber-200', 'text-amber-800');
    els.pinOfflineText.innerHTML = `${icon('alertTriangle', 'w-4 h-4')}<span>ยังมีคะแนนค้างส่งในเครื่อง ${remaining} รายการ (รอสัญญาณเน็ต/เปิดรอบ)</span>`;
    els.pinOfflineRetry.classList.remove('hidden');
  }
}

// ============================================================================
// Device Tag Modal
// ============================================================================
function initDeviceTagUI() {
  els.deviceTagLabel.textContent = getDeviceTag();

  els.devicePresets.innerHTML = '';
  for (let i = 1; i <= 12; i += 1) {
    const tag = `PC-${String(i).padStart(2, '0')}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = tag;
    btn.className = 'py-2 px-2 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50 font-bold text-sm text-slate-700 transition';
    btn.addEventListener('click', () => {
      const saved = setDeviceTag(tag);
      els.deviceTagLabel.textContent = saved;
      els.deviceModal.classList.add('hidden');
    });
    els.devicePresets.appendChild(btn);
  }

  els.deviceTagBtn.addEventListener('click', () => {
    els.deviceCustomInput.value = getDeviceTag();
    els.deviceModal.classList.remove('hidden');
    els.deviceCustomInput.focus();
  });

  els.deviceCancelBtn.addEventListener('click', () => {
    els.deviceModal.classList.add('hidden');
  });

  els.deviceSaveBtn.addEventListener('click', () => {
    const saved = setDeviceTag(els.deviceCustomInput.value);
    els.deviceTagLabel.textContent = saved;
    els.deviceModal.classList.add('hidden');
  });

  els.deviceModal.addEventListener('click', (e) => {
    if (e.target === els.deviceModal) els.deviceModal.classList.add('hidden');
  });
}

// ============================================================================
// Screen 1 -> Screen 2: Verify PIN & Load Full-Width Roster (Fix 4)
// ============================================================================
async function fetchSessionAndRoster(pin) {
  if (isDemoMode) {
    throw new Error('DEMO_MODE_BLOCKED');
  }
  const { data, error } = await supabase.rpc('verify_session_and_get_roster', {
    p_pin: pin,
  });

  if (error) {
    const text = extractRpcErrorText(error);
    if (text.includes('INVALID_OR_CLOSED_PIN')) {
      throw new Error('รหัส PIN ไม่ถูกต้อง หรือคุณครูปิดรอบการเล่นนี้แล้ว');
    }
    throw new Error('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่');
  }

  const payload = normalizeRpcData(data);
  if (!payload || !payload.session || !Array.isArray(payload.students)) {
    throw new Error('รหัส PIN ไม่ถูกต้อง หรือไม่พบข้อมูลรอบการเล่น');
  }

  return payload;
}

function getStudentBossAttempts(student) {
  const raw = Array.isArray(student?.boss_attempts) ? student.boss_attempts : [];
  return [...raw].sort((a, b) => Number(a.attempt_no || 0) - Number(b.attempt_no || 0));
}

function getStudentBossAttemptsUsed(student) {
  const arrLen = Array.isArray(student?.boss_attempts) ? student.boss_attempts.length : 0;
  const reported = Number(student?.attempts_used);
  return Math.max(arrLen, Number.isFinite(reported) ? reported : 0);
}

function renderBossAttemptIconsInline(attempts) {
  if (!attempts || attempts.length === 0) return '';
  return attempts
    .map((a) => {
      const tip = a.is_cleared
        ? `รอบที่ ${a.attempt_no}: ผ่าน (ตีแตก ${a.bosses_defeated || 1} ตัว | ${a.damage_dealt}/${a.target_hp} ตัวอักษร)`
        : `รอบที่ ${a.attempt_no}: ไม่ผ่าน (${a.damage_dealt}/${a.target_hp} ตัวอักษร)`;
      return a.is_cleared
        ? `<span title="${escapeHtml(tip)}" class="inline-flex items-center text-emerald-600">${icon('flagVictory', 'w-4 h-4')}</span>`
        : `<span title="${escapeHtml(tip)}" class="inline-flex items-center text-rose-500">${icon('bossHead', 'w-4 h-4')}</span>`;
    })
    .join('');
}

function renderRoster() {
  const session = state.session;
  const isBossSession = session.mode === 'BOSS_BATTLE';
  const maxAttempts = isBossSession ? Number(session.max_attempts) || 2 : 1;
  const stageMeta = getStageMeta(session.stage_id);
  const modeLabel = MODE_LABELS[session.mode] || session.mode;
  const students = [...state.students].sort((a, b) => a.student_no - b.student_no);

  const isStudentDone = (s) =>
    isBossSession ? getStudentBossAttemptsUsed(s) >= maxAttempts : Boolean(s.has_completed);

  const completedTotal = students.filter(isStudentDone).length;
  const playedBossTotal = isBossSession
    ? students.filter((s) => getStudentBossAttemptsUsed(s) > 0).length
    : completedTotal;
  const mins = Math.floor(session.duration_sec / 60);
  const remSec = session.duration_sec % 60;
  const durText = remSec === 0 ? `${mins} นาที` : `${mins} นาที ${remSec} วินาที`;

  els.rosterSessionBadge.textContent = isBossSession
    ? `ครั้งที่ ${session.week_no} • ${modeLabel} (สูงสุด ${maxAttempts} รอบ)`
    : `ครั้งที่ ${session.week_no} • ${modeLabel}`;
  els.rosterDurationLabel.innerHTML = `${icon('clock', 'w-3.5 h-3.5 text-slate-500')}<span>${escapeHtml(durText)}</span>`;
  els.rosterProgressLabel.innerHTML = isBossSession
    ? `${icon('swords', 'w-3.5 h-3.5')}<span>เล่นแล้ว ${playedBossTotal} / ${students.length} คน (ครบ ${completedTotal} คน)</span>`
    : `${icon('checkCircle', 'w-3.5 h-3.5')}<span>ส่งแล้ว ${completedTotal} / ${students.length} คน</span>`;
  els.rosterStageTitle.textContent = stageMeta.title;

  const shift1Meta = getShiftGroupMeta(students, 1);
  const shift2Meta = getShiftGroupMeta(students, 2);

  const s1Done = shift1Meta.list.filter(isStudentDone).length;
  const s2Done = shift2Meta.list.filter(isStudentDone).length;
  els.shift1Title.textContent = shift1Meta.title;
  els.shift2Title.textContent = shift2Meta.title;
  els.shift1Count.textContent = `${s1Done}/${shift1Meta.count} คน`;
  els.shift2Count.textContent = `${s2Done}/${shift2Meta.count} คน`;

  const renderList = (container, list) => {
    container.innerHTML = '';
    if (list.length === 0) {
      container.innerHTML = '<div class="text-center py-6 text-xs text-slate-400">ไม่มีรายชื่อนักเรียนในผลัดนี้</div>';
      return;
    }
    for (const student of list) {
      const btn = document.createElement('button');
      btn.type = 'button';

      if (isBossSession) {
        const attempts = getStudentBossAttempts(student);
        const attemptsUsed = getStudentBossAttemptsUsed(student);
        const isFullyDone = attemptsUsed >= maxAttempts;
        const iconsHtml = renderBossAttemptIconsInline(attempts);
        const sessionPrevDefeated = attempts.reduce((sum, a) => sum + (Number(a.bosses_defeated) || 0), 0);
        const cumulativeDefeated = Math.max(Number(student.total_bosses_defeated) || 0, sessionPrevDefeated);
        const progressBossPill =
          cumulativeDefeated > 0
            ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold">ถึงตัวที่ ${cumulativeDefeated + 1}</span>`
            : '';
        const iconStripWrap =
          iconsHtml || progressBossPill
            ? `<span class="inline-flex items-center flex-wrap gap-1 ml-1.5 align-middle">${iconsHtml}${progressBossPill}</span>`
            : '';

        if (isFullyDone) {
          btn.disabled = true;
          btn.className = 'w-full text-left py-2.5 px-3.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed flex items-center justify-between gap-3';
          btn.innerHTML = `
            <div class="flex items-center gap-3 flex-1 min-w-0">
              <span class="w-8 h-8 rounded-lg bg-slate-200 text-slate-500 font-bold text-sm flex items-center justify-center shrink-0">${escapeHtml(student.student_no)}</span>
              <span class="font-semibold text-sm md:text-base whitespace-normal break-words text-left leading-snug">
                <span>${escapeHtml(student.full_name)}</span>${iconStripWrap}
              </span>
            </div>
            <span class="shrink-0 inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">${icon('check', 'w-3.5 h-3.5')}<span>ครบ ${attemptsUsed}/${maxAttempts}</span></span>
          `;
        } else {
          const counterCls =
            attemptsUsed > 0
              ? 'bg-amber-100 text-amber-800 border border-amber-200'
              : 'bg-slate-100 text-slate-600 border border-slate-200';
          btn.className = 'w-full text-left py-2.5 px-3.5 rounded-xl border-2 border-slate-200 bg-white hover:border-indigo-500 hover:bg-indigo-50/50 active:scale-[0.99] transition flex items-center justify-between gap-3 shadow-2xs';
          btn.innerHTML = `
            <div class="flex items-center gap-3 flex-1 min-w-0">
              <span class="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 font-extrabold text-sm flex items-center justify-center shrink-0">${escapeHtml(student.student_no)}</span>
              <span class="font-bold text-slate-800 text-sm md:text-base whitespace-normal break-words text-left leading-snug">
                <span>${escapeHtml(student.full_name)}</span>${iconStripWrap}
              </span>
            </div>
            <div class="shrink-0 inline-flex items-center gap-1.5">
              <span class="text-xs font-extrabold px-2 py-0.5 rounded-full ${counterCls}">${attemptsUsed}/${maxAttempts} รอบ</span>
              <span class="text-indigo-500">${icon('chevronRight', 'w-5 h-5')}</span>
            </div>
          `;
          btn.addEventListener('click', () => openConfirmStudentModal(student));
        }
      } else if (student.has_completed) {
        btn.disabled = true;
        btn.className = 'w-full text-left py-2.5 px-3.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed flex items-center justify-between gap-3';
        btn.innerHTML = `
          <div class="flex items-center gap-3 flex-1 min-w-0">
            <span class="w-8 h-8 rounded-lg bg-slate-200 text-slate-500 font-bold text-sm flex items-center justify-center shrink-0">${escapeHtml(student.student_no)}</span>
            <span class="font-semibold text-sm md:text-base whitespace-normal break-words text-left leading-snug line-through">${escapeHtml(student.full_name)}</span>
          </div>
          <span class="shrink-0 inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">${icon('check', 'w-3.5 h-3.5')}<span>เล่นครบแล้ว</span></span>
        `;
      } else {
        btn.className = 'w-full text-left py-2.5 px-3.5 rounded-xl border-2 border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/70 active:scale-[0.99] transition flex items-center justify-between gap-3 shadow-2xs';
        btn.innerHTML = `
          <div class="flex items-center gap-3 flex-1 min-w-0">
            <span class="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 font-extrabold text-sm flex items-center justify-center shrink-0">${escapeHtml(student.student_no)}</span>
            <span class="font-bold text-slate-800 text-sm md:text-base whitespace-normal break-words text-left leading-snug">${escapeHtml(student.full_name)}</span>
          </div>
          <span class="shrink-0 text-blue-500">${icon('chevronRight', 'w-5 h-5')}</span>
        `;
        btn.addEventListener('click', () => openConfirmStudentModal(student));
      }

      container.appendChild(btn);
    }
  };

  renderList(els.shift1Grid, shift1Meta.list);
  renderList(els.shift2Grid, shift2Meta.list);
}

function openConfirmStudentModal(student) {
  state.pendingStudent = student;
  const shiftNo = resolveStudentShift(student, state.students.length);
  els.confirmStudentNo.textContent = String(student.student_no);
  els.confirmStudentName.textContent = `ยืนยันตัวตน: เลขที่ ${student.student_no} — ${student.full_name}`;
  els.confirmStudentShift.textContent = `ผลัดที่ ${shiftNo} • เครื่อง ${getDeviceTag()}`;

  if (els.confirmWarningText) {
    if (state.session?.mode === 'BOSS_BATTLE') {
      const maxAttempts = Number(state.session.max_attempts) || 2;
      const bossPlan = computeBossTargetHp(student, state.session);
      if (bossPlan.isCarryoverHp) {
        els.confirmWarningText.textContent = `โหมดตีบอส รอบที่ ${bossPlan.attemptNumber}/${maxAttempts} (รอบแก้มือ • ต่อเลือดเดิม!) — เหลือเลือดบอสตัวเดิมเพียง ${bossPlan.startingHp} / ${bossPlan.targetHp} HP (ตีแตกแล้วบอสตัวต่อไปจะโผล่ทันที!)`;
      } else if (bossPlan.isRematch) {
        els.confirmWarningText.textContent = `โหมดตีบอส รอบที่ ${bossPlan.attemptNumber}/${maxAttempts} (รอบแก้มือ) — เป้าหมายพิชิตบอสตัวละ ${bossPlan.targetHp} ตัวอักษร (ครบ 10 คอมโบออกท่าไม้ตาย +5 DMG อัตโนมัติ!)`;
      } else {
        const tag = bossPlan.isAdaptiveScale ? ' (ท้าทายรอบ 2!)' : '';
        els.confirmWarningText.textContent = `โหมดตีบอส รอบที่ ${bossPlan.attemptNumber}/${maxAttempts}${tag} — เป้าหมายพิชิตบอสตัวละ ${bossPlan.targetHp} ตัวอักษร (ครบ 10 คอมโบออกท่าไม้ตาย +5 DMG อัตโนมัติ!)`;
      }
    } else {
      els.confirmWarningText.textContent = 'ตรวจสอบชื่อให้ถูกต้อง! เมื่อเล่นจบแล้วจะไม่สามารถเข้าชื่อเดิมซ้ำในรอบนี้ได้';
    }
  }

  els.confirmModal.classList.remove('hidden');
  els.confirmStartBtn.focus();
}

// ============================================================================
// Screen 3: Dual-Engine Thai Typing Controller
//   Engine A (SINGLE_WORD): STAGE_1-STAGE_4 Strict-Stop Focus Word
//   Engine B (MULTI_WORD):  STAGE_5-STAGE_10 & PRETEST/POSTTEST Inline + Must-Fix Backspace
// ============================================================================
function getEffectiveTypingStyle(session) {
  if (session.mode === 'PRETEST' || session.mode === 'POSTTEST') {
    return 'MULTI_WORD';
  }
  const meta = getStageMeta(session.stage_id);
  return meta.typingStyle === 'SINGLE_WORD' ? 'SINGLE_WORD' : 'MULTI_WORD';
}

function getEffectiveIsOrderedPassage(session) {
  if (session.mode === 'PRETEST' || session.mode === 'POSTTEST') {
    return false;
  }
  const meta = getStageMeta(session.stage_id);
  return Boolean(meta.isOrderedPassage);
}

function getEffectiveGuideMode(session) {
  if (session.mode === 'PRETEST' || session.mode === 'POSTTEST') {
    return 'NONE';
  }
  const meta = getStageMeta(session.stage_id);
  return meta.guideMode || 'FULL';
}

function updateMuteButtonUI() {
  const muted = soundEngine.isMuted();
  els.hudMuteBtn.innerHTML = muted
    ? icon('volumeX', 'w-5 h-5 text-slate-500')
    : icon('volume2', 'w-5 h-5 text-slate-700');
  els.hudMuteBtn.title = muted ? 'เปิดเสียง' : 'ปิดเสียง';
}

// ---------- Engine A: Single-Word Strict-Stop Helpers ----------
function loadSingleWord(word) {
  const target = word || 'ก';
  state.currentChars = Array.from(target);
  state.currentClusters = segmentThaiClusters(target);
  state.charIndex = 0;
  state.hasErrorOnChar = false;
}

function renderSingleWordZone() {
  const clusters = state.currentClusters;
  const cursor = state.charIndex;

  // Strictly ONE flat <span class="thai-cluster"> text node per Thai grapheme cluster
  const frag = document.createDocumentFragment();
  for (const cluster of clusters) {
    const span = document.createElement('span');
    span.textContent = cluster.text;

    if (cursor > cluster.endIdx) {
      span.className = 'thai-cluster thai-cluster-done';
    } else if (cursor >= cluster.startIdx && cursor <= cluster.endIdx) {
      span.className = state.hasErrorOnChar
        ? 'thai-cluster thai-cluster-active thai-cluster-error animate-word-shake'
        : 'thai-cluster thai-cluster-active';
    } else {
      span.className = 'thai-cluster thai-cluster-pending';
    }
    frag.appendChild(span);
  }
  els.currentWordDisplay.replaceChildren(frag);

  // Character / combining-mark sequence pill bar below focus word
  const pillsHtml = state.currentChars
    .map((ch, idx) => {
      const label = COMBINING_MARKS.has(ch) ? `◌${ch}` : ch;
      let cls = 'bg-slate-100 text-slate-500 border-slate-200';
      if (idx < cursor) {
        cls = 'bg-emerald-50 text-emerald-700 border-emerald-300 font-bold';
      } else if (idx === cursor) {
        cls = state.hasErrorOnChar
          ? 'bg-rose-600 text-white border-rose-700 font-extrabold scale-105 shadow-xs'
          : 'bg-blue-600 text-white border-blue-700 font-extrabold scale-105 shadow-xs';
      }
      return `<span class="inline-flex items-center justify-center min-w-[26px] h-7 px-1.5 rounded-lg border text-xs leading-none transition-transform ${cls}">${escapeHtml(label)}</span>`;
    })
    .join('');
  els.charStepStrip.innerHTML = pillsHtml;

  // Next 2 muted preview words
  const next1 = state.words[(state.wordIndex + 1) % state.words.length] || '';
  const next2 = state.words[(state.wordIndex + 2) % state.words.length] || '';
  els.nextWordsPreview.innerHTML = `
    <span class="text-xs font-bold uppercase tracking-wider text-slate-300">คำถัดไป:</span>
    <span>${escapeHtml(next1)}</span>
    <span class="text-slate-300">•</span>
    <span class="opacity-70">${escapeHtml(next2)}</span>
  `;
}

function advanceSingleWord() {
  state.wordsCompleted += 1;
  state.wordIndex += 1;
  if (state.wordIndex >= state.words.length) {
    state.words = getWordsForSession(state.session.stage_id, state.session.mode);
    state.wordIndex = 0;
  }
  loadSingleWord(state.words[state.wordIndex]);
}

function triggerSingleWordCardShake() {
  els.wordCard.classList.remove('animate-word-shake', 'border-rose-300');
  void els.wordCard.offsetWidth;
  els.wordCard.classList.add('animate-word-shake', 'border-rose-300');

  clearTimeout(state.shakeTimer);
  state.shakeTimer = setTimeout(() => {
    els.wordCard.classList.remove('animate-word-shake', 'border-rose-300');
  }, 260);
}

// ---------- Engine B: Multi-Word Inline + Must-Fix Backspace Helpers ----------
function getActiveWordEntry() {
  return state.wordEntries[state.wordIndex] || null;
}

function createWordEntry(word) {
  const text = word || 'ก';
  const chars = Array.from(text);
  const subwords = segmentThaiWords(text);

  const el = document.createElement('span');
  el.className = 'mt-word';

  const clusters = [];
  const clusterEls = [];
  let offset = 0;

  // Wrap each real Thai word segment in <span class="mt-subword"> (inline-block, nowrap)
  // so wrapping occurs ONLY at real Thai word boundaries (never mid-word like "โรงเรี|ยน").
  // Inside each subword, each Thai grapheme cluster stays ONE flat <span class="thai-cluster"> text node.
  for (const subwordText of subwords) {
    const subwordEl = document.createElement('span');
    subwordEl.className = 'mt-subword';

    const subClusters = segmentThaiClusters(subwordText, offset);
    for (const cluster of subClusters) {
      const span = document.createElement('span');
      span.className = 'thai-cluster mt-cluster mt-cluster-untyped';
      span.textContent = cluster.text;
      subwordEl.appendChild(span);
      clusters.push(cluster);
      clusterEls.push(span);
      offset += cluster.chars.length;
    }

    el.appendChild(subwordEl);
  }

  const extraEl = document.createElement('span');
  extraEl.className = 'mt-extra hidden';
  el.appendChild(extraEl);

  return { word: text, chars, clusters, el, clusterEls, extraEl };
}

function ensureUpcomingWords() {
  if (!state.session) return;
  const frag = document.createDocumentFragment();
  let appended = 0;

  if (state.isOrderedPassage) {
    // Strictly sequential ordered passage (NEVER shuffle); append another pass when <25 tokens remain
    const source = state.orderedTokens;
    if (!source || source.length === 0) return;
    while (state.words.length - state.wordIndex < MIN_UPCOMING_ORDERED_TOKENS) {
      for (const token of source) {
        const entry = createWordEntry(token);
        state.words.push(token);
        state.wordEntries.push(entry);
        frag.appendChild(entry.el);
        appended += 1;
      }
    }
  } else {
    while (state.words.length - state.wordIndex < MIN_UPCOMING_WORDS) {
      const batch = getWordsForSession(state.session.stage_id, state.session.mode);
      if (!batch || batch.length === 0) break;
      for (const word of batch) {
        const entry = createWordEntry(word);
        state.words.push(word);
        state.wordEntries.push(entry);
        frag.appendChild(entry.el);
        appended += 1;
      }
    }
  }

  if (appended > 0) {
    els.mtWordsTrack.appendChild(frag);
  }
}

function getActiveCorrectPrefixCount() {
  const entry = getActiveWordEntry();
  if (!entry) return 0;
  const expectedChars = entry.chars;
  const limit = Math.min(state.typedChars.length, expectedChars.length);
  let count = 0;
  for (let i = 0; i < limit; i += 1) {
    if (state.typedChars[i] === expectedChars[i]) {
      count += 1;
    } else {
      break;
    }
  }
  return count;
}

function hasActiveWordError() {
  const entry = getActiveWordEntry();
  if (!entry) return false;
  const expectedChars = entry.chars;
  if (state.typedChars.length > expectedChars.length) return true;
  for (let i = 0; i < state.typedChars.length; i += 1) {
    if (state.typedChars[i] !== expectedChars[i]) return true;
  }
  return false;
}

// ---------- Shared Cheat-Proof Scoring Counts (Identical Formulas Across Both Engines) ----------
function getLiveScoringCounts() {
  const correctChars =
    state.typingStyle === 'SINGLE_WORD'
      ? state.singleCorrectChars
      : state.completedCorrectChars + getActiveCorrectPrefixCount();
  const totalKeystrokes = correctChars + state.errorKeystrokes;
  return { correctChars, totalKeystrokes };
}

function isUnsafePartialOverlay(clusterText, typedPrefix) {
  return (
    (clusterText.includes('\u0E33') && /[\u0E48-\u0E4B]/.test(typedPrefix)) ||
    (/^[ญฐ]/.test(clusterText) && /[\u0E38\u0E39\u0E3A]/.test(clusterText))
  );
}

function renderActiveWord() {
  const entry = getActiveWordEntry();
  if (!entry) return;

  const expectedChars = entry.chars;
  const typed = state.typedChars;
  const typedLen = typed.length;
  let wordHasError = false;

  for (let cIdx = 0; cIdx < entry.clusters.length; cIdx += 1) {
    const cluster = entry.clusters[cIdx];
    const span = entry.clusterEls[cIdx];

    if (typedLen <= cluster.startIdx) {
      span.className = 'thai-cluster mt-cluster mt-cluster-untyped';
      delete span.dataset.typedPrefix;
    } else {
      const checkEnd = Math.min(typedLen - 1, cluster.endIdx);
      let clusterWrong = false;
      for (let i = cluster.startIdx; i <= checkEnd; i += 1) {
        if (typed[i] !== expectedChars[i]) {
          clusterWrong = true;
          wordHasError = true;
          break;
        }
      }

      if (clusterWrong) {
        span.className = 'thai-cluster mt-cluster mt-cluster-wrong';
        delete span.dataset.typedPrefix;
      } else if (typedLen > cluster.endIdx) {
        span.className = 'thai-cluster mt-cluster mt-cluster-correct';
        delete span.dataset.typedPrefix;
      } else {
        // Partially typed cluster with zero mismatches:
        // Use 2-layer ::before prefix overlay so typed base chars are emerald (#4ade80) while untyped marks stay gray (#64748b)
        const typedPrefix = cluster.chars.slice(0, typedLen - cluster.startIdx).join('');
        if (typedPrefix.length > 0 && typedPrefix.length < cluster.text.length && !isUnsafePartialOverlay(cluster.text, typedPrefix)) {
          span.className = 'thai-cluster mt-cluster mt-cluster-partial';
          span.dataset.typedPrefix = typedPrefix;
        } else {
          span.className = 'thai-cluster mt-cluster mt-cluster-partial-fallback';
          delete span.dataset.typedPrefix;
        }
      }
    }
  }

  if (typedLen > expectedChars.length) {
    wordHasError = true;
    const extraStr = typed.slice(expectedChars.length).join('');
    entry.extraEl.textContent = COMBINING_MARKS.has(extraStr[0]) ? `◌${extraStr}` : extraStr;
    entry.extraEl.classList.remove('hidden');
  } else {
    entry.extraEl.textContent = '';
    entry.extraEl.classList.add('hidden');
  }

  els.typingCanvas.classList.toggle('mt-canvas-error', wordHasError);
}

function renderTopCharGuideBar() {
  if (!els.mtCharGuideBar) return;

  // Strict Research Integrity Lock: completely hidden in PRETEST/POSTTEST (guideMode === 'NONE') and SINGLE_WORD mode
  if (state.typingStyle !== 'MULTI_WORD' || state.guideMode === 'NONE') {
    els.mtCharGuideBar.classList.add('hidden');
    els.mtCharGuideBar.innerHTML = '';
    return;
  }

  const entry = getActiveWordEntry();
  if (!entry) {
    els.mtCharGuideBar.classList.add('hidden');
    els.mtCharGuideBar.innerHTML = '';
    return;
  }

  const hasError = hasActiveWordError();
  const showContent =
    state.guideMode === 'FULL' ||
    (state.guideMode === 'ON_ERROR' && (hasError || state.onErrorGuideActive));

  // In ON_ERROR mode when no mistake is active, keep minimal neutral spacer (zero vertical layout jump)
  if (!showContent) {
    els.mtCharGuideBar.className = 'w-full max-w-[1320px] mx-auto h-12 mb-2 px-3 rounded-2xl border border-transparent bg-transparent flex items-center justify-center gap-1.5 overflow-hidden select-none opacity-0 pointer-events-none transition-opacity duration-150';
    els.mtCharGuideBar.innerHTML = '';
    return;
  }

  els.mtCharGuideBar.className = 'w-full max-w-[1320px] mx-auto h-12 mb-2 px-3 rounded-2xl bg-white/95 border border-slate-200/90 shadow-xs flex items-center justify-center gap-1.5 overflow-hidden select-none transition-opacity duration-150';

  const expectedChars = entry.chars;
  const len = expectedChars.length;
  const leadingCorrect = getActiveCorrectPrefixCount();
  const isReadyForSpace = !hasError && state.typedChars.length === len;
  const firstMismatchIdx = hasError && leadingCorrect < len ? leadingCorrect : -1;

  // Sliding window for long Thai essay tokens so bar never wraps onto 2 lines (narrower inside Bento col-span-8)
  const maxTiles = state.isBossMode ? 11 : 15;
  const maxBeforeSlice = state.isBossMode ? 12 : 16;
  const cursorIdx = hasError
    ? (firstMismatchIdx >= 0 ? firstMismatchIdx : Math.max(0, len - 1))
    : isReadyForSpace
      ? Math.max(0, len - 1)
      : leadingCorrect;

  let start = 0;
  let end = len;
  if (len > maxBeforeSlice) {
    start = Math.max(0, Math.min(cursorIdx - Math.floor(maxTiles / 3), len - maxTiles));
    end = Math.min(len, start + maxTiles);
  }

  const parts = [];
  if (!hasError && !isReadyForSpace) {
    parts.push('<span class="hidden sm:inline-flex items-center px-2 py-0.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold shrink-0 mr-1">พิมพ์ตัวนี้</span>');
  }
  if (start > 0) {
    parts.push('<span class="mt-guide-ellipsis" aria-hidden="true">…</span>');
  }

  for (let i = start; i < end; i += 1) {
    const ch = expectedChars[i];
    const isCombining = /^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]$/.test(ch);
    const label = isCombining ? `\u25CC${ch}` : ch;

    let cls = 'bg-white border-slate-200 text-slate-500 font-semibold';
    if (hasError && i === firstMismatchIdx) {
      cls = 'bg-red-500 text-white border-red-500 shadow-xs font-extrabold';
    } else if (i < leadingCorrect) {
      cls = 'bg-emerald-500/15 border-emerald-400 text-emerald-700 font-bold';
    } else if (!hasError && !isReadyForSpace && i === leadingCorrect) {
      cls = 'mt-guide-tile-active bg-blue-600 text-white border-blue-600 shadow-sm scale-105 font-bold';
    }

    parts.push(`<span class="mt-guide-tile ${cls}">${escapeHtml(label)}</span>`);
  }

  if (end < len) {
    parts.push('<span class="mt-guide-ellipsis" aria-hidden="true">…</span>');
  }

  if (isReadyForSpace) {
    parts.push(
      `<span class="inline-flex items-center gap-1 h-9 px-3 ml-1 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white border border-emerald-600 text-xs font-extrabold shadow-xs shrink-0">${icon('check', 'w-3.5 h-3.5')}<span>เว้นวรรค</span></span>`
    );
  } else if (hasError) {
    parts.push(
      `<span class="inline-flex items-center gap-1.5 h-9 px-2.5 ml-1 rounded-xl bg-red-500 text-white border border-red-600 text-xs font-bold shadow-xs shrink-0">${icon('deleteKey', 'w-3.5 h-3.5')}<span>กด ลบ (Backspace)</span></span>`
    );
  }

  els.mtCharGuideBar.innerHTML = parts.join('');
}

function clearActiveShake() {
  if (state.shakingEl) {
    state.shakingEl.classList.remove('animate-word-shake');
    state.shakingEl = null;
  }
  clearTimeout(state.shakeTimer);
  state.shakeTimer = null;
}

function getActiveCaretTarget() {
  const entry = getActiveWordEntry();
  if (!entry || entry.clusterEls.length === 0) return null;

  const typedLen = state.typedChars.length;
  const expLen = entry.chars.length;

  if (typedLen === 0) {
    return { el: entry.clusterEls[0], align: 'left' };
  }

  if (typedLen < expLen) {
    const activeClusterIdx = entry.clusters.findIndex(
      (c) => typedLen >= c.startIdx && typedLen <= c.endIdx
    );
    const targetIdx = activeClusterIdx >= 0 ? activeClusterIdx : entry.clusterEls.length - 1;
    return { el: entry.clusterEls[targetIdx], align: 'left' };
  }

  if (entry.extraEl && !entry.extraEl.classList.contains('hidden')) {
    return { el: entry.extraEl, align: 'right' };
  }

  return { el: entry.clusterEls[entry.clusterEls.length - 1], align: 'right' };
}

function updateScrollAndCaret(animate = true) {
  const target = getActiveCaretTarget();
  if (!target || !target.el || !els.mtWordsTrack || !els.mtCaret) return;

  const trackEl = els.mtWordsTrack;
  const activeEl = target.el;
  const lineStep = parseFloat(getComputedStyle(trackEl).lineHeight) || 60;

  const trackRect = trackEl.getBoundingClientRect();
  const elRect = activeEl.getBoundingClientRect();
  if (trackRect.width === 0 && elRect.width === 0) return;

  // Un-scrolled vertical midpoint relative to trackEl (immune to tall Thai tone marks & mid-transition shift)
  const relCenterY = ((elRect.top + elRect.bottom) / 2) - trackRect.top;
  const visualLineIndex = Math.max(0, Math.floor(relCenterY / lineStep));

  // Authentic 3-line Monkeytype scrolling: keep active line on visible row 1–2
  const targetScrollLines = visualLineIndex <= 1 ? 0 : (visualLineIndex - 1);
  if (!animate || targetScrollLines !== state.currentScrollLines) {
    state.currentScrollLines = targetScrollLines;
    const targetScrollPx = targetScrollLines * lineStep;
    if (!animate) {
      trackEl.style.transition = 'none';
      trackEl.style.transform = `translateY(-${targetScrollPx}px)`;
      void trackEl.offsetWidth;
      trackEl.style.transition = '';
    } else {
      trackEl.style.transform = `translateY(-${targetScrollPx}px)`;
    }
  }

  // Deterministic caret vertical alignment on visualLineIndex * lineStep grid (zero height jump on tone marks)
  const caretX =
    target.align === 'right'
      ? (elRect.right - trackRect.left) + 2
      : (elRect.left - trackRect.left);
  const caretHeight = els.mtCaret.offsetHeight || Math.round(lineStep * 0.56);
  const caretY = Math.round(visualLineIndex * lineStep + (lineStep - caretHeight) / 2);

  els.mtCaret.style.transform = `translate3d(${Math.round(caretX)}px, ${caretY}px, 0)`;
  els.mtCaret.classList.toggle('mt-caret-blink', !state.timerStarted);
}

function renderHelperStrip() {
  const entry = getActiveWordEntry();
  if (!entry) return;

  const hasError = hasActiveWordError();
  const typedLen = state.typedChars.length;
  const expLen = entry.chars.length;

  // Research Integrity Lock (PRETEST / POSTTEST, guideMode === 'NONE'):
  // Hide combining-mark pills & practice guides completely; show ONLY minimal neutral hint if Spacebar is blocked
  if (state.guideMode === 'NONE') {
    if (state.spaceBlockedReason === 'error') {
      els.startPromptHint.classList.add('hidden');
      els.helperContent.classList.remove('hidden');
      els.helperContent.innerHTML = `
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200 border border-slate-300 text-slate-700 text-xs font-semibold">
          ${icon('alertTriangle', 'w-3.5 h-3.5 text-slate-600')}
          <span>พบตัวผิด (สีแดง) — กดปุ่ม Backspace เพื่อลบแก้ไขก่อนกดเว้นวรรค</span>
        </span>
      `;
      return;
    }
    if (state.spaceBlockedReason === 'incomplete') {
      els.startPromptHint.classList.add('hidden');
      els.helperContent.classList.remove('hidden');
      els.helperContent.innerHTML = `
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200 border border-slate-300 text-slate-700 text-xs font-semibold">
          <span>พิมพ์คำนี้ให้ครบก่อนกดปุ่มเว้นวรรค (Spacebar)</span>
        </span>
      `;
      return;
    }
    els.helperContent.classList.add('hidden');
    els.helperContent.innerHTML = '';
    els.startPromptHint.classList.toggle('hidden', state.timerStarted);
    return;
  }

  // PRACTICE Mode — Priority 1: Active word has typo OR Spacebar blocked by error
  if (hasError || state.spaceBlockedReason === 'error') {
    els.startPromptHint.classList.add('hidden');
    els.helperContent.classList.remove('hidden');
    els.helperContent.innerHTML = `
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 border border-rose-300 text-rose-800 text-xs md:text-sm font-bold shadow-2xs">
        ${icon('alertTriangle', 'w-4 h-4 text-rose-600')}
        <span>พบตัวผิด (สีแดง) — กดปุ่ม Backspace เพื่อลบแก้ไขก่อนกดเว้นวรรค</span>
      </span>
    `;
    return;
  }

  // PRACTICE Mode — Priority 2: Spacebar blocked because word incomplete
  if (state.spaceBlockedReason === 'incomplete') {
    els.startPromptHint.classList.add('hidden');
    els.helperContent.classList.remove('hidden');
    els.helperContent.innerHTML = `
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs md:text-sm font-bold shadow-2xs">
        ${icon('alertTriangle', 'w-4 h-4 text-amber-600')}
        <span>พิมพ์คำนี้ให้ครบก่อนกดปุ่มเว้นวรรค (Spacebar)</span>
      </span>
    `;
    return;
  }

  // PRACTICE Mode — Priority 3: Word 100% correctly typed -> ready for Spacebar
  if (typedLen === expLen) {
    els.startPromptHint.classList.add('hidden');
    els.helperContent.classList.remove('hidden');
    els.helperContent.innerHTML = `
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs md:text-sm font-bold shadow-2xs">
        ${icon('check', 'w-4 h-4 text-emerald-600')}
        <span>พิมพ์ครบแล้ว — กดปุ่มเว้นวรรค (Spacebar) เพื่อไปคำถัดไป</span>
      </span>
    `;
    return;
  }

  // Top Character Sequence Guide Bar (#mt-char-guide-bar) renders full char-by-char tiles above the canvas.
  // Keep bottom strip clean for Start Prompt, Spacebar-ready, and Backspace error hints only.
  els.helperContent.classList.add('hidden');
  els.helperContent.innerHTML = '';
  els.startPromptHint.classList.toggle('hidden', state.timerStarted);
}

function updateKeyboardGuide() {
  if (!state.keyboard) return;

  if (state.typingStyle === 'SINGLE_WORD') {
    state.keyboard.highlightTarget(state.currentChars[state.charIndex]);
    return;
  }

  const entry = getActiveWordEntry();
  if (!entry) {
    state.keyboard.clearHighlights();
    return;
  }

  if (hasActiveWordError()) {
    state.keyboard.highlightBackspace();
    return;
  }

  if (state.typedChars.length === entry.chars.length) {
    state.keyboard.highlightSpace();
    return;
  }

  const nextChar = entry.chars[state.typedChars.length];
  state.keyboard.highlightTarget(nextChar);
}

function clearSpaceBlockedHint() {
  clearTimeout(state.spaceBlockedTimer);
  state.spaceBlockedTimer = null;
  state.spaceBlockedReason = null;
}

function applyBentoBossLayout(isBossMode) {
  document.body.classList.toggle('boss-mode-active', isBossMode);
  screens.game?.classList.toggle('bento-boss-screen', isBossMode);
  els.bossBentoCard?.classList.toggle('hidden', !isBossMode);
  els.hudBossRoundPill?.classList.toggle('hidden', !isBossMode);
  els.hudBossDefeatedPill?.classList.toggle('hidden', !isBossMode);

  if (els.gameBentoMiddle) {
    els.gameBentoMiddle.className = isBossMode
      ? 'flex-1 min-h-0 w-full grid grid-cols-12 gap-3 items-stretch'
      : 'flex-1 min-h-0 flex flex-col items-center justify-center w-full';
  }
  if (els.typingBentoCol) {
    els.typingBentoCol.className = isBossMode
      ? 'col-span-8 flex flex-col items-center justify-center min-w-0 h-full'
      : 'w-full flex flex-col items-center justify-center min-w-0';
  }
}

const DEMO_POSE_SEQUENCE = [
  { key: 'idle', label: 'ทดสอบท่า: ยืน' },
  { key: 'ready', label: 'ทดสอบท่า: ชาร์จ' },
  { key: 'attack', label: 'ทดสอบท่า: ตี' },
  { key: 'hurt', label: 'ทดสอบท่า: เจ็บ' },
];

function getDefaultBossPose() {
  if (isDemoMode && state.demoPoseIndex >= 0) {
    return DEMO_POSE_SEQUENCE[state.demoPoseIndex].key;
  }
  if (state.currentBossMeta?.id === 'kru_pae' && state.kruPaeErrorStrikes >= 3) {
    return 'ready';
  }
  if (state.bossHpPct < 30) {
    return 'ready';
  }
  return 'idle';
}

function applyBossPoseToDom(poseName) {
  const validPose =
    poseName === 'ready' || poseName === 'attack' || poseName === 'hurt' ? poseName : 'idle';
  state.bossActivePose = validPose;
  if (state.bossSpriteImgEl && state.bossSpriteSheet && state.bossSpriteSheet[validPose]) {
    if (state.bossSpriteImgEl.getAttribute('data-pose') !== validPose) {
      state.bossSpriteImgEl.src = state.bossSpriteSheet[validPose];
      state.bossSpriteImgEl.setAttribute('data-pose', validPose);
    }
  }
  if (els.bossSpriteWrap) {
    els.bossSpriteWrap.setAttribute('data-boss-pose', validPose);
  }
}

function setBossPose(poseName, holdMs = 0) {
  if (!state.isBossMode) return;
  if (state.bossPoseLocked) return;
  if (isDemoMode && state.demoPoseIndex >= 0) {
    applyBossPoseToDom(DEMO_POSE_SEQUENCE[state.demoPoseIndex].key);
    return;
  }

  clearTimeout(state.bossPoseTimer);
  state.bossPoseTimer = null;
  applyBossPoseToDom(poseName);

  if (holdMs > 0) {
    state.bossPoseTimer = setTimeout(() => {
      state.bossPoseTimer = null;
      if (!state.isPlaying || !state.isBossMode || state.bossPoseLocked) return;
      applyBossPoseToDom(getDefaultBossPose());
    }, holdMs);
  }
}

function syncBossEnragedState(hpPct) {
  state.bossHpPct = hpPct;
  const isEnraged =
    hpPct < 30 ||
    (state.currentBossMeta?.id === 'kru_pae' && state.kruPaeErrorStrikes >= 3);
  els.bossSpriteWrap?.classList.toggle('boss-enraged-pulse', isEnraged);
  if (!state.bossPoseTimer && !state.bossPoseLocked) {
    applyBossPoseToDom(getDefaultBossPose());
  }
}

function attachHiBitSpriteImg(sheet, bossMeta) {
  if (!els.bossSpriteWrap || !sheet) return;
  const initialPose = state.bossActivePose || getDefaultBossPose();
  const img = document.createElement('img');
  img.className = 'boss-hibit-sprite';
  img.alt = bossMeta.nameTh;
  img.draggable = false;
  img.decoding = 'async';
  img.src = sheet[initialPose] || sheet.idle;
  img.setAttribute('data-pose', initialPose);
  els.bossSpriteWrap.replaceChildren(img);
  state.bossSpriteSheet = sheet;
  state.bossSpriteImgEl = img;
}

function triggerKruPaeWhack(reason) {
  if (!state.isBossMode || state.currentBossMeta?.id !== 'kru_pae') return;
  soundEngine.playCaneWhack();
  setBossPose('attack', 680);

  // 1) Lunge animation on ครูเป้'s sprite
  if (els.bossSpriteWrap) {
    els.bossSpriteWrap.classList.remove('boss-hit-flash', 'kru-pae-whack-lunge');
    void els.bossSpriteWrap.offsetWidth;
    els.bossSpriteWrap.classList.add('kru-pae-whack-lunge');
    clearTimeout(state.bossHitTimer);
    state.bossHitTimer = setTimeout(() => {
      els.bossSpriteWrap?.classList.remove('kru-pae-whack-lunge');
    }, 540);
  }

  // 2) Left Bento Card recoil shake + amber/red border flash
  if (els.bossBentoCard) {
    els.bossBentoCard.classList.remove('boss-card-whack-shake');
    void els.bossBentoCard.offsetWidth;
    els.bossBentoCard.classList.add('boss-card-whack-shake');
    clearTimeout(state.kruPaeWhackTimer);
    state.kruPaeWhackTimer = setTimeout(() => {
      els.bossBentoCard?.classList.remove('boss-card-whack-shake');
    }, 480);
  }

  // 3) Dramatic Rattan Cane Slash Arc + Comic Impact Starburst (pointer-events-none inside Left Bento Arena)
  const slash = document.createElement('div');
  slash.className = 'boss-vfx-cane-slash';
  slash.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140" class="w-full h-full" aria-hidden="true">
      <path d="M164 14 Q98 62 18 118" fill="none" stroke="#f59e0b" stroke-width="14" stroke-linecap="round" opacity="0.5"/>
      <path d="M164 14 Q98 62 18 118" fill="none" stroke="#b45309" stroke-width="7" stroke-linecap="round"/>
      <path d="M160 18 Q98 62 24 114" fill="none" stroke="#fef08a" stroke-width="2.8" stroke-linecap="round"/>
      <polygon points="58,64 68,80 86,74 74,90 88,104 68,100 60,118 52,100 32,104 46,90 34,74 52,80" fill="#ef4444" stroke="#fef08a" stroke-width="3"/>
      <polygon points="58,74 64,84 74,82 67,90 74,98 63,96 58,106 53,96 42,98 49,90 42,82 52,84" fill="#fef08a"/>
    </svg>
  `;
  spawnBossVfxNode(slash, 560);

  // 4) Bold Comic Thai Callout Badge
  const callout = document.createElement('div');
  callout.className = 'boss-vfx-whack-callout';
  callout.textContent =
    reason === 'WRONG_LANG' ? 'เพียะ! ลืมเปลี่ยนภาษา!' : 'เพียะ! พิมพ์ผิดครบ 5 ตัว!';
  spawnBossVfxNode(callout, 880);
}

function mountPixelBoss(boss) {
  if (!boss || !els.bossBentoCard || !els.bossSpriteWrap) return;
  const mountToken = ++state.bossMountToken;
  const isGoldTier = Number(boss.tier) >= 2;
  const prevBossId = state.currentBossMeta?.id || null;
  state.currentBossMeta = boss;
  state.bossPoseLocked = false;
  clearTimeout(state.bossPoseTimer);
  state.bossPoseTimer = null;
  state.bossSpriteSheet = null;
  state.bossSpriteImgEl = null;

  // Reset ครูเป้'s error strikes whenever spawning into or out of ครูเป้
  if (boss.id !== prevBossId) {
    state.kruPaeErrorStrikes = 0;
  }

  els.bossBentoCard.style.setProperty(
    '--boss-glow',
    isGoldTier && !boss.isSecretBoss ? 'rgba(250, 204, 21, 0.42)' : boss.glowColor
  );
  els.bossBentoCard.classList.toggle('boss-tier-gold', isGoldTier);
  els.bossBentoCard.classList.toggle('boss-aura-celestial', boss.auraVariant === 'celestial');
  els.bossBentoCard.classList.toggle('boss-aura-hellfire', boss.auraVariant === 'hellfire');
  els.bossBentoCard.classList.toggle('boss-aura-secret', boss.auraVariant === 'secret' || boss.isSecretBoss);

  if (els.bossSecretBadge) {
    els.bossSecretBadge.classList.toggle('hidden', !boss.isSecretBoss);
  }
  if (els.bossMonsterName) {
    els.bossMonsterName.textContent = boss.nameTh;
  }
  if (els.bossTierBadge) {
    if (isGoldTier) {
      els.bossTierBadge.innerHTML = `${icon('starFilled', 'w-3 h-3 text-amber-300')}<span>${boss.tier}</span>`;
      els.bossTierBadge.classList.remove('hidden');
    } else {
      els.bossTierBadge.classList.add('hidden');
      els.bossTierBadge.innerHTML = '';
    }
  }
  if (els.bossTierHint) {
    els.bossTierHint.textContent = isGoldTier ? `ระดับโหด Tier ${boss.tier}` : `${boss.bossIndex + 1}/${BOSS_ROSTER.length}`;
  }

  state.currentBossId = `${boss.id}_T${boss.tier}`;

  // Wave Spawn / New Boss Intro: show 'ready' pose for 500ms before settling to default pose
  if (isDemoMode && state.demoPoseIndex >= 0) {
    applyBossPoseToDom(DEMO_POSE_SEQUENCE[state.demoPoseIndex].key);
  } else {
    setBossPose('ready', 500);
  }

  // Use cached Hi-Bit 2x2 sprite sheet immediately when warm; otherwise show Pixel SVG fallback while loading
  const cachedSheet = getCachedBossSpriteSheet(boss.id);
  if (cachedSheet) {
    attachHiBitSpriteImg(cachedSheet, boss);
  } else {
    els.bossSpriteWrap.innerHTML = renderPixelBossSvg(boss.id);
    if (cachedSheet === undefined) {
      loadBossSpriteSheet(boss.id).then((sheet) => {
        if (
          !sheet ||
          state.bossMountToken !== mountToken ||
          !state.isPlaying ||
          !state.isBossMode
        ) {
          return;
        }
        attachHiBitSpriteImg(sheet, boss);
      });
    }
  }

  // Silently preload next boss in progression so wave transitions are instant with zero flicker
  const nextBossMeta = getBossByGlobalIndex(boss.bossNumber);
  if (nextBossMeta && nextBossMeta.id !== boss.id) {
    loadBossSpriteSheet(nextBossMeta.id);
  }
}

function spawnBossVfxNode(node, durationMs) {
  if (!els.bossVfxLayer) return;
  while (els.bossVfxLayer.childElementCount >= 8) {
    els.bossVfxLayer.firstElementChild?.remove();
  }
  els.bossVfxLayer.appendChild(node);
  setTimeout(() => {
    node.remove();
  }, durationMs);
}

function triggerBossHitVfx(isCrit = false) {
  if (!state.isBossMode) return;
  setBossPose('hurt', 180);

  if (els.bossSpriteWrap) {
    els.bossSpriteWrap.classList.remove('boss-hit-flash');
    void els.bossSpriteWrap.offsetWidth;
    els.bossSpriteWrap.classList.add('boss-hit-flash');
    clearTimeout(state.bossHitTimer);
    state.bossHitTimer = setTimeout(() => {
      els.bossSpriteWrap?.classList.remove('boss-hit-flash');
    }, 155);
  }

  // Diagonal SVG Slash Arc across the monster
  const slash = document.createElement('div');
  slash.className = 'boss-vfx-slash';
  const slashColor = isCrit ? '#facc15' : '#f8fafc';
  const slashGlow = isCrit ? '#f97316' : '#38bdf8';
  slash.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" class="w-full h-full" aria-hidden="true"><path d="M16 84 Q48 44 86 14" fill="none" stroke="${slashGlow}" stroke-width="10" stroke-linecap="round" opacity="0.55"/><path d="M16 84 Q48 44 86 14" fill="none" stroke="${slashColor}" stroke-width="4.5" stroke-linecap="round"/></svg>`;
  spawnBossVfxNode(slash, 210);

  // Floating Pixel Damage Number (-1 or -1 CRIT!)
  const dmg = document.createElement('div');
  const leftPct = 36 + Math.floor(Math.random() * 29);
  dmg.className = isCrit
    ? 'boss-vfx-dmg text-base md:text-lg text-amber-300'
    : 'boss-vfx-dmg text-sm md:text-base text-white';
  dmg.style.left = `${leftPct}%`;
  dmg.textContent = isCrit ? '-1 CRIT!' : '-1';
  spawnBossVfxNode(dmg, 580);
}

function triggerBossWordComboVfx() {
  if (!state.isBossMode) return;
  setBossPose('hurt', 420);

  // Heavy golden cross-slash SVG + radial pixel sparks
  const cross = document.createElement('div');
  cross.className = 'boss-vfx-cross';
  cross.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" class="w-full h-full" shape-rendering="crispEdges" aria-hidden="true">
      <path d="M18 102 L102 18" stroke="#f59e0b" stroke-width="9" stroke-linecap="round" opacity="0.65"/>
      <path d="M18 102 L102 18" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>
      <path d="M22 22 L98 98" stroke="#f59e0b" stroke-width="9" stroke-linecap="round" opacity="0.65"/>
      <path d="M22 22 L98 98" stroke="#fef08a" stroke-width="4" stroke-linecap="round"/>
      <rect x="57" y="8" width="6" height="6" fill="#fde047"/>
      <rect x="104" y="57" width="6" height="6" fill="#fb923c"/>
      <rect x="57" y="106" width="6" height="6" fill="#fde047"/>
      <rect x="10" y="57" width="6" height="6" fill="#fb923c"/>
      <rect x="24" y="42" width="5" height="5" fill="#ffffff"/>
      <rect x="90" y="76" width="5" height="5" fill="#ffffff"/>
    </svg>
  `;
  spawnBossVfxNode(cross, 380);

  const label = document.createElement('div');
  label.className = 'boss-vfx-dmg text-base md:text-lg text-yellow-300';
  label.style.left = '50%';
  label.style.top = '32%';
  label.textContent = 'COMBO!';
  spawnBossVfxNode(label, 620);
}

function triggerBossBlockVfx() {
  if (!state.isBossMode) return;
  // Normal bosses (#1-#14) flash 'attack' on wrong key; ครูเป้ (#15) manages ready/whack poses independently
  if (state.currentBossMeta?.id !== 'kru_pae') {
    setBossPose('attack', 280);
  }

  if (els.bossBentoCard) {
    els.bossBentoCard.classList.remove('boss-shield-flash');
    void els.bossBentoCard.offsetWidth;
    els.bossBentoCard.classList.add('boss-shield-flash');
    clearTimeout(state.bossShieldTimer);
    state.bossShieldTimer = setTimeout(() => {
      els.bossBentoCard?.classList.remove('boss-shield-flash');
    }, 290);
  }

  const block = document.createElement('div');
  block.className = 'boss-vfx-block';
  block.innerHTML = `
    <span class="w-12 h-12 rounded-2xl bg-rose-500/25 border border-purple-400/70 text-rose-300 flex items-center justify-center backdrop-blur-[1px] shadow-lg">${icon('shield', 'w-7 h-7')}</span>
    <span class="px-2 py-0.5 rounded bg-slate-900/90 border border-rose-400/60 text-[10px] font-black tracking-widest text-rose-300">BLOCK</span>
  `;
  spawnBossVfxNode(block, 320);
}

function triggerBossDefeatVfx(nextBoss) {
  if (!state.isBossMode) return;
  soundEngine.playBossDefeat();

  // Lock sprite on 'hurt' pose during the KO burst until the next boss spawns
  clearTimeout(state.bossPoseTimer);
  state.bossPoseTimer = null;
  state.bossPoseLocked = true;
  applyBossPoseToDom('hurt');

  if (els.bossSpriteWrap) {
    els.bossSpriteWrap.classList.remove('boss-hit-flash', 'boss-defeat-burst');
    void els.bossSpriteWrap.offsetWidth;
    els.bossSpriteWrap.classList.add('boss-defeat-burst');
    clearTimeout(state.bossHitTimer);
    state.bossHitTimer = setTimeout(() => {
      els.bossSpriteWrap?.classList.remove('boss-defeat-burst');
    }, 440);
  }

  // Pixel explosion spark burst + "KO! +1 ตัว" callout
  const burst = document.createElement('div');
  burst.className = 'boss-vfx-cross';
  burst.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" class="w-full h-full" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="54" y="6" width="10" height="10" fill="#34d399"/>
      <rect x="92" y="20" width="9" height="9" fill="#facc15"/>
      <rect x="104" y="56" width="10" height="10" fill="#f97316"/>
      <rect x="88" y="90" width="9" height="9" fill="#34d399"/>
      <rect x="54" y="102" width="10" height="10" fill="#facc15"/>
      <rect x="20" y="88" width="9" height="9" fill="#f97316"/>
      <rect x="8" y="54" width="10" height="10" fill="#34d399"/>
      <rect x="22" y="20" width="9" height="9" fill="#facc15"/>
      <rect x="44" y="44" width="32" height="32" fill="#fef08a" opacity="0.45"/>
    </svg>
  `;
  spawnBossVfxNode(burst, 430);

  const ko = document.createElement('div');
  ko.className = 'boss-vfx-dmg text-xl md:text-2xl text-emerald-300';
  ko.style.left = '50%';
  ko.style.top = '30%';
  ko.textContent = 'KO! +1 ตัว';
  spawnBossVfxNode(ko, 760);

  clearTimeout(state.bossSwapTimer);
  state.bossSwapTimer = setTimeout(() => {
    if (!state.isPlaying || !state.isBossMode) return;
    mountPixelBoss(nextBoss);
  }, 180);
}

function renderBossUltimateBar() {
  if (!state.isBossMode || !els.bossUltSegments || !els.bossUltCount) return;
  const charge = Math.max(0, Math.min(10, state.ultimateCharge));
  els.bossUltCount.textContent = `${charge}/10`;
  els.bossUltCount.className =
    charge >= 8
      ? 'font-mono text-amber-300'
      : charge >= 5
        ? 'font-mono text-amber-200'
        : 'font-mono text-cyan-200';

  const segs = els.bossUltSegments.children;
  for (let i = 0; i < segs.length; i += 1) {
    let cls = 'boss-ult-seg';
    if (i < charge) {
      if (charge >= 8) cls += ' ult-fill-gold';
      else if (charge >= 5) cls += ' ult-fill-amber';
      else cls += ' ult-fill-cyan';
    }
    segs[i].className = cls;
  }
}

function triggerBossUltimateVfx() {
  if (!state.isBossMode) return;
  soundEngine.playUltimateSkill();
  setBossPose('hurt', 420);

  // Stronger arena recoil + brief golden border glow on Left Bento Card
  if (els.bossBentoCard) {
    els.bossBentoCard.classList.remove('boss-ult-glow');
    void els.bossBentoCard.offsetWidth;
    els.bossBentoCard.classList.add('boss-ult-glow');
    clearTimeout(state.bossUltGlowTimer);
    state.bossUltGlowTimer = setTimeout(() => {
      els.bossBentoCard?.classList.remove('boss-ult-glow');
    }, 520);
  }

  if (els.bossSpriteWrap) {
    els.bossSpriteWrap.classList.remove('boss-hit-flash');
    void els.bossSpriteWrap.offsetWidth;
    els.bossSpriteWrap.classList.add('boss-hit-flash');
    clearTimeout(state.bossHitTimer);
    state.bossHitTimer = setTimeout(() => {
      els.bossSpriteWrap?.classList.remove('boss-hit-flash');
    }, 220);
  }

  // Bold Golden/Cyan SVG Lightning Strike & Starburst Slash
  const strike = document.createElement('div');
  strike.className = 'boss-vfx-ultimate';
  strike.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120" class="w-full h-full" shape-rendering="crispEdges" aria-hidden="true">
      <polygon points="84,4 36,64 68,64 52,116 106,52 74,52" fill="#22d3ee" opacity="0.45"/>
      <polygon points="80,8 42,60 70,60 58,110 98,54 72,54" fill="#fde047"/>
      <polygon points="77,16 50,58 70,58 63,98 90,56 72,56" fill="#ffffff"/>
      <path d="M16 96 L124 20" stroke="#38bdf8" stroke-width="7" stroke-linecap="round" opacity="0.65"/>
      <path d="M16 96 L124 20" stroke="#fef08a" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="22" y="24" width="7" height="7" fill="#38bdf8"/>
      <rect x="112" y="84" width="7" height="7" fill="#fde047"/>
      <rect x="108" y="22" width="6" height="6" fill="#ffffff"/>
      <rect x="26" y="86" width="6" height="6" fill="#fde047"/>
    </svg>
  `;
  spawnBossVfxNode(strike, 480);

  // Prominent glowing gold floating callout "ท่าไม้ตาย! -5"
  const callout = document.createElement('div');
  callout.className = 'boss-vfx-ult-text text-xl md:text-2xl';
  callout.textContent = 'ท่าไม้ตาย! -5';
  spawnBossVfxNode(callout, 840);
}

function handleBossCorrectCharCharge() {
  if (!state.isBossMode) return false;
  state.ultimateCharge += 1;
  if (state.ultimateCharge >= 10) {
    state.bonusUltimateDamage += 5;
    state.ultimatesTriggered += 1;
    state.ultimateCharge = 0;
    renderBossUltimateBar();
    triggerBossUltimateVfx();
    return true;
  }
  renderBossUltimateBar();
  return false;
}

function handleBossWrongCharChargeBreak() {
  if (!state.isBossMode) return;
  const hadCharge = state.ultimateCharge > 0;
  state.ultimateCharge = 0;
  renderBossUltimateBar();
  if (els.bossUltBarWrap && hadCharge) {
    els.bossUltBarWrap.classList.remove('boss-ult-break');
    void els.bossUltBarWrap.offsetWidth;
    els.bossUltBarWrap.classList.add('boss-ult-break');
    clearTimeout(state.bossUltBreakTimer);
    state.bossUltBreakTimer = setTimeout(() => {
      els.bossUltBarWrap?.classList.remove('boss-ult-break');
    }, 300);
  }

  // Exclusive Secret Boss #15 ("ครูเป้") Trigger 1: Cane Whack every 5 wrong Thai keystrokes
  if (state.currentBossMeta?.id === 'kru_pae') {
    state.kruPaeErrorStrikes += 1;
    if (state.kruPaeErrorStrikes >= 5) {
      state.kruPaeErrorStrikes = 0;
      syncBossEnragedState(state.bossHpPct);
      triggerKruPaeWhack('ERROR_5');
    } else {
      setBossPose('ready', 240);
      syncBossEnragedState(state.bossHpPct);
    }
  }
}

function updateBossArenaUI(isInitial = false) {
  if (!state.isBossMode || !els.bossBentoCard) return;
  const { correctChars } = getLiveScoringCounts();
  // Monotonic peak damage ensures Backspace never heals the boss
  const currentTotalDamage = correctChars + state.bonusUltimateDamage;
  if (isInitial) {
    state.bossPeakDamage = 0;
  } else {
    state.bossPeakDamage = Math.max(state.bossPeakDamage, currentTotalDamage);
  }

  const targetHp = Math.max(1, state.bossTargetHp);
  const startingHp = Math.max(1, state.bossStartingHp);
  const { roundBossesDefeated, currentHp: remainingHp } = computeBossBattleProgress(
    state.bossPeakDamage,
    startingHp,
    targetHp
  );
  const globalIndex = state.bossPrevTotalDefeated + roundBossesDefeated;
  const activeBoss = getBossByGlobalIndex(globalIndex);
  const hpPct = Math.max(0, Math.min(100, (remainingHp / targetHp) * 100));

  if (els.bossWavePill) {
    if (activeBoss.tier > 1) {
      els.bossWavePill.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black tracking-wide bg-amber-400/25 border border-amber-300/60 text-amber-200';
      els.bossWavePill.innerHTML = `<span>ตัวที่ ${activeBoss.bossNumber} •</span>${icon('starFilled', 'w-3 h-3 text-amber-300')}<span>${activeBoss.tier}</span>`;
    } else {
      els.bossWavePill.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black tracking-wide bg-indigo-500/35 border border-indigo-400/50 text-indigo-100';
      els.bossWavePill.textContent = `ตัวที่ ${activeBoss.bossNumber}`;
    }
  }
  if (els.hudBossRoundPill) {
    els.hudBossRoundPill.textContent = `รอบ ${state.bossAttemptNumber}/${state.bossMaxAttempts}`;
  }
  if (els.hudBossDefeatedPill) {
    els.hudBossDefeatedPill.innerHTML = `${icon('flagVictory', 'w-4 h-4 text-emerald-600')}<span>รอบนี้แตก: ${roundBossesDefeated} ตัว</span><span class="text-emerald-300">•</span><span class="text-indigo-700">สะสมทั้งหมด: ${globalIndex} ตัว</span>`;
  }

  if (state.bossIsCarryoverHp) {
    els.bossAdaptiveBadge.textContent = 'รอบแก้มือ • ต่อเลือดเดิม';
    els.bossAdaptiveBadge.classList.remove('hidden');
  } else if (state.bossIsRematch) {
    els.bossAdaptiveBadge.textContent = 'รอบแก้มือ';
    els.bossAdaptiveBadge.classList.remove('hidden');
  } else if (state.bossIsAdaptiveScale) {
    els.bossAdaptiveBadge.textContent = 'ท้าทายรอบ 2';
    els.bossAdaptiveBadge.classList.remove('hidden');
  } else {
    els.bossAdaptiveBadge.classList.add('hidden');
  }

  els.bossDefeatedCounter.innerHTML = `${icon('flagVictory', 'w-3.5 h-3.5')}<span>รอบนี้แตก: ${roundBossesDefeated} ตัว</span>`;
  if (els.bossTotalCounter) {
    els.bossTotalCounter.innerHTML = `${icon('trophy', 'w-3.5 h-3.5 text-amber-300')}<span>สะสมทั้งหมด: ${globalIndex} ตัว</span>`;
  }
  els.bossHpFill.style.width = `${hpPct.toFixed(1)}%`;

  // Glowing segmented bar transitioning emerald -> amber -> rose as HP drops
  if (hpPct > 55) {
    els.bossHpFill.className = 'boss-hp-fill bg-gradient-to-r from-emerald-500 to-emerald-400';
    els.bossHpFill.style.boxShadow = '0 0 12px rgba(16, 185, 129, 0.6)';
  } else if (hpPct > 25) {
    els.bossHpFill.className = 'boss-hp-fill bg-gradient-to-r from-amber-500 to-yellow-400';
    els.bossHpFill.style.boxShadow = '0 0 12px rgba(245, 158, 11, 0.65)';
  } else {
    els.bossHpFill.className = 'boss-hp-fill bg-gradient-to-r from-rose-600 to-rose-400';
    els.bossHpFill.style.boxShadow = '0 0 14px rgba(244, 63, 94, 0.75)';
  }

  els.bossHpText.textContent = `HP: ${remainingHp} / ${targetHp}`;
  els.bossDamageVal.innerHTML = `${icon('swords', 'w-3.5 h-3.5 text-amber-400')}<span>${state.bossPeakDamage}</span>`;

  if (isInitial) {
    state.bossHpPct = hpPct;
    renderBossUltimateBar();
    mountPixelBoss(activeBoss);
    syncBossEnragedState(hpPct);
  } else if (roundBossesDefeated > state.bossDefeatedCount) {
    state.bossDefeatedCount = roundBossesDefeated;
    state.bossHpPct = hpPct;
    els.bossSpriteWrap?.classList.toggle('boss-enraged-pulse', hpPct < 30);
    triggerBossDefeatVfx(activeBoss);
  } else {
    syncBossEnragedState(hpPct);
  }
}

function updatePracticeSelfRaceUI(liveNetWpm = 0) {
  if (!els.practiceSelfRaceBar) return;
  const student = state.selectedStudent;
  const isPracticeWithPrev =
    state.session?.mode === 'PRACTICE' &&
    student &&
    student.last_net_wpm !== null &&
    student.last_net_wpm !== undefined &&
    Number.isFinite(Number(student.last_net_wpm));

  if (!isPracticeWithPrev) {
    els.practiceSelfRaceBar.classList.add('hidden');
    return;
  }

  const lastWpm = Number(student.last_net_wpm);
  const bestWpm =
    student.best_net_wpm !== null && student.best_net_wpm !== undefined && Number.isFinite(Number(student.best_net_wpm))
      ? Math.max(Number(student.best_net_wpm), lastWpm)
      : lastWpm;

  els.practiceSelfRaceBar.classList.remove('hidden');
  els.selfRacePrevLabel.textContent = `ครั้งก่อน: ${formatNumber(lastWpm, 2)} WPM`;
  els.selfRaceBestLabel.textContent = `สถิติสูงสุด: ${formatNumber(bestWpm, 2)} WPM`;

  const denom = Math.max(bestWpm, lastWpm, 1);
  const pct = Math.max(0, Math.min(100, (liveNetWpm / denom) * 100));
  els.selfRaceFill.style.width = `${pct.toFixed(1)}%`;

  if (state.timerStarted && bestWpm > 0 && liveNetWpm > bestWpm) {
    els.selfRaceFill.className = 'h-full bg-gradient-to-r from-emerald-500 to-amber-400 rounded-full transition-all duration-200';
    els.selfRaceStatusPill.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 whitespace-nowrap shrink-0';
    els.selfRaceStatusPill.innerHTML = `${icon('trophy', 'w-3.5 h-3.5 text-amber-500')}<span>นำสถิติเดิม! (สถิติใหม่)</span>`;
  } else if (state.timerStarted && liveNetWpm > lastWpm) {
    els.selfRaceFill.className = 'h-full bg-emerald-500 rounded-full transition-all duration-200';
    els.selfRaceStatusPill.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-700 whitespace-nowrap shrink-0';
    els.selfRaceStatusPill.innerHTML = `${icon('sparkles', 'w-3.5 h-3.5')}<span>นำสถิติเดิม!</span>`;
  } else {
    els.selfRaceFill.className = 'h-full bg-blue-500 rounded-full transition-all duration-200';
    els.selfRaceStatusPill.className = 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 whitespace-nowrap shrink-0';
    els.selfRaceStatusPill.textContent = state.timerStarted ? 'ไล่ตามสถิติเดิม' : 'พร้อมแข่งกับสถิติเดิม';
  }
}

function startGameplay(student) {
  state.selectedStudent = student;
  els.confirmModal.classList.add('hidden');

  if (!state.keyboard) {
    state.keyboard = new KedmaneeKeyboard(els.keyboardContainer);
  }
  // Strictly non-interactive in Student Mode; interactive touchscreen ONLY in ?demo=1
  setKeyboardInteractive(state.keyboard, isDemoMode, isDemoMode ? handleVirtualKeyPress : null);
  state.keyboard.clearDemoShift();

  const session = state.session;
  const stageMeta = getStageMeta(session.stage_id);
  const typingStyle = getEffectiveTypingStyle(session);
  const isOrderedPassage = getEffectiveIsOrderedPassage(session);
  const guideMode = getEffectiveGuideMode(session);
  const isBossMode = session.mode === 'BOSS_BATTLE';

  state.isBossMode = isBossMode;
  state.bossMountToken += 1;
  state.bossPoseLocked = false;
  state.bossSpriteSheet = null;
  state.bossSpriteImgEl = null;
  state.bossHpPct = 100;
  clearTimeout(state.bossPoseTimer);
  state.bossPoseTimer = null;
  clearTimeout(state.bossSwapTimer);
  clearTimeout(state.bossHitTimer);
  clearTimeout(state.bossShieldTimer);
  clearTimeout(state.bossUltBreakTimer);
  clearTimeout(state.bossUltGlowTimer);
  clearTimeout(state.kruPaeWhackTimer);
  els.bossSpriteWrap?.classList.remove('boss-enraged-pulse', 'boss-hit-flash', 'boss-defeat-burst', 'kru-pae-whack-lunge');
  els.bossBentoCard?.classList.remove(
    'boss-ult-glow',
    'boss-card-whack-shake',
    'boss-aura-celestial',
    'boss-aura-hellfire',
    'boss-aura-secret',
    'boss-tier-gold'
  );
  els.bossUltBarWrap?.classList.remove('boss-ult-break');
  if (els.bossVfxLayer) els.bossVfxLayer.innerHTML = '';
  applyBentoBossLayout(isBossMode);

  state.typingStyle = typingStyle;
  state.isOrderedPassage = isOrderedPassage;
  state.orderedTokens = isOrderedPassage
    ? buildOrderedPassageTokens(session.stage_id, student)
    : [];
  state.guideMode = guideMode;
  state.keyboard.setGuideMode(guideMode);

  // Initialize Boss Arena parameters, Approach B Checkpoint HP & Ultimate Charge (strictly isolated to BOSS_BATTLE)
  state.ultimateCharge = 0;
  state.bonusUltimateDamage = 0;
  state.ultimatesTriggered = 0;
  state.kruPaeErrorStrikes = 0;
  state.currentBossMeta = null;

  if (isBossMode) {
    const bossPlan = computeBossTargetHp(student, session);
    const sessionPrevDefeated = (student.boss_attempts || []).reduce(
      (sum, a) => sum + (Number(a.bosses_defeated) || 0),
      0
    );
    const previousTotalDefeated = isDemoMode
      ? state.demoBossPreviewOffset
      : Math.max(Number(student.total_bosses_defeated) || 0, sessionPrevDefeated);

    state.bossTargetHp = bossPlan.targetHp;
    state.bossStartingHp = bossPlan.startingHp;
    state.bossAttemptNumber = bossPlan.attemptNumber;
    state.bossMaxAttempts = Number(session.max_attempts) || 2;
    state.bossIsRematch = bossPlan.isRematch;
    state.bossIsCarryoverHp = bossPlan.isCarryoverHp;
    state.bossIsAdaptiveScale = bossPlan.isAdaptiveScale;
    state.bossPrevTotalDefeated = previousTotalDefeated;
    state.bossDefeatedCount = 0;
    state.bossPeakDamage = 0;
    state.currentBossId = null;
  }

  state.isPlaying = true;
  state.timerStarted = false;
  state.startedAtMs = 0;
  clearInterval(state.timerIntervalId);
  state.timerIntervalId = null;
  clearSpaceBlockedHint();

  // Reset shared metrics
  state.words = [];
  state.wordIndex = 0;
  state.currentChars = [];
  state.currentClusters = [];
  state.charIndex = 0;
  state.hasErrorOnChar = false;
  state.singleCorrectChars = 0;

  state.wordEntries = [];
  state.typedChars = [];
  state.currentScrollLines = 0;
  state.onErrorGuideActive = false;
  clearActiveShake();
  state.completedCorrectChars = 0;
  state.backspaceCount = 0;

  state.errorKeystrokes = 0;
  state.wordsCompleted = 0;
  state.currentCombo = 0;
  state.maxCombo = 0;
  state.engLangWarnings = 0;
  state.weakKeys = {};
  state.debugHistory = [];
  renderKeyDebugHistory();

  // Populate HUD
  els.hudStudentNo.textContent = String(student.student_no);
  els.hudStudentName.textContent = student.full_name;
  els.hudModeBadge.textContent = MODE_LABELS[session.mode] || session.mode;
  els.hudStageBadge.textContent = stageMeta.shortTitle;
  if (typingStyle === 'SINGLE_WORD') {
    els.hudEngineBadge.textContent = 'โหมดฝึกทีละคำ';
    els.hudEngineBadge.className = 'hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 whitespace-nowrap';
  } else if (isOrderedPassage) {
    els.hudEngineBadge.textContent = 'โหมดพิมพ์เรียงความต่อเนื่อง';
    els.hudEngineBadge.className = 'hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-900 text-emerald-300 whitespace-nowrap';
  } else {
    els.hudEngineBadge.textContent = 'โหมดพิมพ์ต่อเนื่อง (กดลบคำผิด)';
    els.hudEngineBadge.className = 'hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-800 text-amber-300 whitespace-nowrap';
  }

  if (isDemoMode) {
    els.hudTimer.textContent = 'โหมดสาธิต';
    els.hudTimer.parentElement.classList.remove('bg-rose-600', 'bg-slate-900');
    els.hudTimer.parentElement.classList.add('bg-amber-600');
  } else {
    els.hudTimer.textContent = formatTimer(session.duration_sec);
    els.hudTimer.parentElement.classList.remove('bg-rose-600', 'bg-amber-600');
    els.hudTimer.parentElement.classList.add('bg-slate-900');
  }
  els.hudWpm.textContent = '0';
  els.hudAcc.textContent = '100%';
  els.hudCombo.innerHTML = `<span>0</span>${icon('flame', 'w-4 h-4 text-orange-500')}`;
  updateMuteButtonUI();
  updatePracticeSelfRaceUI(0);
  if (isBossMode) {
    updateBossArenaUI(true);
  }

  // Guide mode badge & warning reset
  els.langWarningBanner.classList.add('hidden');
  els.capsWarningBanner.classList.add('hidden');
  if (session.mode === 'PRETEST' || session.mode === 'POSTTEST') {
    els.guideModeBadge.innerHTML = `${icon('lock', 'w-3.5 h-3.5')}<span>โหมดทดสอบ: ปิดไฟนำทาง</span>`;
    els.guideModeBadge.className = 'inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700 border border-rose-200';
  } else if (guideMode === 'ON_ERROR') {
    els.guideModeBadge.innerHTML = `${icon('lightbulb', 'w-3.5 h-3.5')}<span>โหมดฝึกขั้นสูง: แสดงไฟนำทางเมื่อพิมพ์ผิด</span>`;
    els.guideModeBadge.className = 'inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200';
  } else {
    els.guideModeBadge.className = 'hidden';
  }

  // Toggle visible typing canvas for active engine
  els.singleWordZone.classList.toggle('hidden', typingStyle !== 'SINGLE_WORD');
  els.multiWordZone.classList.toggle('hidden', typingStyle !== 'MULTI_WORD');

  if (typingStyle === 'SINGLE_WORD') {
    state.words = getWordsForSession(session.stage_id, session.mode);
    state.wordIndex = 0;
    loadSingleWord(state.words[0]);
    els.singleStartHint.classList.remove('hidden');
    renderTopCharGuideBar();

    showScreen('game');
    renderSingleWordZone();
    updateKeyboardGuide();
  } else {
    els.typingCanvas.classList.remove('mt-canvas-error');
    els.mtWordsTrack.style.transition = 'none';
    els.mtWordsTrack.style.transform = 'translateY(0px)';
    els.mtWordsTrack.replaceChildren(els.mtCaret);
    els.mtCaret.classList.add('mt-caret-blink');
    ensureUpcomingWords();

    showScreen('game');
    renderActiveWord();
    renderTopCharGuideBar();
    renderHelperStrip();
    updateKeyboardGuide();
    updateScrollAndCaret(false);

    requestAnimationFrame(() => {
      if (!state.isPlaying || state.typingStyle !== 'MULTI_WORD') return;
      updateScrollAndCaret(false);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!state.isPlaying || state.currentScreen !== 'game' || state.typingStyle !== 'MULTI_WORD') return;
        updateScrollAndCaret(false);
      });
    }
  }
}

function updateLiveMetricsUI() {
  if (state.isBossMode) {
    updateBossArenaUI(false);
  }
  if (!state.timerStarted) return;
  const elapsedSec = Math.max(1, (performance.now() - state.startedAtMs) / 1000);
  const durationMin = Math.max(elapsedSec / 60, 1 / 60);
  const { correctChars, totalKeystrokes } = getLiveScoringCounts();
  const netWpm = (correctChars / 5) / durationMin;
  const acc = totalKeystrokes > 0 ? (correctChars / totalKeystrokes) * 100 : 100;

  els.hudWpm.textContent = String(Math.round(netWpm));
  els.hudAcc.textContent = `${Math.round(acc)}%`;
  els.hudCombo.innerHTML = `<span>${state.currentCombo}</span>${icon('flame', 'w-4 h-4 text-orange-500')}`;
  if (state.session?.mode === 'PRACTICE') {
    updatePracticeSelfRaceUI(netWpm);
  }
}

function startCountdownTimer() {
  if (state.timerStarted) return;
  state.timerStarted = true;
  state.startedAtMs = performance.now();
  els.startPromptHint.classList.add('hidden');
  els.singleStartHint.classList.add('hidden');

  if (isDemoMode) {
    // Demo Mode: elapsed count-up timer — NEVER auto-ends while teacher is demonstrating
    els.hudTimer.textContent = '00:00';
    state.timerIntervalId = setInterval(() => {
      if (!state.isPlaying) return;
      const elapsedSec = (performance.now() - state.startedAtMs) / 1000;
      els.hudTimer.textContent = formatTimer(Math.floor(elapsedSec));
      updateLiveMetricsUI();
    }, 150);
    return;
  }

  const totalSec = state.session.duration_sec;

  state.timerIntervalId = setInterval(() => {
    if (!state.isPlaying) return;
    const elapsedSec = (performance.now() - state.startedAtMs) / 1000;
    const remaining = totalSec - elapsedSec;

    els.hudTimer.textContent = formatTimer(remaining);
    if (remaining <= 15) {
      els.hudTimer.parentElement.classList.remove('bg-slate-900');
      els.hudTimer.parentElement.classList.add('bg-rose-600');
    }

    updateLiveMetricsUI();

    if (remaining <= 0) {
      finishGameplay(totalSec);
    }
  }, 150);
}

function restoreGuideBadgeIfNeeded() {
  if (
    els.langWarningBanner.classList.contains('hidden') &&
    els.capsWarningBanner.classList.contains('hidden') &&
    state.session &&
    (state.session.mode === 'PRETEST' ||
      state.session.mode === 'POSTTEST' ||
      getEffectiveGuideMode(state.session) === 'ON_ERROR')
  ) {
    els.guideModeBadge.classList.remove('hidden');
  }
}

function triggerLanguageWarning() {
  state.engLangWarnings += 1;

  // Exclusive Secret Boss #15 ("ครูเป้") Trigger 2: Instant Cane Whack on English key (NO accuracy/combo penalty!)
  if (state.isBossMode && state.currentBossMeta?.id === 'kru_pae') {
    triggerKruPaeWhack('WRONG_LANG');
  } else {
    soundEngine.playError();
  }

  els.guideModeBadge.classList.add('hidden');
  els.capsWarningBanner.classList.add('hidden');
  els.langWarningBanner.classList.remove('hidden', 'animate-lang-banner');
  void els.langWarningBanner.offsetWidth;
  els.langWarningBanner.classList.add('animate-lang-banner');

  clearTimeout(state.langBannerTimer);
  state.langBannerTimer = setTimeout(() => {
    els.langWarningBanner.classList.add('hidden');
    restoreGuideBadgeIfNeeded();
  }, 3200);
}

function showCapsLockWarning(autoHide = false) {
  els.guideModeBadge.classList.add('hidden');
  els.langWarningBanner.classList.add('hidden');
  els.capsWarningBanner.classList.remove('hidden', 'animate-lang-banner');
  void els.capsWarningBanner.offsetWidth;
  els.capsWarningBanner.classList.add('animate-lang-banner');

  clearTimeout(state.capsBannerTimer);
  if (autoHide) {
    state.capsBannerTimer = setTimeout(() => {
      els.capsWarningBanner.classList.add('hidden');
      restoreGuideBadgeIfNeeded();
    }, 4000);
  }
}

function hideCapsLockWarning() {
  clearTimeout(state.capsBannerTimer);
  if (!els.capsWarningBanner.classList.contains('hidden')) {
    els.capsWarningBanner.classList.add('hidden');
    restoreGuideBadgeIfNeeded();
  }
}

function updateDebugBtnUI() {
  if (!els.hudDebugBtn) return;
  els.hudDebugBtn.className = state.debugBarVisible
    ? 'inline-flex items-center gap-1.5 h-10 px-2.5 rounded-xl bg-slate-900 text-sky-300 text-xs font-bold shadow-xs transition'
    : 'inline-flex items-center gap-1.5 h-10 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition';
}

function toggleKeyDebugger() {
  state.debugBarVisible = !state.debugBarVisible;
  els.keyDebugBar.classList.toggle('hidden', !state.debugBarVisible);
  updateDebugBtnUI();
  if (state.debugBarVisible) {
    renderKeyDebugHistory();
  }
}

function renderKeyDebugHistory() {
  if (!els.keyDebugHistory) return;
  if (state.debugHistory.length === 0) {
    els.keyDebugHistory.innerHTML = '<span>ล่าสุด 5 ปุ่ม: -</span>';
    return;
  }
  const pills = state.debugHistory
    .map(
      (item, idx) =>
        `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 border ${idx === 0 ? 'border-sky-500/70 text-slate-100' : 'border-slate-700 text-slate-400'}">${escapeHtml(item.code)}${item.shiftKey ? '+S' : ''}:${escapeHtml(JSON.stringify(item.key))}${item.resolvedChar && item.resolvedChar !== item.key ? `(${escapeHtml(item.resolvedChar)})` : ''}</span>`
    )
    .join('');
  els.keyDebugHistory.innerHTML = `<span class="shrink-0">ล่าสุด 5 ปุ่ม:</span>${pills}`;
}

function updateKeyDebugger(event, expectedChar, resolvedChar, capsLockOn) {
  state.debugHistory.unshift({
    key: event.key,
    code: event.code,
    shiftKey: Boolean(event.shiftKey),
    capsLock: Boolean(capsLockOn),
    isComposing: Boolean(event.isComposing),
    resolvedChar: resolvedChar || '',
    expectedChar: expectedChar || '',
  });
  if (state.debugHistory.length > 5) {
    state.debugHistory.length = 5;
  }

  if (!state.debugBarVisible) return;
  const expInfo = expectedChar ? KEDMANEE_CHAR_MAP.get(expectedChar) : null;
  const expCode = expInfo ? `${expInfo.code}${expInfo.needsShift ? '+Shift' : ''}` : '-';
  els.keyDebugContent.innerHTML = [
    `<span>key=<strong class="text-amber-300">${escapeHtml(JSON.stringify(event.key))}</strong></span>`,
    `<span>code=<strong class="text-sky-300">${escapeHtml(event.code)}</strong></span>`,
    `<span>shiftKey=<strong class="${event.shiftKey ? 'text-emerald-300' : 'text-slate-400'}">${Boolean(event.shiftKey)}</strong></span>`,
    `<span>capsLock=<strong class="${capsLockOn ? 'text-rose-400' : 'text-slate-400'}">${Boolean(capsLockOn)}</strong></span>`,
    `<span>isComposing=<strong>${Boolean(event.isComposing)}</strong></span>`,
    `<span>resolvedChar=<strong class="text-emerald-300">${escapeHtml(JSON.stringify(resolvedChar || ''))}</strong></span>`,
    `<span>expectedChar=<strong class="text-white">${escapeHtml(JSON.stringify(expectedChar || ''))}</strong> (${escapeHtml(expCode)})</span>`,
    `<span>bs=<strong class="text-amber-200">${state.backspaceCount}</strong></span>`,
  ].join('');
  renderKeyDebugHistory();
}

function triggerActiveWordShake() {
  const entry = getActiveWordEntry();
  if (!entry) return;
  clearActiveShake();
  // .mt-word is display:inline, so shake the inline-block subword/extra holding the active cluster
  const targetEl = getActiveCaretTarget()?.el;
  const shakeEl =
    (targetEl && targetEl.closest('.mt-subword')) || targetEl || els.typingCanvas;
  state.shakingEl = shakeEl;
  void shakeEl.offsetWidth;
  shakeEl.classList.add('animate-word-shake');

  state.shakeTimer = setTimeout(() => {
    shakeEl.classList.remove('animate-word-shake');
    if (state.shakingEl === shakeEl) state.shakingEl = null;
  }, 260);
}

function handleSingleWordKeydown(event, capsLockOn) {
  const expectedChar = state.currentChars[state.charIndex];

  // Ignore Backspace & Spacebar navigation/scroll in SINGLE_WORD Strict-Stop mode
  if (event.code === 'Backspace') {
    event.preventDefault();
    updateKeyDebugger(event, expectedChar, '', capsLockOn);
    return;
  }

  if (IGNORED_KEYS.has(event.key)) {
    if (event.key === 'Tab') event.preventDefault();
    updateKeyDebugger(event, expectedChar, '', capsLockOn);
    return;
  }

  const physicalEntry = KEDMANEE_CODE_MAP.get(event.code);
  const expectedKeyInfo = expectedChar ? KEDMANEE_CHAR_MAP.get(expectedChar) : null;

  if (
    physicalEntry ||
    event.shiftKey ||
    event.code === 'Space' ||
    event.code === 'Slash' ||
    event.code === 'Quote'
  ) {
    event.preventDefault();
  }

  if (!expectedChar) return;

  const isRawProcessOrEmpty =
    !event.key || event.key === 'Process' || event.key === 'Unidentified';
  const isLatinKey = /^[a-zA-Z]$/.test(event.key);
  const isExpectedThai = /[\u0E00-\u0E7F]/.test(expectedChar);

  // Language Guard (NO accuracy penalty)
  if (isExpectedThai && isLatinKey) {
    updateKeyDebugger(event, expectedChar, event.key, capsLockOn);
    triggerLanguageWarning();
    return;
  }

  // CapsLock Guard (NO accuracy penalty)
  const matchesTargetPhysicalAndShift =
    Boolean(expectedKeyInfo) &&
    event.code === expectedKeyInfo.code &&
    Boolean(event.shiftKey) === expectedKeyInfo.needsShift;

  if (capsLockOn && matchesTargetPhysicalAndShift && event.key !== expectedChar && !isRawProcessOrEmpty) {
    updateKeyDebugger(event, expectedChar, event.key, capsLockOn);
    soundEngine.playError();
    showCapsLockWarning(false);
    return;
  }

  if (capsLockOn) {
    showCapsLockWarning(true);
  } else {
    hideCapsLockWarning();
  }

  // Bulletproof Thai Shifted Character Resolution
  let typedChar = event.key;
  if (isRawProcessOrEmpty && physicalEntry) {
    typedChar = resolveKedmaneeChar(event.code, Boolean(event.shiftKey));
  } else if (typedChar !== expectedChar && matchesTargetPhysicalAndShift && !isLatinKey) {
    typedChar = resolveKedmaneeChar(event.code, Boolean(event.shiftKey));
  }

  updateKeyDebugger(event, expectedChar, typedChar, capsLockOn);

  if (!typedChar || typedChar.length !== 1) return;

  if (!els.langWarningBanner.classList.contains('hidden')) {
    clearTimeout(state.langBannerTimer);
    els.langWarningBanner.classList.add('hidden');
    restoreGuideBadgeIfNeeded();
  }

  if (!state.timerStarted) {
    startCountdownTimer();
  }

  if (typedChar === expectedChar) {
    state.singleCorrectChars += 1;
    state.currentCombo += 1;
    if (state.currentCombo > state.maxCombo) {
      state.maxCombo = state.currentCombo;
    }
    state.hasErrorOnChar = false;
    state.keyboard.flashKeyPress(event.code, true);
    if (state.isBossMode) {
      const castUlt = handleBossCorrectCharCharge();
      if (!castUlt) triggerBossHitVfx(state.currentCombo >= 5);
    }

    state.charIndex += 1;
    if (state.charIndex >= state.currentChars.length) {
      soundEngine.playWordComplete();
      if (state.isBossMode) triggerBossWordComboVfx();
      advanceSingleWord();
    } else {
      soundEngine.playCorrect();
    }

    renderSingleWordZone();
    updateKeyboardGuide();
  } else {
    state.errorKeystrokes += 1;
    state.currentCombo = 0;
    state.hasErrorOnChar = true;
    state.weakKeys[expectedChar] = (state.weakKeys[expectedChar] || 0) + 1;

    state.keyboard.flashKeyPress(event.code, false);
    soundEngine.playError();
    if (state.isBossMode) {
      handleBossWrongCharChargeBreak();
      triggerBossBlockVfx();
    }
    renderSingleWordZone();
    triggerSingleWordCardShake();
  }

  updateLiveMetricsUI();
}

function handleMultiWordKeydown(event, capsLockOn) {
  const entry = getActiveWordEntry();
  if (!entry) return;

  const expectedChars = entry.chars;
  const nextIdx = state.typedChars.length;
  const expectedChar = nextIdx < expectedChars.length ? expectedChars[nextIdx] : ' ';

  // -------------------------------------------------------------------------
  // 1) Backspace (Must-Fix correction inside active word only; never counts as error)
  // -------------------------------------------------------------------------
  if (event.code === 'Backspace') {
    event.preventDefault();
    updateKeyDebugger(event, expectedChar, 'Backspace', capsLockOn);

    if (state.typedChars.length === 0) {
      return;
    }

    const prevCorrectPrefix = getActiveCorrectPrefixCount();
    const removedIdx = state.typedChars.length - 1;
    state.typedChars.pop();
    state.backspaceCount += 1;

    // Prevent combo/ultimate farming by deleting & re-typing already-correct characters (deleting typos never resets charge!)
    if (removedIdx < prevCorrectPrefix) {
      state.currentCombo = Math.max(0, state.currentCombo - 1);
      if (state.isBossMode) {
        state.ultimateCharge = Math.max(0, state.ultimateCharge - 1);
        renderBossUltimateBar();
      }
    }

    clearSpaceBlockedHint();
    clearActiveShake();
    soundEngine.playBackspace();
    state.keyboard.flashKeyPress('Backspace', 'neutral');

    renderActiveWord();
    renderTopCharGuideBar();
    updateScrollAndCaret(true);
    renderHelperStrip();
    updateKeyboardGuide();
    updateLiveMetricsUI();
    return;
  }

  // -------------------------------------------------------------------------
  // 2) Spacebar (Validate & advance word ONLY when 100% correctly typed; never counts as Thai char)
  // -------------------------------------------------------------------------
  if (event.code === 'Space') {
    event.preventDefault();
    updateKeyDebugger(event, expectedChar, ' ', capsLockOn);

    if (state.typedChars.join('') === entry.word) {
      clearActiveShake();
      entry.el.classList.add('mt-word-completed');
      for (const span of entry.clusterEls) {
        span.className = 'thai-cluster mt-cluster';
        delete span.dataset.typedPrefix;
      }
      entry.extraEl.textContent = '';
      entry.extraEl.classList.add('hidden');
      els.typingCanvas.classList.remove('mt-canvas-error');

      state.completedCorrectChars += expectedChars.length;
      state.wordsCompleted += 1;
      state.typedChars = [];
      state.wordIndex += 1;
      state.onErrorGuideActive = false;
      clearSpaceBlockedHint();

      ensureUpcomingWords();
      soundEngine.playWordComplete();
      if (state.isBossMode) triggerBossWordComboVfx();
      state.keyboard.flashKeyPress('Space', true);

      renderActiveWord();
      renderTopCharGuideBar();
      updateScrollAndCaret(true);
      renderHelperStrip();
      updateKeyboardGuide();
      updateLiveMetricsUI();
    } else {
      const hasErr = hasActiveWordError();
      state.spaceBlockedReason = hasErr ? 'error' : 'incomplete';
      clearTimeout(state.spaceBlockedTimer);
      state.spaceBlockedTimer = setTimeout(() => {
        state.spaceBlockedReason = null;
        renderHelperStrip();
      }, 2200);

      soundEngine.playError();
      state.keyboard.flashKeyPress('Space', false);
      triggerActiveWordShake();
      renderHelperStrip();
      if (hasErr) {
        state.keyboard.highlightBackspace();
      }
    }
    return;
  }

  // Ignore non-character navigation & modifier keys
  if (IGNORED_KEYS.has(event.key)) {
    if (event.key === 'Tab') event.preventDefault();
    updateKeyDebugger(event, expectedChar, '', capsLockOn);
    return;
  }

  const physicalEntry = KEDMANEE_CODE_MAP.get(event.code);
  const expectedTargetChar = nextIdx < expectedChars.length ? expectedChars[nextIdx] : null;
  const expectedKeyInfo = expectedTargetChar ? KEDMANEE_CHAR_MAP.get(expectedTargetChar) : null;

  if (
    physicalEntry ||
    event.shiftKey ||
    event.code === 'Slash' ||
    event.code === 'Quote'
  ) {
    event.preventDefault();
  }

  const isRawProcessOrEmpty =
    !event.key || event.key === 'Process' || event.key === 'Unidentified';
  const isLatinKey = /^[a-zA-Z]$/.test(event.key);

  // Language Guard: Latin letter while typing Thai words (NO accuracy penalty, NO typedChars mutation)
  if (isLatinKey) {
    updateKeyDebugger(event, expectedChar, event.key, capsLockOn);
    triggerLanguageWarning();
    return;
  }

  // CapsLock Guard: detect inverted Shift layer on the exact target key without penalizing accuracy
  const matchesTargetPhysicalAndShift =
    Boolean(expectedKeyInfo) &&
    event.code === expectedKeyInfo.code &&
    Boolean(event.shiftKey) === expectedKeyInfo.needsShift;

  if (
    capsLockOn &&
    expectedTargetChar &&
    matchesTargetPhysicalAndShift &&
    event.key !== expectedTargetChar &&
    !isRawProcessOrEmpty
  ) {
    updateKeyDebugger(event, expectedChar, event.key, capsLockOn);
    soundEngine.playError();
    showCapsLockWarning(false);
    return;
  }

  if (capsLockOn) {
    showCapsLockWarning(true);
  } else {
    hideCapsLockWarning();
  }

  // Bulletproof Thai Shifted Character Resolution
  let typedChar = event.key;
  if (isRawProcessOrEmpty && physicalEntry) {
    typedChar = resolveKedmaneeChar(event.code, Boolean(event.shiftKey));
  } else if (expectedTargetChar && typedChar !== expectedTargetChar && matchesTargetPhysicalAndShift && !isLatinKey) {
    typedChar = resolveKedmaneeChar(event.code, Boolean(event.shiftKey));
  }

  updateKeyDebugger(event, expectedChar, typedChar, capsLockOn);

  if (!typedChar || typedChar.length !== 1) return;

  if (!els.langWarningBanner.classList.contains('hidden')) {
    clearTimeout(state.langBannerTimer);
    els.langWarningBanner.classList.add('hidden');
    restoreGuideBadgeIfNeeded();
  }

  // First-Keystroke Timer starts on first valid Thai character
  if (!state.timerStarted) {
    startCountdownTimer();
    els.mtCaret.classList.remove('mt-caret-blink');
  }

  clearSpaceBlockedHint();

  // Enforce +3 overflow cap past expected word length
  if (state.typedChars.length >= expectedChars.length + MAX_OVERFLOW_CHARS) {
    soundEngine.playError();
    if (state.isBossMode) {
      handleBossWrongCharChargeBreak();
      triggerBossBlockVfx();
    }
    state.keyboard.flashKeyPress(event.code, false);
    triggerActiveWordShake();
    renderHelperStrip();
    updateKeyboardGuide();
    return;
  }

  // Push typed char & evaluate strictly against canonical Thai char order
  clearActiveShake();
  const allPrecedingCorrect = !hasActiveWordError();
  state.typedChars.push(typedChar);
  const idx = state.typedChars.length - 1;
  const isCorrect =
    allPrecedingCorrect &&
    idx < expectedChars.length &&
    typedChar === expectedChars[idx];

  if (isCorrect) {
    state.currentCombo += 1;
    if (state.currentCombo > state.maxCombo) {
      state.maxCombo = state.currentCombo;
    }
    state.onErrorGuideActive = false;
    soundEngine.playCorrect();
    if (state.isBossMode) {
      const castUlt = handleBossCorrectCharCharge();
      if (!castUlt) triggerBossHitVfx(state.currentCombo >= 5);
    }
    state.keyboard.flashKeyPress(event.code, true);
  } else {
    state.currentCombo = 0;
    state.errorKeystrokes += 1;
    state.onErrorGuideActive = true;
    const targetWeakChar = expectedChars[Math.min(idx, expectedChars.length - 1)];
    if (targetWeakChar) {
      state.weakKeys[targetWeakChar] = (state.weakKeys[targetWeakChar] || 0) + 1;
    }
    soundEngine.playError();
    if (state.isBossMode) {
      handleBossWrongCharChargeBreak();
      triggerBossBlockVfx();
    }
    state.keyboard.flashKeyPress(event.code, false);
  }

  renderActiveWord();
  renderTopCharGuideBar();
  updateScrollAndCaret(true);
  renderHelperStrip();
  updateKeyboardGuide();
  updateLiveMetricsUI();

  if (!isCorrect) {
    triggerActiveWordShake();
  }
}

function processTypingInput(input) {
  if (state.currentScreen !== 'game' || !state.isPlaying) return;

  const normalized = {
    code: input.code || '',
    key: input.key ?? '',
    shiftKey: Boolean(input.shiftKey),
    isComposing: Boolean(input.isComposing),
    isVirtual: Boolean(input.isVirtual),
    preventDefault: typeof input.preventDefault === 'function' ? input.preventDefault : () => {},
  };
  const capsLockOn = Boolean(input.capsLockOn);

  if (state.typingStyle === 'SINGLE_WORD') {
    handleSingleWordKeydown(normalized, capsLockOn);
  } else {
    handleMultiWordKeydown(normalized, capsLockOn);
  }
}

function handleVirtualKeyPress(virtualInput) {
  if (!isDemoMode || state.currentScreen !== 'game' || !state.isPlaying) return;
  processTypingInput({
    code: virtualInput.code,
    key: virtualInput.key,
    shiftKey: Boolean(virtualInput.shiftKey),
    capsLockOn: false,
    isComposing: false,
    isVirtual: true,
  });
}

function handleGameKeydown(event) {
  if (state.currentScreen !== 'game') return;

  // Toggle built-in Live Key Debugger via (Ctrl + Alt + KeyD) OR F2 using e.code only (EN & TH safe, works before timer starts)
  if ((event.ctrlKey && event.altKey && event.code === 'KeyD') || event.code === 'F2') {
    event.preventDefault();
    toggleKeyDebugger();
    return;
  }

  // Allow teacher to operate the Demo Stage dropdown cleanly if focused
  if (isDemoMode && event.target === els.demoStageSelect) return;

  if (!state.isPlaying) return;

  const capsLockOn = typeof event.getModifierState === 'function' && event.getModifierState('CapsLock');

  // Update CapsLock visual indicator immediately on CapsLock key press
  if (event.key === 'CapsLock') {
    if (capsLockOn) showCapsLockWarning(false);
    else hideCapsLockWarning();
    const expectedForDebug =
      state.typingStyle === 'SINGLE_WORD'
        ? state.currentChars[state.charIndex]
        : (getActiveWordEntry()?.chars[state.typedChars.length] || ' ');
    updateKeyDebugger(event, expectedForDebug, '', capsLockOn);
    return;
  }

  // Never block browser/system shortcuts (F5, F12, Ctrl+R, etc.)
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  if (/^F\d+$/.test(event.key)) return;

  // Ignore Dead keys (do NOT block event.isComposing unless key === 'Dead')
  if (event.key === 'Dead') {
    const expectedForDebug =
      state.typingStyle === 'SINGLE_WORD'
        ? state.currentChars[state.charIndex]
        : (getActiveWordEntry()?.chars[state.typedChars.length] || ' ');
    updateKeyDebugger(event, expectedForDebug, '', capsLockOn);
    return;
  }

  processTypingInput({
    code: event.code,
    key: event.key,
    shiftKey: Boolean(event.shiftKey),
    capsLockOn,
    isComposing: Boolean(event.isComposing),
    isVirtual: false,
    preventDefault: () => event.preventDefault(),
  });
}

// ============================================================================
// Screen 4: Finish Round, Calculate Metrics, Resilient Submit & Auto-Logout
// ============================================================================
function computeStars(netWpm, accuracyPct) {
  if (accuracyPct >= 92 && netWpm >= 18) return 3;
  if (accuracyPct >= 82 && netWpm >= 10) return 2;
  return 1;
}

function renderStarsSvg(count) {
  let html = '';
  for (let i = 1; i <= 3; i += 1) {
    html += i <= count
      ? icon('starFilled', 'w-12 h-12 text-amber-400 drop-shadow-xs')
      : icon('star', 'w-12 h-12 text-slate-300');
  }
  return html;
}

function buildSubmissionPayload(actualDurationSec) {
  const rawDuration = Math.max(1, Math.round(actualDurationSec));
  const durationActualSec = isDemoMode
    ? rawDuration
    : Math.max(1, Math.min(state.session.duration_sec, rawDuration));
  const durationMin = Math.max(durationActualSec / 60, 1 / 60);
  const { correctChars, totalKeystrokes } = getLiveScoringCounts();

  const grossCpmRaw = totalKeystrokes / durationMin;
  const netCpmRaw = correctChars / durationMin;
  const grossWpmRaw = (totalKeystrokes / 5) / durationMin;
  const netWpmRaw = (correctChars / 5) / durationMin;
  const accuracyPctRaw = totalKeystrokes > 0 ? (correctChars / totalKeystrokes) * 100 : 0;

  const shiftNo = resolveStudentShift(state.selectedStudent, state.students.length);

  return {
    p_pin: state.pin,
    p_log_id: generateUUID(),
    p_student_id: state.selectedStudent.student_id,
    p_shift_no: shiftNo,
    p_duration_actual_sec: durationActualSec,
    p_total_keystrokes: totalKeystrokes,
    p_correct_chars: correctChars,
    p_error_keystrokes: state.errorKeystrokes,
    p_words_completed: state.wordsCompleted,
    p_gross_cpm: roundTo(grossCpmRaw, 2),
    p_net_cpm: roundTo(netCpmRaw, 2),
    p_gross_wpm: roundTo(grossWpmRaw, 2),
    p_net_wpm: roundTo(netWpmRaw, 2),
    p_accuracy_pct: roundTo(accuracyPctRaw, 2),
    p_max_combo: state.maxCombo,
    p_eng_lang_warnings: state.engLangWarnings,
    p_weak_keys_json: { ...state.weakKeys },
    p_device_tag: getDeviceTag(),
  };
}

function buildBossSubmissionPayload(actualDurationSec) {
  const rawDuration = Math.max(1, Math.round(actualDurationSec));
  const durationActualSec = isDemoMode
    ? rawDuration
    : Math.max(1, Math.min(state.session.duration_sec, rawDuration));
  const durationMin = Math.max(durationActualSec / 60, 1 / 60);
  const { correctChars, totalKeystrokes } = getLiveScoringCounts();

  // STRICT STAT ISOLATION:
  // - net_wpm & accuracy_pct use ONLY real correctChars & totalKeystrokes (NEVER bonusUltimateDamage!)
  // - Boss HP reduction, roundBossesDefeated & p_damage_dealt use monotonic bossPeakDamage (includes bonusUltimateDamage)
  const targetHp = Math.max(25, state.bossTargetHp);
  const startingHp = Math.max(1, state.bossStartingHp);
  const totalBossDamage = Math.max(state.bossPeakDamage, correctChars + state.bonusUltimateDamage);
  state.bossPeakDamage = totalBossDamage;

  const { roundBossesDefeated } = computeBossBattleProgress(totalBossDamage, startingHp, targetHp);
  const isCleared = roundBossesDefeated >= 1;
  const netWpmRaw = (correctChars / 5) / durationMin;
  const accuracyPctRaw = totalKeystrokes > 0 ? (correctChars / totalKeystrokes) * 100 : 0;
  const shiftNo = resolveStudentShift(state.selectedStudent, state.students.length);

  return {
    p_pin: state.pin,
    p_log_id: generateUUID(),
    p_student_id: state.selectedStudent.student_id,
    p_shift_no: shiftNo,
    p_duration_actual_sec: durationActualSec,
    p_target_hp: targetHp,
    p_damage_dealt: totalBossDamage,
    p_bosses_defeated: roundBossesDefeated,
    p_is_cleared: isCleared,
    p_net_wpm: roundTo(netWpmRaw, 2),
    p_accuracy_pct: roundTo(accuracyPctRaw, 2),
    p_max_combo: state.maxCombo,
    p_device_tag: getDeviceTag(),
  };
}

function applyOptimisticBossAttempt(payload, confirmedAttemptNo = null) {
  if (!payload || !state.session) return;
  const attemptNo = Number(confirmedAttemptNo) || state.bossAttemptNumber || 1;
  const newAttempt = {
    attempt_no: attemptNo,
    target_hp: Number(payload.p_target_hp) || state.bossTargetHp,
    damage_dealt: Number(payload.p_damage_dealt) || 0,
    bosses_defeated: Number(payload.p_bosses_defeated) || 0,
    is_cleared: Boolean(payload.p_is_cleared),
    net_wpm: Number(payload.p_net_wpm) || 0,
  };

  state.lastConfirmedBossAttempt = {
    sessionId: state.session.session_id,
    studentId: payload.p_student_id,
    attempt: newAttempt,
  };

  const targetStudent = state.students.find((s) => s.student_id === payload.p_student_id);
  if (targetStudent) {
    const existing = Array.isArray(targetStudent.boss_attempts) ? [...targetStudent.boss_attempts] : [];
    if (!existing.some((a) => Number(a.attempt_no) === attemptNo)) {
      existing.push(newAttempt);
      existing.sort((a, b) => Number(a.attempt_no) - Number(b.attempt_no));
      targetStudent.boss_attempts = existing;
      targetStudent.attempts_used = Math.max(Number(targetStudent.attempts_used) || 0, existing.length);
      targetStudent.total_bosses_defeated =
        Math.max(Number(targetStudent.total_bosses_defeated) || 0, state.bossPrevTotalDefeated) +
        newAttempt.bosses_defeated;
    }
  }
}

async function submitBossWithRetries(payload, maxAttempts = 3) {
  els.summaryRetryBtn.classList.add('hidden');
  setSaveStatusBanner('loading', 'loader', 'กำลังบันทึกผลการตีบอสเข้าสู่ระบบ...');

  let lastResult = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const result = await submitSingleBossPayload(payload);
      lastResult = result;

      if (result.ok) {
        removePendingBossLog(payload.p_log_id);
        applyOptimisticBossAttempt(payload, result.attemptNo);
        if (result.permanentStatus === 'already_submitted') {
          setSaveStatusBanner('warning', 'alertTriangle', 'บันทึกครบจำนวนรอบสูงสุดของห้องตีบอสนี้แล้ว');
        } else {
          setSaveStatusBanner('success', 'checkCircle', 'บันทึกผลการตีบอสสำเร็จ');
        }
        startAutoLogoutCountdown();
        return;
      }

      if (!result.retryable) {
        if (result.code === 'SESSION_CLOSED_OR_INVALID') {
          setSaveStatusBanner('warning', 'alertTriangle', 'รอบตีบอสถูกปิดแล้ว (เก็บผลสำรองไว้ในเครื่องแล้ว — กดส่งใหม่ได้เมื่อครูเปิดรอบ)');
          els.summaryRetryBtn.classList.remove('hidden');
        } else {
          removePendingBossLog(payload.p_log_id);
          setSaveStatusBanner('error', 'xCircle', 'ไม่พบข้อมูลนักเรียนในระบบ กรุณาแจ้งคุณครู');
        }
        return;
      }
    } catch {
      lastResult = { ok: false, retryable: true };
    }

    if (attempt < maxAttempts) {
      setSaveStatusBanner('loading', 'loader', `สัญญาณขัดข้อง กำลังลองส่งผลตีบอสครั้งที่ ${attempt + 1}/${maxAttempts}...`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }

  if (!lastResult?.ok) {
    setSaveStatusBanner('warning', 'alertTriangle', 'อินเทอร์เน็ตขัดข้อง — สำรองผลตีบอสไว้ในเครื่องแล้ว กรุณากดปุ่มส่งอีกครั้ง');
    els.summaryRetryBtn.classList.remove('hidden');
  }
}

function setSaveStatusBanner(variant, iconName, text) {
  const variants = {
    loading: 'bg-blue-50 text-blue-700 border-blue-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-300',
    error: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  const spin = variant === 'loading' ? ' animate-spin' : '';
  els.summarySaveStatus.className = `inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border ${variants[variant] || variants.loading}`;
  els.summarySaveStatus.innerHTML = `${icon(iconName, `w-4 h-4${spin}`)}<span>${escapeHtml(text)}</span>`;
}

async function submitWithRetries(payload, maxAttempts = 3) {
  els.summaryRetryBtn.classList.add('hidden');
  setSaveStatusBanner('loading', 'loader', 'กำลังบันทึกคะแนนเข้าสู่ระบบ...');

  let lastResult = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const result = await submitSinglePayload(payload);
      lastResult = result;

      if (result.ok) {
        removePendingLog(payload.p_log_id);
        if (result.permanentStatus === 'already_submitted') {
          setSaveStatusBanner('warning', 'alertTriangle', 'นักเรียนคนนี้ได้บันทึกคะแนนรอบนี้ไว้ก่อนหน้าแล้ว');
        } else {
          setSaveStatusBanner('success', 'checkCircle', 'บันทึกคะแนนสำเร็จ');
        }
        startAutoLogoutCountdown();
        return;
      }

      if (!result.retryable) {
        if (result.code === 'SESSION_CLOSED_OR_INVALID') {
          setSaveStatusBanner('warning', 'alertTriangle', 'รอบการเล่นถูกปิดแล้ว (เก็บคะแนนสำรองไว้ในเครื่องแล้ว — กดส่งใหม่ได้เมื่อครูเปิดรอบ)');
          els.summaryRetryBtn.classList.remove('hidden');
        } else {
          removePendingLog(payload.p_log_id);
          setSaveStatusBanner('error', 'xCircle', 'ไม่พบข้อมูลนักเรียนในระบบ กรุณาแจ้งคุณครู');
        }
        return;
      }
    } catch {
      lastResult = { ok: false, retryable: true };
    }

    if (attempt < maxAttempts) {
      setSaveStatusBanner('loading', 'loader', `สัญญาณขัดข้อง กำลังลองส่งใหม่ครั้งที่ ${attempt + 1}/${maxAttempts}...`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }

  if (!lastResult?.ok) {
    setSaveStatusBanner('warning', 'alertTriangle', 'อินเทอร์เน็ตขัดข้อง — สำรองคะแนนไว้ในเครื่องแล้ว กรุณากดปุ่มส่งอีกครั้ง');
    els.summaryRetryBtn.classList.remove('hidden');
  }
}

function stopAutoLogoutCountdown() {
  clearInterval(state.logoutIntervalId);
  state.logoutIntervalId = null;
}

function startAutoLogoutCountdown() {
  stopAutoLogoutCountdown();
  state.logoutRemainingSec = 15;
  els.logoutCountdownSec.textContent = '15';
  els.logoutProgressBar.style.transition = 'none';
  els.logoutProgressBar.style.width = '100%';
  void els.logoutProgressBar.offsetWidth;
  els.logoutProgressBar.style.transition = 'width 1s linear';

  state.logoutIntervalId = setInterval(() => {
    state.logoutRemainingSec -= 1;
    const clamped = Math.max(0, state.logoutRemainingSec);
    els.logoutCountdownSec.textContent = String(clamped);
    els.logoutProgressBar.style.width = `${(clamped / 15) * 100}%`;

    if (clamped <= 0) {
      stopAutoLogoutCountdown();
      returnToRosterAndRefresh();
    }
  }, 1000);
}

async function returnToRosterAndRefresh() {
  stopAutoLogoutCountdown();
  els.returnRosterBtn.disabled = true;
  els.returnRosterBtn.textContent = 'กำลังบันทึกและโหลดรายชื่อล่าสุด...';

  // Wait for any in-flight submit_boss_log / submit_typing_log before refreshing roster so Round 2 NEVER sees stale data
  if (state.pendingSubmitPromise) {
    try {
      await state.pendingSubmitPromise;
    } catch {
      // Handled inside retry banner
    }
  }

  try {
    const data = await fetchSessionAndRoster(state.pin);
    const freshStudents = Array.isArray(data.students) ? data.students : [];

    // Safeguard: merge confirmed optimistic boss attempt if server response has momentary lag
    if (
      state.lastConfirmedBossAttempt &&
      data.session &&
      data.session.session_id === state.lastConfirmedBossAttempt.sessionId
    ) {
      const { studentId, attempt } = state.lastConfirmedBossAttempt;
      const st = freshStudents.find((s) => s.student_id === studentId);
      if (st) {
        const arr = Array.isArray(st.boss_attempts) ? [...st.boss_attempts] : [];
        if (!arr.some((a) => Number(a.attempt_no) === Number(attempt.attempt_no))) {
          arr.push(attempt);
          arr.sort((a, b) => Number(a.attempt_no) - Number(b.attempt_no));
          st.boss_attempts = arr;
          st.attempts_used = Math.max(Number(st.attempts_used) || 0, arr.length);
        }
      }
      state.lastConfirmedBossAttempt = null;
    }

    state.session = data.session;
    state.students = freshStudents;
    state.selectedStudent = null;
    renderRoster();
    showScreen('roster');
  } catch (err) {
    state.session = null;
    state.students = [];
    state.selectedStudent = null;
    els.pinInput.value = '';
    els.pinError.textContent = err.message || 'คุณครูปิดรอบการเล่นแล้ว';
    els.pinError.classList.remove('hidden');
    showScreen('pin');
    els.pinInput.focus();
  } finally {
    els.returnRosterBtn.disabled = false;
    els.returnRosterBtn.textContent = 'กลับหน้าเลือกรายชื่อทันที';
  }
}

function renderPracticeComparisonCard(netWpm, accuracyPct) {
  if (!els.summaryPracticeCompare) return;
  const student = state.selectedStudent;
  if (state.session?.mode !== 'PRACTICE' || !student) {
    els.summaryPracticeCompare.classList.add('hidden');
    return;
  }

  const hasLastWpm =
    student.last_net_wpm !== null &&
    student.last_net_wpm !== undefined &&
    Number.isFinite(Number(student.last_net_wpm));
  const rawLastAcc = student.last_accuracy_pct ?? student.last_acc_pct;
  const hasLastAcc =
    rawLastAcc !== null && rawLastAcc !== undefined && Number.isFinite(Number(rawLastAcc));
  const prevBestWpm =
    student.best_net_wpm !== null &&
    student.best_net_wpm !== undefined &&
    Number.isFinite(Number(student.best_net_wpm))
      ? Number(student.best_net_wpm)
      : 0;
  const isNewPb = netWpm > 0 && netWpm > prevBestWpm && (hasLastWpm || prevBestWpm > 0);

  if (!hasLastWpm && !isNewPb) {
    els.summaryPracticeCompare.classList.add('hidden');
    return;
  }

  els.summaryPracticeCompare.classList.remove('hidden');
  if (isNewPb) {
    els.summaryPracticeCompare.className = 'rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 via-white to-amber-50 p-4 space-y-2.5 text-left';
    els.summaryPbBadge.classList.remove('hidden');
    els.summaryPbBadge.innerHTML = `${icon('trophy', 'w-4 h-4')}<span>สถิติใหม่ของตัวเอง! (New Personal Best)</span>${icon('sparkles', 'w-3.5 h-3.5')}`;
    soundEngine.playNewRecord();
  } else {
    els.summaryPracticeCompare.className = 'rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-2.5 text-left';
    els.summaryPbBadge.classList.add('hidden');
    els.summaryPbBadge.innerHTML = '';
  }

  const cards = [];
  if (hasLastWpm) {
    const lastWpm = Number(student.last_net_wpm);
    const diffWpm = roundTo(netWpm - lastWpm, 2);
    const sign = diffWpm >= 0 ? '+' : '';
    const colorCls = diffWpm >= 0 ? 'text-emerald-700' : 'text-slate-600';
    cards.push(`
      <div class="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
        <span class="font-bold text-slate-600">รอบนี้ vs ครั้งก่อน</span>
        <span class="font-extrabold text-sm ${colorCls}">${sign}${formatNumber(diffWpm, 2)} WPM</span>
      </div>
    `);
  }
  if (hasLastAcc) {
    const lastAcc = Number(rawLastAcc);
    const diffAcc = roundTo(accuracyPct - lastAcc, 2);
    const sign = diffAcc >= 0 ? '+' : '';
    const colorCls = diffAcc >= 0 ? 'text-emerald-700' : 'text-slate-600';
    cards.push(`
      <div class="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
        <span class="font-bold text-slate-600">ความแม่นยำเทียบครั้งก่อน</span>
        <span class="font-extrabold text-sm ${colorCls}">${sign}${formatNumber(diffAcc, 2)}%</span>
      </div>
    `);
  }
  if (cards.length === 0 && isNewPb) {
    cards.push(`
      <div class="sm:col-span-2 p-2.5 rounded-xl bg-white border border-emerald-200 flex items-center justify-between gap-2">
        <span class="font-bold text-slate-600">สถิติสูงสุดเดิม ${formatNumber(prevBestWpm, 2)} WPM</span>
        <span class="font-extrabold text-sm text-emerald-700">สถิติใหม่ ${formatNumber(netWpm, 2)} WPM</span>
      </div>
    `);
  }

  els.summaryCompareGrid.innerHTML = cards.join('');
}

function finishGameplay(actualDurationSec) {
  if (!state.isPlaying) return;
  state.isPlaying = false;
  state.bossMountToken += 1;
  state.bossPoseLocked = false;
  clearInterval(state.timerIntervalId);
  state.timerIntervalId = null;
  clearTimeout(state.bossPoseTimer);
  state.bossPoseTimer = null;
  clearTimeout(state.bossSwapTimer);
  clearTimeout(state.bossHitTimer);
  clearTimeout(state.bossShieldTimer);
  clearTimeout(state.bossUltBreakTimer);
  clearTimeout(state.bossUltGlowTimer);
  clearTimeout(state.kruPaeWhackTimer);
  els.bossSpriteWrap?.classList.remove('boss-enraged-pulse');
  applyBentoBossLayout(false);
  state.keyboard?.clearHighlights();
  state.keyboard?.clearDemoShift();

  const stageMeta = getStageMeta(state.session.stage_id);
  const modeLabel = MODE_LABELS[state.session.mode] || state.session.mode;
  stopAutoLogoutCountdown();

  // =========================================================================
  // BRANCH A: BOSS_BATTLE (Strictly Isolated -> submit_boss_log ONLY)
  // =========================================================================
  if (state.isBossMode) {
    const bossPayload = buildBossSubmissionPayload(actualDurationSec);
    if (bossPayload.p_is_cleared) {
      soundEngine.playBossDefeat();
    } else {
      soundEngine.playFinish();
    }

    els.summaryStandardHeader?.classList.add('hidden');
    els.summaryPracticeCompare?.classList.add('hidden');
    els.summaryBossHero?.classList.remove('hidden');

    if (bossPayload.p_is_cleared) {
      els.summaryBossIcon.className = 'w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30';
      els.summaryBossIcon.innerHTML = icon('flagVictory', 'w-11 h-11');
      els.summaryBossTitle.className = 'text-2xl md:text-3xl font-extrabold text-emerald-700';
      els.summaryBossTitle.textContent = `พิชิตบอสสำเร็จ! ตีแตก ${bossPayload.p_bosses_defeated} ตัว`;
    } else {
      const missingChars = Math.max(1, state.bossStartingHp - bossPayload.p_damage_dealt);
      els.summaryBossIcon.className = 'w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-rose-500 to-purple-700 text-white flex items-center justify-center shadow-lg shadow-rose-500/30';
      els.summaryBossIcon.innerHTML = icon('bossHead', 'w-11 h-11');
      els.summaryBossTitle.className = 'text-xl md:text-2xl font-extrabold text-rose-700';
      els.summaryBossTitle.textContent = `ยังไม่ผ่าน — ขาดอีก ${missingChars} ตัวอักษร รอบหน้าลองแก้มือใหม่!`;
    }

    const attemptText =
      state.bossAttemptNumber >= state.bossMaxAttempts
        ? `ครบ ${state.bossMaxAttempts}/${state.bossMaxAttempts} รอบแล้ว`
        : `รอบที่ ${state.bossAttemptNumber}/${state.bossMaxAttempts}`;
    const newCumulativeTotal = state.bossPrevTotalDefeated + bossPayload.p_bosses_defeated;
    const hpTargetSummary = state.bossIsCarryoverHp
      ? `ดาเมจ ${bossPayload.p_damage_dealt} / เลือดเดิม ${state.bossStartingHp} HP`
      : `ดาเมจ ${bossPayload.p_damage_dealt} / เป้าหมาย ${bossPayload.p_target_hp} HP`;
    els.summaryBossMeta.innerHTML = `
      <span class="px-3 py-1 rounded-full bg-indigo-100 text-indigo-800">${escapeHtml(attemptText)}</span>
      <span class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-cyan-100 text-cyan-800 border border-cyan-200">${icon('zap', 'w-3.5 h-3.5 text-amber-500')}<span>ท่าไม้ตาย: ${state.ultimatesTriggered} ครั้ง (+${state.bonusUltimateDamage} DMG)</span></span>
      <span class="px-3 py-1 rounded-full bg-amber-100 text-amber-800">สะสมทั้งหมด ${newCumulativeTotal} ตัว</span>
      <span class="px-3 py-1 rounded-full bg-slate-100 text-slate-700">${escapeHtml(hpTargetSummary)}</span>
    `;

    els.summaryStudentLabel.textContent = `เลขที่ ${state.selectedStudent.student_no} — ${state.selectedStudent.full_name}`;
    els.summaryStageLabel.textContent = isDemoMode
      ? `โหมดสาธิต • ${modeLabel} • ${stageMeta.title}`
      : `ครั้งที่ ${state.session.week_no} • ${modeLabel} • ${stageMeta.title}`;

    els.summaryNetWpm.textContent = formatNumber(bossPayload.p_net_wpm, 2);
    els.summaryAcc.textContent = `${formatNumber(bossPayload.p_accuracy_pct, 2)}%`;
    els.summaryCard3Label.textContent = 'บอสที่ตีแตก';
    els.summaryGrossWpm.textContent = `${bossPayload.p_bosses_defeated} ตัว`;
    els.summaryCard4Label.textContent = state.bossIsCarryoverHp ? 'ดาเมจรวม / เลือดเดิม' : 'ดาเมจรวม / เป้าหมาย';
    els.summaryWords.textContent = `${bossPayload.p_damage_dealt}/${state.bossStartingHp}`;
    els.summaryCombo.innerHTML = `<span>${bossPayload.p_max_combo}</span>${icon('flame', 'w-6 h-6 text-orange-500')}`;
    els.summaryWarnings.textContent = `${state.engLangWarnings} ครั้ง`;

    if (isDemoMode) {
      state.lastPayload = null;
      state.lastSubmissionType = 'boss';
      els.summaryRetryBtn.classList.add('hidden');
      els.logoutCountdownWrap.classList.add('hidden');
      els.demoSummaryActions.classList.remove('hidden');
      setSaveStatusBanner('warning', 'info', 'โหมดสาธิต — ไม่มีการบันทึกคะแนนลงฐานข้อมูล');
      showScreen('summary');
      return;
    }

    state.lastSubmissionType = 'boss';
    state.lastPayload = bossPayload;
    enqueuePendingBossLog(bossPayload);
    els.logoutCountdownWrap.classList.remove('hidden');
    els.demoSummaryActions.classList.add('hidden');
    els.logoutCountdownSec.textContent = '15';
    els.logoutProgressBar.style.transition = 'none';
    els.logoutProgressBar.style.width = '100%';

    showScreen('summary');
    const submitPromise = submitBossWithRetries(bossPayload, 3).finally(() => {
      if (state.pendingSubmitPromise === submitPromise) {
        state.pendingSubmitPromise = null;
      }
    });
    state.pendingSubmitPromise = submitPromise;
    return;
  }

  // =========================================================================
  // BRANCH B: RESEARCH MODES (PRETEST / PRACTICE / POSTTEST -> submit_typing_log)
  // =========================================================================
  soundEngine.playFinish();

  els.summaryBossHero?.classList.add('hidden');
  els.summaryStandardHeader?.classList.remove('hidden');
  els.summaryCard3Label.textContent = 'ความเร็วรวม (Gross WPM)';
  els.summaryCard4Label.textContent = 'คำที่พิมพ์จบ';

  const payload = buildSubmissionPayload(actualDurationSec);
  const starsCount = computeStars(payload.p_net_wpm, payload.p_accuracy_pct);

  els.summaryStars.innerHTML = renderStarsSvg(starsCount);
  els.summaryStudentLabel.textContent = `เลขที่ ${state.selectedStudent.student_no} — ${state.selectedStudent.full_name}`;
  els.summaryStageLabel.textContent = isDemoMode
    ? `โหมดสาธิต • ${modeLabel} • ${stageMeta.title}`
    : `ครั้งที่ ${state.session.week_no} • ${modeLabel} • ${stageMeta.title}`;
  els.summaryNetWpm.textContent = formatNumber(payload.p_net_wpm, 2);
  els.summaryGrossWpm.textContent = formatNumber(payload.p_gross_wpm, 2);
  els.summaryAcc.textContent = `${formatNumber(payload.p_accuracy_pct, 2)}%`;
  els.summaryWords.textContent = `${payload.p_words_completed} คำ`;
  els.summaryCombo.innerHTML = `<span>${payload.p_max_combo}</span>${icon('flame', 'w-6 h-6 text-orange-500')}`;
  els.summaryWarnings.textContent = `${payload.p_eng_lang_warnings} ครั้ง`;

  // Strictly PRACTICE mode ONLY (Research Integrity Lock: hidden in PRETEST & POSTTEST)
  renderPracticeComparisonCard(payload.p_net_wpm, payload.p_accuracy_pct);

  if (isDemoMode) {
    // Zero DB calls, zero localStorage writes, zero auto-logout countdown in Demo Mode
    state.lastPayload = null;
    state.lastSubmissionType = 'typing';
    els.summaryRetryBtn.classList.add('hidden');
    els.logoutCountdownWrap.classList.add('hidden');
    els.demoSummaryActions.classList.remove('hidden');
    setSaveStatusBanner('warning', 'info', 'โหมดสาธิต — ไม่มีการบันทึกคะแนนลงฐานข้อมูล');
    showScreen('summary');
    return;
  }

  state.lastSubmissionType = 'typing';
  state.lastPayload = payload;
  enqueuePendingLog(payload);
  els.logoutCountdownWrap.classList.remove('hidden');
  els.demoSummaryActions.classList.add('hidden');
  els.logoutCountdownSec.textContent = '15';
  els.logoutProgressBar.style.transition = 'none';
  els.logoutProgressBar.style.width = '100%';

  showScreen('summary');
  const submitPromise = submitWithRetries(payload, 3).finally(() => {
    if (state.pendingSubmitPromise === submitPromise) {
      state.pendingSubmitPromise = null;
    }
  });
  state.pendingSubmitPromise = submitPromise;
}

// ============================================================================
// Isolated Teacher Touch Demo Mode (?demo=1)
// ============================================================================
function populateDemoStageSelector() {
  if (!els.demoStageSelect) return;
  els.demoStageSelect.innerHTML = DEMO_STAGE_OPTIONS.map(
    (opt) => `<option value="${escapeHtml(opt.id)}">${escapeHtml(opt.label)}</option>`
  ).join('');
  els.demoStageSelect.value = state.demoStageId;
}

function updateDemoBossToggleUI() {
  if (!els.demoBossToggleBtn || !els.demoBossToggleLabel) return;
  if (state.demoBossEnabled) {
    els.demoBossToggleBtn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 border border-rose-300 text-white text-xs font-extrabold transition shrink-0 shadow-xs';
    els.demoBossToggleLabel.textContent = 'โหมดตีบอส (Bento)';
  } else {
    els.demoBossToggleBtn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-indigo-700 border border-indigo-400/60 text-indigo-100 text-xs font-bold transition shrink-0';
    els.demoBossToggleLabel.textContent = 'โหมดปกติ';
  }
  if (els.demoNextBossBtn && els.demoNextBossLabel) {
    els.demoNextBossBtn.classList.toggle('hidden', !state.demoBossEnabled);
    const displayIdx = (state.demoBossPreviewOffset % BOSS_ROSTER.length) + 1;
    els.demoNextBossLabel.textContent = `บอสถัดไป (${displayIdx}/${BOSS_ROSTER.length})`;
  }
  if (els.demoPoseBtn && els.demoPoseLabel) {
    if (state.demoPoseIndex >= 0 && DEMO_POSE_SEQUENCE[state.demoPoseIndex]) {
      els.demoPoseLabel.textContent = DEMO_POSE_SEQUENCE[state.demoPoseIndex].label;
      els.demoPoseBtn.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 border border-amber-200 text-slate-950 text-xs font-extrabold transition shrink-0';
    } else {
      els.demoPoseLabel.textContent = 'ทดสอบท่า: ยืน/ชาร์จ/ตี/เจ็บ';
      els.demoPoseBtn.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 border border-violet-300/70 text-white text-xs font-bold transition shrink-0';
    }
    els.demoPoseBtn.classList.toggle('hidden', !state.demoBossEnabled);
  }
}

function startDemoRound(stageId = state.demoStageId) {
  if (!isDemoMode) return;
  state.demoPoseIndex = -1;
  const option = DEMO_STAGE_OPTIONS.find((opt) => opt.id === stageId) || DEMO_STAGE_OPTIONS[5];
  state.demoStageId = option.id;
  if (els.demoStageSelect) {
    els.demoStageSelect.value = option.id;
  }
  updateDemoBossToggleUI();

  const useBoss = state.demoBossEnabled && option.mode === 'PRACTICE';
  state.pin = '';
  state.students = [DEMO_STUDENT];
  state.session = {
    session_id: 'DEMO-SESSION',
    session_date: '',
    week_no: 0,
    mode: useBoss ? 'BOSS_BATTLE' : option.mode,
    stage_id: option.id,
    duration_sec: useBoss ? 60 : 180,
    max_attempts: useBoss ? 2 : 1,
    boss_difficulty_scale: 1.0,
  };

  startGameplay(DEMO_STUDENT);
}

function openDemoSummaryPreview() {
  if (!isDemoMode || !state.isPlaying) return;
  const elapsedSec = state.timerStarted
    ? Math.max(1, (performance.now() - state.startedAtMs) / 1000)
    : 1;
  finishGameplay(elapsedSec);
}

// ============================================================================
// Event Listeners & Initialization
// ============================================================================
function bindEvents() {
  els.pinInput.addEventListener('input', () => {
    els.pinInput.value = els.pinInput.value.replace(/\D/g, '').slice(0, 4);
    els.pinError.classList.add('hidden');
  });

  els.pinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pin = els.pinInput.value.trim();
    if (pin.length !== 4) {
      els.pinError.textContent = 'กรุณากรอกรหัส PIN ตัวเลขให้ครบ 4 หลัก';
      els.pinError.classList.remove('hidden');
      els.pinInput.focus();
      return;
    }

    els.pinSubmitBtn.disabled = true;
    els.pinSubmitBtn.innerHTML = `${icon('loader', 'w-5 h-5 animate-spin')}<span>กำลังตรวจสอบ PIN...</span>`;
    els.pinError.classList.add('hidden');

    try {
      const data = await fetchSessionAndRoster(pin);
      state.pin = pin;
      state.session = data.session;
      state.students = data.students;
      renderRoster();
      showScreen('roster');
    } catch (err) {
      els.pinError.textContent = err.message;
      els.pinError.classList.remove('hidden');
      els.pinInput.select();
    } finally {
      els.pinSubmitBtn.disabled = false;
      els.pinSubmitBtn.innerHTML = `<span>เข้าสู่ห้องเรียน</span>${icon('chevronRight', 'w-5 h-5')}`;
    }
  });

  els.pinOfflineRetry.addEventListener('click', () => {
    flushPendingLogsOnStartup();
  });

  els.rosterRefreshBtn.addEventListener('click', async () => {
    els.rosterRefreshBtn.disabled = true;
    els.rosterRefreshBtn.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังโหลด...</span>`;
    try {
      const data = await fetchSessionAndRoster(state.pin);
      state.session = data.session;
      state.students = data.students;
      renderRoster();
    } catch (err) {
      els.pinError.textContent = err.message;
      els.pinError.classList.remove('hidden');
      showScreen('pin');
    } finally {
      els.rosterRefreshBtn.disabled = false;
      els.rosterRefreshBtn.innerHTML = `${icon('refreshCw', 'w-4 h-4')}<span>รีเฟรชรายชื่อ</span>`;
    }
  });

  els.rosterBackPinBtn.addEventListener('click', () => {
    state.session = null;
    state.students = [];
    els.pinInput.value = '';
    els.pinError.classList.add('hidden');
    showScreen('pin');
    els.pinInput.focus();
  });

  els.confirmCancelBtn.addEventListener('click', () => {
    state.pendingStudent = null;
    els.confirmModal.classList.add('hidden');
  });

  els.confirmModal.addEventListener('click', (e) => {
    if (e.target === els.confirmModal) {
      state.pendingStudent = null;
      els.confirmModal.classList.add('hidden');
    }
  });

  els.confirmStartBtn.addEventListener('click', () => {
    if (!state.pendingStudent) return;
    startGameplay(state.pendingStudent);
  });

  els.hudDebugBtn.addEventListener('click', () => {
    toggleKeyDebugger();
    els.hudDebugBtn.blur();
  });

  els.hudMuteBtn.addEventListener('click', () => {
    soundEngine.toggleMute();
    updateMuteButtonUI();
    els.hudMuteBtn.blur();
  });

  window.addEventListener('keydown', handleGameKeydown);
  window.addEventListener('resize', () => {
    if (state.isPlaying && state.currentScreen === 'game' && state.typingStyle === 'MULTI_WORD') {
      clearTimeout(state.resizeTimer);
      state.resizeTimer = setTimeout(() => {
        if (state.isPlaying && state.currentScreen === 'game' && state.typingStyle === 'MULTI_WORD') {
          clearActiveShake();
          updateScrollAndCaret(false);
        }
      }, 90);
    }
  });

  els.summaryRetryBtn.addEventListener('click', () => {
    if (state.lastPayload) {
      const p =
        state.lastSubmissionType === 'boss'
          ? submitBossWithRetries(state.lastPayload, 3)
          : submitWithRetries(state.lastPayload, 3);
      const tracked = p.finally(() => {
        if (state.pendingSubmitPromise === tracked) {
          state.pendingSubmitPromise = null;
        }
      });
      state.pendingSubmitPromise = tracked;
    }
  });

  els.returnRosterBtn.addEventListener('click', () => {
    returnToRosterAndRefresh();
  });

  if (els.demoStageSelect) {
    els.demoStageSelect.addEventListener('change', () => {
      if (!isDemoMode) return;
      const nextStageId = els.demoStageSelect.value;
      els.demoStageSelect.blur();
      startDemoRound(nextStageId);
    });
  }

  if (els.demoBossToggleBtn) {
    els.demoBossToggleBtn.addEventListener('click', () => {
      if (!isDemoMode) return;
      state.demoBossEnabled = !state.demoBossEnabled;
      // If currently on Pretest/Posttest and teacher enables Boss Demo, switch to STAGE_5 automatically
      const currentOpt = DEMO_STAGE_OPTIONS.find((o) => o.id === state.demoStageId);
      if (state.demoBossEnabled && currentOpt && currentOpt.mode !== 'PRACTICE') {
        state.demoStageId = 'STAGE_5';
      }
      els.demoBossToggleBtn.blur();
      startDemoRound(state.demoStageId);
    });
  }

  if (els.demoNextBossBtn) {
    els.demoNextBossBtn.addEventListener('click', () => {
      if (!isDemoMode || !state.demoBossEnabled) return;
      state.demoBossPreviewOffset = (state.demoBossPreviewOffset + 1) % BOSS_ROSTER.length;
      state.bossPrevTotalDefeated = state.demoBossPreviewOffset;
      updateDemoBossToggleUI();
      if (state.isPlaying && state.isBossMode) {
        updateBossArenaUI(true);
      } else {
        startDemoRound(state.demoStageId);
      }
      els.demoNextBossBtn.blur();
    });
  }

  if (els.demoPoseBtn) {
    els.demoPoseBtn.addEventListener('click', () => {
      if (!isDemoMode || !state.demoBossEnabled) return;
      // Cycle: auto (-1) -> idle (0) -> ready (1) -> attack (2) -> hurt (3) -> auto (-1)
      state.demoPoseIndex = state.demoPoseIndex >= DEMO_POSE_SEQUENCE.length - 1 ? -1 : state.demoPoseIndex + 1;
      updateDemoBossToggleUI();
      if (state.isPlaying && state.isBossMode) {
        clearTimeout(state.bossPoseTimer);
        state.bossPoseTimer = null;
        applyBossPoseToDom(getDefaultBossPose());
      }
      els.demoPoseBtn.blur();
    });
  }

  if (els.demoRestartBtn) {
    els.demoRestartBtn.addEventListener('click', () => {
      if (!isDemoMode) return;
      els.demoRestartBtn.blur();
      startDemoRound(state.demoStageId);
    });
  }

  if (els.demoSummaryBtn) {
    els.demoSummaryBtn.addEventListener('click', () => {
      if (!isDemoMode) return;
      els.demoSummaryBtn.blur();
      openDemoSummaryPreview();
    });
  }

  if (els.demoBackBtn) {
    els.demoBackBtn.addEventListener('click', () => {
      if (!isDemoMode) return;
      startDemoRound(state.demoStageId);
    });
  }

  window.addEventListener('online', () => {
    if (!isDemoMode && state.currentScreen === 'pin') {
      flushPendingLogsOnStartup();
    }
  });
}

function init() {
  initDeviceTagUI();
  bindEvents();

  if (isDemoMode) {
    document.body.classList.add('demo-mode-active');
    els.demoControlBar?.classList.remove('hidden');
    populateDemoStageSelector();
    startDemoRound('STAGE_5');
    return;
  }

  showScreen('pin');
  flushPendingLogsOnStartup();
  els.pinInput.focus();
}

init();
