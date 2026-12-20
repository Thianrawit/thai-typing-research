import {
  supabase,
  STAGES,
  MODE_LABELS,
  getStageMeta,
  formatNumber,
  escapeHtml,
  getShiftGroupMeta,
} from './config.js';
import { icon } from './icons.js';
import { initResearchInfoModal, openResearchInfoModal } from './research-info.js';

const els = {
  // Views
  authView: document.getElementById('admin-auth-view'),
  mainView: document.getElementById('admin-main-view'),

  // Auth & Nav
  loginForm: document.getElementById('admin-login-form'),
  emailInput: document.getElementById('admin-email'),
  passwordInput: document.getElementById('admin-password'),
  loginBtn: document.getElementById('admin-login-btn'),
  loginError: document.getElementById('admin-login-error'),
  userEmail: document.getElementById('admin-user-email'),
  btnResearchInfo: document.getElementById('btn-research-info'),
  logoutBtn: document.getElementById('admin-logout-btn'),

  // Tabs
  tabBtnSessions: document.getElementById('tab-btn-sessions'),
  tabBtnStudents: document.getElementById('tab-btn-students'),
  tabStudentsLabel: document.getElementById('tab-students-label'),
  tabSessions: document.getElementById('tab-sessions'),
  tabStudents: document.getElementById('tab-students'),

  // Create session form
  createForm: document.getElementById('create-session-form'),
  inputWeekNo: document.getElementById('input-week-no'),
  inputMode: document.getElementById('input-mode'),
  inputStageId: document.getElementById('input-stage-id'),
  bossConfigFields: document.getElementById('boss-config-fields'),
  inputMaxAttempts: document.getElementById('input-max-attempts'),
  inputBossScale: document.getElementById('input-boss-scale'),
  inputDurationSec: document.getElementById('input-duration-sec'),
  durationPresets: document.querySelectorAll('.duration-preset-btn'),
  inputPin: document.getElementById('input-pin'),
  btnRerollPin: document.getElementById('btn-reroll-pin'),
  inputSessionId: document.getElementById('input-session-id'),
  inputCloseOthers: document.getElementById('input-close-others'),
  btnCreateSession: document.getElementById('btn-create-session'),
  createFeedback: document.getElementById('create-session-feedback'),

  // Active hero
  activeHero: document.getElementById('active-session-hero'),
  noActiveSession: document.getElementById('no-active-session'),
  heroStageTitle: document.getElementById('hero-stage-title'),
  heroSessionMeta: document.getElementById('hero-session-meta'),
  heroSessionId: document.getElementById('hero-session-id'),
  heroPin: document.getElementById('hero-pin'),
  btnCopyPin: document.getElementById('btn-copy-pin'),
  btnEditActive: document.getElementById('btn-edit-active-session'),
  btnCloseActive: document.getElementById('btn-close-active-session'),
  btnDeleteActive: document.getElementById('btn-delete-active-session'),

  // Monitor
  monitorHeadingLabel: document.getElementById('monitor-heading-label'),
  monitorSessionLabel: document.getElementById('monitor-session-label'),
  monitorCountText: document.getElementById('monitor-count-text'),
  monitorProgressBar: document.getElementById('monitor-progress-bar'),
  monitorAutoRefresh: document.getElementById('monitor-auto-refresh'),
  btnRefreshMonitor: document.getElementById('btn-refresh-monitor'),
  btnResetSession: document.getElementById('btn-reset-session'),
  monitorResetFeedback: document.getElementById('monitor-reset-feedback'),
  monitorLastUpdated: document.getElementById('monitor-last-updated'),
  monitorShift1Title: document.getElementById('monitor-shift1-title'),
  monitorShift2Title: document.getElementById('monitor-shift2-title'),
  monitorShift1Grid: document.getElementById('monitor-shift1-grid'),
  monitorShift2Grid: document.getElementById('monitor-shift2-grid'),
  monitorShift1Count: document.getElementById('monitor-shift1-count'),
  monitorShift2Count: document.getElementById('monitor-shift2-count'),

  // Past sessions
  filterPastMode: document.getElementById('filter-past-mode'),
  pastSessionsTbody: document.getElementById('past-sessions-tbody'),

  // Delete log modal
  deleteModal: document.getElementById('delete-log-modal'),
  deleteDesc: document.getElementById('delete-log-desc'),
  btnConfirmDelete: document.getElementById('btn-confirm-delete-log'),
  btnCancelDelete: document.getElementById('btn-cancel-delete-log'),

  // Delete session modal
  deleteSessionModal: document.getElementById('delete-session-modal'),
  deleteSessionDesc: document.getElementById('delete-session-desc'),
  btnConfirmDeleteSession: document.getElementById('btn-confirm-delete-session'),
  btnCancelDeleteSession: document.getElementById('btn-cancel-delete-session'),

  // Delete student modal
  deleteStudentModal: document.getElementById('delete-student-modal'),
  deleteStudentDesc: document.getElementById('delete-student-desc'),
  inputDeleteStudentRebalance: document.getElementById('input-delete-student-rebalance'),
  btnConfirmDeleteStudent: document.getElementById('btn-confirm-delete-student'),
  btnCancelDeleteStudent: document.getElementById('btn-cancel-delete-student'),

  // Edit session modal
  editSessionModal: document.getElementById('edit-session-modal'),
  editSessionForm: document.getElementById('edit-session-form'),
  editSessionIdBadge: document.getElementById('edit-session-id-badge'),
  editSessionLogNotice: document.getElementById('edit-session-log-notice'),
  editWeekNo: document.getElementById('edit-week-no'),
  editSessionDate: document.getElementById('edit-session-date'),
  editMode: document.getElementById('edit-mode'),
  editStageId: document.getElementById('edit-stage-id'),
  editDurationSec: document.getElementById('edit-duration-sec'),
  editSessionPin: document.getElementById('edit-session-pin'),
  btnEditRerollPin: document.getElementById('btn-edit-reroll-pin'),
  editSessionError: document.getElementById('edit-session-error'),
  btnCloseEditSessionX: document.getElementById('btn-close-edit-session-x'),
  btnCancelEditSession: document.getElementById('btn-cancel-edit-session'),
  btnSubmitEditSession: document.getElementById('btn-submit-edit-session'),

  // Reset single session modal
  resetSessionModal: document.getElementById('reset-session-modal'),
  resetSessionPin: document.getElementById('reset-session-pin'),
  resetSessionId: document.getElementById('reset-session-id'),
  resetSessionWeek: document.getElementById('reset-session-week'),
  resetSessionDate: document.getElementById('reset-session-date'),
  resetSessionMode: document.getElementById('reset-session-mode'),
  resetSessionStage: document.getElementById('reset-session-stage'),
  resetSessionDuration: document.getElementById('reset-session-duration'),
  resetSessionStatus: document.getElementById('reset-session-status'),
  resetSessionLogCount: document.getElementById('reset-session-log-count'),
  inputConfirmResetSession: document.getElementById('input-confirm-reset-session'),
  resetSessionCheckboxLabel: document.getElementById('reset-session-checkbox-label'),
  resetSessionError: document.getElementById('reset-session-error'),
  btnCloseResetSessionX: document.getElementById('btn-close-reset-session-x'),
  btnCancelResetSession: document.getElementById('btn-cancel-reset-session'),
  btnConfirmResetSession: document.getElementById('btn-confirm-reset-session'),

  // Students manager
  addStudentForm: document.getElementById('add-student-form'),
  inputNewStudentName: document.getElementById('input-new-student-name'),
  inputNewStudentShift: document.getElementById('input-new-student-shift'),
  inputNewStudentIep: document.getElementById('input-new-student-iep'),
  btnAddStudent: document.getElementById('btn-add-student'),
  studentsHeadingTitle: document.getElementById('students-heading-title'),
  btnSaveAllStudents: document.getElementById('btn-save-all-students'),
  reorderBar: document.getElementById('reorder-bar'),
  reorderStatusText: document.getElementById('reorder-status-text'),
  inputReorderRebalance: document.getElementById('input-reorder-rebalance'),
  btnSaveOrder: document.getElementById('btn-save-order'),
  studentsSaveFeedback: document.getElementById('students-save-feedback'),
  studentsTbody: document.getElementById('students-tbody'),
  bulkPasteDesc: document.getElementById('bulk-paste-desc'),
  bulkTextarea: document.getElementById('bulk-paste-textarea'),
  btnBulkPreview: document.getElementById('btn-bulk-preview'),
  btnBulkApply: document.getElementById('btn-bulk-apply'),
  bulkStatus: document.getElementById('bulk-paste-status'),
};

const state = {
  user: null,
  students: [],
  orderDirty: false,
  sessions: [],
  activeSession: null,
  monitoredSessionId: null,
  monitoredLogs: [],
  monitoredBossLogs: [],
  lastSelectedMode: 'PRACTICE',
  pollTimer: null,
  pendingDeleteLog: null,
  pendingDeleteSession: null,
  pendingDeleteStudent: null,
  pendingResetSession: null,
  resettingSession: false,
  editingSession: null,
  editingSessionLogCount: 0,
};

