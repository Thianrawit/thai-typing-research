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
| 13 | `js/boss-sprites.js` | Hybrid Hi-Bit 2×2 Sprite Sheet & Pixel SVG Monster Engine: 15 bosses mapped to `assets/bosses/01_slime`..`15_kru_pae`, multi-format cached loader (`.png`/`.webp`/`.jpg`/`.jpeg`), 4-way BFS border white-BG removal (preserves internal whites), 1-pass anti-halo cleanup, tight auto-trim with `4px` safe padding, and seamless 2-frame Pixel SVG fallback |
| 14 | `assets/bosses/README.txt` | Filename manifest (`01_slime`..`15_kru_pae`) & 2×2 pose quadrant convention (`idle`, `ready`, `attack`, `hurt`) for Hi-Bit boss sprite sheets |
| 15 | `ReviewIDE.MD` | Architecture summary, verification report, and changelog |

---

## 2. Keyboard "ป.6" Site Logo & SVG Favicon Across All Pages (Revision 28)

- **New Vector Brand Assets (`assets/favicon.svg`, `assets/logo.svg`):**
  - Created crisp scalable vector `assets/favicon.svg` (`64×64`) and `assets/logo.svg` (`128×128`) featuring a blue-indigo rounded badge, white keyboard silhouette with side keycaps & spacebar, and a high-contrast dark-royal center keycap with golden border and bold `"ป.6"` centered text.
- **Wired Across All 3 HTML Pages (`index.html`, `admin.html`, `dashboard.html`):**
  - Added `<link rel="icon" type="image/svg+xml" href="./assets/favicon.svg" />` and `<link rel="apple-touch-icon" href="./assets/logo.svg" />` (GitHub Pages subpath-safe) to `<head>` on all 3 pages.
  - Replaced placeholder header/login icons with `<img src="./assets/logo.svg" ... />` on Student PIN Entry (`index.html`), Teacher Login & Navbar (`admin.html`), and Research Dashboard Login & Navbar (`dashboard.html`).

---

## 3. Previous Updates (Revision 27 — Remove Visible "ไม้เรียวครูเป้" Meter While Preserving Cane-Whack Mechanic)

- **UI Cleanup (`index.html`, `css/style.css`, `js/game.js`):**
  - Removed the visible `#kru-pae-cane-meter` (`"ไม้เรียวครูเป้:"` + 5-pip indicator) from the Bottom Floating HUD stack in `index.html`, `.kru-pip` CSS rules in `css/style.css`, and `renderKruPaeCaneMeter()` / `boss-has-cane-meter` toggles in `js/game.js`.
  - **100% Mechanic Preserved:** `state.kruPaeErrorStrikes` (5-error trigger -> `triggerKruPaeWhack('ERROR_5')`), instant English-key trigger (`triggerKruPaeWhack('WRONG_LANG')`), `soundEngine.playCaneWhack()`, `'attack'` 680ms pose, lunge + card shake + rattan cane slash SVG + `"เพียะ!..."` callout remain completely intact.
- **Verification:** `node --check js/game.js` passed; confirmed zero leftover `kru-pae-cane` / `ไม้เรียวครูเป้` UI references and `triggerKruPaeWhack` still wired on both `ERROR_5` and `WRONG_LANG`.

---

## 3. Previous Updates (Revision 26 — Whole-Image White-BG Removal + Smart Gap-Aware 2×2 Sprite Slicing)

- **Smart Gap-Aware 2×2 Slicer (`js/boss-sprites.js`):**
  - Refactored `loadBossSpriteSheet()` so **whole-image 4-way BFS border white-BG removal (`removeBorderWhiteBg`) + 1-pass anti-halo edge cleanup** runs across the ENTIRE loaded 2×2 sheet FIRST before cutting, turning all gutters between poses into clean `alpha = 0` pixels while keeping internal white skulls, bones, eyes, teeth, and robes 100% opaque.
  - Replaced rigid `width / 2` & `height / 2` cutting with `findBestGapSplit()` (scans `32%`–`68%` span for the widest pure zero-pixel gap band, falling back to minimum opaque pixel count closest to midpoint) and `computeSmart2x2Split()`, which evaluates both **Option H-First** (horizontal split then independent row verticals) and **Option V-First** (vertical split then independent column horizontals — cleanly handling asymmetric tall poses such as `05_skeleton.png`) and selects the plan with lowest `totalCut` (tie-breaker: largest `minGap`).
  - Added defense-in-depth `removeCutEdgeIslands()` (8-neighbor BFS over `alpha > 30`): removes any tiny disconnected component (`area < maxArea * 0.05`) touching a cut-seam edge (`y <= 1`, `y >= qH - 2`, `x <= 1`, `x >= qW - 2`) before tight `2px` anti-speckle auto-trim (`computeTrimBox`).
