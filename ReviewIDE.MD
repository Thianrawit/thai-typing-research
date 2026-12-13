# ReviewIDE — Grade 6 Thai Typing Research Web App

## 1. Project Files

| # | File | Role |
|---|------|------|
| 1 | `css/style.css` | Native OpenType Thai shaping (`font-feature-settings: "ccmp" 1, "mark" 1, "mkmk" 1`, `letter-spacing: 0`, `line-height: 1.9`), grapheme-cluster highlight states, hardware-accelerated shake/pulse animations, responsive 60 FPS Kedmanee virtual keyboard styles |
| 2 | `js/icons.js` | Crisp Lucide-style inline SVG icon library (`icon(name, className)`) replacing 100% of emojis and arrow/check/symbol glyphs across all pages |
| 3 | `js/config.js` | Supabase ESM client (`@supabase/supabase-js@2`), 13 `STAGES` metadata definitions, `MODE_LABELS`, `getDeviceTag()`/`setDeviceTag()`, `generateUUID()`, UTF-8 BOM `downloadCSV()`, `formatNumber()`, `roundTo()`, `escapeHtml()` |
| 4 | `js/sound.js` | Pure Web Audio API synthesizer (`soundEngine`: `playCorrect`, `playError`, `playWordComplete`, `playFinish`, `isMuted`, `toggleMute` persisted in `localStorage`) |
| 5 | `js/words.js` | 13 authentic Grade 6 OBEC (สพฐ. ป.6) Thai vocabulary banks (`PRETEST_A`, `POSTTEST_A`, `POSTTEST_B` @ 50 words each; `STAGE_1`–`STAGE_10` @ 42–54 words each) audited for strict canonical Thai Unicode order |
| 6 | `js/keyboard.js` | Verified TIS 820-2538 Thai Kedmanee keymap (`KEDMANEE_ROWS`, `KEDMANEE_CHAR_MAP`) and `KedmaneeKeyboard` class (`FULL` / `ON_ERROR` / `NONE` guide modes, Shift `"กดค้าง"` + shifted layer swap, SVG modifier icons, `event.code` press feedback, amber hint on error) |
| 7 | `js/game.js` | Student gameplay controller: 4-screen state machine, full-width 1-column-per-shift roster (zero name truncation), `Intl.Segmenter('th', { granularity: 'grapheme' })` cluster rendering + combining-mark sequence bar, Unicode strict-stop engine, Latin-key Language Guard, Pretest/Posttest Research Integrity Lock, exact CPM/WPM/Accuracy formulas, `localStorage`-first offline-resilient `submit_typing_log` queue, 15-second auto-logout |
| 8 | `js/admin.js` | Teacher control panel: Supabase Auth (`signInWithPassword`), session creation/PIN reroll/auto-close prior active sessions, Giant Classroom PIN hero card with `"คัดลอกรหัส"` + `"ลบรหัสรอบ"`, 5-second auto-refresh 22-student Live Monitor with `"ลบเพื่อสอบใหม่"`, Past Sessions table with `"คัดลอกรหัส"`, re-open/close toggle, and `"ลบรหัสรอบ"` (`ON DELETE CASCADE` confirmation modal), plus 22-student Roster Manager & Bulk Paste |
| 9 | `js/dashboard.js` | Research analytics dashboard: Auth guard, sticky IEP Exclusion toggle, individual student filter, 4 KPI cards (Mean/SD/Median/Attendance/Eng Warnings), 4 Chart.js charts with white-background PNG download, sortable summary table with SVG sort chevrons, and UTF-8 BOM CSV exports (Raw Logs & SPSS/Jamovi Pre-Post Paired) |
| 10 | `index.html` | Student interface (PIN entry + PC Tag modal, 2-shift full-width Roster + Confirmation modal, 100vh zero-scroll Gameplay screen, Summary & 15s Auto-Logout) — 100% inline SVG icons |
| 11 | `admin.html` | Teacher Control Panel UI (Login, Session Control & Live Monitor tab, Student Roster Manager tab, Delete Log & Delete Session confirmation modals) — 100% inline SVG icons |
| 12 | `dashboard.html` | Research Analytics & Export UI (Login, sticky Filter bar, KPI grid, 4 Chart.js cards, Sortable table & CSV export buttons) — 100% inline SVG icons |
| 13 | `ReviewIDE.MD` | Architecture summary, verification report, and changelog |

---

## 2. Single-Session Scoped Reset Feature (Revision 16)

- **Icons & Admin UI (`js/icons.js`, `admin.html`):**
  - Added Lucide-style `rotateCcw` inline SVG icon to `js/icons.js`.
  - Placed `#btn-reset-session` (`"รีเซ็ตห้อง"`, amber-red outline with `rotateCcw` SVG, disabled gracefully when no session is loaded) immediately beside `#btn-refresh-monitor` (`"รีเฟรชตอนนี้"`) inside a non-wrapping group container in the Live Monitor toolbar, plus a `"รีเซ็ตข้อมูล"` action button per row in the Past Sessions table and `#monitor-reset-feedback` confirmation banner.
  - Built `#reset-session-modal` (`ยืนยันการรีเซ็ตข้อมูลรอบการเล่น`) with `alertTriangle` header badge, explicit non-interference warning subtitle, 2-column Target Session Details Card (PIN + `session_id`, `ครั้งที่`, Thai-formatted date, Mode + code, Stage ID + full title, Duration seconds + minutes, active/closed status, and live exact count of `typing_logs` in the room), mandatory confirmation checkbox (`"ฉันตรวจสอบข้อมูลห้องด้านบนแล้ว และยืนยันที่จะล้างข้อมูลเฉพาะห้องรหัส XXXX เท่านั้น"`), error alert slot, `"ยกเลิก"`, and loading-aware `"ยืนยันรีเซ็ตข้อมูลห้องนี้"` button.
