import {
  supabase,
  MODE_LABELS,
  getStageMeta,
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

// Strict URL-only Teacher Touch Demo Mode isolation (?demo=1)
const isDemoMode = new URLSearchParams(window.location.search).get('demo') === '1';

const DEMO_STUDENT = {
  student_id: 'DEMO',
  student_no: 1,
  full_name: 'เด็กชายสมชาย ตัวอย่าง',
  default_shift: 1,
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
  confirmStartBtn: document.getElementById('confirm-start-btn'),
  confirmCancelBtn: document.getElementById('confirm-cancel-btn'),

  // Screen 3
  demoControlBar: document.getElementById('demo-control-bar'),
  demoStageSelect: document.getElementById('demo-stage-select'),
  demoRestartBtn: document.getElementById('demo-restart-btn'),
  demoSummaryBtn: document.getElementById('demo-summary-btn'),
  demoExitBtn: document.getElementById('demo-exit-btn'),
  hudStudentNo: document.getElementById('hud-student-no'),
  hudStudentName: document.getElementById('hud-student-name'),
  hudModeBadge: document.getElementById('hud-mode-badge'),
  hudStageBadge: document.getElementById('hud-stage-badge'),
  hudEngineBadge: document.getElementById('hud-engine-badge'),
  hudTimer: document.getElementById('hud-timer'),
  hudWpm: document.getElementById('hud-wpm'),
  hudAcc: document.getElementById('hud-acc'),
  hudCombo: document.getElementById('hud-combo'),
  hudDebugBtn: document.getElementById('hud-debug-btn'),
  hudMuteBtn: document.getElementById('hud-mute-btn'),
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
  summaryStars: document.getElementById('summary-stars'),
  summaryStudentLabel: document.getElementById('summary-student-label'),
  summaryStageLabel: document.getElementById('summary-stage-label'),
  summaryNetWpm: document.getElementById('summary-net-wpm'),
  summaryGrossWpm: document.getElementById('summary-gross-wpm'),
  summaryAcc: document.getElementById('summary-acc'),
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
  lastPayload: null,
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
    return { ok: true, status: res.status };
  }
  return { ok: true, status: 'saved' };
}