- **Verification:** `node --check js/boss-sprites.js` passed; Node unit tests verified synthetic asymmetric V-First (`05_skeleton`-style tall TR pose past 50% Y), H-First, cut-edge island cleanup, AND live pixel-decoded audit across all 15 real PNGs in `assets/bosses/` (`01_slime.png`–`15_kru_pae.png`).

---

## 3. Previous Updates (Revision 25 — Full-Bleed Z-Layered Boss Arena & Anti-Speckle Tight Auto-Trim)

- **Full-Bleed 3-Layer Boss Stage (`index.html`, `css/style.css`):**
  - Refactored `#boss-bento-card` (`position: relative; overflow: hidden`) into 3 explicit Z-layers keeping the exact same outer Bento card height and `100vh` fit on `1280x720`–`1920x1080` with ZERO vertical scroll:
    - **Layer 1 (`.boss-stage-fullbleed`, `z-index: 10`):** Detached full-card absolute stage (`inset: 0; padding: 6px 8px 14px; pointer-events: none`) scaling both `.boss-hibit-sprite` and `.pixel-boss-svg` to `width: 100%; height: 100%; max-width: 96%; max-height: 96%; object-fit: contain; image-rendering: pixelated` with crisp drop shadow (`0 12px 18px rgba(0,0,0,0.7)`) and subtle `0px` → `-4px` idle bobbing. Removed all small height caps (`176px`/`205px`/`148px`).
    - **Layer 2 (`.boss-vfx-layer-fullbleed`, `z-index: 20`):** Full-card combat VFX layer rendering slash arcs, damage popups, Combo-10 Ultimate lightning, KO bursts, and Kru Pae's cane-whack slash & callout directly over the giant boss.
    - **Layer 3 (`.boss-hud-overlay`, `z-index: 30`):** Floating Top Header over a smooth top fade scrim (`rgba(2,6,23,0.78)` → `transparent`) with strong `.boss-name-shadow`, plus floating Bottom HUD Stack (Kru Pae 5-pip gauge, Combo-10 Ultimate bar, HP text + segmented HP bar, cumulative footer) over a sleek translucent bottom dark glass gradient scrim (`rgba(2,6,23,0.90)` → `rgba(2,6,23,0.68)` → `transparent`) with `bg-slate-950/55 backdrop-blur-[2px]`.
- **Hardened Anti-Speckle Auto-Trim (`js/boss-sprites.js`, `assets/bosses/README.txt`):**
  - Upgraded `cleanWhiteBgAndComputeTrimBox(rgbaData, w, h, pad = 2)` to require `alpha > 40` AND at least 1 opaque 8-neighbor (`alpha > 40`) when computing `[minX, minY, maxX, maxY]` so isolated 1px stray background speckles never inflate trim margins (falling back cleanly to `alpha > 20` if empty), with tight `2px` transparent safe padding.
- **Verification:** `node --check` passed on `js/boss-sprites.js` & `js/game.js`; Node unit tests verified stray 1px speck exclusion, `pad = 2`, fallback pass, all required DOM IDs & 3 Z-layer classes in `index.html`/`css/style.css`, zero emojis, and `.github/workflows/keep-alive.yml` untouched.

---

## 3. Previous Updates (Revision 24 — Hi-Bit 32-Bit 2×2 Boss Sprite Sheet Engine & Live 4-Pose Combat State Machine)

- **Asset Folder & Manifest (`assets/bosses/README.txt`):**
  - Created `assets/bosses/README.txt` documenting the 15 exact expected base filenames (`01_slime` through `15_kru_pae`), multi-format support (`.png`, `.webp`, `.jpg`, `.jpeg`), and 2×2 pose layout (Top-Left `idle`, Top-Right `ready`, Bottom-Left `attack`, Bottom-Right `hurt`).
- **Smart 2×2 Sprite Loader, Border Flood-Fill White-BG Removal & Auto-Trim (`js/boss-sprites.js`):**
  - Mapped all 15 `BOSS_ROSTER` entries to `spriteKey` (`BOSS_SPRITE_KEYS`).
  - Implemented `loadBossSpriteSheet(bossId)` + `getCachedBossSpriteSheet(bossId)` probing GitHub Pages subpath-safe `./assets/bosses/${spriteKey}.{png,webp,jpg,jpeg}` with session caching (both hits and misses) and in-flight promise deduplication.
  - Implemented `cleanWhiteBgAndComputeTrimBox(rgbaData, w, h, pad = 4)`: skips flood-fill when all 4 corners are already transparent (`alpha < 20`), runs fast iterative 4-way BFS border flood-fill (`r,g,b >= 232`, saturation `<= 22`) so internal white eyes/teeth/bones/robes enclosed by dark outlines remain 100% opaque, runs a 1-pass anti-halo edge cleanup (`r,g,b >= 215`, saturation `<= 28`) on pixels touching cleared background, and auto-trims bounding boxes (`alpha > 20`) with `4px` transparent padding.
  - Falls back cleanly to existing 2-frame Pixel SVG sprites whenever an image file is missing or unreadable, with zero broken `<img>` icons.
