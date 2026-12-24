================================================================================
Boss Battle Arena — Hi-Bit 32-Bit Pixel Art 2x2 Sprite Sheets Manifest
================================================================================

Place 2x2 boss sprite sheets in this folder (`assets/bosses/`).
Supported extensions (probed automatically in order):
  1. .png
  2. .webp
  3. .jpg
  4. .jpeg

When a boss image is present here, the game automatically:
  - Slices the image into 4 equal 2x2 pose quadrants
  - Removes solid white outer backgrounds via 4-way border flood-fill
    (preserving internal white eyes, teeth, bones, and robes intact)
  - Performs 1-pass anti-halo edge cleanup for dark arena backgrounds
  - Auto-trims empty margins (ignoring isolated noise specks) with 2px transparent safe padding
  - Animates all 4 combat states live at 60 FPS

When an image is not yet placed in this folder, the game seamlessly falls back
to the built-in Pixel SVG monster sprite with zero broken icons.

--------------------------------------------------------------------------------
2x2 Grid Pose Convention
--------------------------------------------------------------------------------
  +-------------------+-------------------+
  | Top-Left: idle    | Top-Right: ready  |
  | (Standing / Calm) | (Charge / Enrage) |
  +-------------------+-------------------+
  | Bottom-Left:      | Bottom-Right:     |
  | attack            | hurt              |
  | (Block / Whack)   | (Hit / Crit / KO) |
  +-------------------+-------------------+

--------------------------------------------------------------------------------
Exact 15 Expected Base Filenames
--------------------------------------------------------------------------------
  01_slime        -> Boss #1  : สไลม์มรกต
  02_bat          -> Boss #2  : ค้างคาวรัตติกาล
  03_spider       -> Boss #3  : แมงมุมตาแดง
  04_goblin       -> Boss #4  : ก็อบลินป่าทมิฬ
  05_skeleton     -> Boss #5  : นักรบโครงกระดูก
  06_zombie       -> Boss #6  : ซอมบี้คลั่ง
  07_kraken       -> Boss #7  : หมึกยักษ์สามตา
  08_orc          -> Boss #8  : ขุนพลออร์คเกราะเหล็ก
  09_dragon       -> Boss #9  : มังกรเพลิงแดง
  10_tung_sahur   -> Boss #10 : ทุงทุงทุงซาฮัว
  11_tralalero    -> Boss #11 : ทาราเรโรทาราร่า
  12_hydra_derp   -> Boss #12 : มังกรสามหัว
  13_creator_god  -> Boss #13 : เทพผู้สร้าง
  14_demon_lord   -> Boss #14 : จอมมารซาตาน
  15_kru_pae      -> Boss #15 : ครูเป้ (บอสลับตัวสุดท้าย)