- **Scoped Database Reset Logic (`js/admin.js`):**
  - Enforced strict isolation in `confirmResetSession()`: validates non-empty `targetSessionId` and checkbox confirmation, executes `supabase.from('typing_logs').delete().eq('session_id', targetSessionId)` without deleting or altering `public.sessions` or any other `session_id`.
  - On success, closes `#reset-session-modal`, immediately calls `await loadSessions()` (refreshing Active Hero Card, Past Sessions table, and resetting all Live Monitor student cards to `"รอส่งคะแนน"` / `0 / N คน`), and renders `"รีเซ็ตข้อมูลห้องรหัส [PIN] เรียบร้อยแล้ว — สถานะนักเรียนทั้ง N คนกลับสู่สถานะรอเล่น (ห้องอื่นไม่ได้รับผลกระทบ)"`.

---

## 3. Previous Updates (Revision 15 — 2-Layer Partial Thai Cluster Overlay & Top Character-Sequence Guide Bar)

- **Crisp Partial-Cluster Coloring via 2-Layer `::before` Overlay (`css/style.css`, `js/game.js`):**
  - Replaced ambiguous light-green `#86efac` partial coloring with a zero-nested-span `::before` prefix overlay (`data-typed-prefix` + `.mt-cluster-partial::before` in `#4ade80` over `#64748b` base cluster) so typing `ฝ` in `ฝั` turns `ฝ` emerald green while keeping untyped `ั` unmistakably gray with zero HarfBuzz mark sinking.
  - Added `isUnsafePartialOverlay(clusterText, typedPrefix)` guard catching `SARA AM` tone-height shifts (`น้` inside `น้ำ`) and `ญ`/`ฐ` + below-vowel base-tail removal ligatures, applying `.mt-cluster-partial-fallback` (distinct sky blue `#38bdf8` + bottom underline) instead.
  - Cleared `data-typed-prefix` cleanly on untyped, wrong (`#f87171`), fully typed (`#4ade80`), and Spacebar-completed (`#f8fafc`) clusters.
- **Top Character-by-Character Sequence Guide Bar (`index.html`, `css/style.css`, `js/game.js`):**
  - Added `#mt-char-guide-bar` (`h-12`, single row, `Noto Sans Thai`) directly above `#typing-canvas` inside `#multi-word-zone`, keeping Screen 3 + virtual keyboard cleanly inside `100vh` on `1280x720`–`1920x1080`.
  - Enforced strict Research Integrity Lock: visible in `MULTI_WORD` + `guideMode === 'FULL'` (`STAGE_5`–`STAGE_7`), shown in `guideMode === 'ON_ERROR'` (`STAGE_8`–`STAGE_10`) only while an error exists or immediately after a mistake (neutral zero-jump spacer otherwise), and completely hidden (`display: none`) in `PRETEST`/`POSTTEST` (`guideMode === 'NONE'`) and `SINGLE_WORD`.
  - Implemented dotted-circle `◌` combining-mark prefixes (`◌ั`, `◌ิ`, `◌่`, `◌ุ`), emerald done tiles, high-contrast blue active tile with downward pointer + `"พิมพ์ตัวนี้"` badge, `[ เว้นวรรค ]` ready pill, red mismatched tile + `"กด ลบ (Backspace)"` (`deleteKey` SVG) error pill, and a 15-tile sliding window with `…` edge markers for long `STAGE_9`–`STAGE_10` essay clauses (`>16` chars).

---

## 3. Previous Updates (Revision 14 — Isolated Teacher Touch Demo Mode `?demo=1`)

- **Strict Research Integrity Separation (`index.html`, `js/game.js`, `js/keyboard.js`, `css/style.css`):**
  - Demo Mode activates strictly via `?demo=1` URL query parameter; zero Demo buttons exist on Screen 1 (PIN) or Screen 2 (Roster).
  - Hard-guarded `fetchSessionAndRoster`, `submitSinglePayload`, `enqueuePendingLog`, `removePendingLog`, and `flushPendingLogsOnStartup` so `isDemoMode === true` executes zero Supabase RPCs and zero `localStorage` queue writes.
  - Enforced non-interactive student keyboard via default `.kb-key { pointer-events: none; }` in CSS plus hard `if (!this.interactive) return;` guard in JS; interactivity unlocks solely under `.kb-demo-interactive` when `?demo=1`.
- **Teacher Entry Point & Demo Control Bar (`js/icons.js`, `admin.html`, `index.html`, `js/game.js`):**
  - Added Lucide-style `presentation` and `monitorPlay` inline SVGs to `js/icons.js`; added `"โหมดสาธิต"` link (`href="index.html?demo=1" target="_blank" rel="noopener"`) in the logged-in `admin.html` header bar (direct bookmark access without login also supported).
  - Added compact high-contrast `#demo-control-bar` at the top of Screen 3 (`"โหมดสาธิตสำหรับครู (ไม่บันทึกคะแนน)"`, `<select>` switching `PRETEST_A`, `STAGE_1`–`STAGE_10`, `POSTTEST_A` with real `typingStyle`/`isOrderedPassage`/`guideMode`, `"เริ่มใหม่"`, `"ดูหน้าสรุปตัวอย่าง"`, `"ออกจากสาธิต"`).
  - Initialized mock student `{ student_id: 'DEMO', student_no: 1, full_name: 'เด็กชายสมชาย ตัวอย่าง', default_shift: 1 }` on `STAGE_5` by default with count-up non-interrupting timer (`"โหมดสาธิต"` → `MM:SS`), live WPM/Accuracy/Combo, and Screen 4 Demo Summary preview (`"โหมดสาธิต — ไม่มีการบันทึกคะแนนลงฐานข้อมูล"`, auto-logout disabled, `"กลับไปสาธิตต่อ"` button).
- **Touchscreen Kedmanee Keyboard & One-Shot Sticky Shift (`js/keyboard.js`, `js/game.js`, `css/style.css`):**
  - Extracted shared `processTypingInput()` in `js/game.js` so physical `keydown` and virtual touchscreen taps run 100% identical Dual-Engine evaluation, sound, visual feedback, and live scoring.
  - Exported `setKeyboardInteractive(keyboard, enabled, onVirtualKeyPress)` + `KedmaneeKeyboard.setInteractive()` binding `pointerdown` (`e.preventDefault()`) with `touch-action: manipulation`, one-shot Sticky Shift (`.kb-shift-latched` + `"ยกแคร่อยู่"` badge + prominent shifted layer that auto-resets after one character tap), `Backspace`, and `Space` support.

