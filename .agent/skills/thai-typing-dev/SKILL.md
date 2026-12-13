---
name: thai-typing-dev
description: Ultra token-efficient development rules, exact Supabase contract, Thai Kedmanee keymap, and research-grade specs for the Grade 6 Thai Typing Research Web App (GitHub Pages + Supabase).
---

# Thai Typing Research App — Development & Token-Saving Skill

## 1. Extreme Token-Saving Execution Protocol (MANDATORY)

- **SILENT EXECUTION MODE:** Execute all file creation/edits directly via tools with **ZERO** step-by-step narration, **ZERO** status updates between tool calls, **ZERO** greetings/filler, and **ZERO** echoing of written code into chat.
- **BATCH OPERATIONS:** Read existing files once at the start (preserve `.github/workflows/keep-alive.yml` untouched). Write complete, production-ready files cleanly in minimal turns without redundant rewrites.
- **SINGLE FINAL REPORT ONLY:** Do NOT speak until every file is created and verified. At the very end:
  1. Write/update `ReviewIDE.MD` with the file list, architecture summary, verification checklist, and deployment/testing steps.
  2. Output **at most 8 concise lines** in chat stating completion status, critical warnings (if any), and pointing to `ReviewIDE.MD`.

## 2. Hard Technical Constraints

- **Zero-Build Static Architecture:** Pure HTML5 + Tailwind CSS (CDN) + Vanilla JavaScript (`type="module"`) + Chart.js (CDN) + `@supabase/supabase-js@2` (ESM CDN). Must run directly on GitHub Pages with no Node.js/Vite build step.
- **Low-Spec PC Performance:** Must run at smooth 60 FPS on 8–10 year old school computers (Chrome/Edge). No heavy frameworks, no external audio `.mp3` files (use Web Audio API only).
- **Typography:** Load `Sarabun` from Google Fonts with Thai subset + system fallback (`'Sarabun', 'Noto Sans Thai', sans-serif`) so Thai above/below vowels and tone marks never clip or overlap.
- **Supabase Auth & Key Security:**
  - Use `createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)` from `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm`.
  - NEVER send `sb_publishable_...` inside a manual `Authorization: Bearer` header.
  - NEVER embed teacher passwords or `service_role`/`sb_secret_` keys anywhere in the codebase.
  - Teacher authentication on `admin.html` and `dashboard.html` MUST use `supabase.auth.signInWithPassword()`.
  - Student pages (`index.html`) NEVER log into Supabase Auth; they ONLY call the two public RPC functions below.

## 3. Existing Supabase Database Contract (DO NOT ALTER SCHEMA)

The database is already deployed in Supabase (`Southeast Asia - Singapore`). Match every table, column, and RPC parameter name **EXACTLY**:

- **URL:** `https://gjmfchkhcfvncxpwhghw.supabase.co`
- **Publishable Key:** `sb_publishable_BLEX42FKoblQ220aKMgGcQ_JPqb9YnQ`
- **Tables (Teacher authenticated RLS full access):**
  - `students`: `student_id` (TEXT PK `'P601'..'P622'`), `student_no` (INT `1..22`), `full_name` (TEXT), `default_shift` (INT `1|2`), `is_iep_excluded` (BOOLEAN)
  - `sessions`: `session_id` (TEXT PK), `session_date` (DATE), `week_no` (INT), `mode` (`'PRETEST'|'PRACTICE'|'POSTTEST'`), `stage_id` (TEXT), `session_pin` (TEXT 4-digit), `duration_sec` (INT 30..1800), `is_active` (BOOLEAN)
  - `typing_logs`: `log_id` (UUID PK), `created_at`, `session_id`, `week_no`, `mode`, `stage_id`, `student_id`, `student_no`, `shift_no` (`1|2`), `duration_actual_sec`, `total_keystrokes`, `correct_chars`, `error_keystrokes`, `words_completed`, `gross_cpm`, `net_cpm`, `gross_wpm`, `net_wpm`, `accuracy_pct`, `max_combo`, `eng_lang_warnings`, `weak_keys_json` (JSONB), `device_tag` (TEXT). Unique `(session_id, student_id)`.
- **RPC 1:** `verify_session_and_get_roster({ p_pin })`
  - Returns `{ session: { session_id, session_date, week_no, mode, stage_id, duration_sec }, students: [{ student_id, student_no, full_name, default_shift, has_completed }] }`.
  - Possible error: `INVALID_OR_CLOSED_PIN`.
