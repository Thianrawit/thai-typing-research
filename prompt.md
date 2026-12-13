# Master Prompt: Add Single-Session Reset Feature (Clear Logs for Specific Room Only)

Implement a secure **"รีเซ็ตข้อมูลรอบ" (Reset Session Data)** feature in the Teacher Admin Panel (`admin.html` & `js/admin.js`), placed directly next to the manual Refresh button in the Active Session / Live Monitor section (and optionally accessible per session), allowing the teacher to clear all recorded student typing logs (`typing_logs`) for **that specific session only** when an error occurs during a class session—while keeping the room itself open (or intact) and strictly isolating all other sessions.

**STRICT EXECUTION RULE:** Follow `@.agent/skills/thai-typing-dev/SKILL.md` at 100% (SILENT EXECUTION MODE: zero step-by-step narration, batch edits, inline SVG vectors only with ZERO emojis, update `ReviewIDE.MD` at the end, and emit a concise final chat summary <= 6 lines).

---

## 1. Safety & Database Isolation Rules (CRITICAL)
- **Target Scope:** Delete rows ONLY from `public.typing_logs` matching the exact target `session_id` (`supabase.from('typing_logs').delete().eq('session_id', targetSessionId)`).
- **Strict Isolation Guard:**
  - NEVER run a delete query without an explicit, non-empty `.eq('session_id', targetSessionId)` filter (also required by Supabase `pg_safeupdate`).
  - NEVER touch `typing_logs` belonging to any other `session_id`.
  - NEVER delete the row in `public.sessions` itself—the room PIN, stage, duration, and `is_active` state must remain intact so students can immediately re-enter or re-play that same room cleanly after the reset.
- **RLS Compatibility:** Teacher is authenticated via Supabase Auth (`authenticated` role), which already has `FOR ALL TO authenticated` policy on `public.typing_logs`.

---

## 2. UI Placement & Iconography (`admin.html`, `js/icons.js`)
- **`js/icons.js`:** Ensure crisp Lucide-style inline SVG icons exist (zero emojis):
  - `rotateCcw` (circular counter-clockwise reset arrow) for the Reset button.
  - `alertTriangle` for the warning confirmation modal.
  - `trash2`, `x`, `check`, `refreshCw` (verify existing icons).
- **`admin.html` (Active Session / Live Monitor Header):**
  - Locate the manual **Refresh (`รีเฟรช`)** button in the Active Session / Live Monitor toolbar.
  - Place a compact, high-visibility warning/amber-red outline button **"รีเซ็ตห้อง"** (with `rotateCcw` SVG icon) **immediately next to the Refresh button**.
  - Disable the button gracefully (or show a clear tooltip/alert) if there is currently no active/selected session loaded.
  - (Optional Enhancement) Also add a compact `"รีเซ็ตข้อมูล"` action button on rows in the Past Sessions table if helpful, wired to the exact same confirmation modal and `session_id`.

---

## 3. Detailed Pre-Reset Confirmation Modal (`admin.html`, `js/admin.js`)
When the teacher clicks **"รีเซ็ตห้อง"**, NEVER delete immediately. Open a dedicated, clearly structured **Reset Session Confirmation Modal (`ยืนยันการรีเซ็ตข้อมูลเฉพาะห้องนี้`)** displaying full context of the target room before execution:

1. **Modal Header:**
   - Warning icon (`alertTriangle` in amber/red badge) + Title: `"ยืนยันการรีเซ็ตข้อมูลรอบการเล่น"`
   - Subtitle warning: `"การดำเนินการนี้จะล้างบันทึกคะแนนของนักเรียนทั้งหมดในห้องนี้เท่านั้น (ไม่กระทบห้องรหัสอื่น)"`