---

## 3. Previous Updates (Revision 13 — Full-Width Monkeytype Canvas, Thai Word-Boundary Wrapping & Midpoint Line-Scroll Engine)

- **Full-Width 3-Line Monkeytype Geometry (`index.html`, `css/style.css`):**
  - Expanded Screen 3 `<header>`/`<main>` (`max-w-[1360px]`) and `#multi-word-zone` / `#typing-canvas` / `#typing-helper-strip` to `w-full max-w-[1320px] mx-auto` with `px-8 md:px-10 py-5 md:py-6`, fitting cleanly inside `100vh` on `1280x720`–`1920x1080` without vertical scroll.
  - Defined deterministic CSS geometry tokens (`--mt-font-size: clamp(1.65rem, 2.2vw, 2.1rem)`, `--mt-line-h: clamp(3.65rem, 4.7vw, 4.45rem)`, ratio `>= 2.1x`) and set `.mt-viewport` to exact `height: calc(var(--mt-line-h) * 3); overflow: hidden; padding: 0;` with zero half-clipped 4th line.
- **Real Thai Word-Boundary Wrapping (`js/game.js`, `css/style.css`):**
  - Switched `.mt-words-track` to flowing block inline text (`display: block; line-height: var(--mt-line-h); text-align: left;`) and `.mt-word` to `display: inline; margin-right: 0.95em;` for crisp Spacebar boundaries.
  - Segmented each Thai token into real Thai words via `Intl.Segmenter('th', { granularity: 'word' })` (keeping `ๆ` and combining marks glued to preceding words) wrapped in `<span class="mt-subword">` (`display: inline-block; white-space: nowrap; margin: 0; padding: 0;`), with each Thai grapheme cluster rendered inside as ONE flat `<span class="thai-cluster">` text node — eliminating mid-word breaks (`โรงเรี|ยน`) while preserving native OpenType shaping (`ccmp`/`mark`/`mkmk`).
- **Midpoint Active-Cluster Scroll & Deterministic Caret (`js/game.js`):**
  - Replaced `offsetTop` scanning with `updateScrollAndCaret()` computing `relCenterY = ((elRect.top + elRect.bottom) / 2) - trackRect.top`, `visualLineIndex = Math.max(0, Math.floor(relCenterY / lineStep))`, and `targetScrollLines = visualLineIndex <= 1 ? 0 : (visualLineIndex - 1)` — translating `trackEl` ONLY when `targetScrollLines` changes and centering the `2.5px x 1.2em` yellow caret (`#facc15`) on `visualLineIndex * lineStep + (lineStep - caretHeight) / 2` with debounced `window.resize` and `document.fonts.ready` recalculation.
- **Stage 9 Spelling Fix (`js/words.js`):**
  - Corrected `'รีบอาบน้ำแปลงฟัน'` -> `'รีบอาบน้ำแปรงฟัน'` in `WORD_BANKS.STAGE_9`.

---

## 3. Previous Updates (Revision 12 — Natural Thai Phrase Spacing & Line-Wrapping Patch)

- **Natural Thai Clause Passages & Inline Placeholder Expansion (`js/words.js`):**
  - Upgraded `buildOrderedPassageTokens(stageId, student)` to support both standalone `'{STUDENT_NAME}'` token splicing (`formatStudentNameTokens`) and inline `'{STUDENT_NO_THAI}'` substitution inside clauses (`'เลขที่{STUDENT_NO_THAI}'` -> `'เลขที่หนึ่ง'`, `'เลขที่ยี่สิบเอ็ด'`).
  - Replaced `WORD_BANKS.STAGE_9` (27 natural Thai daily-life/environment clauses) and `WORD_BANKS.STAGE_10` (25 natural personalized self-introduction & digital-citizenship clauses) with canonical Thai Unicode verified 100% against `KEDMANEE_CHAR_MAP` (`0` internal spaces, `0` unmapped chars, `0` malformed sequences).
- **Natural Inline Line-Wrapping & Active-Cluster Scroll/Caret Tracking (`css/style.css`, `js/game.js`):**
  - Added `.mt-passage-mode` modifier on `#mt-words-track` when `isOrderedPassage === true`: switches track to `display: block; text-align: left;`, phrase wrappers `.mt-word` to `position: static; display: inline; white-space: normal; margin-right: 0.75em;`, and `.thai-cluster` / `.mt-extra` to `display: inline-block; white-space: nowrap;` so long 35–75 char Thai clauses wrap cleanly between grapheme clusters without splitting vowels/tones or leaving awkward right gaps (while `STAGE_5`–`STAGE_8` & `PRETEST`/`POSTTEST` keep their existing word-block flex layout untouched).
  - Refactored `positionCaret()` and `updateViewportAndScroll()` using `getActiveCaretTarget()` + `getOffsetInTrack()` to track the **active `.thai-cluster` / `.mt-extra` element's exact `offsetTop` and `offsetLeft`** directly relative to `#mt-words-track`, ensuring smooth line-by-line 3-line viewport scrolling and pixel-exact yellow caret alignment across wrapped long phrases, plus inline-block cluster shake in passage mode.

---

## 3. Previous Updates (Revision 11 — 3-Phase Progressive Scaffolding, Ordered Essay Passages & Personalization)

- **Upgrade 1 & 2 Verification (`admin.html`, `js/admin.js`, `dashboard.html`, `js/dashboard.js`, `index.html`, `js/game.js`, `js/research-info.js`, `js/icons.js`):**
  - Audited 100% of UI files for `"สัปดาห์"` -> `0` occurrences remain (all labels standardized to `"ครั้งที่"` / `"รายครั้ง"` while preserving `week_no` DB/RPC/CSV keys).
  - Verified `"แก้ไขรอบ"` modal (`pencil` SVG) on Active Session card & Past Sessions rows calling `update_session_details` atomically with Thai error mapping and live log count sync.