// ============================================================================
// Helpers
// ============================================================================
function getLocalDateISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateRandomPin() {
  const activePins = new Set(state.sessions.filter((s) => s.is_active).map((s) => s.session_pin));
  for (let i = 0; i < 30; i += 1) {
    const candidate = String(Math.floor(1000 + Math.random() * 9000));
    if (!activePins.has(candidate)) return candidate;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function generateSessionId() {
  const week = String(Number(els.inputWeekNo.value || 0)).padStart(2, '0');
  const mode = els.inputMode.value || 'PRACTICE';
  const stage = els.inputStageId.value || 'STAGE_1';
  const dateCompact = getLocalDateISO().replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `W${week}_${mode}_${stage}_${dateCompact}_${rand}`;
}

function showBanner(el, variant, message) {
  const styles = {
    success: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    error: 'bg-rose-50 text-rose-700 border border-rose-200',
    info: 'bg-blue-50 text-blue-700 border border-blue-200',
  };
  const iconName = variant === 'success' ? 'checkCircle' : variant === 'error' ? 'alertTriangle' : 'check';
  el.className = `inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl ${styles[variant] || styles.info}`;
  el.innerHTML = `${icon(iconName, 'w-4 h-4')}<span>${escapeHtml(message)}</span>`;
  el.classList.remove('hidden');
}

function formatDurationLabel(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s === 0 ? `${m} นาที` : `${m} นาที ${s} วิ`;
}

function formatThaiDateLabel(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '-';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const localDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  try {
    return new Intl.DateTimeFormat('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(localDate);
  } catch {
    return isoDate;
  }
}

function formatModeWithCode(mode) {
  const thai = MODE_LABELS[mode];
  return thai ? `${thai} (${mode})` : String(mode || '-');
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(ta);
  return ok;
}

async function handleCopyButtonFeedback(button, textToCopy, idleHtml) {
  if (!textToCopy) return;
  try {
    await copyTextToClipboard(textToCopy);
    button.innerHTML = `${icon('check', 'w-4 h-4 text-emerald-600')}<span>คัดลอกแล้ว</span>`;
    clearTimeout(button._copyTimer);
    button._copyTimer = setTimeout(() => {
      button.innerHTML = idleHtml;
    }, 1800);
  } catch {
    // Clipboard unavailable
  }
}

// ============================================================================
// Form Initialization
// ============================================================================
function populateStageDropdown() {
  const optionsHtml = STAGES.map(
    (s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</option>`
  ).join('');
  els.inputStageId.innerHTML = optionsHtml;
  els.inputStageId.value = 'STAGE_1';
  if (els.editStageId) {
    els.editStageId.innerHTML = optionsHtml;
  }
}

function refreshGeneratedFields() {
  els.inputSessionId.value = generateSessionId();
}

function syncDurationPresetHighlight(sec) {
  els.durationPresets.forEach((btn) => {
    const isMatch = Number(btn.dataset.sec) === Number(sec);
    btn.className = isMatch
      ? 'duration-preset-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-600 text-white transition'
      : 'duration-preset-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 hover:bg-blue-100 hover:text-blue-700 text-slate-700 transition';
  });
}

// ============================================================================
// Data Loading
// ============================================================================
function updateDynamicRosterLabels() {
  const n = state.students.length;
  els.tabStudentsLabel.textContent = `จัดการรายชื่อนักเรียน (${n} คน)`;
  els.monitorHeadingLabel.textContent = `ติดตามการส่งคะแนนแบบสด (${n} คน)`;
  els.studentsHeadingTitle.textContent = `รายชื่อนักเรียนชั้น ป.6 (${n} คน)`;
  els.bulkPasteDesc.textContent =
    n > 0
      ? `คัดลอกรายชื่อนักเรียนสูงสุด ${n} บรรทัดจาก Excel หรือ Word มาวางด้านล่าง ระบบจะเรียงใส่เลขที่ 1–${n} ให้อัตโนมัติ (รองรับทั้งแบบมีเลขที่นำหน้าและเฉพาะชื่อ)`
      : 'ยังไม่มีรายชื่อนักเรียนในระบบ กรุณาเพิ่มนักเรียนด้านบนก่อนใช้งานการวางรายชื่อแบบกลุ่ม';
  els.btnBulkApply.textContent = n > 0 ? `อัปเดตทันที (${n} คน)` : 'อัปเดตทันที';
}

async function loadStudents() {
  const { data, error } = await supabase
    .from('students')
    .select('student_id, student_no, full_name, default_shift, is_iep_excluded')
    .order('student_no', { ascending: true });

  if (error) {
    showBanner(els.studentsSaveFeedback, 'error', `โหลดรายชื่อนักเรียนไม่สำเร็จ: ${error.message}`);
    return;
  }

  state.students = data || [];
  state.orderDirty = false;
  updateDynamicRosterLabels();
  renderStudentsTable();
  updateReorderBarUI();
}

async function loadSessions() {
  const { data, error } = await supabase
    .from('sessions')
    .select('session_id, session_date, week_no, mode, stage_id, session_pin, duration_sec, is_active, max_attempts, boss_difficulty_scale')
    .order('session_date', { ascending: false })
    .order('week_no', { ascending: false })
    .order('session_id', { ascending: false });

  if (error) {
    showBanner(els.createFeedback, 'error', `โหลดรายการรอบการเล่นไม่สำเร็จ: ${error.message}`);
    return;
  }

  state.sessions = data || [];
  state.activeSession = state.sessions.find((s) => s.is_active) || null;

  if (!state.monitoredSessionId || !state.sessions.some((s) => s.session_id === state.monitoredSessionId)) {
    state.monitoredSessionId = state.activeSession?.session_id || state.sessions[0]?.session_id || null;
  }

  renderActiveHero();
  renderPastSessionsTable();
  await loadMonitorLogs();
}

async function loadMonitorLogs() {
  if (!state.monitoredSessionId) {
    state.monitoredLogs = [];
    state.monitoredBossLogs = [];
    renderLiveMonitor();
    return;
  }

  const session = state.sessions.find((s) => s.session_id === state.monitoredSessionId);
  if (session?.mode === 'BOSS_BATTLE') {
    const { data, error } = await supabase
      .from('boss_logs')
      .select('log_id, created_at, session_id, student_id, student_no, shift_no, attempt_no, duration_actual_sec, target_hp, damage_dealt, bosses_defeated, is_cleared, net_wpm, accuracy_pct, max_combo, device_tag')
      .eq('session_id', state.monitoredSessionId)
      .order('attempt_no', { ascending: true });

    if (error) return;
    state.monitoredLogs = [];
    state.monitoredBossLogs = data || [];
    els.monitorLastUpdated.textContent = `อัปเดตล่าสุด ${new Date().toLocaleTimeString('th-TH')}`;
    renderLiveMonitor();
    return;
  }

  const { data, error } = await supabase
    .from('typing_logs')
    .select('log_id, created_at, session_id, student_id, student_no, shift_no, net_wpm, accuracy_pct, words_completed, device_tag')
    .eq('session_id', state.monitoredSessionId);

  if (error) return;
  state.monitoredBossLogs = [];
  state.monitoredLogs = data || [];
  els.monitorLastUpdated.textContent = `อัปเดตล่าสุด ${new Date().toLocaleTimeString('th-TH')}`;
  renderLiveMonitor();
}

// ============================================================================
// Rendering: Active Hero, Live Monitor & Past Sessions
// ============================================================================
function renderActiveHero() {
  const active = state.activeSession;
  if (!active) {
    els.activeHero.classList.add('hidden');
    els.noActiveSession.classList.remove('hidden');
    return;
  }

  const stageMeta = getStageMeta(active.stage_id);
  const modeLabel = MODE_LABELS[active.mode] || active.mode;
  const bossMetaExtra =
    active.mode === 'BOSS_BATTLE'
      ? `<span>•</span><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-100 font-bold text-xs">${icon('bossHead', 'w-3.5 h-3.5')}<span>สูงสุด ${escapeHtml(active.max_attempts || 2)} รอบ • ระดับ ${formatNumber(active.boss_difficulty_scale || 1, 2)}x</span></span>`
      : '';

  els.noActiveSession.classList.add('hidden');
  els.activeHero.classList.remove('hidden');
  els.heroStageTitle.textContent = stageMeta.title;
  els.heroSessionMeta.innerHTML = `
    <span>ครั้งที่ ${escapeHtml(active.week_no)}</span>
    <span>•</span>
    <span>${escapeHtml(modeLabel)}</span>
    <span>•</span>
    <span class="inline-flex items-center gap-1">${icon('clock', 'w-3.5 h-3.5')}<span>${escapeHtml(formatDurationLabel(active.duration_sec))}</span></span>
    <span>•</span>
    <span>วันที่ ${escapeHtml(active.session_date)}</span>
    ${bossMetaExtra}
  `;
  els.heroSessionId.textContent = `Session ID: ${active.session_id}`;
  els.heroPin.textContent = active.session_pin;
}

function renderLiveMonitor() {
  const totalStudents = state.students.length;
  const shift1Meta = getShiftGroupMeta(state.students, 1);
  const shift2Meta = getShiftGroupMeta(state.students, 2);

  els.monitorShift1Title.textContent = shift1Meta.title;
  els.monitorShift2Title.textContent = shift2Meta.title;

  const session = state.sessions.find((s) => s.session_id === state.monitoredSessionId);
  if (els.btnResetSession) {
    els.btnResetSession.disabled = !session;
    els.btnResetSession.title = session
      ? `รีเซ็ตข้อมูลเฉพาะห้องรหัส ${session.session_pin}`
      : 'ยังไม่มีรอบการเล่นให้รีเซ็ต';
  }
  if (!session) {
    els.monitorSessionLabel.textContent = 'ยังไม่ได้เลือกรอบการเล่น';
    els.monitorCountText.textContent = `ส่งแล้ว 0 / ${totalStudents} คน`;
    els.monitorProgressBar.style.width = '0%';
    els.monitorShift1Count.textContent = `0/${shift1Meta.count}`;
    els.monitorShift2Count.textContent = `0/${shift2Meta.count}`;
    els.monitorShift1Grid.innerHTML = '';
    els.monitorShift2Grid.innerHTML = '';
    return;
  }

  const stageMeta = getStageMeta(session.stage_id);
  const modeLabel = MODE_LABELS[session.mode] || session.mode;
  const statusBadge = session.is_active
    ? `<span class="inline-flex items-center gap-1 text-emerald-700 font-bold"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>กำลังเปิด</span>`
    : `<span class="inline-flex items-center gap-1 text-slate-500 font-bold"><span class="w-2 h-2 rounded-full bg-slate-400"></span>ปิดแล้ว</span>`;
  els.monitorSessionLabel.innerHTML = `${statusBadge} <span>• ครั้งที่ ${escapeHtml(session.week_no)} (${escapeHtml(modeLabel)}) • ${escapeHtml(stageMeta.shortTitle)} • PIN: ${escapeHtml(session.session_pin)}</span>`;

  if (session.mode === 'BOSS_BATTLE') {
    const maxAttempts = Number(session.max_attempts) || 2;
    const bossByStudent = new Map();
    for (const log of state.monitoredBossLogs) {
      if (!bossByStudent.has(log.student_id)) bossByStudent.set(log.student_id, []);
      bossByStudent.get(log.student_id).push(log);
    }
    for (const arr of bossByStudent.values()) {
      arr.sort((a, b) => Number(a.attempt_no || 0) - Number(b.attempt_no || 0));
    }

    const totalAttemptsPlayed = state.monitoredBossLogs.length;
    const totalBossesDefeated = state.monitoredBossLogs.reduce((acc, l) => acc + Number(l.bosses_defeated || 0), 0);
    const studentsPlayedCount = state.students.filter((st) => (bossByStudent.get(st.student_id)?.length || 0) > 0).length;
    const expectedTotalAttempts = totalStudents * maxAttempts;
    const pct = expectedTotalAttempts > 0 ? Math.min(100, Math.round((totalAttemptsPlayed / expectedTotalAttempts) * 100)) : 0;

    els.monitorCountText.textContent = `เล่นแล้ว ${studentsPlayedCount}/${totalStudents} คน (${totalAttemptsPlayed} รอบ) • ตีแตก ${totalBossesDefeated} ตัว`;
    els.monitorProgressBar.style.width = `${pct}%`;

    const s1Played = shift1Meta.list.filter((s) => (bossByStudent.get(s.student_id)?.length || 0) > 0).length;
    const s2Played = shift2Meta.list.filter((s) => (bossByStudent.get(s.student_id)?.length || 0) > 0).length;
    els.monitorShift1Count.textContent = `${s1Played}/${shift1Meta.count}`;
    els.monitorShift2Count.textContent = `${s2Played}/${shift2Meta.count}`;

    const renderBossCards = (container, list) => {
      container.innerHTML = '';
      if (list.length === 0) {
        container.innerHTML = '<div class="col-span-full text-center py-4 text-xs text-slate-400">ไม่มีนักเรียนในผลัดนี้</div>';
        return;
      }
      for (const student of list) {
        const attempts = bossByStudent.get(student.student_id) || [];
        const attemptsCount = attempts.length;
        const isComplete = attemptsCount >= maxAttempts;
        const studentDefeated = attempts.reduce((acc, a) => acc + Number(a.bosses_defeated || 0), 0);
        const latestAttempt = attemptsCount > 0 ? attempts[attemptsCount - 1] : null;

        const iconsStrip = attempts
          .map((a) => {
            const tip = a.is_cleared
              ? `รอบที่ ${a.attempt_no}: ผ่าน (ตีแตก ${a.bosses_defeated} ตัว | ${a.damage_dealt}/${a.target_hp} ตัวอักษร | ${formatNumber(a.net_wpm, 2)} WPM)`
              : `รอบที่ ${a.attempt_no}: ไม่ผ่าน (${a.damage_dealt}/${a.target_hp} ตัวอักษร | ${formatNumber(a.net_wpm, 2)} WPM)`;
            return a.is_cleared
              ? `<span title="${escapeHtml(tip)}" class="inline-flex items-center text-emerald-600">${icon('flagVictory', 'w-4 h-4')}</span>`
              : `<span title="${escapeHtml(tip)}" class="inline-flex items-center text-rose-500">${icon('bossHead', 'w-4 h-4')}</span>`;
          })
          .join('');

        const card = document.createElement('div');
        if (attemptsCount > 0) {
          card.className = isComplete
            ? 'p-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 flex flex-col justify-between gap-2'
            : 'p-3 rounded-2xl border border-amber-200 bg-amber-50/70 flex flex-col justify-between gap-2';

          const progressBadgeCls = isComplete
            ? 'bg-emerald-600 text-white'
            : 'bg-amber-500 text-white';

          card.innerHTML = `
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-start gap-2 min-w-0">
                <span class="w-7 h-7 rounded-lg ${isComplete ? 'bg-emerald-600' : 'bg-amber-500'} text-white font-extrabold text-xs flex items-center justify-center shrink-0">${escapeHtml(student.student_no)}</span>
                <div class="min-w-0">
                  <div class="font-bold text-slate-900 text-sm whitespace-normal break-words leading-snug">
                    <span>${escapeHtml(student.full_name)}</span>
                    <span class="inline-flex items-center gap-1 ml-1.5 align-middle">${iconsStrip}</span>
                  </div>
                  <div class="text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1.5 mt-0.5">
                    <span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${progressBadgeCls}">${attemptsCount}/${maxAttempts}${isComplete ? ' ครบแล้ว' : ''}</span>
                    <span>${escapeHtml(latestAttempt?.device_tag || '-')}</span>
                  </div>
                </div>
              </div>
              <button type="button" data-delete-boss-log="${escapeHtml(latestAttempt.log_id)}" class="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 px-2 py-0.5 rounded-lg transition" title="ลบรอบล่าสุดเพื่อให้เล่นใหม่">
                ${icon('trash2', 'w-3 h-3')}
                <span>ลบรอบ ${escapeHtml(latestAttempt.attempt_no)}</span>
              </button>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white text-indigo-700 border border-indigo-100">${icon('swords', 'w-3 h-3')}<span>ตีแตก ${studentDefeated} ตัว</span></span>
              <span class="px-2 py-0.5 rounded-md bg-white text-blue-700 border border-blue-100">ล่าสุด ${formatNumber(latestAttempt.net_wpm, 1)} WPM</span>
              <span class="px-2 py-0.5 rounded-md bg-white text-emerald-700 border border-emerald-100">Acc ${formatNumber(latestAttempt.accuracy_pct, 1)}%</span>
            </div>
          `;
          card.querySelector('[data-delete-boss-log]').addEventListener('click', () => {
            openDeleteLogModal(student, latestAttempt, true);
          });
        } else {
          card.className = 'p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2';
          card.innerHTML = `
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-7 h-7 rounded-lg bg-slate-200 text-slate-600 font-bold text-xs flex items-center justify-center shrink-0">${escapeHtml(student.student_no)}</span>
              <span class="font-semibold text-slate-600 text-sm whitespace-normal break-words leading-snug">${escapeHtml(student.full_name)}</span>
            </div>
            <span class="shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">0/${maxAttempts}</span>
          `;
        }
        container.appendChild(card);
      }
    };

    renderBossCards(els.monitorShift1Grid, shift1Meta.list);
    renderBossCards(els.monitorShift2Grid, shift2Meta.list);
    return;
  }

  const logByStudent = new Map(state.monitoredLogs.map((l) => [l.student_id, l]));
  const submittedCount = state.students.filter((st) => logByStudent.has(st.student_id)).length;
  const pct = totalStudents > 0 ? Math.round((submittedCount / totalStudents) * 100) : 0;

  els.monitorCountText.textContent = `ส่งแล้ว ${submittedCount} / ${totalStudents} คน`;
  els.monitorProgressBar.style.width = `${pct}%`;

  const s1Done = shift1Meta.list.filter((s) => logByStudent.has(s.student_id)).length;
  const s2Done = shift2Meta.list.filter((s) => logByStudent.has(s.student_id)).length;
  els.monitorShift1Count.textContent = `${s1Done}/${shift1Meta.count}`;
  els.monitorShift2Count.textContent = `${s2Done}/${shift2Meta.count}`;

  const renderCards = (container, list) => {
    container.innerHTML = '';
    if (list.length === 0) {
      container.innerHTML = '<div class="col-span-full text-center py-4 text-xs text-slate-400">ไม่มีนักเรียนในผลัดนี้</div>';
      return;
    }
    for (const student of list) {
      const log = logByStudent.get(student.student_id);
      const card = document.createElement('div');

      if (log) {
        card.className = 'p-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 flex flex-col justify-between gap-2';
        card.innerHTML = `
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="w-7 h-7 rounded-lg bg-emerald-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">${escapeHtml(student.student_no)}</span>
              <div class="min-w-0">
                <div class="font-bold text-slate-900 text-sm whitespace-normal break-words leading-snug">${escapeHtml(student.full_name)}</div>
                <div class="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">${icon('check', 'w-3 h-3')}<span>ส่งแล้ว • ${escapeHtml(log.device_tag || '-')}</span></div>
              </div>
            </div>
            <button type="button" data-delete-log="${escapeHtml(log.log_id)}" class="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 px-2 py-0.5 rounded-lg transition">
              ${icon('trash2', 'w-3 h-3')}
              <span>ลบเพื่อสอบใหม่</span>
            </button>
          </div>
          <div class="flex items-center gap-2 text-xs font-bold">
            <span class="px-2 py-0.5 rounded-md bg-white text-blue-700 border border-blue-100">${formatNumber(log.net_wpm, 1)} WPM</span>
            <span class="px-2 py-0.5 rounded-md bg-white text-emerald-700 border border-emerald-100">Acc ${formatNumber(log.accuracy_pct, 1)}%</span>
          </div>
        `;
        card.querySelector('[data-delete-log]').addEventListener('click', () => {
          openDeleteLogModal(student, log);
        });
      } else {
        card.className = 'p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2';
        card.innerHTML = `
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-7 h-7 rounded-lg bg-slate-200 text-slate-600 font-bold text-xs flex items-center justify-center shrink-0">${escapeHtml(student.student_no)}</span>
            <span class="font-semibold text-slate-600 text-sm whitespace-normal break-words leading-snug">${escapeHtml(student.full_name)}</span>
          </div>
          <span class="shrink-0 text-[11px] font-semibold text-slate-400">รอส่งคะแนน</span>
        `;
      }

      container.appendChild(card);
    }
  };

  renderCards(els.monitorShift1Grid, shift1Meta.list);
  renderCards(els.monitorShift2Grid, shift2Meta.list);
}

function renderPastSessionsTable() {
  const modeFilter = els.filterPastMode.value;
  const rows = state.sessions.filter((s) => modeFilter === 'ALL' || s.mode === modeFilter);

  if (rows.length === 0) {
    els.pastSessionsTbody.innerHTML = `
      <tr><td colspan="8" class="py-8 text-center text-slate-400 text-sm">ยังไม่มีประวัติรอบการเล่น</td></tr>
    `;
    return;
  }

  els.pastSessionsTbody.innerHTML = '';
  for (const s of rows) {
    const meta = getStageMeta(s.stage_id);
    const isMonitored = s.session_id === state.monitoredSessionId;
    const modeColor =
      s.mode === 'PRETEST'
        ? 'bg-purple-100 text-purple-700'
        : s.mode === 'POSTTEST'
          ? 'bg-rose-100 text-rose-700'
          : s.mode === 'BOSS_BATTLE'
            ? 'bg-amber-100 text-amber-800'
            : 'bg-sky-100 text-sky-700';

    const copyBtnIdleHtml = `${icon('copy', 'w-3.5 h-3.5')}<span>คัดลอกรหัส</span>`;

    const tr = document.createElement('tr');
    tr.className = isMonitored ? 'bg-blue-50/60' : 'hover:bg-slate-50';
    tr.innerHTML = `
      <td class="py-2.5 px-3 font-bold text-slate-800 whitespace-nowrap">ครั้งที่ ${escapeHtml(s.week_no)}</td>
      <td class="py-2.5 px-3 text-slate-600 text-xs whitespace-nowrap">${escapeHtml(s.session_date)}</td>
      <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${modeColor}">${escapeHtml(s.mode)}</span></td>
      <td class="py-2.5 px-3 font-medium text-slate-700">${escapeHtml(meta.shortTitle)}</td>
      <td class="py-2.5 px-3 whitespace-nowrap">
        <div class="inline-flex items-center gap-1.5">
          <span class="font-mono font-extrabold text-slate-900">${escapeHtml(s.session_pin)}</span>
          <button type="button" data-copy-pin="${escapeHtml(s.session_pin)}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-700 text-[11px] font-bold transition">
            ${copyBtnIdleHtml}
          </button>
        </div>
      </td>
      <td class="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">${formatDurationLabel(s.duration_sec)}</td>
      <td class="py-2.5 px-3 whitespace-nowrap">
        ${
          s.is_active
            ? '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700"><span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>เปิดอยู่</span>'
            : '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500"><span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span>ปิดแล้ว</span>'
        }
      </td>
      <td class="py-2.5 px-3 text-right whitespace-nowrap">
        <div class="inline-flex items-center gap-1.5">
          <button type="button" data-view-session="${escapeHtml(s.session_id)}" class="px-2.5 py-1 rounded-lg text-xs font-bold ${isMonitored ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-blue-100 hover:text-blue-700'} transition">
            ${isMonitored ? 'กำลังดู' : 'ดูผลรอบนี้'}
          </button>
          <button type="button" data-edit-session="${escapeHtml(s.session_id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white border border-blue-200 transition">
            ${icon('pencil', 'w-3.5 h-3.5')}
            <span>แก้ไขรอบ</span>
          </button>
          <button type="button" data-reset-session="${escapeHtml(s.session_id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-rose-700 hover:bg-rose-600 hover:text-white border border-rose-200 transition">
            ${icon('rotateCcw', 'w-3.5 h-3.5')}
            <span>รีเซ็ตข้อมูล</span>
          </button>
          <button type="button" data-toggle-session="${escapeHtml(s.session_id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${s.is_active ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' : 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'} transition">
            ${s.is_active ? icon('lock', 'w-3.5 h-3.5') : icon('unlock', 'w-3.5 h-3.5')}
            <span>${s.is_active ? 'ปิดรอบ' : 'เปิดอีกครั้ง'}</span>
          </button>
          <button type="button" data-delete-session="${escapeHtml(s.session_id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white border border-rose-200 transition">
            ${icon('trash2', 'w-3.5 h-3.5')}
            <span>ลบรหัสรอบ</span>
          </button>
        </div>
      </td>
    `;

    const copyBtn = tr.querySelector('[data-copy-pin]');
    copyBtn.addEventListener('click', () => {
      handleCopyButtonFeedback(copyBtn, s.session_pin, copyBtnIdleHtml);
    });

    tr.querySelector('[data-view-session]').addEventListener('click', async () => {
      els.monitorResetFeedback?.classList.add('hidden');
      state.monitoredSessionId = s.session_id;
      renderPastSessionsTable();
      await loadMonitorLogs();
    });

    tr.querySelector('[data-edit-session]').addEventListener('click', () => {
      openEditSessionModal(s);
    });

    tr.querySelector('[data-reset-session]').addEventListener('click', () => {
      openResetSessionModal(s);
    });

    tr.querySelector('[data-toggle-session]').addEventListener('click', async () => {
      await toggleSessionActive(s);
    });

    tr.querySelector('[data-delete-session]').addEventListener('click', () => {
      openDeleteSessionModal(s);
    });

    els.pastSessionsTbody.appendChild(tr);
  }
}

// ============================================================================
// Actions: Create / Toggle / Delete Session & Delete Log
// ============================================================================
async function handleCreateSession(e) {
  e.preventDefault();
  const weekNo = Number(els.inputWeekNo.value);
  const mode = els.inputMode.value;
  const stageId = els.inputStageId.value;
  const durationSec = Number(els.inputDurationSec.value);
  const pin = els.inputPin.value.trim();
  const sessionId = generateSessionId();

  if (!/^\d{4}$/.test(pin)) {
    showBanner(els.createFeedback, 'error', 'รหัส PIN ต้องเป็นตัวเลข 4 หลัก');
    return;
  }
  if (durationSec < 30 || durationSec > 1800) {
    showBanner(els.createFeedback, 'error', 'ระยะเวลาต้องอยู่ระหว่าง 30 ถึง 1800 วินาที');
    return;
  }

  els.btnCreateSession.disabled = true;
  els.btnCreateSession.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังเปิดรอบการเล่น...</span>`;

  try {
    if (els.inputCloseOthers.checked) {
      await supabase.from('sessions').update({ is_active: false }).eq('is_active', true);
    }

    const isBossMode = mode === 'BOSS_BATTLE';
    const maxAttempts = isBossMode ? Math.max(1, Math.min(3, Number(els.inputMaxAttempts?.value || 2))) : 1;
    const bossDifficultyScale = isBossMode ? (Number(els.inputBossScale?.value) || 1.0) : 1.0;

    const { error } = await supabase.from('sessions').insert({
      session_id: sessionId,
      session_date: getLocalDateISO(),
      week_no: weekNo,
      mode,
      stage_id: stageId,
      session_pin: pin,
      duration_sec: durationSec,
      is_active: true,
      max_attempts: maxAttempts,
      boss_difficulty_scale: bossDifficultyScale,
    });

    if (error) throw error;

    state.monitoredSessionId = sessionId;
    els.monitorResetFeedback?.classList.add('hidden');
    showBanner(els.createFeedback, 'success', `เปิดรอบสำเร็จ! PIN: ${pin}`);
    els.inputPin.value = generateRandomPin();
    refreshGeneratedFields();
    await loadSessions();
  } catch (err) {
    showBanner(els.createFeedback, 'error', `เปิดรอบไม่สำเร็จ: ${err.message}`);
  } finally {
    els.btnCreateSession.disabled = false;
    els.btnCreateSession.innerHTML = `${icon('play', 'w-4 h-4')}<span>เปิดรอบการเล่นทันที</span>`;
  }
}

async function toggleSessionActive(session) {
  const nextActive = !session.is_active;
  const { error } = await supabase
    .from('sessions')
    .update({ is_active: nextActive })
    .eq('session_id', session.session_id);

  if (error) {
    showBanner(els.createFeedback, 'error', `อัปเดตสถานะไม่สำเร็จ: ${error.message}`);
    return;
  }

  if (nextActive) {
    state.monitoredSessionId = session.session_id;
  }
  await loadSessions();
}

function openDeleteLogModal(student, log, isBoss = false) {
  state.pendingDeleteLog = { student, log, isBoss };
  els.deleteDesc.innerHTML = isBoss
    ? `
      ต้องการลบผลตีบอสรอบที่ <strong>${escapeHtml(log.attempt_no)}</strong> ของ <strong>เลขที่ ${escapeHtml(student.student_no)} — ${escapeHtml(student.full_name)}</strong>
      (ตีแตก ${escapeHtml(log.bosses_defeated || 0)} ตัว, ${formatNumber(log.net_wpm, 2)} WPM) ใช่หรือไม่?<br/>
      <span class="text-xs text-slate-500 mt-1 inline-block">หลังจากลบแล้ว นักเรียนจะสามารถเล่นรอบตีบอสใหม่ได้ทันที</span>
    `
    : `
      ต้องการลบคะแนนของ <strong>เลขที่ ${escapeHtml(student.student_no)} — ${escapeHtml(student.full_name)}</strong>
      (${formatNumber(log.net_wpm, 2)} WPM, ความแม่นยำ ${formatNumber(log.accuracy_pct, 2)}%) ใช่หรือไม่?<br/>
      <span class="text-xs text-slate-500 mt-1 inline-block">หลังจากลบแล้ว นักเรียนจะสามารถเลือกชื่อตนเองเพื่อสอบใหม่ในรอบนี้ได้ทันที</span>
    `;
  els.deleteModal.classList.remove('hidden');
}

async function confirmDeleteLog() {
  if (!state.pendingDeleteLog) return;
  const { log, isBoss } = state.pendingDeleteLog;
  els.btnConfirmDelete.disabled = true;
  els.btnConfirmDelete.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังลบ...</span>`;

  try {
    const tableName = isBoss ? 'boss_logs' : 'typing_logs';
    const { error } = await supabase.from(tableName).delete().eq('log_id', log.log_id);
    if (error) throw error;
    els.deleteModal.classList.add('hidden');
    state.pendingDeleteLog = null;
    await loadMonitorLogs();
  } catch (err) {
    alert(`ลบคะแนนไม่สำเร็จ: ${err.message}`);
  } finally {
    els.btnConfirmDelete.disabled = false;
    els.btnConfirmDelete.innerHTML = `${icon('trash2', 'w-4 h-4')}<span>ลบคะแนนนี้</span>`;
  }
}

function openDeleteSessionModal(session) {
  state.pendingDeleteSession = session;
  const meta = getStageMeta(session.stage_id);
  const modeLabel = MODE_LABELS[session.mode] || session.mode;
  els.deleteSessionDesc.innerHTML = `
    <p>คุณกำลังจะลบรอบการเล่นต่อไปนี้ออกจากฐานข้อมูล:</p>
    <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
      <div><strong>รหัสรอบ (Session ID):</strong> <span class="font-mono text-slate-800">${escapeHtml(session.session_id)}</span></div>
      <div><strong>รหัส PIN:</strong> <span class="font-mono font-extrabold text-rose-700 text-sm">${escapeHtml(session.session_pin)}</span></div>
      <div><strong>รายละเอียด:</strong> ครั้งที่ ${escapeHtml(session.week_no)} • ${escapeHtml(modeLabel)} • ${escapeHtml(meta.shortTitle)}</div>
    </div>
  `;
  els.deleteSessionModal.classList.remove('hidden');
}

async function confirmDeleteSession() {
  if (!state.pendingDeleteSession) return;
  const target = state.pendingDeleteSession;
  els.btnConfirmDeleteSession.disabled = true;
  els.btnConfirmDeleteSession.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังลบรหัสรอบ...</span>`;

  try {
    const { error } = await supabase
      .from('sessions')
      .delete()
      .eq('session_id', target.session_id);

    if (error) throw error;

    if (state.monitoredSessionId === target.session_id) {
      state.monitoredSessionId = null;
    }
    els.deleteSessionModal.classList.add('hidden');
    state.pendingDeleteSession = null;
    showBanner(els.createFeedback, 'success', `ลบรหัสรอบ ${target.session_id} (PIN ${target.session_pin}) เรียบร้อยแล้ว`);
    await loadSessions();
  } catch (err) {
    alert(`ลบรหัสรอบไม่สำเร็จ: ${err.message}`);
  } finally {
    els.btnConfirmDeleteSession.disabled = false;
    els.btnConfirmDeleteSession.innerHTML = `${icon('trash2', 'w-4 h-4')}<span>ยืนยันลบรหัสรอบถาวร</span>`;
  }
}

// ============================================================================
// Single-Session Scoped Reset (Clear typing_logs for target session_id ONLY)
// ============================================================================
function syncResetConfirmButtonState() {
  if (!els.btnConfirmResetSession) return;
  const hasSession = Boolean(
    state.pendingResetSession &&
      typeof state.pendingResetSession.session_id === 'string' &&
      state.pendingResetSession.session_id.trim().length > 0
  );
  const confirmed = Boolean(els.inputConfirmResetSession?.checked);
  els.btnConfirmResetSession.disabled = !hasSession || !confirmed || state.resettingSession;
}

function closeResetSessionModal() {
  if (state.resettingSession) return;
  state.pendingResetSession = null;
  els.resetSessionModal.classList.add('hidden');
  els.resetSessionError.classList.add('hidden');
  els.inputConfirmResetSession.checked = false;
  syncResetConfirmButtonState();
}

async function openResetSessionModal(session) {
  if (!session || typeof session.session_id !== 'string' || !session.session_id.trim()) return;

  state.pendingResetSession = session;
  state.resettingSession = false;

  const stageMeta = getStageMeta(session.stage_id);
  const totalStudents = state.students.length;
  const stageDisplay =
    stageMeta && stageMeta.title && stageMeta.title !== session.stage_id
      ? `${session.stage_id} — ${stageMeta.title}`
      : String(session.stage_id || '-');

  els.resetSessionPin.textContent = session.session_pin || '----';
  els.resetSessionId.textContent = session.session_id;
  els.resetSessionWeek.textContent = `ครั้งที่ ${session.week_no ?? 0}`;
  els.resetSessionDate.textContent = formatThaiDateLabel(session.session_date);
  els.resetSessionMode.textContent = formatModeWithCode(session.mode);
  els.resetSessionStage.textContent = stageDisplay;
  els.resetSessionDuration.textContent = `${session.duration_sec} วินาที (${formatDurationLabel(session.duration_sec)})`;
  els.resetSessionStatus.innerHTML = session.is_active
    ? '<span class="inline-flex items-center gap-1 text-emerald-700"><span class="w-2 h-2 rounded-full bg-emerald-500"></span>เปิดใช้งานอยู่ (คงห้องเปิดไว้หลังรีเซ็ต)</span>'
    : '<span class="inline-flex items-center gap-1 text-slate-600"><span class="w-2 h-2 rounded-full bg-slate-400"></span>ปิดใช้งานอยู่ (คงการตั้งค่าห้องไว้)</span>';

  els.resetSessionCheckboxLabel.textContent = `ฉันตรวจสอบข้อมูลห้องด้านบนแล้ว และยืนยันที่จะล้างข้อมูลเฉพาะห้องรหัส ${session.session_pin} เท่านั้น`;
  els.inputConfirmResetSession.checked = false;
  els.resetSessionError.classList.add('hidden');
  els.resetSessionLogCount.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 font-extrabold text-xs';
  els.resetSessionLogCount.innerHTML = `${icon('loader', 'w-3.5 h-3.5 animate-spin')}<span>กำลังตรวจสอบจำนวนบันทึกคะแนนในห้องนี้...</span>`;
  syncResetConfirmButtonState();

  els.resetSessionModal.classList.remove('hidden');

  try {
    const logTable = session.mode === 'BOSS_BATTLE' ? 'boss_logs' : 'typing_logs';
    const { count, error } = await supabase
      .from(logTable)
      .select('log_id', { count: 'exact', head: true })
      .eq('session_id', session.session_id);

    if (error) throw error;
    if (state.pendingResetSession?.session_id !== session.session_id) return;

    const exactCount = Number(count || 0);
    els.resetSessionLogCount.className = exactCount > 0
      ? 'inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-100 border border-rose-300 text-rose-900 font-extrabold text-xs'
      : 'inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs';
    els.resetSessionLogCount.innerHTML = `${icon('alertTriangle', 'w-3.5 h-3.5 shrink-0')}<span>พบข้อมูลบันทึกคะแนนในห้องนี้จำนวน ${exactCount} รายการ (จากทั้งหมด ${totalStudents} คน)</span>`;
  } catch {
    if (state.pendingResetSession?.session_id !== session.session_id) return;
    const fallbackCount =
      session.session_id === state.monitoredSessionId
        ? (session.mode === 'BOSS_BATTLE' ? state.monitoredBossLogs.length : state.monitoredLogs.length)
        : null;
    els.resetSessionLogCount.textContent =
      fallbackCount !== null
        ? `พบข้อมูลบันทึกคะแนนในห้องนี้จำนวน ${fallbackCount} รายการ (จากทั้งหมด ${totalStudents} คน)`
        : `ไม่สามารถดึงจำนวนรายการล่วงหน้าได้ (จะล้างเฉพาะข้อมูลในห้อง ${session.session_pin} เท่านั้น)`;
  }
}

async function confirmResetSession() {
  const target = state.pendingResetSession;
  if (!target || typeof target.session_id !== 'string') return;

  const targetSessionId = target.session_id.trim();
  if (!targetSessionId || !els.inputConfirmResetSession.checked) return;

  state.resettingSession = true;
  els.resetSessionError.classList.add('hidden');
  syncResetConfirmButtonState();
  els.btnConfirmResetSession.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังล้างข้อมูล...</span>`;

  try {
    // CRITICAL ISOLATION: Scoped delete on target session's log table ONLY; public.sessions row remains intact
    const logTable = target.mode === 'BOSS_BATTLE' ? 'boss_logs' : 'typing_logs';
    const { error } = await supabase
      .from(logTable)
      .delete()
      .eq('session_id', targetSessionId);

    if (error) throw error;

    state.resettingSession = false;
    state.monitoredSessionId = targetSessionId;
    if (state.pendingDeleteLog?.log?.session_id === targetSessionId) {
      state.pendingDeleteLog = null;
      els.deleteModal.classList.add('hidden');
    }

    closeResetSessionModal();
    await loadSessions();

    const totalStudents = state.students.length;
    showBanner(
      els.monitorResetFeedback,
      'success',
      `รีเซ็ตข้อมูลห้องรหัส ${target.session_pin} เรียบร้อยแล้ว — สถานะนักเรียนทั้ง ${totalStudents} คนกลับสู่สถานะรอเล่น (ห้องอื่นไม่ได้รับผลกระทบ)`
    );
    els.monitorResetFeedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    state.resettingSession = false;
    els.resetSessionError.textContent = `รีเซ็ตข้อมูลไม่สำเร็จ: ${err?.message || 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้'}`;
    els.resetSessionError.classList.remove('hidden');
  } finally {
    state.resettingSession = false;
    els.btnConfirmResetSession.innerHTML = `${icon('rotateCcw', 'w-4 h-4')}<span>ยืนยันรีเซ็ตข้อมูลห้องนี้</span>`;
    syncResetConfirmButtonState();
  }
}

function closeEditSessionModal() {
  state.editingSession = null;
  state.editingSessionLogCount = 0;
  els.editSessionModal.classList.add('hidden');
  els.editSessionError.classList.add('hidden');
}

function mapEditSessionRpcError(error) {
  const raw = `${error?.message || ''} ${error?.details || ''} ${error?.hint || ''}`;
  if (raw.includes('ACTIVE_PIN_CONFLICT')) {
    return 'รหัส 4 หลักนี้ซ้ำกับรอบอื่นที่เปิดใช้งานอยู่ กรุณาเปลี่ยนรหัสห้องใหม่';
  }
  if (raw.includes('INVALID_PIN_FORMAT')) {
    return 'กรุณากรอกรหัสห้องเป็นตัวเลข 4 หลัก';
  }
  if (raw.includes('INVALID_DURATION')) {
    return 'ระยะเวลาต้องอยู่ระหว่าง 30 ถึง 1800 วินาที';
  }
  if (raw.includes('INVALID_MODE')) {
    return 'โหมดการเล่นไม่ถูกต้อง';
  }
  if (raw.includes('SESSION_NOT_FOUND')) {
    return 'ไม่พบรอบการเล่นนี้ในระบบ';
  }
  if (raw.includes('UNAUTHORIZED') || raw.includes('FORBIDDEN')) {
    return 'ไม่มีสิทธิ์แก้ไขรอบการเล่น กรุณาเข้าสู่ระบบใหม่อีกครั้ง';
  }
  return `บันทึกการแก้ไขไม่สำเร็จ: ${error?.message || 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ'}`;
}

async function openEditSessionModal(session) {
  state.editingSession = session;
  state.editingSessionLogCount = 0;

  els.editSessionIdBadge.textContent = session.session_id;
  els.editWeekNo.value = String(session.week_no ?? 0);
  els.editSessionDate.value = session.session_date || getLocalDateISO();
  els.editMode.value = session.mode || 'PRACTICE';
  els.editStageId.value = session.stage_id || 'STAGE_1';
  els.editDurationSec.value = String(session.duration_sec ?? 300);
  els.editSessionPin.value = session.session_pin || '';

  els.editSessionError.classList.add('hidden');
  els.editSessionLogNotice.textContent = 'กำลังตรวจสอบจำนวนบันทึกคะแนนนักเรียนในรอบนี้...';
  els.editSessionModal.classList.remove('hidden');

  try {
    const logTable = session.mode === 'BOSS_BATTLE' ? 'boss_logs' : 'typing_logs';
    const { count, error } = await supabase
      .from(logTable)
      .select('log_id', { count: 'exact', head: true })
      .eq('session_id', session.session_id);

    if (error) throw error;
    const totalLogs = Number(count || 0);
    if (state.editingSession?.session_id !== session.session_id) return;
    state.editingSessionLogCount = totalLogs;
    els.editSessionLogNotice.textContent = `มีบันทึกคะแนนนักเรียนในรอบนี้ ${totalLogs} รายการ — เมื่อบันทึก ระบบจะอัปเดตเลขครั้งที่ โหมด และด่านให้เด็กทุกคนอัตโนมัติ`;
  } catch {
    if (state.editingSession?.session_id !== session.session_id) return;
    els.editSessionLogNotice.textContent = 'เมื่อบันทึก ระบบจะอัปเดตเลขครั้งที่ โหมด และด่านในบันทึกคะแนนนักเรียนของรอบนี้ทุกคนอัตโนมัติ';
  }
}

async function handleEditSessionSubmit(e) {
  e.preventDefault();
  if (!state.editingSession) return;

  const sessionId = state.editingSession.session_id;
  const sessionDate = els.editSessionDate.value;
  const weekNo = Number(els.editWeekNo.value);
  const mode = els.editMode.value;
  const stageId = els.editStageId.value;
  const durationSec = Number(els.editDurationSec.value);
  const sessionPin = els.editSessionPin.value.trim();

  els.editSessionError.classList.add('hidden');

  if (!sessionDate) {
    els.editSessionError.textContent = 'กรุณาเลือกวันที่ดำเนินการ';
    els.editSessionError.classList.remove('hidden');
    return;
  }
  if (!Number.isInteger(weekNo) || weekNo < 0) {
    els.editSessionError.textContent = 'กรุณากรอกเลขครั้งที่เป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป';
    els.editSessionError.classList.remove('hidden');
    return;
  }
  if (!/^\d{4}$/.test(sessionPin)) {
    els.editSessionError.textContent = 'กรุณากรอกรหัสห้องเป็นตัวเลข 4 หลัก';
    els.editSessionError.classList.remove('hidden');
    return;
  }
  if (!Number.isFinite(durationSec) || durationSec < 30 || durationSec > 1800) {
    els.editSessionError.textContent = 'ระยะเวลาต้องอยู่ระหว่าง 30 ถึง 1800 วินาที';
    els.editSessionError.classList.remove('hidden');
    return;
  }

  els.btnSubmitEditSession.disabled = true;
  els.btnSubmitEditSession.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังบันทึก...</span>`;

  try {
    const { data, error } = await supabase.rpc('update_session_details', {
      p_session_id: sessionId,
      p_session_date: sessionDate,
      p_week_no: Number(weekNo),
      p_mode: mode,
      p_stage_id: stageId,
      p_duration_sec: Number(durationSec),
      p_session_pin: sessionPin,
    });

    if (error) throw error;

    const payload = Array.isArray(data) ? data[0] : data;
    const syncedCount =
      (typeof payload === 'number' ? payload : undefined) ??
      payload?.updated_logs_count ??
      payload?.updated_logs ??
      payload?.logs_updated ??
      payload?.updated_count ??
      state.editingSessionLogCount;

    closeEditSessionModal();
    showBanner(
      els.createFeedback,
      'success',
      `บันทึกสำเร็จ (อัปเดตข้อมูลนักเรียนในรอบนี้ครบ ${Number(syncedCount || 0)} รายการ)`
    );
    await loadSessions();
  } catch (err) {
    els.editSessionError.textContent = mapEditSessionRpcError(err);
    els.editSessionError.classList.remove('hidden');
  } finally {
    els.btnSubmitEditSession.disabled = false;
    els.btnSubmitEditSession.innerHTML = `${icon('save', 'w-4 h-4')}<span>บันทึกการแก้ไข</span>`;
  }
}

// ============================================================================
// Tab 2: Student Roster Manager (Add / Reorder / Delete RPCs + Bulk Paste)
// NEVER updates student_no directly from client JS
// ============================================================================
function syncInputsIntoState() {
  const rows = Array.from(els.studentsTbody.querySelectorAll('tr[data-student-id]'));
  const byId = new Map(state.students.map((s) => [s.student_id, s]));
  for (const tr of rows) {
    const id = tr.dataset.studentId;
    const item = byId.get(id);
    if (!item) continue;
    const nameInput = tr.querySelector('[data-field="full_name"]');
    const shiftSelect = tr.querySelector('[data-field="default_shift"]');
    const iepInput = tr.querySelector('[data-field="is_iep_excluded"]');
    if (nameInput) item.full_name = nameInput.value.trim() || item.full_name;
    if (shiftSelect) item.default_shift = Number(shiftSelect.value);
    if (iepInput) item.is_iep_excluded = iepInput.checked;
  }
}

function updateReorderBarUI() {
  if (state.orderDirty) {
    els.reorderBar.className = 'flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-amber-50 border-2 border-amber-300 transition-colors';
    els.reorderStatusText.className = 'text-xs font-extrabold text-amber-900';
    els.reorderStatusText.textContent = 'ลำดับรายชื่อมีการเปลี่ยนแปลง! คลิก "บันทึกลำดับเลขที่ใหม่" เพื่ออัปเดตเลขที่และประวัติคะแนนให้ตรงกัน';
  } else {
    els.reorderBar.className = 'flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200 transition-colors';
    els.reorderStatusText.className = 'text-xs font-bold text-slate-700';
    els.reorderStatusText.textContent = 'ใช้ปุ่มลูกศรขึ้น/ลงในตารางเพื่อสลับลำดับเลขที่ แล้วกดบันทึก';
  }
}

function moveStudentRow(index, delta) {
  const targetIdx = index + delta;
  if (targetIdx < 0 || targetIdx >= state.students.length) return;
  syncInputsIntoState();
  const [moved] = state.students.splice(index, 1);
  state.students.splice(targetIdx, 0, moved);
  state.orderDirty = true;
  renderStudentsTable();
  updateReorderBarUI();
}

function renderStudentsTable() {
  els.studentsTbody.innerHTML = '';
  const total = state.students.length;

  if (total === 0) {
    els.studentsTbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-slate-400 text-sm">ยังไม่มีรายชื่อนักเรียนในระบบ</td></tr>';
    return;
  }

  state.students.forEach((st, idx) => {
    const proposedNo = idx + 1;
    const isOrderChanged = state.orderDirty && proposedNo !== Number(st.student_no);
    const tr = document.createElement('tr');
    tr.dataset.studentId = st.student_id;
    tr.className = isOrderChanged ? 'bg-amber-50/50 hover:bg-amber-50' : 'hover:bg-slate-50';

    tr.innerHTML = `
      <td class="py-2 px-2 whitespace-nowrap">
        <div class="inline-flex items-center gap-0.5">
          <button type="button" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="เลื่อนขึ้น" class="p-1 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-300 text-slate-600 hover:text-indigo-700 disabled:opacity-30 disabled:cursor-not-allowed transition">
            ${icon('arrowUp', 'w-3.5 h-3.5')}
          </button>
          <button type="button" data-move-down="${idx}" ${idx === total - 1 ? 'disabled' : ''} title="เลื่อนลง" class="p-1 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-300 text-slate-600 hover:text-indigo-700 disabled:opacity-30 disabled:cursor-not-allowed transition">
            ${icon('arrowDown', 'w-3.5 h-3.5')}
          </button>
        </div>
      </td>
      <td class="py-2 px-2 font-extrabold whitespace-nowrap">
        ${
          isOrderChanged
            ? `<span class="text-slate-400 line-through text-xs mr-1">${escapeHtml(st.student_no)}</span><span class="text-indigo-700">${proposedNo}</span>`
            : `<span class="text-slate-700">${escapeHtml(st.student_no)}</span>`
        }
      </td>
      <td class="py-2 px-2"><span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">${escapeHtml(st.student_id)}</span></td>
      <td class="py-2 px-2">
        <input type="text" data-field="full_name" value="${escapeHtml(st.full_name)}" class="w-full min-w-[170px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-medium focus:border-blue-500 outline-none" />
      </td>
      <td class="py-2 px-2">
        <select data-field="default_shift" class="px-2 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white outline-none">
          <option value="1" ${Number(st.default_shift) === 1 ? 'selected' : ''}>ผลัด 1</option>
          <option value="2" ${Number(st.default_shift) === 2 ? 'selected' : ''}>ผลัด 2</option>
        </select>
      </td>
      <td class="py-2 px-2 text-center">
        <input type="checkbox" data-field="is_iep_excluded" ${st.is_iep_excluded ? 'checked' : ''} class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer" />
      </td>
      <td class="py-2 px-2 text-right whitespace-nowrap">
        <div class="inline-flex items-center gap-1">
          <button type="button" data-save-row="${escapeHtml(st.student_id)}" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 font-bold text-xs transition">
            บันทึก
          </button>
          <button type="button" data-delete-student="${escapeHtml(st.student_id)}" title="ลบนักเรียน" class="inline-flex items-center justify-center p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 transition">
            ${icon('trash2', 'w-3.5 h-3.5')}
          </button>
        </div>
      </td>
    `;

    tr.querySelector('[data-move-up]').addEventListener('click', () => moveStudentRow(idx, -1));
    tr.querySelector('[data-move-down]').addEventListener('click', () => moveStudentRow(idx, 1));
    tr.querySelector('[data-save-row]').addEventListener('click', () => saveSingleStudentRow(tr, st.student_id));
    tr.querySelector('[data-delete-student]').addEventListener('click', () => openDeleteStudentModal(st));
    els.studentsTbody.appendChild(tr);
  });
}

function readRowEditableFields(tr, studentId) {
  const original = state.students.find((s) => s.student_id === studentId);
  return {
    full_name: tr.querySelector('[data-field="full_name"]').value.trim() || original.full_name,
    default_shift: Number(tr.querySelector('[data-field="default_shift"]').value),
    is_iep_excluded: tr.querySelector('[data-field="is_iep_excluded"]').checked,
  };
}

async function saveSingleStudentRow(tr, studentId) {
  const btn = tr.querySelector('[data-save-row]');
  const editable = readRowEditableFields(tr, studentId);
  const original = state.students.find((s) => s.student_id === studentId);
  btn.disabled = true;
  btn.textContent = '...';

  try {
    const { error } = await supabase
      .from('students')
      .update(editable)
      .eq('student_id', studentId);

    if (error) throw error;
    const idx = state.students.findIndex((s) => s.student_id === studentId);
    if (idx !== -1) state.students[idx] = { ...state.students[idx], ...editable };
    showBanner(els.studentsSaveFeedback, 'success', `บันทึกข้อมูลเลขที่ ${original.student_no} (${editable.full_name}) เรียบร้อยแล้ว`);
    renderLiveMonitor();
  } catch (err) {
    showBanner(els.studentsSaveFeedback, 'error', `บันทึกไม่สำเร็จ: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = 'บันทึก';
  }
}

async function saveAllStudents() {
  const rows = Array.from(els.studentsTbody.querySelectorAll('tr[data-student-id]'));
  if (rows.length === 0) return;

  els.btnSaveAllStudents.disabled = true;
  els.btnSaveAllStudents.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังบันทึก...</span>`;

  try {
    // Update only editable fields (full_name, default_shift, is_iep_excluded); NEVER touch student_no
    const tasks = rows.map((tr) => {
      const studentId = tr.dataset.studentId;
      const editable = readRowEditableFields(tr, studentId);
      return supabase
        .from('students')
        .update(editable)
        .eq('student_id', studentId)
        .then(({ error }) => {
          if (error) throw error;
          const idx = state.students.findIndex((s) => s.student_id === studentId);
          if (idx !== -1) state.students[idx] = { ...state.students[idx], ...editable };
        });
    });

    await Promise.all(tasks);
    showBanner(els.studentsSaveFeedback, 'success', `บันทึกรายชื่อนักเรียนทั้งหมด ${rows.length} คนเรียบร้อยแล้ว`);
    renderLiveMonitor();
  } catch (err) {
    showBanner(els.studentsSaveFeedback, 'error', `บันทึกทั้งหมดไม่สำเร็จ: ${err.message}`);
  } finally {
    els.btnSaveAllStudents.disabled = false;
    els.btnSaveAllStudents.innerHTML = `${icon('save', 'w-4 h-4')}<span>บันทึกทั้งหมด (Save All)</span>`;
  }
}

async function handleAddStudent(e) {
  e.preventDefault();
  const fullName = els.inputNewStudentName.value.trim();
  const defaultShift = Number(els.inputNewStudentShift.value);
  const isIep = els.inputNewStudentIep.checked;

  if (!fullName) {
    showBanner(els.studentsSaveFeedback, 'error', 'กรุณากรอกชื่อ-นามสกุลนักเรียน');
    return;
  }

  els.btnAddStudent.disabled = true;
  els.btnAddStudent.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังเพิ่ม...</span>`;

  try {
    const { error } = await supabase.rpc('add_student', {
      p_full_name: fullName,
      p_default_shift: defaultShift,
      p_is_iep_excluded: isIep,
    });
    if (error) throw error;

    els.inputNewStudentName.value = '';
    els.inputNewStudentIep.checked = false;
    await loadStudents();
    await loadMonitorLogs();
    showBanner(els.studentsSaveFeedback, 'success', `เพิ่มนักเรียน "${fullName}" เข้าระบบเรียบร้อยแล้ว (รวม ${state.students.length} คน)`);
  } catch (err) {
    showBanner(els.studentsSaveFeedback, 'error', `เพิ่มนักเรียนไม่สำเร็จ: ${err.message}`);
  } finally {
    els.btnAddStudent.disabled = false;
    els.btnAddStudent.innerHTML = `${icon('userPlus', 'w-4 h-4')}<span>เพิ่มนักเรียน</span>`;
  }
}

async function handleSaveOrder() {
  if (state.students.length === 0) return;
  const studentIds = state.students.map((s) => s.student_id);
  const rebalanceShifts = els.inputReorderRebalance.checked;

  els.btnSaveOrder.disabled = true;
  els.btnSaveOrder.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังจัดลำดับเลขที่...</span>`;

  try {
    const { error } = await supabase.rpc('reorder_students', {
      p_student_ids: studentIds,
      p_rebalance_shifts: rebalanceShifts,
    });
    if (error) throw error;

    await loadStudents();
    await loadMonitorLogs();
    showBanner(els.studentsSaveFeedback, 'success', 'บันทึกลำดับเลขที่ใหม่และซิงค์ประวัติคะแนนเรียบร้อยแล้ว');
  } catch (err) {
    showBanner(els.studentsSaveFeedback, 'error', `บันทึกลำดับเลขที่ไม่สำเร็จ: ${err.message}`);
  } finally {
    els.btnSaveOrder.disabled = false;
    els.btnSaveOrder.innerHTML = `${icon('check', 'w-4 h-4')}<span>บันทึกลำดับเลขที่ใหม่</span>`;
  }
}

function openDeleteStudentModal(student) {
  state.pendingDeleteStudent = student;
  els.inputDeleteStudentRebalance.checked = true;
  els.deleteStudentDesc.innerHTML = `
    <p>ต้องการลบนักเรียนคนนี้ออกจากห้องเรียนใช่หรือไม่?</p>
    <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
      <div><strong>เลขที่ปัจจุบัน:</strong> เลขที่ ${escapeHtml(student.student_no)}</div>
      <div><strong>ชื่อ-นามสกุล:</strong> <strong class="text-slate-900">${escapeHtml(student.full_name)}</strong></div>
      <div><strong>รหัสนักเรียน:</strong> <span class="font-mono text-slate-600">${escapeHtml(student.student_id)}</span></div>
    </div>
  `;
  els.deleteStudentModal.classList.remove('hidden');
}

async function confirmDeleteStudent() {
  if (!state.pendingDeleteStudent) return;
  const target = state.pendingDeleteStudent;
  const rebalance = els.inputDeleteStudentRebalance.checked;

  els.btnConfirmDeleteStudent.disabled = true;
  els.btnConfirmDeleteStudent.innerHTML = `${icon('loader', 'w-4 h-4 animate-spin')}<span>กำลังลบและปรับเลขที่...</span>`;

  try {
    const { error } = await supabase.rpc('delete_student_and_renumber', {
      p_student_id: target.student_id,
      p_rebalance_shifts: rebalance,
    });
    if (error) throw error;

    els.deleteStudentModal.classList.add('hidden');
    state.pendingDeleteStudent = null;
    await loadStudents();
    await loadSessions();
    showBanner(
      els.studentsSaveFeedback,
      'success',
      `ลบเลขที่ ${target.student_no} (${target.full_name}) และปรับเลขที่นักเรียนที่เหลือ (${state.students.length} คน) เรียบร้อยแล้ว`
    );
  } catch (err) {
    alert(`ลบนักเรียนไม่สำเร็จ: ${err.message}`);
  } finally {
    els.btnConfirmDeleteStudent.disabled = false;
    els.btnConfirmDeleteStudent.innerHTML = `${icon('trash2', 'w-4 h-4')}<span>ยืนยันลบนักเรียน</span>`;
  }
}

function parseBulkNames(rawText) {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      if (line.includes('\t')) {
        const parts = line.split('\t').map((p) => p.trim()).filter(Boolean);
        const nonNumeric = parts.find((p) => !/^\d+\.?$/.test(p));
        return nonNumeric || parts[parts.length - 1];
      }
      return line.replace(/^\d+[\.\)\s]+/, '').trim();
    })
    .filter(Boolean);
}

function applyBulkNamesToInputs(names) {
  const rows = Array.from(els.studentsTbody.querySelectorAll('tr[data-student-id]'));
  const count = Math.min(names.length, rows.length);
  for (let i = 0; i < count; i += 1) {
    const input = rows[i].querySelector('[data-field="full_name"]');
    if (input) input.value = names[i];
  }
  return { filled: count, totalRows: rows.length, pastedCount: names.length };
}

// ============================================================================
// Auto-Refresh Polling & Auth Lifecycle
// ============================================================================
function startPolling() {
  stopPolling();
  state.pollTimer = setInterval(() => {
    if (state.user && els.monitorAutoRefresh.checked && !els.tabSessions.classList.contains('hidden')) {
      loadMonitorLogs();
    }
  }, 5000);
}

function stopPolling() {
  clearInterval(state.pollTimer);
  state.pollTimer = null;
}

function switchTab(tab) {
  const isSessions = tab === 'sessions';
  els.tabSessions.classList.toggle('hidden', !isSessions);
  els.tabStudents.classList.toggle('hidden', isSessions);

  els.tabBtnSessions.className = isSessions
    ? 'inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold border-b-2 border-blue-600 text-blue-700 transition'
    : 'inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-800 transition';
  els.tabBtnStudents.className = !isSessions
    ? 'inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold border-b-2 border-blue-600 text-blue-700 transition'
    : 'inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-800 transition';
}

async function enterAdminPanel(user) {
  state.user = user;
  els.userEmail.textContent = user.email || '';
  els.authView.classList.add('hidden');
  els.mainView.classList.remove('hidden');

  await loadStudents();
  await loadSessions();
  els.inputPin.value = generateRandomPin();
  refreshGeneratedFields();
  startPolling();
}

function enterLoginView() {
  state.user = null;
  stopPolling();
  els.mainView.classList.add('hidden');
  els.authView.classList.remove('hidden');
}

// ============================================================================
// Event Bindings & Init
// ============================================================================
function bindEvents() {
  els.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.loginBtn.disabled = true;
    els.loginBtn.textContent = 'กำลังเข้าสู่ระบบ...';
    els.loginError.classList.add('hidden');

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: els.emailInput.value.trim(),
        password: els.passwordInput.value,
      });
      if (error) throw error;
      if (data?.user) {
        await enterAdminPanel(data.user);
      }
    } catch (err) {
      els.loginError.textContent = err.message === 'Invalid login credentials'
        ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
        : `เข้าสู่ระบบไม่สำเร็จ: ${err.message}`;
      els.loginError.classList.remove('hidden');
    } finally {
      els.loginBtn.disabled = false;
      els.loginBtn.textContent = 'เข้าสู่ระบบ';
    }
  });

  els.btnResearchInfo?.addEventListener('click', () => {
    openResearchInfoModal('variables');
  });

  els.logoutBtn.addEventListener('click', async () => {
    await supabase.auth.signOut();
    enterLoginView();
  });

  els.tabBtnSessions.addEventListener('click', () => switchTab('sessions'));
  els.tabBtnStudents.addEventListener('click', () => switchTab('students'));

  els.inputMode.addEventListener('change', () => {
    const mode = els.inputMode.value;
    const isBoss = mode === 'BOSS_BATTLE';
    els.bossConfigFields?.classList.toggle('hidden', !isBoss);

    if (mode === 'PRETEST') {
      els.inputStageId.value = 'PRETEST_A';
    } else if (mode === 'POSTTEST') {
      els.inputStageId.value = 'POSTTEST_A';
    } else if (!els.inputStageId.value.startsWith('STAGE_')) {
      els.inputStageId.value = 'STAGE_1';
    }

    if (isBoss) {
      els.inputDurationSec.value = '60';
      syncDurationPresetHighlight(60);
    } else if (state.lastSelectedMode === 'BOSS_BATTLE' && Number(els.inputDurationSec.value) === 60) {
      els.inputDurationSec.value = '300';
      syncDurationPresetHighlight(300);
    }
    state.lastSelectedMode = mode;
    refreshGeneratedFields();
  });

  els.inputWeekNo.addEventListener('input', refreshGeneratedFields);
  els.inputStageId.addEventListener('change', refreshGeneratedFields);

  els.durationPresets.forEach((btn) => {
    btn.addEventListener('click', () => {
      els.inputDurationSec.value = btn.dataset.sec;
      syncDurationPresetHighlight(btn.dataset.sec);
    });
  });

  els.inputDurationSec.addEventListener('input', () => {
    syncDurationPresetHighlight(els.inputDurationSec.value);
  });

  els.inputPin.addEventListener('input', () => {
    els.inputPin.value = els.inputPin.value.replace(/\D/g, '').slice(0, 4);
  });

  els.btnRerollPin.addEventListener('click', () => {
    els.inputPin.value = generateRandomPin();
  });

  els.createForm.addEventListener('submit', handleCreateSession);

  // Active Hero actions: Copy PIN, Close Session, Delete Session
  const heroCopyIdle = `${icon('copy', 'w-4 h-4')}<span>คัดลอกรหัส</span>`;
  els.btnCopyPin.addEventListener('click', () => {
    const pin = state.activeSession?.session_pin;
    handleCopyButtonFeedback(els.btnCopyPin, pin, heroCopyIdle);
  });

  els.btnEditActive.addEventListener('click', () => {
    if (!state.activeSession) return;
    openEditSessionModal(state.activeSession);
  });

  els.btnCloseActive.addEventListener('click', async () => {
    if (!state.activeSession) return;
    if (!confirm(`ยืนยันการปิดรอบการเล่น PIN ${state.activeSession.session_pin}?`)) return;
    await toggleSessionActive(state.activeSession);
  });

  els.btnDeleteActive.addEventListener('click', () => {
    if (!state.activeSession) return;
    openDeleteSessionModal(state.activeSession);
  });

  // Monitor actions
  els.btnRefreshMonitor.addEventListener('click', () => loadMonitorLogs());
  els.btnResetSession?.addEventListener('click', () => {
    const monitored = state.sessions.find((s) => s.session_id === state.monitoredSessionId);
    if (!monitored) return;
    openResetSessionModal(monitored);
  });
  els.filterPastMode.addEventListener('change', () => renderPastSessionsTable());

  // Delete log modal
  els.btnCancelDelete.addEventListener('click', () => {
    state.pendingDeleteLog = null;
    els.deleteModal.classList.add('hidden');
  });
  els.deleteModal.addEventListener('click', (e) => {
    if (e.target === els.deleteModal) {
      state.pendingDeleteLog = null;
      els.deleteModal.classList.add('hidden');
    }
  });
  els.btnConfirmDelete.addEventListener('click', confirmDeleteLog);

  // Delete session modal
  els.btnCancelDeleteSession.addEventListener('click', () => {
    state.pendingDeleteSession = null;
    els.deleteSessionModal.classList.add('hidden');
  });
  els.deleteSessionModal.addEventListener('click', (e) => {
    if (e.target === els.deleteSessionModal) {
      state.pendingDeleteSession = null;
      els.deleteSessionModal.classList.add('hidden');
    }
  });
  els.btnConfirmDeleteSession.addEventListener('click', confirmDeleteSession);

  // Delete student modal
  els.btnCancelDeleteStudent.addEventListener('click', () => {
    state.pendingDeleteStudent = null;
    els.deleteStudentModal.classList.add('hidden');
  });
  els.deleteStudentModal.addEventListener('click', (e) => {
    if (e.target === els.deleteStudentModal) {
      state.pendingDeleteStudent = null;
      els.deleteStudentModal.classList.add('hidden');
    }
  });
  els.btnConfirmDeleteStudent.addEventListener('click', confirmDeleteStudent);

  // Edit session modal
  els.editSessionPin.addEventListener('input', () => {
    els.editSessionPin.value = els.editSessionPin.value.replace(/\D/g, '').slice(0, 4);
  });
  els.btnEditRerollPin.addEventListener('click', () => {
    els.editSessionPin.value = generateRandomPin();
  });
  els.btnCloseEditSessionX.addEventListener('click', closeEditSessionModal);
  els.btnCancelEditSession.addEventListener('click', closeEditSessionModal);
  els.editSessionModal.addEventListener('click', (e) => {
    if (e.target === els.editSessionModal) closeEditSessionModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.editSessionModal.classList.contains('hidden')) {
      closeEditSessionModal();
    }
    if (e.key === 'Escape' && !els.resetSessionModal.classList.contains('hidden')) {
      closeResetSessionModal();
    }
  });
  els.editSessionForm.addEventListener('submit', handleEditSessionSubmit);

  // Reset single session modal
  els.btnCloseResetSessionX.addEventListener('click', closeResetSessionModal);
  els.btnCancelResetSession.addEventListener('click', closeResetSessionModal);
  els.resetSessionModal.addEventListener('click', (e) => {
    if (e.target === els.resetSessionModal) closeResetSessionModal();
  });
  els.inputConfirmResetSession.addEventListener('change', syncResetConfirmButtonState);
  els.btnConfirmResetSession.addEventListener('click', confirmResetSession);

  // Students manager
  els.addStudentForm.addEventListener('submit', handleAddStudent);
  els.btnSaveOrder.addEventListener('click', handleSaveOrder);
  els.btnSaveAllStudents.addEventListener('click', saveAllStudents);

  els.btnBulkPreview.addEventListener('click', () => {
    const names = parseBulkNames(els.bulkTextarea.value);
    if (names.length === 0) {
      showBanner(els.bulkStatus, 'error', 'กรุณาวางรายชื่ออย่างน้อย 1 บรรทัด');
      return;
    }
    const { filled, totalRows, pastedCount } = applyBulkNamesToInputs(names);
    const extraNote = pastedCount > totalRows ? ` (เกินจำนวนปัจจุบัน ${pastedCount - totalRows} รายชื่อ)` : '';
    showBanner(els.bulkStatus, 'info', `เติมรายชื่อลงตารางแล้ว ${filled} / ${totalRows} คน${extraNote} กรุณาตรวจสอบแล้วกด "บันทึกทั้งหมด"`);
  });

  els.btnBulkApply.addEventListener('click', async () => {
    const names = parseBulkNames(els.bulkTextarea.value);
    if (names.length === 0) {
      showBanner(els.bulkStatus, 'error', 'กรุณาวางรายชื่ออย่างน้อย 1 บรรทัด');
      return;
    }
    const { filled, totalRows } = applyBulkNamesToInputs(names);
    await saveAllStudents();
    showBanner(els.bulkStatus, 'success', `อัปเดตรายชื่อ ${filled} / ${totalRows} คนลงฐานข้อมูลเรียบร้อยแล้ว`);
  });
}

async function init() {
  initResearchInfoModal();
  populateStageDropdown();
  syncDurationPresetHighlight(300);
  bindEvents();

  const { data } = await supabase.auth.getSession();
  if (data?.session?.user) {
    await enterAdminPanel(data.session.user);
  } else {
    enterLoginView();
  }

  supabase.auth.onAuthStateChange((_event, session) => {
    if (!session?.user && state.user) {
      enterLoginView();
    }
  });
}

init();