- **RPC 2:** `submit_typing_log({ p_pin, p_log_id, p_student_id, p_shift_no, p_duration_actual_sec, p_total_keystrokes, p_correct_chars, p_error_keystrokes, p_words_completed, p_gross_cpm, p_net_cpm, p_gross_wpm, p_net_wpm, p_accuracy_pct, p_max_combo, p_eng_lang_warnings, p_weak_keys_json, p_device_tag })`
  - Returns `{ status: 'saved' | 'already_saved', log_id }`.
  - Possible errors: `SESSION_CLOSED_OR_INVALID`, `STUDENT_NOT_FOUND`, `ALREADY_SUBMITTED`.

## 4. Verified Standard Thai Kedmanee Keymap (TIS 820-2538)

Use `event.code` strictly for physical key highlighting. NEVER hallucinate or swap keys:

- **Row 1:** `Backquote`: `['_', '%']` (badge: `~ สลับภาษา`), `Digit1`: `['ๅ', '+']`, `Digit2`: `['/', '๑']`, `Digit3`: `['-', '๒']`, `Digit4`: `['ภ', '๓']`, `Digit5`: `['ถ', '๔']`, `Digit6`: `['ุ', 'ู']`, `Digit7`: `['ึ', '฿']`, `Digit8`: `['ค', '๕']`, `Digit9`: `['ต', '๖']`, `Digit0`: `['จ', '๗']`, `Minus`: `['ข', '๘']`, `Equal`: `['ช', '๙']`
- **Row 2:** `KeyQ`: `['ๆ', '๐']`, `KeyW`: `['ไ', '"']`, `KeyE`: `['ำ', 'ฎ']`, `KeyR`: `['พ', 'ฑ']`, `KeyT`: `['ะ', 'ธ']`, `KeyY`: `['ั', 'ํ']`, `KeyU`: `['ี', '๊']`, `KeyI`: `['ร', 'ณ']`, `KeyO`: `['น', 'ฯ']`, `KeyP`: `['ย', 'ญ']`, `BracketLeft`: `['บ', 'ฐ']`, `BracketRight`: `['ล', ',']`, `Backslash`: `['ฃ', 'ฅ']`
- **Row 3:** `KeyA`: `['ฟ', 'ฤ']`, `KeyS`: `['ห', 'ฆ']`, `KeyD`: `['ก', 'ฏ']`, `KeyF`: `['ด', 'โ']`, `KeyG`: `['เ', 'ฌ']`, `KeyH`: `['้', '็']`, `KeyJ`: `['่', '๋']`, `KeyK`: `['า', 'ษ']`, `KeyL`: `['ส', 'ศ']`, `Semicolon`: `['ว', 'ซ']`, `Quote`: `['ง', '.']`
- **Row 4:** `KeyZ`: `['ผ', '(']`, `KeyX`: `['ป', ')']`, `KeyC`: `['แ', 'ฉ']`, `KeyV`: `['อ', 'ฮ']`, `KeyB`: `['ิ', 'ฺ']`, `KeyN`: `['ื', '์']`, `KeyM`: `['ท', '?']`, `Comma`: `['ม', 'ฒ']`, `Period`: `['ใ', 'ฬ']`, `Slash`: `['ฝ', 'ฦ']`
- **Modifiers:** `ShiftLeft`, `ShiftRight`, `Space`: `[' ', ' ']`

## 5. 3-Phase Dual-Engine Thai Typing & Research Integrity Rules

- **Shared Thai OpenType Shaping (Both Engines):** Every grapheme cluster (`Intl.Segmenter('th', { granularity: 'grapheme' })` + combining-mark regex fallback + `SARA AM` merging) MUST render as ONE flat `<span class="thai-cluster">` text node (NEVER nest inner spans inside a cluster) with `Noto Sans Thai`, `letter-spacing: 0 !important`, `word-spacing: 0 !important`, `line-height: 2.1 !important`, `font-feature-settings: "ccmp" 1, "mark" 1, "mkmk" 1`.
- **Phase 1 — Engine A `SINGLE_WORD` (`STAGE_1`–`STAGE_4`, `typingStyle: 'SINGLE_WORD'`, `isOrderedPassage: false`, `guideMode: 'FULL'`):**
  - Bright Focus Word card + 2 muted preview words + combining-mark sequence pill bar (`[ส] [◌ิ] [◌่]`). HUD badge: `"โหมดฝึกทีละคำ"`.
  - Strict-Stop Unicode matching: cursor advances ONLY on exact `typedChar === expectedChar`; wrong key increments `error_keystrokes` and `weak_keys_json[expectedChar]` without advancing; word auto-advances upon typing final char (no Spacebar/Backspace needed).