- **Upgrade 3 — 3-Phase Dual-Engine Stage Config & Typography (`js/config.js`, `css/style.css`, `js/game.js`):**
  - Added `isOrderedPassage` across all 13 `STAGES`: `STAGE_1`–`STAGE_4` (`SINGLE_WORD`, `FULL`), `STAGE_5`–`STAGE_8` (`MULTI_WORD`, shuffled, `FULL`/`ON_ERROR`), `STAGE_9` (`MULTI_WORD`, `isOrderedPassage: true`, `"ด่าน 9: เรียงความชีวิตประจำวัน (พิมพ์ต่อเนื่องตามวรรคตอน)"`), `STAGE_10` (`MULTI_WORD`, `isOrderedPassage: true`, `hasPersonalization: true`, `"ด่าน 10: เรียงความแนะนำตัวและประยุกต์ใช้จริง"`), and `PRETEST_A`/`POSTTEST_A`/`POSTTEST_B` (`MULTI_WORD`, `isOrderedPassage: false`, `guideMode: 'NONE'`, strictly non-personalized).
  - Standardized `line-height: 2.1 !important` with `Noto Sans Thai`, `letter-spacing: 0 !important`, `word-spacing: 0 !important`, and `"ccmp" 1, "mark" 1, "mkmk" 1` across both engines' flat `<span class="thai-cluster">` nodes.
  - Added 3rd HUD engine badge state (`"โหมดพิมพ์เรียงความต่อเนื่อง"`) for ordered passage stages alongside `"โหมดฝึกทีละคำ"` and `"โหมดพิมพ์ต่อเนื่อง (กดลบคำผิด)"`.
- **Upgrade 4 — Ordered Thai Essay Passages & Student Personalization (`js/words.js`, `js/game.js`):**
  - Exported pure helpers `numberToThaiText(num)` (`1..99` formal Thai words), `formatStudentNameTokens(fullName)` (strips parentheticals/dots/non-Thai punctuation, expands `ด.ช.`/`ด.ญ.` -> `เด็กชาย`/`เด็กหญิง`, normalizes `เเ`/`ํา`, returns space-free Thai tokens with `["นักเรียน"]` fallback), and `buildOrderedPassageTokens(stageId, student)` (expands `{STUDENT_NAME}` and `{STUDENT_NO_THAI}` without spaces).
  - Replaced `WORD_BANKS.STAGE_9` (69 sequential essay tokens) and `WORD_BANKS.STAGE_10` (60 sequential personalized essay tokens) with canonical Thai Unicode verified against `KEDMANEE_CHAR_MAP` (`0` unmapped chars, `0` internal spaces, `0` malformed sequences).
  - Wired sequential non-shuffled queue refill (`<25` tokens for ordered passages, `<30` tokens for standard multi-word) in `js/game.js`, unconditionally disabling personalization & ordered passage mode during `PRETEST`/`POSTTEST`.
- **Upgrade 5 — Academic Reference Modal & Skill Sync (`js/research-info.js`, `.agent/skills/thai-typing-dev/SKILL.md`):**
  - Updated Tabs 1, 2, 4, Chapter 3 copyable summary, and `SKILL.md` Section 5 to document the **3-Phase Progressive Scaffolding** architecture, Stage 10 personalization, standardized non-personalized tests, and unified anti-inflation scoring formulas.

---

## 3. Previous Updates (Revision 10 — Dual-Engine Thai Typing Architecture)

- **Stage Typing Style Config (`js/config.js`):**
  - Added `typingStyle` to all 13 `STAGES`: `STAGE_1`–`STAGE_4` (`'SINGLE_WORD'`), `STAGE_5`–`STAGE_10` (`'MULTI_WORD'`), and `PRETEST_A`/`POSTTEST_A`/`POSTTEST_B` (`'MULTI_WORD'`, `guideMode: 'NONE'`).
  - Added `getEffectiveTypingStyle(session)` in `js/game.js` resolving stage config while unconditionally forcing `'MULTI_WORD'` + `guideMode = 'NONE'` for `PRETEST` and `POSTTEST`.
- **Dual Typing Canvas & Unified OpenType Thai Shaping (`index.html`, `css/style.css`, `js/game.js`):**
  - Mounted both `#single-word-zone` (bright Focus Word card + combining-mark pill strip + 2 preview words) and `#multi-word-zone` (dark slate `#1e293b` 3-line Monkeytype canvas + yellow caret + fixed-height Helper Strip) above the shared interactive Kedmanee keyboard (`100vh` zero-scroll fit on `1280x720`–`1920x1080`).
  - Added compact Screen 3 HUD mode badge (`#hud-engine-badge`) displaying `"โหมดฝึกทีละคำ"` (`SINGLE_WORD`) or `"โหมดพิมพ์ต่อเนื่อง (กดลบคำผิด)"` (`MULTI_WORD`).
  - Enforced ONE flat `<span class="thai-cluster">` text node per `Intl.Segmenter` grapheme cluster across BOTH engines (`Noto Sans Thai`, `letter-spacing: 0 !important`, `word-spacing: 0 !important`, `line-height >= 2.0`, `font-feature-settings: "ccmp" 1, "mark" 1, "mkmk" 1`).
  - **Engine A (`SINGLE_WORD`):** Strict-Stop cursor advance on exact match, auto word advance on last char, zero Spacebar/Backspace needed.
  - **Engine B (`MULTI_WORD`):** Must-Fix `Backspace` inside active word only (non-penalizing), `Spacebar` word validation (excluded from `correct_chars`/`total_keystrokes`), `+3` overflow cap (`#ef4444`), 4-color cluster states, smooth row scrolling, continuous `<35` word refill, combining-mark pills in `STAGE_5`–`STAGE_7`, and Research Integrity Lock in `PRETEST`/`POSTTEST` (hiding keyboard guides & sequence pills, showing only minimal neutral hint if Spacebar is blocked).
  - **Unified Cheat-Proof Scoring:** Identical formulas across both engines (`SINGLE_WORD`: `singleCorrectChars`; `MULTI_WORD`: `completedCorrectChars + activeLeadingCorrectChars`) preserving all 18 `submit_typing_log` RPC params, offline queue, Language Guard, CapsLock Guard, and Live Key Debugger (`F2` / `Ctrl+Alt+D` / `"ตรวจปุ่ม"`).