async function flushPendingLogsOnStartup() {
  if (isDemoMode) return;
  const queue = readPendingLogs();
  if (queue.length === 0) {
    els.pinOfflineBanner.classList.add('hidden');
    return;
  }

  els.pinOfflineBanner.classList.remove('hidden');
  els.pinOfflineText.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>พบคะแนนค้างส่ง ${queue.length} รายการ กำลังส่งอัตโนมัติ...</span>`;
  els.pinOfflineRetry.classList.add('hidden');

  let flushed = 0;
  for (const payload of queue) {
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

  const remaining = readPendingLogs().length;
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

function renderRoster() {
  const session = state.session;
  const stageMeta = getStageMeta(session.stage_id);
  const modeLabel = MODE_LABELS[session.mode] || session.mode;
  const students = [...state.students].sort((a, b) => a.student_no - b.student_no);

  const completedTotal = students.filter((s) => s.has_completed).length;
  const mins = Math.floor(session.duration_sec / 60);
  const remSec = session.duration_sec % 60;
  const durText = remSec === 0 ? `${mins} นาที` : `${mins} นาที ${remSec} วินาที`;

  els.rosterSessionBadge.textContent = `ครั้งที่ ${session.week_no} • ${modeLabel}`;
  els.rosterDurationLabel.innerHTML = `${icon('clock', 'w-3.5 h-3.5 text-slate-500')}<span>${escapeHtml(durText)}</span>`;
  els.rosterProgressLabel.innerHTML = `${icon('checkCircle', 'w-3.5 h-3.5')}<span>ส่งแล้ว ${completedTotal} / ${students.length} คน</span>`;
  els.rosterStageTitle.textContent = stageMeta.title;

  const shift1Meta = getShiftGroupMeta(students, 1);
  const shift2Meta = getShiftGroupMeta(students, 2);

  const s1Done = shift1Meta.list.filter((s) => s.has_completed).length;
  const s2Done = shift2Meta.list.filter((s) => s.has_completed).length;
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

      if (student.has_completed) {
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

  // Sliding window (max 15 tiles) for long Thai essay tokens (>16 chars) so bar never wraps onto 2 lines
  const cursorIdx = hasError
    ? (firstMismatchIdx >= 0 ? firstMismatchIdx : Math.max(0, len - 1))
    : isReadyForSpace
      ? Math.max(0, len - 1)
      : leadingCorrect;

  let start = 0;
  let end = len;
  if (len > 16) {
    start = Math.max(0, Math.min(cursorIdx - 5, len - 15));
    end = Math.min(len, start + 15);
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

  state.typingStyle = typingStyle;
  state.isOrderedPassage = isOrderedPassage;
  state.orderedTokens = isOrderedPassage
    ? buildOrderedPassageTokens(session.stage_id, student)
    : [];
  state.guideMode = guideMode;
  state.keyboard.setGuideMode(guideMode);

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
  if (!state.timerStarted) return;
  const elapsedSec = Math.max(1, (performance.now() - state.startedAtMs) / 1000);
  const durationMin = Math.max(elapsedSec / 60, 1 / 60);
  const { correctChars, totalKeystrokes } = getLiveScoringCounts();
  const netWpm = (correctChars / 5) / durationMin;
  const acc = totalKeystrokes > 0 ? (correctChars / totalKeystrokes) * 100 : 100;

  els.hudWpm.textContent = String(Math.round(netWpm));
  els.hudAcc.textContent = `${Math.round(acc)}%`;
  els.hudCombo.innerHTML = `<span>${state.currentCombo}</span>${icon('flame', 'w-4 h-4 text-orange-500')}`;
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
    (state.session.mode !== 'PRACTICE' || getEffectiveGuideMode(state.session) === 'ON_ERROR')
  ) {
    els.guideModeBadge.classList.remove('hidden');
  }
}

function triggerLanguageWarning() {
  state.engLangWarnings += 1;
  soundEngine.playError();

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

    state.charIndex += 1;
    if (state.charIndex >= state.currentChars.length) {
      soundEngine.playWordComplete();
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

    // Prevent combo farming by deleting & re-typing already-correct characters
    if (removedIdx < prevCorrectPrefix) {
      state.currentCombo = Math.max(0, state.currentCombo - 1);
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
  els.returnRosterBtn.textContent = 'กำลังโหลดรายชื่อล่าสุด...';

  try {
    const data = await fetchSessionAndRoster(state.pin);
    state.session = data.session;
    state.students = data.students;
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

function finishGameplay(actualDurationSec) {
  if (!state.isPlaying) return;
  state.isPlaying = false;
  clearInterval(state.timerIntervalId);
  state.timerIntervalId = null;
  state.keyboard?.clearHighlights();
  state.keyboard?.clearDemoShift();
  soundEngine.playFinish();

  const payload = buildSubmissionPayload(actualDurationSec);
  const starsCount = computeStars(payload.p_net_wpm, payload.p_accuracy_pct);
  const stageMeta = getStageMeta(state.session.stage_id);
  const modeLabel = MODE_LABELS[state.session.mode] || state.session.mode;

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

  stopAutoLogoutCountdown();

  if (isDemoMode) {
    // Zero DB calls, zero localStorage writes, zero auto-logout countdown in Demo Mode
    state.lastPayload = null;
    els.summaryRetryBtn.classList.add('hidden');
    els.logoutCountdownWrap.classList.add('hidden');
    els.demoSummaryActions.classList.remove('hidden');
    setSaveStatusBanner('warning', 'info', 'โหมดสาธิต — ไม่มีการบันทึกคะแนนลงฐานข้อมูล');
    showScreen('summary');
    return;
  }

  state.lastPayload = payload;
  enqueuePendingLog(payload);
  els.logoutCountdownWrap.classList.remove('hidden');
  els.demoSummaryActions.classList.add('hidden');
  els.logoutCountdownSec.textContent = '15';
  els.logoutProgressBar.style.transition = 'none';
  els.logoutProgressBar.style.width = '100%';

  showScreen('summary');
  submitWithRetries(payload, 3);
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

function startDemoRound(stageId = state.demoStageId) {
  if (!isDemoMode) return;
  const option = DEMO_STAGE_OPTIONS.find((opt) => opt.id === stageId) || DEMO_STAGE_OPTIONS[5];
  state.demoStageId = option.id;
  if (els.demoStageSelect) {
    els.demoStageSelect.value = option.id;
  }

  state.pin = '';
  state.students = [DEMO_STUDENT];
  state.session = {
    session_id: 'DEMO-SESSION',
    session_date: '',
    week_no: 0,
    mode: option.mode,
    stage_id: option.id,
    duration_sec: 180,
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
      submitWithRetries(state.lastPayload, 3);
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