2. **Target Session Details Card (Dynamically Populated from the Target Session Object):**
   Display a clean 2-column key-value summary box showing every detail of the room about to be reset:
   - **รหัสห้อง (Session PIN):** Prominent 4-digit badge (e.g., `4829`) + small `session_id` reference tag
   - **ครั้งที่ (Session No.):** e.g., `ครั้งที่ 1` (rendered from `session.week_no`, using `"ครั้งที่"` per current UI standard)
   - **วันที่ (Date):** Formatted Thai date from `session.session_date`
   - **โหมดการทดสอบ (Mode):** Thai label for `session.mode` (`ทดสอบก่อนเรียน (PRETEST)`, `ฝึกทักษะ (PRACTICE)`, or `ทดสอบหลังเรียน (POSTTEST)`)
   - **แบบทดสอบ / ด่านที่ใช้ (Stage / Test Set):** Full Thai title from `STAGES` matching `session.stage_id` (e.g., `STAGE_1 — ด่านที่ 1: แป้นเหย้าพื้นฐาน`)
   - **เวลาที่ใช้ (Duration):** e.g., `300 วินาที (5 นาที)` formatted from `session.duration_sec`
   - **จำนวนข้อมูลนักเรียนที่จะถูกล้าง:** Live count badge showing exact number of submitted student records in this room (e.g., `พบข้อมูลบันทึกคะแนนในห้องนี้จำนวน X รายการ (จากทั้งหมด 22 คน)`)

3. **Safety Confirmation Guard & Action Buttons:**
   - Require explicit confirmation: either a 4-digit PIN re-entry check (`พิมพ์รหัสห้อง 4 หลัก [XXXX] เพื่อยืนยัน`) OR a mandatory confirmation checkbox (`"ฉันตรวจสอบข้อมูลห้องด้านบนแล้ว และยืนยันที่จะล้างข้อมูลเฉพาะห้องรหัส XXXX เท่านั้น"`) that enables the red confirm button only when checked/matched.
   - **Cancel Button:** `"ยกเลิก"` (closes modal safely with zero changes).
   - **Confirm Reset Button:** `"ยืนยันรีเซ็ตข้อมูลห้องนี้"` (red danger button with `rotateCcw` SVG icon; shows loading state `"กำลังล้างข้อมูล..."` during execution).

---

## 4. Execution Flow & Post-Reset Refresh (`js/admin.js`)
1. Validate `targetSessionId` is a non-empty string and verify the user passed the modal confirmation guard.
2. Execute the scoped delete in Supabase:
   ```js
   const { error } = await supabase
     .from('typing_logs')
     .delete()
     .eq('session_id', targetSessionId);
   ```
3. Handle errors gracefully with a clear Thai error alert if network/RLS fails.
4. On success:
   - Close the Reset Confirmation Modal.
   - Show a clear Thai success notification banner/toast: `"รีเซ็ตข้อมูลห้องรหัส [PIN] เรียบร้อยแล้ว — สถานะนักเรียนทั้ง 22 คนกลับสู่สถานะรอเล่น (ห้องอื่นไม่ได้รับผลกระทบ)"`.
   - Immediately refresh the **Live Monitor** (all 22 student cards reset to `"ยังไม่เล่น"` / `0 / 22 คน`), **Active Session stats**, and **Past Sessions table** so the teacher sees the clean slate immediately.

---

## 5. Final Verification Checklist (Perform Silently)
1. Confirm the Reset button sits cleanly right next to the Refresh button in `admin.html` without wrapping awkwardly on desktop (`1280x720`–`1920x1080`).
2. Confirm ZERO emojis are used anywhere (inline SVGs only).
3. Confirm the confirmation modal displays: **รหัสห้อง (PIN), ครั้งที่, วันที่, โหมด, แบบทดสอบ/ด่านที่ใช้, เวลาที่ใช้, และจำนวนรายการที่จะถูกลบ**.
4. Confirm `.eq('session_id', targetSessionId)` is strictly enforced so no other `session_id` can ever be affected.
5. Update `ReviewIDE.MD` and provide a concise final summary in chat (<= 6 lines).