- **Academic Reference Modal & Skill Sync (`js/research-info.js`, `.agent/skills/thai-typing-dev/SKILL.md`):**
  - Updated Tabs 1, 2, 4, Chapter 3 Copy text, and `SKILL.md` Section 5 to document the **2-Phase Scaffolding Design** (Phase 1 `STAGE_1`–`STAGE_4` Single-Word Strict-Stop + Phase 2 `STAGE_5`–`STAGE_10` & `PRETEST`/`POSTTEST` Inline Multi-Word Must-Fix Backspace, both guaranteeing `Uncorrected Errors = 0` with identical scoring formulas).

---

## 3. Previous Updates (Revision 9 — Monkeytype-Style Inline Multi-Word Engine + Must-Fix Backspace)

- **Virtual Keyboard Upgrade (`js/keyboard.js`, `css/style.css`, `js/sound.js`):**
  - Upgraded physical `Backspace` key (`code: 'Backspace'`, wider `1.9` flex cap, Lucide `deleteKey` SVG + `ลบ` label + `"กดลบ"` badge) at the right end of Row 1 next to `Equal` (`ช/๙`) and added `"เว้นวรรค"` badge on `Space`.
  - Added `highlightBackspace()` (amber/red gradient highlight + `"กดลบ"`) and `highlightSpace()` (emerald/sky gradient highlight + `"เว้นวรรค"`), strictly disabled when `guideMode === 'NONE'` in `PRETEST`/`POSTTEST`.
  - Added neutral key press flash (`key-press-neutral`) and Web Audio `soundEngine.playBackspace()` subtle tick; tuned compact `@media (max-height: 760px)` sizing so canvas + keyboard fit cleanly inside `100vh` on `1280x720`–`1920x1080`.
- **Inline Multi-Word Typing Canvas & Must-Fix Backspace Engine (`index.html`, `css/style.css`, `js/game.js`):**
  - Replaced Screen 3 single-word focus box with dark slate Monkeytype canvas (`#1e293b`, `max-w-5xl`, 3 visible lines, smooth `translate3d` upward row scrolling on line transition after line 1, continuous word appending whenever `<35` upcoming words remain).
  - Enforced strict Thai OpenType typography (`Noto Sans Thai`, `font-weight: 500`, `clamp(1.75rem, 2.6vw, 2.25rem)`, `letter-spacing: 0 !important`, `word-spacing: 0 !important`, `line-height: 2.15 !important`, `font-feature-settings: "ccmp" 1, "mark" 1, "mkmk" 1`) with strictly ONE flat `<span class="mt-cluster">` text node per `Intl.Segmenter` grapheme cluster.
  - Implemented 4-color state feedback (untyped `#64748b`, active correct `#4ade80`, active wrong `#f87171` + bottom underline, overflow up to `+3` chars `#ef4444`, completed words `#f8fafc`) and smooth animated `2.5px` yellow caret (`#facc15`, blinking before first keystroke and steady while typing).
  - Implemented Must-Fix Backspace (`e.code === 'Backspace'` deletes inside active word only without counting as `error_keystrokes` or entering completed white words) and `Spacebar` word validation (`e.code === 'Space'` advances only when `typedChars.join('') === expectedWord`, shaking + hinting + highlighting `Backspace` when blocked; Spacebar excluded from `correct_chars` and `total_keystrokes`).
  - Added fixed-height Helper Strip (`#typing-helper-strip`) showing combining-mark pills (`[ส] [◌ิ] [◌่]`) ONLY when `guideMode !== 'NONE'` and active cluster >1 char with no error, red/amber error hint when typo exists or Spacebar blocked, and strictly hiding sequence pills in `PRETEST`/`POSTTEST`.
  - Implemented cheat-proof scoring (`correct_chars = completedCorrectChars + activeCorrectPrefix`, `total_keystrokes = correct_chars + error_keystrokes`) preserving 100% of the existing 18 `submit_typing_log` RPC params, offline `localStorage` queue, Language Guard, CapsLock Guard, and Live Key Debugger (`F2` / `Ctrl+Alt+D` / `"ตรวจปุ่ม"`).
- **Academic Reference Modal & Skill Sync (`js/research-info.js`, `.agent/skills/thai-typing-dev/SKILL.md`):**
  - Updated Tabs 1, 2 (academic rationale), 4 (controls), Chapter 3 Copy text, and `SKILL.md` Section 5 to document the Inline Multi-Word + Must-Fix Backspace engine, `Backspace`/`Spacebar` exclusion, and anti-inflation `correct_chars` formula.

---

## 3. Previous Updates (Revision 8 — Session Terminology & Atomic Edit Session Upgrade)

- **Upgrade 1 — "ครั้งที่" Session Terminology Across All UI (`index.html`, `js/game.js`, `admin.html`, `js/admin.js`, `dashboard.html`, `js/dashboard.js`):**
  - Kept database column `week_no` 100% unchanged in all Supabase queries, RPC arguments, and raw CSV keys (zero schema breaking changes).
  - Replaced all visible Thai labels from `"สัปดาห์ที่"` / `"สัปดาห์"` to `"ครั้งที่"` / `"รายครั้ง"` across Create Session (`"ครั้งที่ (0 = Pretest, 1, 2, ...)"`), Active Session card, Live Monitor, Past Sessions table, Delete Session modal, Student Screen 2 & Screen 4 banners, Dashboard Learning Curve (`"ครั้งที่ 0 (Pretest)"`, `"ครั้งที่ 1"`, X-axis title `"ครั้งที่ดำเนินการ"`), and Student Summary Modal session history table.
