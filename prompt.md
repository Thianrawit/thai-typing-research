# Patch Prompt: Natural Thai Phrase Spacing & Line-Wrapping for Stage 9–10 Passages

Apply this targeted patch on top of the existing 3-Phase Dual-Engine implementation in `js/words.js`, `css/style.css`, and `js/game.js`. Do NOT touch `STAGE_1`–`STAGE_8`, `PRETEST`/`POSTTEST`, `admin.html`, `dashboard.html`, or Supabase RPCs.

**STRICT EXECUTION RULE:** Follow `.agent/skills/thai-typing-dev/SKILL.md` at 100%.
- **SILENT EXECUTION MODE:** Zero step-by-step narration, minimal batch edits, inline SVG vectors only (ZERO emojis).
- Update `ReviewIDE.MD` at the end and emit a final chat summary of `<= 5 lines`.

---

## 1. Update Ordered Passages & Placeholder Expansion (`js/words.js`)

1. **Upgrade `buildOrderedPassageTokens(stageId, student)`:**
   - Support BOTH standalone tokens (`'{STUDENT_NAME}'`) and inline placeholders inside a phrase (`'เลขที่{STUDENT_NO_THAI}'`):
     - If token === `'{STUDENT_NAME}'`: splice in `formatStudentNameTokens(student?.full_name)` (e.g., `["เด็กชายกิตติพงษ์", "ใจดี"]`, keeping a natural space before the name, between first and last name, and after the last name).
     - Otherwise, replace any occurrence of `'{STUDENT_NO_THAI}'` inside the token with `numberToThaiText(Number(student?.student_no) || 1)` (e.g., `'เลขที่{STUDENT_NO_THAI}'` -> `'เลขที่หนึ่ง'`, `'เลขที่ยี่สิบเอ็ด'`).

2. **Replace `WORD_BANKS.STAGE_9` with natural Thai sentence/clause spacing (canonical Thai Unicode order, zero spaces inside any item):**
```js
STAGE_9: [
  'ตอนเช้าฉันตื่นนอนแต่เช้าตรู่',
  'รีบอาบน้ำแปลงฟัน',
  'และแต่งตัวให้เรียบร้อย',
  'ก่อนเดินไปโรงเรียนพร้อมเพื่อน',
  'เมื่อมาถึงหน้าประตูโรงเรียน',
  'พวกเราไหว้คุณครูด้วยความเคารพ',
  'จากนั้นช่วยกันเก็บขยะและกวาดลานหน้าเสาธงจนสะอาดตา',
  'เสียงกริ่งดังขึ้นนักเรียนทุกคนเข้าแถวเคารพธงชาติ',
  'สวดมนต์และฟังเรื่องราวดีๆจากคุณครูหน้าเสาธง',
  'ก่อนแยกย้ายเข้าห้องเรียนด้วยรอยยิ้มที่สดใส',
  'สิ่งแวดล้อมรอบตัวมีความสำคัญต่อชีวิตประจำวันของทุกคนมาก',
  'เราสามารถช่วยดูแลโลกใบนี้ได้ตั้งแต่วัยเด็ก',
  'เริ่มจากเรื่องง่ายๆเช่นการคัดแยกขยะก่อนทิ้งลงถัง',
  'ปิดไฟและพัดลมทุกครั้งเมื่อเลิกใช้งาน',
  'ไม่เปิดน้ำทิ้งไว้ขณะล้างมือ',
  'ใช้ถุงผ้าแทนถุงพลาสติก',
  'และช่วยกันปลูกต้นไม้บริเวณโรงเรียน',
  'เพื่อให้ร่มเงาและอากาศที่บริสุทธิ์',
  'หากทุกคนร่วมมือกันโลกของเราจะน่าอยู่และสวยงามตลอดไป',
  'การแบ่งเวลาที่ดีช่วยให้เราเรียนเก่งและมีความสุขมากขึ้น',
  'หลังเลิกเรียนทุกวันฉันจะทำการบ้านและทบทวนบทเรียนให้เสร็จก่อน',
  'จากนั้นจึงช่วยผู้ปกครองทำงานบ้านเล็กๆ',
  'เช่นล้างจานหรือรดน้ำต้นไม้',
  'เมื่อว่างแล้วจึงค่อยเล่นกีฬาหรือพักผ่อนตามความสนใจ',
  'ไม่เล่นโทรศัพท์มือถือจนดึกดื่น',
  'เพราะการนอนหลับอย่างเพียงพอจะทำให้สมองแจ่มใส',
  'พร้อมเรียนรู้สิ่งใหม่ในวันรุ่งขึ้นเสมอ'
],
```