- **Live 4-Pose Combat State Machine, Background Preloading & Demo Pose Tester (`js/game.js`, `css/style.css`, `index.html`):**
  - Added `.boss-hibit-sprite` (`image-rendering: pixelated; object-fit: contain`, `max-h-[176px] md:max-h-[205px]`, `152px`/`130px` caps on `max-height: 760px` to preserve `100vh` fit with zero clipping) and `.boss-enraged-pulse` for low-HP (`<30%`) / annoyed `kru_pae`.
  - Added `setBossPose(poseName, holdMs)` & `getDefaultBossPose()` in `js/game.js` wired to every combat trigger: Wave Spawn (`ready` 500ms), Correct Key (`hurt` 180ms), Word Complete / Combo-10 Ultimate (`hurt` 420ms), Wrong Key on `#1`–`#14` (`attack` 280ms), `kru_pae` strikes 1–4 (`ready` 240ms; enraged at strikes `>= 3`), `kru_pae` Cane Whack (`attack` 680ms), Boss KO (`hurt` locked until next boss spawns), and `<30%` HP (`ready` + enraged pulse). Silently preloads `(globalIndex + 1)` on every spawn.
  - Added `#demo-pose-btn` (`"ทดสอบท่า: ยืน/ชาร์จ/ตี/เจ็บ"`) next to `#demo-next-boss-btn` in `?demo=1` Boss Demo bar to cycle `idle` -> `ready` -> `attack` -> `hurt` -> auto on demand.
  - Research metrics (`PRETEST`/`PRACTICE`/`POSTTEST`), Supabase RPCs, Carryover HP Option B, Combo-10 Ultimate, Kru Pae Cane-Whack, and `.github/workflows/keep-alive.yml` remain 100% untouched.
- **Verification:** `node --check` passed on `js/boss-sprites.js` and `js/game.js`; Node unit tests verified all 15 `spriteKey`s, BFS border white-BG removal + 100% internal white preservation + 1-pass anti-halo cleanup + transparent PNG bypass + exact trim box with `4px` padding, DOM IDs in `index.html`, and zero emojis.

---

## 3. Previous Updates (Revision 23 — Global Boss Clipping Fix & High-Res `PixelCanvas` Bosses #13–#15)