- **Upgrade 2 — Edit Session Modal with Atomic DB Sync (`js/icons.js`, `admin.html`, `js/admin.js`):**
  - Added Lucide-style `pencil` inline SVG to `js/icons.js`.
  - Added `"แก้ไขรอบ"` button (`pencil` SVG) on both the Active Session Hero Card and every row of the Past Sessions table.
  - Built `#edit-session-modal` showing read-only `session_id` badge, live `typing_logs` count notice for the session, editable fields (`week_no`, `session_date`, `mode`, `stage_id`, `duration_sec`, `session_pin` + `"สุ่มใหม่"`), calling Supabase RPC `update_session_details({ p_session_id, p_session_date, p_week_no, p_mode, p_stage_id, p_duration_sec, p_session_pin })`.
  - Mapped RPC errors (`ACTIVE_PIN_CONFLICT`, `INVALID_PIN_FORMAT`, `INVALID_DURATION`, `SESSION_NOT_FOUND`, etc.) to clear Thai feedback, displayed `"บันทึกสำเร็จ (อัปเดตข้อมูลนักเรียนในรอบนี้ครบ X รายการ)"`, and refreshed Active Card, Live Monitor, and Past Sessions immediately on save.

## 3. Previous Updates (Revision 7 — Dashboard Strict-Stop Diagnostic & Student Summary)

- **`js/icons.js`:** Added Lucide-style inline SVGs `eye`, `target`, `trendingUp`, `award`, and `fileSpreadsheet` (zero emojis across all files).
- **Shared Research Info Modal (`dashboard.html`, `js/dashboard.js`):** Mounted `initResearchInfoModal()` and added `"ข้อมูลละเอียด"` (`bookOpen` SVG) button in the top navbar opening `openResearchInfoModal('formulas')`.
- **Thai Combining-Mark Formatting:** Exported `formatThaiKeyLabel(ch)` prefixing Thai combining marks (`\u0E31`, `\u0E34-\u0E3A`, `\u0E47-\u0E4E`) with `◌` and mapping `' '` to `'Spacebar'` across Chart 3, Summary Table weak key column, and Student Summary Modal.
- **4 Strict-Stop KPI Cards:** Upgraded to display (1) Net WPM & Net CPM (`Net WPM * 5`) with Mean/S.D./Median (Min–Max), (2) Accuracy % with Mean/S.D./Median (Min–Max), (3) Class Mean Gross WPM vs Net WPM & `Speed Loss = Gross WPM - Net WPM`, and (4) Sessions, Attendance %, and total `eng_lang_warnings`.
- **5th Chart — Speed x Accuracy 4-Quadrant Diagnostic Scatter Plot:** Added full-width interactive Chart.js scatter plot with custom inline quadrant plugin (dashed `X = Class Median Net WPM`, `Y = 85%`, 4 coaching quadrant labels & tints, student number annotations), `ข้อมูลล่าสุด / Posttest` vs `Pretest` toggle, white-background PNG download, 4-card quadrant count strip, and click-to-open student summary.
- **Upgraded Summary Table & Teacher Student Summary Modal (`ใบสรุปผลรายบุคคลสำหรับครู`):** Added `ปุ่มพลาดมากสุด`, `กลุ่มพฤติกรรม`, and `"ดูสรุป"` (`eye` SVG) opening a detailed modal with 4 stat tiles, auto-generated Thai coaching note, Top 5 weak keys progress bars, full session history table, and `"คัดลอกสรุปรายบุคคล"`.
- **Upgraded Research Exports & Native MS Word Chapter 4 Table (`dashboard.html`, `js/dashboard.js`):** Added `speed_loss_wpm` to Raw Logs CSV; expanded Pre-Post Paired CSV to 17 SPSS/Jamovi columns (`pre/post gross_wpm, net_wpm, net_cpm, acc_pct, diff_net_wpm, diff_acc_pct, practice_count, total_eng_warnings`); upgraded `"คัดลอกตารางสถิติ (บทที่ 4)"` to write rich `text/html` + `text/plain` via `ClipboardItem` (with `contenteditable` + `execCommand('copy')` fallback) producing a native 3-line APA MS Word table in `TH SarabunPSK` 16pt (auto-omitting empty `N === 0` comparison rows and blanking repeated variable labels when both periods exist); added 1-click `"ดาวน์โหลดตาราง Word (.doc)"` (`chapter4_stats_table.doc`, A4 2.54cm margins).

## 3. Previous Updates (Revision 6 — Reusable `js/research-info.js`)

- **`js/icons.js`:** Added crisp Lucide-style inline SVGs `bookOpen`, `info`, `calculator`, and `clipboardCheck` (alongside existing `shieldCheck`, `x`, `copy`, `check`) with zero emojis.
- **`js/research-info.js`:** Created standalone reusable module exporting `initResearchInfoModal()` and `openResearchInfoModal(defaultTab = 'variables')` (ready to mount on `dashboard.html` in one call):
  - **Tab 1 (ตัวแปรทั้งหมด):** 3-tier operational definitions covering Primary Dependent Variables (`Net WPM`, `Accuracy %`), Supplementary Speed Metrics (`Gross WPM`, `Gross CPM`, `Net CPM`), and all 11 raw/context database columns (`typing_logs` & `students`).
  - **Tab 2 (สูตรคำนวณทั้งหมด):** Clean HTML fraction formula cards (offline-safe, zero MathJax CDN) for `Duration (min)`, `Gross CPM`, `Net CPM`, `Gross WPM`, `Net WPM`, `Accuracy %`, `Net WPM = Gross WPM * (Accuracy % / 100)`, plus the highlighted academic rationale explaining Strict-Stop Mode and avoiding Floor Effect.
  - **Tab 3 (ตัวอย่าง & ทดลองคำนวณ):** Side-by-side worked examples (Cases A & B in 180s) plus live interactive Formula Simulator (`sec=180`, `correct=123`, `errors=30`) computing all 7 outputs and step-by-step arithmetic in real time.
  - **Tab 4 (กลไกควบคุมความเที่ยงตรง):** 6 numbered academic research-integrity controls (Strict-Stop & Canonical Thai Unicode, Language Guard, Research Integrity Lock, First-Keystroke Timer, Session PIN & One-Attempt Lock, Inclusive Classroom & IEP Filter).
  - **Copy for Chapter 3:** Footer button `"คัดลอกเนื้อหาสรุปสำหรับบทที่ 3"` copies formal plain-text summary for MS Word / Google Docs with brief `"คัดลอกเรียบร้อย"` feedback.