3. **Replace `WORD_BANKS.STAGE_10` with natural Thai sentence/clause spacing + student name & Thai-word student number (canonical Thai Unicode order, zero spaces inside any item):**
```js
STAGE_10: [
  'สวัสดีเราชื่อ',
  '{STUDENT_NAME}',
  'เลขที่{STUDENT_NO_THAI}',
  'อยู่ชั้นประถมศึกษาปีที่หก',
  'โรงเรียนวัดโป่งหม้อข้าว',
  'ปีนี้เป็นปีสำคัญก่อนก้าวขึ้นสู่ชั้นมัธยมศึกษาปีที่หนึ่ง',
  'เราจึงตั้งใจฝึกฝนทักษะคอมพิวเตอร์และการพิมพ์ภาษาไทยให้คล่องแคล่วและแม่นยำ',
  'เพราะการพิมพ์ที่รวดเร็วจะช่วยให้ทำรายงาน',
  'ค้นคว้าข้อมูลและทำงานเอกสารได้อย่างมีประสิทธิภาพ',
  'เราภูมิใจที่ได้เรียนรู้ร่วมกับเพื่อนร่วมชั้น',
  'และจะพัฒนาตนเองให้เก่งขึ้นในทุกวัน',
  'ในยุคดิจิทัลปัจจุบันเทคโนโลยีและอินเทอร์เน็ตเข้ามามีบทบาทสำคัญต่อการเรียนรู้ของนักเรียน',
  'เราสามารถค้นหาความรู้จากแหล่งข้อมูลทั่วโลกได้ภายในเวลาไม่กี่วินาที',
  'อย่างไรก็ตามเราต้องใช้งานอย่างระมัดระวัง',
  'รู้จักตรวจสอบข้อเท็จจริงก่อนเชื่อหรือแชร์ข่าวสาร',
  'ไม่เปิดเผยข้อมูลส่วนตัวให้คนแปลกหน้าทราบ',
  'ตั้งรหัสผ่านให้ปลอดภัยและใช้ถ้อยคำสุภาพเมื่อสื่อสารในโลกออนไลน์',
  'เพื่อสร้างสังคมแห่งการเรียนรู้ที่สร้างสรรค์และปลอดภัย',
  'การอยู่ร่วมกันในสังคมจำเป็นต้องอาศัยความสามัคคีและน้ำใจต่อเพื่อนมนุษย์',
  'นักเรียนที่ดีควรฝึกฝนความมีระเบียบวินัย',
  'ความซื่อสัตย์สุจริตและความรับผิดชอบต่อหน้าที่',
  'รู้จักรับฟังความคิดเห็นที่แตกต่างด้วยเหตุผล',
  'เคารพกฎกติกาของส่วนรวมและอนุรักษ์วัฒนธรรมไทยอันงดงามให้คงอยู่สืบไป',
  'เมื่อทุกคนร่วมแรงร่วมใจปฏิบัติหน้าที่ของตนเองอย่างเต็มความสามารถ',
  'ชุมชนและประเทศชาติก็จะเจริญก้าวหน้าอย่างมั่นคงและยั่งยืน'
],
```

---

## 2. Natural Line-Wrapping & Active-Cluster Scroll Tracking (`css/style.css`, `js/game.js`)

Because natural Thai clauses in `STAGE_9` and `STAGE_10` can be 35–75 characters long, prevent awkward right-side whitespace gaps while preserving zero sinking Thai marks:

1. **Passage Container Styling (`css/style.css`):**
   - When `isOrderedPassage === true`, add a modifier class (e.g., `.mt-passage-mode`) to the Monkeytype word list container:
     - Switch container layout from flex-wrapped word blocks to natural inline flow (`display: block; text-align: left;`) so long Thai phrases wrap seamlessly across lines like MS Word.
     - Style each phrase wrapper (`.mt-passage-mode .mt-word`) as `display: inline; margin-right: 0.75em;` (natural Thai clause spacing).
     - Style each `.thai-cluster` inside `.mt-passage-mode` as `display: inline-block; white-space: nowrap;` so line breaks occur cleanly BETWEEN grapheme clusters and NEVER split a base consonant from its combining vowel/tone mark.
   - Keep `STAGE_5`–`STAGE_8` and `PRETEST`/`POSTTEST` (`isOrderedPassage === false`) using the existing word-block layout untouched.

2. **Caret & Vertical Scroll Tracking (`js/game.js`):**
   - In `MULTI_WORD` mode, calculate the vertical scroll offset (`translateY`) using the **currently active `.thai-cluster` element's `offsetTop`** (or caret's vertical position) instead of only the parent `.mt-word`'s `offsetTop`.
   - This guarantees that when a student types through a long Thai phrase that wraps onto line 2 or line 3, the 3-line viewport scrolls smoothly line-by-line and the yellow caret stays accurately aligned on the active cluster.