- **Global Head / Horn / Foot Clipping Fix (`js/boss-sprites.js`, `css/style.css`, `index.html`, `js/game.js`):**
  - Updated `renderPixelBossSvg()` to apply automatic internal safe padding to every boss SVG (`viewBox="-2 -3 (w+4) (h+5)"`, `preserveAspectRatio="xMidYMid meet"`, `overflow="visible"`, `shape-rendering="crispEdges"`) with SVG memoization (`BOSS_SVG_CACHE`) so zero pixels clip across all 15 bosses (#1–#15) during idle bobbing or attack lunges.
  - Changed the Left Bento Boss Arena stage container (`.boss-stage`) to `overflow-visible pt-3 pb-2 my-0.5` (keeping `overflow-hidden` strictly on `#boss-vfx-layer`), switched `.pixel-boss-svg` to aspect-preserving `width: auto; height: 100%; max-height: 184px` (`162px` when `.boss-has-cane-meter` is active; `148px` / `128px` on `max-height: 760px`), and refined `@keyframes bossIdleBob` to `0` → `-4px` so `100vh` fits cleanly on `1280x720`–`1920x1080` with zero top clipping.
- **Procedural `PixelCanvas` Engine & Rebuilt Bosses #13–#15 (`js/boss-sprites.js`):**
  - Added lightweight `createPixelCanvas(w, h)` supporting `px`, `rect`, integer Bresenham `line`, `ellipse`, `circleRing`, `mirrorH`, background-skipping `autoOutline`, and run-length merged `toSvgRects()`.
  - **Boss #13 `creator_god` (`48×44` — เทพผู้สร้าง):** 4-winged golden seraphim goddess with warm golden aura & drifting feathers, halo cleanly inside `y=4..6`, white-and-lavender flowing dress with gold armor trim, and connected diagonal glowing golden celestial sword.
  - **Boss #14 `demon_lord` (`48×44` — จอมมารซาตาน):** Luminous cyan-blue concentric arcane magic circle + 2 lower rune rings behind 4 jagged obsidian demon wings, multi-branched fiery antler horns (`y=2..12`), obsidian-magma torso with radiant star-core, curling crimson devil tails, and molten lava-fire shins/feet.
  - **Boss #15 `kru_pae` (`44×44` — ครูเป้, Secret Final Boss):** Completely rebuilt with 100% connected anatomy — round friendly-stern face with rosy cheeks, crisp black Two-Block haircut with layered front bangs & tapered shaved sides, authentic Thai khaki civil-servant uniform (dark epaulettes with gold bars, buttoned pockets, gold name-tag, dark leather belt + silver buckle, darker khaki trousers, black shoes), left arm resting solidly on hip, and right arm bending smoothly into a closed fist visibly gripping the diagonal rattan cane (`ไม้เรียว`). All existing Cane-Whack mechanics (`ERROR_5`, `WRONG_LANG`, 5-pip gauge, `playCaneWhack()`) preserved 100%.
- **Verification:** `node --check` passed; automated geometry audit confirmed safe padded `viewBox` on all 15 bosses, zero edge clipping on #13–#15 (`y=1..42` inside `44`), BFS 8-neighbor single connected component on `kru_pae` frames 0 & 1 (zero detached pixels), and zero emojis (`ERRORS: NONE`).

---

## 3. Previous Updates (Revision 22 — 15-Monster Pixel Roster & Secret Boss "ครูเป้" Cane-Whack Mechanic)

- **6 New 28×24 2-Frame Pixel SVG Monsters (`js/boss-sprites.js`, `css/style.css`):**
  - Expanded `BOSS_ROSTER` from 9 to **15 bosses** (preserving #1–#9 untouched), adding #10 `tung_sahur` (`ทุงทุงทุงซาฮัว`), #11 `tralalero` (`ทาราเรโรทาราร่า` in chunky blue-and-white sneakers), #12 `hydra_derp` (`มังกรสามหัว` with fierce left/center heads + goofy cross-eyed pink-tongue right head), #13 `creator_god` (`เทพผู้สร้าง` with golden halo, full-span seraphim wings & `.boss-aura-celestial` spotlight), #14 `demon_lord` (`จอมมารซาตาน` with crimson horns, billowing cape, flaming trident & `.boss-aura-hellfire` glow), and Secret Final Boss #15 `kru_pae` (`ครูเป้`, `isSecretBoss: true`, chubby Thai teacher with black Two-Block haircut + bangs, khaki civil-servant uniform with gold epaulettes & belt buckle, rattan cane, and VIP `.boss-aura-secret` gold frame + `"บอสลับตัวสุดท้าย"` badge).
  - `getBossByGlobalIndex()` dynamically wraps across all 15 bosses (#1 → #15, rolling to Tier 2 `★2` at #16).
- **Exclusive "ครูเป้" Cane-Whack VFX & Whip-Crack Audio (`js/sound.js`, `css/style.css`, `index.html`, `js/game.js`):**
  - Added pure Web Audio `soundEngine.playCaneWhack()` (bandpass noise whip-swoosh + crisp highpass slap crack + pitch-drop thwack, respecting Mute toggle).
  - Added compact 5-pip `#kru-pae-cane-meter` (`"ไม้เรียวครูเป้:"`) inside the Left Bento Card (visible ONLY when facing `kru_pae`): triggers `triggerKruPaeWhack('ERROR_5')` (`"เพียะ! พิมพ์ผิดครบ 5 ตัว!"`) every 5 wrong Thai keystrokes and `triggerKruPaeWhack('WRONG_LANG')` (`"เพียะ! ลืมเปลี่ยนภาษา!"`) instantaneously on Latin keystroke Language Guard warnings (preserving zero accuracy/combo penalty on Language Guard).
  - Non-blocking `pointer-events-none` VFX sequence (~550ms inside Left Bento Card): `.kru-pae-whack-lunge` sprite lunge, `.boss-card-whack-shake` recoil flash, inline SVG Rattan Cane Slash Arc + Comic Impact Starburst, comic Thai callout badge, and `playCaneWhack()`.
- **Demo Mode (`?demo=1`):** Cycle button automatically renders `"บอสถัดไป (X/15)"` allowing 1-click preview of all 15 bosses and live Cane-Whack demos on the LED touchscreen.
- **Verification:** `node --check` passed (`SYNTAX_OK`); ESM validation confirmed all 15 monsters × 2 frames × 24 rows × 28 cols (720 rows exact), valid palettes, #15 `isSecretBoss`, #16 Tier 2 rollover, `playCaneWhack`, both whack triggers, zero missing DOM IDs, and zero emojis (`ERRORS: NONE`).

---

## 3. Previous Updates (Revision 21 — Option B Round 2+ Boss Carryover HP Fix & Stale-Roster Prevention)

- **Multi-Round Consecutive Rematch Carryover (`js/config.js`):**
  - Updated `computeBossTargetHp(student, session)` to check `prevCleared = Boolean(prev.is_cleared) || Number(prev.bosses_defeated) >= 1`, sum `damage_dealt` across consecutive trailing failed attempts (supporting 2-round and 3-round rematches cleanly without crossing prior cleared rounds), compute `startingHp = Math.max(1, targetHp - cumulativeFailedDmg)`, and return `{ targetHp, startingHp, initialBossHp, isRematch, isCarryoverHp: startingHp < targetHp, isAdaptiveScale, attemptNumber }`.
- **Monotonic Peak Damage & Exact Wave 1 Crossing (`js/game.js`):**
  - Stored `state.bossTargetHp`, `state.bossStartingHp`, `state.bossIsCarryoverHp`, and monotonic `state.bossPeakDamage = Math.max(state.bossPeakDamage, correctChars + bonusUltimateDamage)` so Backspace never heals the boss.
  - Rendered HP bar immediately before the first keystroke at `HP: startingHp / targetHp` with `(startingHp / targetHp) * 100%` bar width and `"รอบแก้มือ • ต่อเลือดเดิม"` when `isCarryoverHp === true`, crossing Wave 1 defeat at the exact instant `bossPeakDamage >= bossStartingHp` and spawning the next monster at full `targetHp / targetHp`.
- **Submission & Post-Round Roster Synchronization (`js/game.js`):**
  - Submitted `p_target_hp: bossTargetHp`, `p_damage_dealt: bossPeakDamage` (including ultimate bonus damage), `p_bosses_defeated`, and `p_is_cleared` while keeping `p_net_wpm`/`p_accuracy_pct` strictly from `correctChars`.
  - Tracked in-flight submission in `state.pendingSubmitPromise`, applied `applyOptimisticBossAttempt(payload, result.attemptNo)` immediately on `submit_boss_log` success, and awaited `state.pendingSubmitPromise` before calling `verify_session_and_get_roster(state.pin)` in `returnToRosterAndRefresh()` (with confirmed-attempt merge safeguard) so Round 2 never reads stale Round 1 data.
- **Verification:** `node --check` passed; unit tests verified 2-round `20/73` carryover, 3-round consecutive failure summation, cleared-then-failed boundary, Wave 1 exact crossing, monotonic peak damage, and post-round sync (`ERRORS: NONE`).

---

## 3. Previous Updates (Revision 20 — 10-Combo Auto-Cast Ultimate Skill & Approach B Checkpoint HP Carryover)

- **Approach B Checkpoint HP Carryover (`js/config.js`, `js/game.js`):**
  - Updated `computeBossTargetHp(student, session)` to return `{ targetHp, initialBossHp, isRematch, isAdaptiveScale, attemptNumber }`: Round 2+ Rematch (`prev.is_cleared === false`) retains `targetHp` and starts at exact remaining HP `initialBossHp = Math.max(1, targetHp - prev.damage_dealt)` with badge `"รอบแก้มือ • ต่อเลือดเดิม"`; Round 2+ Escalation (`prev.is_cleared === true`) starts on the next cumulative boss with a fresh full `+8%` scaled `initialBossHp = targetHp`; Round 1 uses baseline `initialBossHp = targetHp`.
  - Added pure `computeBossBattleProgress(totalBossDamage, initialBossHp, targetHp)` handling both pre-clear checkpoint HP (`initialBossHp - totalBossDamage`) and multi-wave overflow (`1 + Math.floor((totalBossDamage - initialBossHp) / targetHp)`).
- **10-Combo Auto-Cast Ultimate Skill (`js/icons.js`, `js/sound.js`, `css/style.css`, `index.html`, `js/game.js`):**
  - Added `zap` SVG icon in `js/icons.js` and `playUltimateSkill()` Web Audio retro power-chime + impact burst in `js/sound.js`.
  - Added compact 10-segment `#boss-ult-bar-wrap` (`"ท่าไม้ตาย (10 คอมโบ)"`, `0/10`..`9/10`, cyan → amber → gold fill, rose flash on combo break) directly above the Boss HP Bar inside the Left Bento Card while preserving `100vh` zero-scroll fit on `1280x720`–`1920x1080`.
  - Every correct Thai char increments `ultimateCharge` (`BOSS_BATTLE` & Demo Bento Boss only); hitting `10` auto-casts immediately (`bonusUltimateDamage += 5`, `ultimatesTriggered++`, resets charge to `0`) with golden/cyan SVG Lightning Strike VFX, `@keyframes bossUltimateShake` arena recoil + golden glow, `"ท่าไม้ตาย! -5"` callout, and `playUltimateSkill()`. Wrong Thai char resets `ultimateCharge = 0`; `Backspace`, `Spacebar`, and English `Language Guard` never reset charge (deleting an already-correct char steps charge back by 1 to prevent Backspace farming).
  - **Strict Stat Isolation:** `totalBossDamage = correctChars + bonusUltimateDamage` applies strictly to Boss HP reduction, `roundBossesDefeated`, and `p_damage_dealt`; `net_wpm` and `accuracy_pct` remain 100% derived from real `correctChars` and `totalKeystrokes` only. Added `ท่าไม้ตาย: X ครั้ง (+Y DMG)` pill on Screen 4 Boss Summary.
- **Verification:** `node --check` passed (`SYNTAX_OK`); automated tests verified Approach B Round 1 / Rematch Checkpoint / floor-1 / Escalation / multi-wave overkill math, strict WPM/Accuracy isolation from `bonusUltimateDamage`, zero missing DOM IDs/icons, zero emojis, and zero changes to `PRETEST`/`PRACTICE`/`POSTTEST` (`ERRORS: NONE`).

---

## 3. Previous Updates (Revision 19 — High-Detail 28×24 2-Frame Pixel SVG Monsters & Cumulative Boss Carryover)

- **28×24 2-Frame Pixel SVG Monster Engine (`js/boss-sprites.js`, `css/style.css`):**
  - Refactored `BOSS_ROSTER` from 16×16 to **high-detail 28×24 pixel art matrices** (`viewBox="0 0 28 24"`, `shape-rendering="crispEdges"`) with 8–10 colors per monster (dark pixel outline `#181425`/`#1f1829`, deep shadow, primary fill, bright highlight, crisp white glints, and glowing eyes/weapon/fire details) and **2 distinct animation frames (`frames: [frame0, frame1]`)** across all 9 monsters (`slime`, `bat`, `spider`, `goblin`, `skeleton`, `zombie`, `kraken`, `orc`, `dragon`).
  - Merged consecutive identical horizontal pixels into single `<rect>` runs per frame and animated `<g class="pixel-boss-frame-0">` / `<g class="pixel-boss-frame-1">` via zero-JS pure CSS `steps(1)` keyframes (`900ms`, ~450ms per frame) at locked 60 FPS.
  - Scaled sprite stage to `224×192` (responsive `180×154` on `<=760px` screens inside `100vh`) with a dark elliptical `.boss-ground-shadow` beneath the monster and `.boss-tier-gold` golden aura glow for Tier 2+.
- **Cumulative Boss Carryover Progression (`js/boss-sprites.js`, `js/game.js`, `index.html`):**
  - Added `getBossByGlobalIndex(globalIndex)` computing `bossIndex`, `tier = Math.floor(globalIndex / 9) + 1`, and 1-based `bossNumber = globalIndex + 1`.
  - Computed `previousTotalDefeated = Math.max(Number(student.total_bosses_defeated) || 0, sessionPrevDefeated)` on round start while keeping `roundBossesDefeated` strictly scoped to the current 1-minute attempt so active monster = `getBossByGlobalIndex(previousTotalDefeated + roundBossesDefeated)` and `submit_boss_log` submits ONLY `roundBossesDefeated` (zero double-counting).
  - Updated Left Bento Card & Top HUD to show `ตัวที่ N` (plus inline `starFilled` SVG golden Tier 2+ badge & aura), `รอบนี้แตก: X ตัว`, and `สะสมทั้งหมด: Y ตัว`; updated Screen 2 Boss Roster to display a compact `ถึงตัวที่ N` badge whenever `cumulativeDefeated > 0`; added `"บอสถัดไป (1/9)"` button (`#demo-next-boss-btn`) in Demo Mode (`?demo=1`) to preview all 9 animated 28×24 monsters on the LED board in 1 click.
- **Verification:** `node --check` passed; automated validation confirmed all 9 monsters × 2 frames × 24 rows × 28 cols (432 rows exact), 100% valid palettes, distinct frames, `viewBox="0 0 28 24"` + `crispEdges`, Tier 1–3 rollover, zero missing DOM IDs/icons, zero emojis, and strict single-round `submit_boss_log` payload (`ERRORS: NONE`).

---

## 3. Previous Updates (Revision 18 — Bento Pixel Boss Arena, 9 RPG Pixel Monsters & Combat VFX)

- **16-Bit Pixel Art SVG Monster Engine (`js/boss-sprites.js`, `js/icons.js`, `js/sound.js`):**
  - Created `js/boss-sprites.js` exporting `BOSS_ROSTER` (9 authentic 16×16 multi-shade RPG pixel monsters: `slime` สไลม์มรกต, `bat` ค้างคาวรัตติกาล, `spider` แมงมุมตาแดง, `goblin` ก็อบลินป่าทมิฬ, `skeleton` นักรบโครงกระดูก, `zombie` ซอมบี้คลั่ง, `kraken` หมึกยักษ์สามตา, `orc` ขุนพลออร์คเกราะเหล็ก, `dragon` มังกรเพลิงแดง), `getBossForStageAndWave(stageId, waveIndex)` (`STAGE_1`–`STAGE_8` → `0..7`, `STAGE_9`/`STAGE_10` → `8`, wrapping modulo 9 on wave clears), and horizontal run-length optimized `renderPixelBossSvg(bossId, sizePx)` (`shape-rendering="crispEdges"`, zero external images).
  - Added `shield` SVG to `js/icons.js` and `playNewRecord()` to `js/sound.js` (used on `PRACTICE` New Personal Best); refined `computeBossTargetHp()` unmatched-rematch fallback to `35` in `js/config.js`.
- **Dedicated 12-Column Bento Grid Boss Screen (`index.html`, `css/style.css`, `js/game.js`):**
  - When `session.mode === 'BOSS_BATTLE'`, Screen 3 transitions into `.bento-boss-screen` fitting cleanly inside `100vh` (`1280x720`–`1920x1080`, zero vertical scroll): Top HUD Bento (`รอบ X/Y` + live `ตีแตก: N ตัว`), Left `col-span-4` Dark RPG Boss Bento Card (`#boss-bento-card` with pixel-grid radial backdrop, `WAVE N`, monster name, adaptive tag `"รอบแก้มือ"`/`"ท้าทายรอบ 2"`, animated Pixel SVG monster with `@keyframes bossIdleBob`, `#boss-vfx-layer`, and glowing emerald→amber→rose segmented retro HP bar), Right `col-span-8` Typing Bento Card (preserving exact `SINGLE_WORD` / `MULTI_WORD` engines, `Noto Sans Thai` single-node clusters, `::before` partial prefix overlay, and adaptive 11-tile `#mt-char-guide-bar` window), and Bottom full-width Virtual Keyboard Bento Card.
  - Wired real-time 60 FPS hardware-accelerated Combat VFX (capped to 8 concurrent nodes): hit recoil (`@keyframes bossHitShake`) + diagonal SVG slash arc + floating `-1` / `-1 CRIT!` (`combo >= 5`) on correct keystroke; golden cross-slash + pixel sparks + `"COMBO!"` on word completion; translucent rose/purple `shield` SVG + `"BLOCK"` on wrong keystroke; pixel burst (`@keyframes bossDefeatBurst`) + `"KO! +1 ตัว"` + `playBossDefeat()` + instant next monster spawn on wave clear.
  - Updated Screen 2 Boss roster pills to `0/2 รอบ` / `1/2 รอบ` / `ครบ 2/2` and Demo Bar toggle to `"โหมดปกติ"` / `"โหมดตีบอส (Bento)"`; aligned `dashboard.html` Boss KPI & column headers (`จำนวนห้องบอส / รอบที่เล่นทั้งหมด`, `ชื่อ-นามสกุล และผลตีบอส`).
  - Strictly preserved full-width original layout in `PRETEST`, `PRACTICE`, and `POSTTEST` (hiding `#boss-bento-card` completely) and 100% database isolation (`submit_boss_log` + `boss_pending_logs` only).
- **Verification:** `node --check` passed on all 10 JS modules (`SYNTAX_OK`); ESM tests verified all 9 monster 16×16 grids/palettes/crispEdges SVGs/stage-wave wrapping, `computeBossTargetHp()`, zero missing DOM IDs/icons, zero emojis, strict research isolation, and `.github/workflows/keep-alive.yml` untouched (`ERRORS: NONE`).

---

## 3. Previous Updates (Revision 17 — Boss Battle Infrastructure, Practice Personal Best & Dashboard Boss Summary)

- **Inline SVG Icons & Audio Feedback (`js/icons.js`, `js/sound.js`):**
  - Added crisp Lucide-style inline SVGs (zero emojis): `flagVictory` (emerald victory flag = ตีบอสผ่าน), `bossHead` (stylized horned cyber-monster head = ตีบอสไม่ผ่าน / Boss Arena avatar), `swords`, `trophy`, and `sparkles`.
  - Added pure Web Audio API chimes in `js/sound.js`: `playBossDefeat()` (wave-clear burst fanfare) and `playPersonalBest()` (New Personal Best celebration chime).
- **Adaptive Stage Multipliers & Boss HP Formula (`js/config.js`):**
  - Added `BOSS_BATTLE: 'โหมดตีบอส'` to `MODE_LABELS`, exported `BOSS_STAGE_FACTORS` (`STAGE_1: 1.35` down to `STAGE_6: 0.75` and `STAGE_8`–`STAGE_10: 0.95`), and exported `computeBossTargetHp(student, session)` supporting Round 1 baseline (`pretest_net_wpm || last_net_wpm || 6.0` × 5 × `durMin` × `stageFactor` × `boss_difficulty_scale`, floored at `25` HP) plus Adaptive Round 2 logic (Rematch same `targetHp` when previous attempt uncleared; `Math.max(25, Math.round(Math.max(damage_dealt, target_hp) * 1.08))` when cleared).
- **Admin Panel Upgrade (`admin.html`, `js/admin.js`):**
  - Added `BOSS_BATTLE` (`"โหมดตีบอส (วอร์มอัป 1 นาที × 2 รอบ)"`) to Create Session, Edit Session, and Past Sessions filter dropdowns, plus a `60s (1 นาที)` duration preset button and conditional `#boss-config-fields` (`max_attempts` 1–3 default `2`, `boss_difficulty_scale` `0.85x`/`1.00x`/`1.15x`) persisted on `sessions` insert (`1` / `1.00` for non-Boss modes).
  - Upgraded Live Monitor, Single-Log Delete, Edit Session notice, and Single-Session Scoped Reset to target `boss_logs` automatically for `BOSS_BATTLE` sessions (showing `0/2`–`2/2` progress, inline emerald `flagVictory` / rose `bossHead` attempt icons with tooltips, and total `bosses_defeated`) while keeping `PRETEST`/`PRACTICE`/`POSTTEST` on `typing_logs` 100% untouched.
- **Student Boss Arena, Practice Self-Race / Personal Best & Demo Toggle (`index.html`, `css/style.css`, `js/game.js`):**
  - **Screen 2 Roster:** For `BOSS_BATTLE`, renders inline `flagVictory`/`bossHead` icons next to each student's name + attempt badge (`0/2`, `1/2`, `ครบ 2/2`), disabling cards only when `attempts_used >= max_attempts`.
  - **Screen 3 Boss Arena (`#boss-arena-strip`):** Mounted a compact 60 FPS cyber-boss strip above the untouched Dual-Engine canvas & virtual keyboard (with `max-height: 760px` rules preserving zero-scroll `100vh` fit on `1280x720`–`1920x1080`): wave-tinted animated `bossHead` SVG (idle float, hit shake/flash, defeat burst), Boss HP bar, adaptive/rematch badges, live wave counter (`bossesDefeated = Math.floor(correctChars / targetHp)` using cheat-proof `correctChars`), seamless endless wave spawning until timer end, and boss shield pulse on wrong keystrokes.
  - **Isolated Boss Submission:** Submits strictly via verified 13-param `supabase.rpc('submit_boss_log', ...)` backed by separate `localStorage` queue `boss_pending_logs` (flushed alongside `thai_typing_pending_logs` on startup); NEVER calls `submit_typing_log` in `BOSS_BATTLE`. Screen 4 displays large `flagVictory` (`"พิชิตบอสสำเร็จ! ตีแตก X ตัว"`) or `bossHead` (`"ยังไม่ผ่าน — ขาดอีก Y ตัวอักษร รอบหน้าลองแก้มือใหม่!"`) plus attempt progress.
  - **Practice Personal Best & Self-Race (Strict Integrity Lock):** Strictly hidden in `PRETEST`/`POSTTEST`/`BOSS_BATTLE`; in `PRACTICE`, displays `#practice-self-race-bar` on Screen 3 when `last_net_wpm != null` (turning emerald `"นำสถิติเดิม!"` on overtake) and `#summary-practice-compare` on Screen 4 with signed WPM/Accuracy deltas plus emerald/gold `"สถิติใหม่ของตัวเอง! (New Personal Best)"` badge + chime when beating `best_net_wpm`.
  - **Touch Demo Mode (`?demo=1`):** Added `#demo-boss-toggle-btn` in `#demo-control-bar` to preview Boss Battle overlay and Screen 4 Boss Summary on any stage with zero DB or `localStorage` writes.
- **Dashboard `"สรุปการตีบอส"` View & 100% Research Isolation (`dashboard.html`, `js/dashboard.js`):**
  - Strictly filtered research `state.sessions` and `state.logs` to `mode !== 'BOSS_BATTLE'` so all 4 research KPIs, 5 Chart.js charts, Individual Summary Table, Student Summary Modal, CSV exports, and Chapter 4 Word `.doc`/clipboard tables remain 100% immune to Boss Battle sessions.
  - Added header segmented switcher (`ภาพรวมงานวิจัย (Pre / Practice / Post)` vs `สรุปการตีบอส (Boss Battle)` with `bossHead` SVG), Boss Session selector (`รวมทุกห้องบอสทั้งหมด (X ห้อง)` + per-session `ครั้งที่ W — ด่าน S (วันที่ DD/MM/YYYY)`), 3 Boss KPI cards, icon legend, and full IEP-filtered Student Boss Performance Table with per-attempt tooltip icons and chronological grouped session pills (`[ครั้งที่ 1: ...] [ครั้งที่ 2: ...]`).
- **Verification:** `node --check` passed on all 9 JS modules (`SYNTAX_OK`); automated checks verified `BOSS_STAGE_FACTORS` & `computeBossTargetHp` (Round 1 baselines, floor 25 HP, Round 2 Rematch, Round 2 Adaptive 1.08×, unsorted attempts), exact 13 `submit_boss_log` RPC params and 16 `boss_logs` columns against live PostgREST schema cache, zero missing DOM IDs/icons, zero emojis, strict research isolation, and `.github/workflows/keep-alive.yml` untouched (`ERRORS: NONE`).

---

## 3. Previous Updates (Revision 16 — Single-Session Scoped Reset Feature)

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