- **`admin.html` & `js/admin.js`:** Added `"ข้อมูลละเอียด"` button (`bookOpen` SVG) in the logged-in header nav bar wired to `openResearchInfoModal('variables')`.

## 3. Previous Fixes (Revision 5 — Strict-Stop Net WPM / Net CPM Formula)

- **Scoring Formula Fix (`js/game.js`, `.agent/skills/thai-typing-dev/SKILL.md`):**
  - Eliminated the 5-character-per-error double penalty (`grossWpm - errorKeystrokes / durationMin`) that collapsed Net WPM to `0.0` at Accuracy <= 80% in Strict-Stop mode (where all errors are already corrected before advancing).
  - Updated both live HUD (`updateLiveMetricsUI`) and final submission payload (`buildSubmissionPayload`) to: `grossCpm = totalKeystrokes / durationMin`, `netCpm = correctChars / durationMin`, `grossWpm = (totalKeystrokes / 5) / durationMin`, `netWpm = (correctChars / 5) / durationMin`, `accuracyPct = totalKeystrokes > 0 ? (correctChars / totalKeystrokes) * 100 : 0` (rounded to 2 decimal places for `submit_typing_log`).
  - Synced `.agent/skills/thai-typing-dev/SKILL.md` Section 5 to prevent future regression.

## 3. Previous Upgrades (Revision 4 — Shifted Key Hardening, Dynamic Roster RPCs & Zero Hardcoded Counts)

1. **Upgrade 1 — Bulletproof Thai Shifted Key Handling, CapsLock Guard & Live Key Debugger (`js/keyboard.js`, `js/game.js`, `index.html`, `js/icons.js`):**
   - Exported `KEDMANEE_CODE_MAP` and `resolveKedmaneeChar(eventCode, shiftKey)` from `js/keyboard.js`.
   - Removed `'Process'` and `'Unidentified'` from `IGNORED_KEYS`; `keydown` is never blocked on `event.isComposing` unless `event.key === 'Dead'`.
   - Added physical `event.code` + `event.shiftKey` resolution fallback when `event.key` is `'Process'`/`'Unidentified'`/empty, OR when `event.code` and `event.shiftKey` match the expected Thai target key while `event.key` is not a Latin letter (`!/^[a-zA-Z]$/.test(event.key)`), fixing quirky Windows/Chrome `Shift+KeyF` (`โ`) and other shifted Thai keys without breaking the English-language guard.
   - Added `CapsLock` detection (`event.getModifierState('CapsLock')`) showing an amber `alertTriangle` SVG banner (`"ปุ่ม Caps Lock เปิดอยู่! กรุณากดปิด Caps Lock (ไม่งั้นปุ่มยกแคร่จะสลับด้าน)"`) without penalizing accuracy when the inverted shift layer of the target key is pressed.
   - Prevented default browser actions on active typing / `Shift+Key` / `Space` / `Slash` / `Quote` while preserving `F5`, `F12`, `Ctrl+R`, and `Ctrl+Alt+D`.
   - Added Live Key Debugger bar (`#key-debug-bar`) toggled via `(e.ctrlKey && e.altKey && e.code === 'KeyD') || e.code === 'F2'` (layout-independent `event.code`, works before timer starts) OR 1-click `"ตรวจปุ่ม"` SVG button (`#hud-debug-btn`) next to the Mute button in Screen 3 HUD, displaying live `key`, `code`, `shiftKey`, `capsLock`, `isComposing`, `resolvedChar`, `expectedChar`, plus a horizontal strip of the last 5 keydown events.
2. **Upgrade 2 — Student Add / Reorder / Delete & Auto-Renumber RPCs (`admin.html`, `js/admin.js`):**
   - Added compact Add Student form calling `add_student({ p_full_name, p_default_shift, p_is_iep_excluded })`.
   - Added Move Up / Move Down SVG buttons per row + `"บันทึกลำดับเลขที่ใหม่"` button (with `"แบ่งผลัด 1 / ผลัด 2 ครึ่งต่อครึ่งอัตโนมัติ"` checkbox) calling `reorder_students({ p_student_ids, p_rebalance_shifts })`.
   - Added Delete Student (`trash2` SVG) button per row opening `#delete-student-modal` with the exact renumbering warning and default-checked shift rebalance checkbox, calling `delete_student_and_renumber({ p_student_id, p_rebalance_shifts })` and immediately refreshing roster, live monitor, and session stats.
   - Refactored `saveAllStudents()` to update only `{ full_name, default_shift, is_iep_excluded }` so `student_no` is never modified directly from client JS.
   - Updated Bulk Paste helper to dynamically match the current roster size (`N`).
3. **Upgrade 3 — Dynamic Roster Counts & Shift Ranges Everywhere (`js/config.js`, `index.html`, `js/game.js`, `admin.html`, `js/admin.js`, `dashboard.html`, `js/dashboard.js`):**
   - Added shared `resolveStudentShift()` and `getShiftGroupMeta()` helpers in `js/config.js`.
   - Removed all hardcoded `22`, `1–11`, and `12–22` labels/fallbacks across all 3 pages; shift titles (`ผลัดที่ 1 (เลขที่ min–max)`), counts, progress badges, dashboard KPIs, attendance denominators, Chart 2 subtitle/X-axis, and CSV exports now dynamically compute from live Supabase roster data.

## 3. Previous Fixes (Revision 3 — Thai Combining-Mark Hardening)