- **Phase 2 — Engine B `MULTI_WORD` Shuffled (`STAGE_5`–`STAGE_8`, `typingStyle: 'MULTI_WORD'`, `isOrderedPassage: false`, `guideMode: 'FULL'` on 5–7 / `'ON_ERROR'` on 8):**
  - Monkeytype dark slate canvas (`#1e293b`, `max-w-5xl`, 3 visible lines, smooth vertical row scroll after line 1, refill when `<30` upcoming tokens remain). HUD badge: `"โหมดพิมพ์ต่อเนื่อง (กดลบคำผิด)"`.
  - **4-Color States & Caret:** Untyped `#64748b`, active correct cluster `#4ade80`, active wrong cluster `#f87171` + red underline, overflow extra wrong chars (capped at `+3`) `#ef4444`, completed words `#f8fafc`, animated `2.5px` `#facc15` caret.
  - **`Backspace` (`e.code === 'Backspace'`):** Deletes last char inside active word only (cannot enter completed white words), NEVER increments `error_keystrokes` or `correct_chars`, plays neutral tick.
  - **`Spacebar` (`e.code === 'Space'`):** Advances ONLY when `typedChars.join('') === expectedWord` (turns word white, adds `expectedChars.length` to `completedCorrectChars`, increments `words_completed`; Spacebar NOT counted in `correct_chars` or `total_keystrokes`). Blocks + shakes + highlights `Backspace` (if guide enabled) when incomplete or containing red errors.
- **Phase 3 — Engine B `MULTI_WORD` Ordered Essay Passages (`STAGE_9`–`STAGE_10`, `typingStyle: 'MULTI_WORD'`, `isOrderedPassage: true`, `guideMode: 'ON_ERROR'`):**
  - HUD badge: `"โหมดพิมพ์เรียงความต่อเนื่อง"`. Uses `buildOrderedPassageTokens(stageId, student)` once at round start, strictly sequential (NEVER shuffled), appending another sequential pass when `<25` upcoming tokens remain.
  - `STAGE_10` (`hasPersonalization: true`) expands `{STUDENT_NAME}` via `formatStudentNameTokens(fullName)` (space-free sanitized Thai tokens, `ด.ช.`->`เด็กชาย`, `ด.ญ.`->`เด็กหญิง`) and `{STUDENT_NO_THAI}` via `numberToThaiText(studentNo)`.
- **Language Guard:** If expected char is Thai and `/^[a-zA-Z]$/.test(event.key)` (ignoring Ctrl/Alt/Meta combos), trigger non-blocking yellow warning banner `"ลืมเปลี่ยนภาษา! กดปุ่มตัวหนอน (~) มุมซ้ายบน"`, increment `eng_lang_warnings`, and DO NOT mutate `typedChars` or penalize `error_keystrokes` / `total_keystrokes`.
- **Cheat-Proof Scoring Formulas (Identical Across All 3 Phases, 5 chars = 1 Thai standard word, Uncorrected Errors = 0):**
  - `SINGLE_WORD`: `correctChars = singleCorrectChars` (matched chars)
  - `MULTI_WORD`: `correctChars = completedCorrectChars + activeLeadingCorrectChars` (matching prefix of active word up to first mismatch — prevents Backspace WPM inflation)
  - `totalKeystrokes = correctChars + errorKeystrokes`
  - `durationMin = Math.max(durationActualSec / 60, 1 / 60)`
  - `grossCpm = totalKeystrokes / durationMin`
  - `netCpm = correctChars / durationMin`
  - `grossWpm = (totalKeystrokes / 5) / durationMin`
  - `netWpm = (correctChars / 5) / durationMin`
  - `accuracyPct = totalKeystrokes > 0 ? (correctChars / totalKeystrokes) * 100 : 0`
  - Round decimals to 2 places before calling `submit_typing_log`.
- **Research Integrity Lock:** When `mode === 'PRETEST'` or `mode === 'POSTTEST'`, ALWAYS force `typingStyle = 'MULTI_WORD'`, `isOrderedPassage = false` (strictly non-personalized), and `guideMode = 'NONE'` — **DISABLE** virtual keyboard target/Shift/`Backspace`/`Space` highlights, **HIDE** combining-mark sequence pills completely (only minimal neutral Spacebar-blocked hint if needed), and preserve deterministic word order.
- **Offline-Resilient Submission:** Always persist pending result payload (with fixed `log_id = crypto.randomUUID()`) to `localStorage` BEFORE calling `submit_typing_log`. Retry automatically up to 3 times on network failure + expose manual Retry button. Flush queued logs on startup.