- **Hardened Single-Text-Node Grapheme Rendering & `Noto Sans Thai` OpenType Shaping (`index.html`, `css/style.css`, `js/game.js`):**
  - Loaded `Noto Sans Thai` (`wght@500;600;700`) via Google Fonts in `index.html` and removed `font-bold` / `flex` blockification / any `tracking-*` utility class from `#current-word-display`.
  - Applied strict OpenType shaping CSS to `.thai-word-display, .thai-cluster`: `font-family: 'Noto Sans Thai', 'Sarabun', sans-serif; font-weight: 600; letter-spacing: 0 !important; word-spacing: 0 !important; line-height: 2 !important; font-kerning: normal; text-rendering: optimizeLegibility; font-feature-settings: "ccmp" 1, "mark" 1, "mkmk" 1;`.
  - Updated `renderWordZone()` in `js/game.js` to construct each Thai grapheme cluster via `document.createElement('span')` + `span.textContent = cluster.text` (`replaceChildren(frag)`), guaranteeing strictly ONE unbroken text node and ONE uniform color per cluster (`done`: `#059669`, `active`: `#2563eb` + `#dbeafe` + `.animate-word-shake` on error, `pending`: `#0f172a`) so Chromium HarfBuzz `mkmk` positioning never drops stacked tone marks onto vowels.
  - Kept the full character-by-character pill bar (`#char-step-strip`) directly below the focus word (`[ส] [◌ิ] [◌่] ...`) to show exact sub-character keystroke progress.

## 3. Previous Targeted Fixes (Revision 2)

1. **Fix 1 — Native Thai Vowel & Tone Mark Stacking + Word Normalization (`css/style.css`, `js/game.js`, `index.html`, `js/words.js`):**
   - Replaced per-character splitting in `#current-word-display` with Thai Grapheme Cluster grouping via `Intl.Segmenter('th', { granularity: 'grapheme' })` (+ regex fallback and `ำ` U+0E33 merging so `น้ำ`, `สิ่`, `ล้`, `ขึ้` each live inside ONE contiguous `<span>` text node).
   - Removed `tracking-wider` on `#current-word-display` and enforced `letter-spacing: 0 !important; font-feature-settings: "ccmp" 1, "mark" 1, "mkmk" 1; line-height: 1.9 !important;` with generous `py-4` vertical padding.
   - Mapped each cluster to `[startIdx, endIdx]` while preserving strict character-by-character `Array.from(word)` validation. Added the compact Combining-Mark Sequence Bar below the focus word whenever the active cluster has >1 character (prefixing combining marks with `◌` and maintaining a fixed `min-h-[30px]` placeholder when length is 1 to eliminate layout jump).
   - Audited 100% of words across all 13 `WORD_BANKS` for canonical Thai Unicode order (`0` malformed sequences, `0` double `เเ`, `0` decomposed `ำ`).
2. **Fix 2 — 100% Inline SVG Icons (`js/icons.js`, `index.html`, `admin.html`, `dashboard.html`, `js/keyboard.js`, `js/game.js`, `js/admin.js`, `js/dashboard.js`):**
   - Created `js/icons.js` exporting Lucide-style `icon(name, className)` covering all 25 required icons plus UI/keyboard utility icons.
   - Replaced 100% of emojis and arrow/check/cross/star/triangle/keycap text symbols across every HTML and JS file with crisp inline SVGs.
3. **Fix 3 — Delete Session (`ลบรหัสรอบ`) & Copy PIN (`คัดลอกรหัส`) (`admin.html`, `js/admin.js`):**
   - Added `"ลบรหัสรอบ"` (`trash2` SVG) on both the Active Session Hero Card and every row in the Past Sessions table, opening `#delete-session-modal` showing `session_id`, `session_pin`, and the permanent `ON DELETE CASCADE` warning before executing `supabase.from('sessions').delete().eq('session_id', sessionId)` and refreshing all views.
   - Added `"คัดลอกรหัส"` (`copy` SVG) next to the 4-digit PIN on both the Active Session Hero Card and every Past Sessions row with `"คัดลอกแล้ว"` (`check` SVG) feedback.
4. **Fix 4 — Full Student Names Without Truncation (`index.html`, `js/game.js`):**
   - Changed `#shift1-grid` and `#shift2-grid` inside the side-by-side shift containers (`lg:grid-cols-2`) to `grid-cols-1 gap-2`.
   - Removed `truncate` / `whitespace-nowrap` from student names in favor of `whitespace-normal break-words text-left leading-snug`, compact `py-2.5 px-3.5` padding, `chevronRight` SVG on available cards, and compact `"เล่นครบแล้ว"` pill with `check` SVG on completed rows.

---

## 3. Automated Verification Checklist

- [x] **Preserve `.github/workflows/keep-alive.yml`:** Confirmed 100% untouched.
- [x] **JS Syntax Check:** `node --check` passed across all 8 ES modules (`js/icons.js`, `js/config.js`, `js/sound.js`, `js/words.js`, `js/keyboard.js`, `js/game.js`, `js/admin.js`, `js/dashboard.js`).
- [x] **Zero Emojis / Text Symbols:** Regex audit across all HTML, CSS, and JS files confirmed `0` emojis and `0` forbidden arrow/check/cross/star/triangle symbols (only `◌` U+25CC retained for combining-mark key/step prefixes).
- [x] **Icon Integrity:** All 25 required icons in `js/icons.js` and every `icon(...)` invocation across JS modules verified non-empty.
- [x] **Thai Grapheme Cluster & Canonical Unicode Audit:** Every word in all 13 `WORD_BANKS` verified for canonical order, 100% `KEDMANEE_CHAR_MAP` coverage, and exact `Array.from(word)` index alignment after grapheme segmentation.
- [x] **DOM Integrity & RPC Contract:** Zero missing DOM IDs across `index.html`/`admin.html`/`dashboard.html`; `verify_session_and_get_roster` and all 18 `submit_typing_log` params preserved verbatim; `sessions.delete().eq('session_id', ...)` wired with confirmation modal.
