// ============================================================================
// High-Detail Retro RPG Pixel Art SVG Monster Engine (2-Frame Animated)
// 15 Bosses (#1-#12 28x24 ASCII Matrices + #13-#15 48x44/44x44 PixelCanvas)
// Automatic Safe-Padded viewBox • Run-Length Merged <rect> • Locked 60 FPS
// ============================================================================

function createPixelCanvas(w, h) {
  const grid = Array.from({ length: h }, () => Array(w).fill(null));

  const px = (x, y, color) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= w || iy < 0 || iy >= h) return;
    grid[iy][ix] = color;
  };

  const rect = (x, y, rw, rh, color) => {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = x0 + Math.round(rw);
    const y1 = y0 + Math.round(rh);
    for (let yy = y0; yy < y1; yy += 1) {
      for (let xx = x0; xx < x1; xx += 1) {
        px(xx, yy, color);
      }
    }
  };

  const line = (x0, y0, x1, y1, color) => {
    let cx = Math.round(x0);
    let cy = Math.round(y0);
    const tx = Math.round(x1);
    const ty = Math.round(y1);
    const dx = Math.abs(tx - cx);
    const dy = Math.abs(ty - cy);
    const sx = cx < tx ? 1 : -1;
    const sy = cy < ty ? 1 : -1;
    let err = dx - dy;

    while (true) {
      px(cx, cy, color);
      if (cx === tx && cy === ty) break;
      const e2 = err * 2;
      if (e2 > -dy) {
        err -= dy;
        cx += sx;
      }
      if (e2 < dx) {
        err += dx;
        cy += sy;
      }
    }
  };

  const ellipse = (cx, cy, rx, ry, color, fill = true) => {
    const rxi = Math.max(0.5, rx);
    const ryi = Math.max(0.5, ry);
    const minX = Math.floor(cx - rxi);
    const maxX = Math.ceil(cx + rxi);
    const minY = Math.floor(cy - ryi);
    const maxY = Math.ceil(cy + ryi);

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const nx = (x - cx) / rxi;
        const ny = (y - cy) / ryi;
        const dist = nx * nx + ny * ny;
        if (fill) {
          if (dist <= 1.0) px(x, y, color);
        } else if (dist <= 1.08 && dist >= 0.72) {
          px(x, y, color);
        }
      }
    }
  };

  const circleRing = (cx, cy, r, color, dashStep = 1) => {
    const steps = Math.max(24, Math.round(r * 10));
    const seen = new Set();
    let idx = 0;
    for (let i = 0; i < steps; i += 1) {
      const ang = (i / steps) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(ang) * r);
      const y = Math.round(cy + Math.sin(ang) * r);
      const key = `${x},${y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (dashStep <= 1 || idx % dashStep === 0) {
        px(x, y, color);
      }
      idx += 1;
    }
  };

  const mirrorH = (fn) => {
    const mirrorX = (x) => w - 1 - Math.round(x);
    const sym = {
      px: (x, y, color) => {
        px(x, y, color);
        px(mirrorX(x), y, color);
      },
      rect: (x, y, rw, rh, color) => {
        const x0 = Math.round(x);
        const w0 = Math.round(rw);
        rect(x0, y, w0, rh, color);
        rect(w - x0 - w0, y, w0, rh, color);
      },
      line: (x0, y0, x1, y1, color) => {
        line(x0, y0, x1, y1, color);
        line(mirrorX(x0), y0, mirrorX(x1), y1, color);
      },
      ellipse: (cx, cy, rx, ry, color, fill = true) => {
        ellipse(cx, cy, rx, ry, color, fill);
        ellipse(w - 1 - cx, cy, rx, ry, color, fill);
      },
    };
    fn(sym);
  };

  const autoOutline = (outlineColor, skipColors = new Set()) => {
    const toOutline = [];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const c = grid[y][x];
        if (!c || c === outlineColor || skipColors.has(c)) continue;
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const nc = grid[ny][nx];
          if (!nc || skipColors.has(nc)) {
            toOutline.push([nx, ny]);
          }
        }
      }
    }
    for (const [ox, oy] of toOutline) {
      grid[oy][ox] = outlineColor;
    }
  };

  const toSvgRects = () => {
    const rects = [];
    for (let y = 0; y < h; y += 1) {
      const row = grid[y];
      let x = 0;
      while (x < w) {
        const fill = row[x];
        if (!fill) {
          x += 1;
          continue;
        }
        let run = 1;
        while (x + run < w && row[x + run] === fill) {
          run += 1;
        }
        rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${fill}"/>`);
        x += run;
      }
    }
    return rects.join('');
  };

  return { w, h, grid, px, rect, line, ellipse, circleRing, mirrorH, autoOutline, toSvgRects };
}

// ============================================================================
// High-Resolution Procedural Pixel Builders (#13 Creator God, #14 Demon Lord, #15 Kru Pae)
// ============================================================================

function buildCreatorGodFrames() {
  const buildFrame = (frameIdx) => {
    const c = createPixelCanvas(48, 44);
    const dy = frameIdx === 1 ? -1 : 0; // gentle levitation lift on Frame 1
    const wingLift = frameIdx === 1 ? -1 : 0;

    // Background aura colors (excluded from dark outline)
    const AURA_PALE = '#fffbeb';
    const AURA_GOLD = '#fef08a';
    const AURA_GLOW = '#fde047';
    const skipAura = new Set([AURA_PALE, AURA_GOLD, AURA_GLOW]);

    // 1) Radiant golden background light beams & drifting sparkles/feathers
    c.ellipse(23.5, 19 + dy, 13, 13, AURA_PALE, false);
    const beams = [
      [23, 2], [24, 2], [11, 3], [36, 3],
      [6, 15 + wingLift], [41, 15 + wingLift],
      [4, 27], [43, 27], [15, 40], [32, 40],
    ];
    beams.forEach(([bx, by], idx) => {
      const shift = frameIdx === 1 ? (idx % 2 === 0 ? -1 : 1) : 0;
      c.px(bx, by + shift, idx % 2 === 0 ? AURA_GOLD : AURA_PALE);
    });
    // Tiny drifting white feathers
    const feathers = frameIdx === 0
      ? [[8, 22], [9, 23], [39, 12], [40, 13], [37, 34], [38, 35]]
      : [[8, 21], [9, 22], [39, 11], [40, 12], [37, 33], [38, 34]];
    for (const [fx, fy] of feathers) {
      c.px(fx, fy, AURA_PALE);
    }

    // Foreground Palette
    const OUTLINE = '#451a03';
    const WING_TIP = '#fffdf2';
    const WING_BRIGHT = '#fef3c7';
    const WING_MID = '#eab308';
    const WING_SHADOW = '#a16207';
    const GOLD_BRIGHT = '#facc15';
    const GOLD_MID = '#ca8a04';
    const GOLD_DARK = '#854d0e';
    const HAIR_LIGHT = '#fde047';
    const HAIR_MID = '#eab308';
    const HAIR_DARK = '#a16207';
    const SKIN = '#fde6c4';
    const SKIN_SHADE = '#e6b88a';
    const EYE_LIGHT = '#38bdf8';
    const EYE_DARK = '#0284c7';
    const DRESS_WHITE = '#f8fafc';
    const DRESS_LAV = '#e9d5ff';
    const DRESS_SHADE = '#c084fc';
    const BLADE_CORE = '#ffffff';
    const BLADE_GLOW = '#fde68a';

    // 2) Four Grand Feathered Wings (symmetrical, spanning x=2..45)
    c.mirrorH((sym) => {
      // Upper giant wing base & feather layers
      for (let i = 0; i < 6; i += 1) {
        const tipX = 2 + i * 2;
        const tipY = 6 + i * 2 + wingLift;
        const rootX = 20 - Math.floor(i / 2);
        const rootY = 16 + Math.floor(i * 0.9) + dy;
        sym.line(rootX, rootY, tipX, tipY, i < 2 ? WING_BRIGHT : i < 4 ? WING_MID : WING_SHADOW);
        sym.line(rootX, rootY - 1, tipX + 1, tipY - 1, i < 3 ? WING_TIP : WING_BRIGHT);
      }
      // Upper leading gold wing crest
      sym.line(20, 15 + dy, 10, 8 + wingLift, GOLD_BRIGHT);
      sym.line(10, 8 + wingLift, 3, 5 + wingLift, WING_TIP);
      sym.line(19, 16 + dy, 6, 10 + wingLift, WING_BRIGHT);
      sym.line(18, 18 + dy, 4, 15 + wingLift, WING_MID);
      sym.line(18, 19 + dy, 8, 19 + wingLift, WING_SHADOW);
      // Crisp feathered upper edge notches
      sym.px(2, 6 + wingLift, WING_TIP);
      sym.px(3, 10 + wingLift, WING_TIP);
      sym.px(4, 14 + wingLift, WING_BRIGHT);

      // Lower secondary wings (sweeping outward-down behind hips)
      sym.line(20, 22 + dy, 9, 25 - wingLift, WING_BRIGHT);
      sym.line(20, 23 + dy, 7, 27 - wingLift, WING_MID);
      sym.line(20, 24 + dy, 10, 29 - wingLift, WING_SHADOW);
      sym.line(19, 25 + dy, 13, 30 - wingLift, WING_SHADOW);
      sym.px(7, 27 - wingLift, WING_TIP);
      sym.px(9, 29 - wingLift, WING_BRIGHT);
    });

    // 3) Glowing Golden Halo / Crown (safely inside y=4..6, never clipped!)
    c.ellipse(23.5, 5.5 + dy, 5.5, 1.4, GOLD_BRIGHT, false);
    c.line(20, 4 + dy, 27, 4 + dy, BLADE_GLOW);

    // 4) Flowing Golden Hair (behind head & shoulders)
    c.ellipse(23.5, 11 + dy, 4.4, 4.2, HAIR_MID, true);
    c.rect(19, 12 + dy, 2, 7, HAIR_DARK);
    c.rect(26, 12 + dy, 2, 7, HAIR_DARK);
    c.line(20, 8 + dy, 27, 8 + dy, HAIR_LIGHT);
    c.px(22, 7 + dy, BLADE_CORE);
    c.px(25, 7 + dy, BLADE_CORE);

    // 5) Serene Face & Golden Tiara
    c.rect(21, 10 + dy, 6, 5, SKIN);
    c.rect(21, 14 + dy, 6, 1, SKIN_SHADE);
    // Tiara
    c.line(21, 9 + dy, 26, 9 + dy, GOLD_BRIGHT);
    c.px(23, 8 + dy, EYE_LIGHT);
    c.px(24, 8 + dy, EYE_LIGHT);
    // Glowing serene eyes
    c.px(22, 12 + dy, EYE_DARK);
    c.px(22, 11 + dy, EYE_LIGHT);
    c.px(25, 12 + dy, EYE_DARK);
    c.px(25, 11 + dy, EYE_LIGHT);
    // Neck
    c.rect(23, 15 + dy, 2, 2, SKIN_SHADE);

    // 6) Ornate White & Pale-Lavender Celestial Dress + Gold Armor Trim
    // Upper chest & gold pauldrons
    c.rect(21, 17 + dy, 6, 6, DRESS_WHITE);
    c.rect(20, 17 + dy, 2, 2, GOLD_BRIGHT);
    c.rect(26, 17 + dy, 2, 2, GOLD_BRIGHT);
    // Gold breastplate emblem & belt
    c.line(21, 18 + dy, 26, 18 + dy, GOLD_BRIGHT);
    c.rect(23, 19 + dy, 2, 2, GOLD_MID);
    c.px(23, 19 + dy, EYE_LIGHT);
    c.rect(21, 22 + dy, 6, 2, GOLD_BRIGHT);
    c.line(21, 23 + dy, 26, 23 + dy, GOLD_DARK);

    // Flowing layered/tattered celestial skirt hem (y=24..36)
    for (let y = 24; y <= 34; y += 1) {
      const spread = Math.floor((y - 23) * 0.45);
      c.line(21 - spread, y + dy, 26 + spread, y + dy, y % 3 === 0 ? DRESS_LAV : DRESS_WHITE);
      c.px(21 - spread, y + dy, DRESS_SHADE);
      c.px(26 + spread, y + dy, DRESS_SHADE);
    }
    // Center gold sash ribbon down skirt
    c.line(23, 24 + dy, 23, 33 + dy, GOLD_BRIGHT);
    c.line(24, 24 + dy, 24, 33 + dy, GOLD_MID);
    // Flowing skirt tails
    c.line(18, 34 + dy, 17, 36 + dy, DRESS_LAV);
    c.line(29, 34 + dy, 30, 36 + dy, DRESS_LAV);
    c.line(21, 34 + dy, 21, 36 + dy, DRESS_WHITE);
    c.line(26, 34 + dy, 26, 36 + dy, DRESS_WHITE);

    // Graceful floating legs & golden boots (y=34..40)
    c.line(22, 34 + dy, 21, 38 + dy, SKIN);
    c.line(25, 34 + dy, 26, 38 + dy, SKIN);
    c.rect(20, 38 + dy, 2, 3, GOLD_MID);
    c.px(20, 38 + dy, GOLD_BRIGHT);
    c.rect(26, 38 + dy, 2, 3, GOLD_MID);
    c.px(26, 38 + dy, GOLD_BRIGHT);

    // 7) Connected Arms + Gleaming Diagonal Golden Celestial Sword (down-left)
    // Right arm reaching down-left from shoulder (x=20..14)
    c.line(20, 18 + dy, 15, 22 + dy, SKIN);
    c.line(20, 19 + dy, 15, 23 + dy, DRESS_WHITE);
    c.rect(14, 22 + dy, 2, 2, SKIN); // hand gripping sword hilt
    // Golden hilt & ornate crossguard
    c.line(16, 21 + dy, 13, 24 + dy, GOLD_DARK);
    c.line(12, 22 + dy, 16, 26 + dy, GOLD_BRIGHT);
    // Long slender glowing diagonal blade to (6, 34)
    c.line(13, 25 + dy, 6, 34 + dy, BLADE_GLOW);
    c.line(13, 24 + dy, 7, 33 + dy, BLADE_CORE);
    // Bright white-gold star glint at sword tip
    c.px(6, 34 + dy, BLADE_CORE);
    c.px(5, 34 + dy, AURA_GOLD);
    c.px(7, 34 + dy, AURA_GOLD);
    c.px(6, 33 + dy, AURA_GOLD);
    c.px(6, 35 + dy, AURA_GOLD);

    // Left arm extended gracefully outward-right (x=27..33)
    c.line(27, 18 + dy, 32, 21 + dy, SKIN);
    c.line(27, 19 + dy, 31, 21 + dy, DRESS_WHITE);
    c.rect(32, 20 + dy, 2, 2, SKIN);
    c.px(34, 19 + dy, AURA_GOLD);

    // 8) Auto-outline foreground figure, wings & sword (skipping aura pixels)
    c.autoOutline(OUTLINE, skipAura);
    return c;
  };

  return [buildFrame(0), buildFrame(1)];
}

function buildDemonLordFrames() {
  const buildFrame = (frameIdx) => {
    const c = createPixelCanvas(48, 44);
    const dy = frameIdx === 1 ? -1 : 0;

    // Background Arcane Cyan-Blue Magic Circle colors (NO dark outline!)
    const RUNE_DEEP = '#0284c7';
    const RUNE_MID = '#0ea5e9';
    const RUNE_BRIGHT = '#38bdf8';
    const RUNE_GLINT = '#bae6fd';
    const skipArcane = new Set([RUNE_DEEP, RUNE_MID, RUNE_BRIGHT, RUNE_GLINT]);

    // 1) Luminous Cyan-Blue Concentric Magic Circle + 2 Lower Rune Rings
    c.circleRing(23.5, 20, 15.5, RUNE_DEEP, 1);
    c.circleRing(23.5, 20, 12.2, RUNE_BRIGHT, 1);
    // Rotating/twinkling pixel rune dots around circumference
    const runeCount = 12;
    const angleOffset = frameIdx === 1 ? Math.PI / 12 : 0;
    for (let i = 0; i < runeCount; i += 1) {
      const ang = (i / runeCount) * Math.PI * 2 + angleOffset;
      const rx = Math.round(23.5 + Math.cos(ang) * 14);
      const ry = Math.round(20 + Math.sin(ang) * 14);
      c.px(rx, ry, i % 2 === 0 ? RUNE_GLINT : RUNE_MID);
    }
    // Two smaller lower cyan rune rings (bottom-left & bottom-right)
    c.circleRing(10, 35, 4.2, RUNE_MID, 1);
    c.circleRing(37, 35, 4.2, RUNE_MID, 1);
    c.px(10, 35, frameIdx === 1 ? RUNE_GLINT : RUNE_BRIGHT);
    c.px(37, 35, frameIdx === 1 ? RUNE_GLINT : RUNE_BRIGHT);

    // Foreground Palette
    const OUTLINE = '#09090b';
    const OBSIDIAN = '#0f172a';
    const INDIGO_DARK = '#1e1b4b';
    const SLATE_RIM = '#475569';
    const CRIMSON_DARK = '#7f1d1d';
    const CRIMSON_MID = '#991b1b';
    const FIRE_RED = '#ef4444';
    const FIRE_ORANGE = '#f97316';
    const FIRE_YELLOW = '#facc15';
    const FIRE_WHITE = '#fef08a';
    const CORE_WHITE = '#fffbeb';

    // 2) Four Massive Jagged Obsidian Demon Wings (x=1..46)
    c.mirrorH((sym) => {
      const wLift = frameIdx === 1 ? -1 : 0;
      // Upper jagged bat wings
      sym.line(19, 16 + dy, 9, 9 + wLift, SLATE_RIM);
      sym.line(9, 9 + wLift, 2, 12 + wLift, SLATE_RIM);
      sym.line(19, 17 + dy, 6, 12 + wLift, OBSIDIAN);
      sym.line(19, 18 + dy, 3, 16 + wLift, OBSIDIAN);
      sym.line(19, 19 + dy, 7, 19 + wLift, INDIGO_DARK);
      sym.line(18, 20 + dy, 11, 21 + wLift, CRIMSON_DARK);
      // Fill upper wing membrane cleanly
      for (let x = 4; x <= 18; x += 1) {
        const topY = Math.round(11 + (18 - x) * 0.1 + (x < 9 ? (9 - x) * 0.55 : (x - 9) * 0.45)) + wLift;
        const botY = Math.round(19 - (x % 3 === 0 ? 1 : 0) + (x > 13 ? 1 : 0)) + wLift;
        for (let y = topY; y <= botY; y += 1) {
          sym.px(x, y, y >= botY - 1 ? CRIMSON_DARK : (x + y) % 4 === 0 ? INDIGO_DARK : OBSIDIAN);
        }
      }
      // Sharp upper wing claws
      sym.px(8, 8 + wLift, SLATE_RIM);
      sym.px(1, 13 + wLift, SLATE_RIM);

      // Lower jagged waist wing pair (y=22..30)
      sym.line(19, 23 + dy, 6, 26 - wLift, SLATE_RIM);
      sym.line(19, 24 + dy, 5, 28 - wLift, OBSIDIAN);
      sym.line(19, 25 + dy, 9, 30 - wLift, INDIGO_DARK);
      sym.line(18, 26 + dy, 12, 31 - wLift, CRIMSON_DARK);
    });

    // 3) Curling Dark-Red Devil Tails behind lower legs
    c.line(21, 31 + dy, 16, 36 + dy, CRIMSON_DARK);
    c.line(16, 36 + dy, 13, 33 + dy, CRIMSON_MID);
    c.line(13, 33 + dy, 15, 31 + dy, FIRE_RED);
    c.line(26, 31 + dy, 31, 36 + dy, CRIMSON_DARK);
    c.line(31, 36 + dy, 34, 33 + dy, CRIMSON_MID);
    c.line(34, 33 + dy, 32, 31 + dy, FIRE_RED);

    // 4) Towering Multi-Branched Fiery Antler Horns (y=3..12, safely inside frame!)
    c.mirrorH((sym) => {
      const fFlick = frameIdx === 1 ? -1 : 0;
      // Main curving fiery antler
      sym.line(21, 12 + dy, 18, 8 + dy, CRIMSON_MID);
      sym.line(18, 8 + dy, 16, 5 + dy, FIRE_RED);
      sym.line(16, 5 + dy, 17, 3 + fFlick, FIRE_ORANGE);
      sym.px(17, 2 + Math.max(0, fFlick + 1), FIRE_WHITE);
      // Outer flame branch
      sym.line(18, 8 + dy, 14, 7 + dy, FIRE_RED);
      sym.line(14, 7 + dy, 13, 4 + fFlick, FIRE_ORANGE);
      sym.px(13, 3 + Math.max(0, fFlick + 1), FIRE_YELLOW);
      // Inner flame prong
      sym.line(20, 10 + dy, 20, 6 + dy, FIRE_ORANGE);
      sym.px(20, 5 + fFlick, FIRE_WHITE);
    });

    // 5) Dark Horned Head & Blazing Fiery Eyes
    c.ellipse(23.5, 13.5 + dy, 3.3, 3.2, OBSIDIAN, true);
    c.line(21, 11 + dy, 26, 11 + dy, SLATE_RIM);
    c.px(22, 13 + dy, FIRE_YELLOW);
    c.px(25, 13 + dy, FIRE_YELLOW);
    c.px(21, 13 + dy, FIRE_RED);
    c.px(26, 13 + dy, FIRE_RED);
    c.line(22, 15 + dy, 25, 15 + dy, CRIMSON_DARK);

    // 6) Broad Spiked Obsidian Pauldrons & Muscular Magma-Core Torso
    c.rect(19, 17 + dy, 10, 12, OBSIDIAN);
    c.mirrorH((sym) => {
      // Spiked pauldrons with glowing cracks
      sym.rect(16, 16 + dy, 4, 4, OBSIDIAN);
      sym.line(16, 16 + dy, 19, 16 + dy, SLATE_RIM);
      sym.px(15, 15 + dy, FIRE_ORANGE);
      sym.px(17, 17 + dy, FIRE_YELLOW);
      // Outstretched clawed arms (x=13..34)
      sym.line(17, 19 + dy, 14, 24 + dy, OBSIDIAN);
      sym.line(18, 20 + dy, 15, 25 + dy, INDIGO_DARK);
      sym.px(15, 22 + dy, FIRE_ORANGE);
      // Glowing molten claws
      sym.px(13, 25 + dy, FIRE_YELLOW);
      sym.px(14, 26 + dy, FIRE_RED);
      sym.px(15, 26 + dy, FIRE_ORANGE);
    });

    // Radiant Blazing Star-Core on Chest + Sternum Magma Cracks
    c.rect(22, 19 + dy, 4, 4, FIRE_ORANGE);
    c.rect(23, 20 + dy, 2, 2, CORE_WHITE);
    c.px(23, 18 + dy, FIRE_YELLOW);
    c.px(24, 18 + dy, FIRE_YELLOW);
    c.px(21, 20 + dy, FIRE_YELLOW);
    c.px(26, 20 + dy, FIRE_YELLOW);
    // Magma cracks down sternum & abs
    c.line(23, 23 + dy, 23, 28 + dy, FIRE_RED);
    c.line(24, 23 + dy, 24, 28 + dy, FIRE_ORANGE);
    c.px(22, 25 + dy, FIRE_YELLOW);
    c.px(25, 26 + dy, FIRE_YELLOW);

    // 7) Floating Tapering Legs Igniting Into Molten Lava-Fire (y=29..41)
    c.mirrorH((sym) => {
      sym.rect(20, 29 + dy, 3, 5, OBSIDIAN);
      sym.px(21, 30 + dy, SLATE_RIM);
      // Shins transition into blazing molten fire
      sym.rect(20, 34 + dy, 3, 3, FIRE_RED);
      sym.rect(21, 35 + dy, 2, 3, FIRE_ORANGE);
      sym.line(21, 38 + dy, 22, 40 + dy, FIRE_YELLOW);
      sym.px(22, 41 + (frameIdx === 1 ? -1 : 0), FIRE_WHITE);
    });

    // 8) Auto-outline dark Demon Lord silhouette (skipping cyan arcane magic circles!)
    c.autoOutline(OUTLINE, skipArcane);
    return c;
  };

  return [buildFrame(0), buildFrame(1)];
}

function buildKruPaeFrames() {
  const buildFrame = (frameIdx) => {
    const c = createPixelCanvas(44, 44);
    const armLift = frameIdx === 1 ? -1 : 0; // Frame 1 raises right forearm & cane slightly

    // Background-only motion swoosh color (excluded from dark outline)
    const SWOOSH = '#fef08a';
    const skipSwoosh = new Set([SWOOSH]);

    const OUTLINE = '#181425';
    const HAIR_DARK = '#18181b';
    const HAIR_MID = '#27272a';
    const HAIR_SHINE = '#3f3f46';
    const HAIR_TAPER = '#52525b';
    const SKIN = '#fcd9b6';
    const SKIN_SHADE = '#f1b98a';
    const BLUSH = '#fca5a5';
    const WHITE = '#f8fafc';
    const KHAKI_LIGHT = '#d2b48c';
    const KHAKI_BASE = '#c2a278';
    const KHAKI_SHADE = '#a0825a';
    const PANTS_BASE = '#8c7046';
    const PANTS_DARK = '#735a36';
    const EPAULETTE = '#292524';
    const GOLD = '#facc15';
    const BELT = '#1c1917';
    const BUCKLE = '#e2e8f0';
    const SHOE = '#18181b';
    const SHOE_SHINE = '#52525b';
    const CANE_DARK = '#92400e';
    const CANE_LIGHT = '#d97706';
    const CANE_NODE = '#fef3c7';

    // 1) Chubby Round Teacher Face & Neck (cx=22, y=6..18)
    c.ellipse(22, 12.5, 6.2, 5.6, SKIN, true);
    // Soft cheek/chin shading
    c.line(18, 17, 26, 17, SKIN_SHADE);
    c.line(19, 18, 25, 18, SKIN_SHADE);
    // Ears peeking cleanly below shaved Two-Block sides
    c.rect(15, 11, 2, 3, SKIN_SHADE);
    c.px(15, 12, SKIN);
    c.rect(28, 11, 2, 3, SKIN_SHADE);
    c.px(29, 12, SKIN);
    // Cute rosy cheeks
    c.rect(17, 14, 2, 1, BLUSH);
    c.rect(26, 14, 2, 1, BLUSH);

    // 2) Crisp Black Two-Block Haircut with Layered Front Bangs (y=4..10)
    // Short shaved/tapered temple sides (makes Two-Block unmistakable!)
    c.rect(16, 10, 1, 2, HAIR_TAPER);
    c.rect(28, 10, 1, 2, HAIR_TAPER);
    // Full top volume & neat layered bangs across forehead
    c.ellipse(22, 6.8, 6.8, 3.0, HAIR_DARK, true);
    c.rect(16, 7, 13, 3, HAIR_DARK);
    // Layered front bang fringe notches (y=9..10)
    c.px(17, 10, HAIR_DARK);
    c.rect(19, 9, 3, 2, HAIR_MID);
    c.rect(23, 9, 3, 2, HAIR_DARK);
    c.px(27, 10, HAIR_DARK);
    // Subtle top hair sheen highlight
    c.line(19, 5, 25, 5, HAIR_SHINE);
    c.line(18, 6, 21, 6, HAIR_MID);

    // 3) Expressive Stern-Yet-Friendly Teacher Face Details
    // Thick neat dark eyebrows
    c.line(18, 11, 20, 11, HAIR_DARK);
    c.line(24, 11, 26, 11, HAIR_DARK);
    // Clear dark eyes with crisp white specular glints
    c.rect(19, 12, 2, 2, HAIR_DARK);
    c.px(19, 12, WHITE);
    c.rect(24, 12, 2, 2, HAIR_DARK);
    c.px(24, 12, WHITE);
    // Determined confident teacher smirk
    c.line(21, 15, 23, 15, OUTLINE);
    c.px(24, 14, OUTLINE);
    // Neck connecting solidly to collar
    c.rect(20, 18, 5, 2, SKIN_SHADE);

    // 4) Chubby Stout Thai Khaki Civil-Servant Uniform (x=13..31, y=19..33)
    c.ellipse(22, 26, 9.2, 6.8, KHAKI_BASE, true);
    c.rect(14, 19, 17, 13, KHAKI_BASE);
    // Plump belly & light/shade contour
    c.rect(15, 20, 14, 9, KHAKI_LIGHT);
    c.rect(14, 28, 17, 3, KHAKI_SHADE);
    c.line(13, 23, 13, 30, KHAKI_SHADE);
    c.line(31, 23, 31, 30, KHAKI_SHADE);

    // Open khaki shirt collar + white undershirt V-neck peek
    c.rect(21, 19, 3, 3, WHITE);
    c.px(22, 22, WHITE);
    c.line(19, 19, 21, 22, KHAKI_SHADE);
    c.line(25, 19, 23, 22, KHAKI_SHADE);

    // Authentic Dark Shoulder Epaulettes (อินทรธนู) with Gold Rank Bars
    c.rect(13, 19, 5, 2, EPAULETTE);
    c.line(14, 20, 16, 20, GOLD);
    c.rect(27, 19, 5, 2, EPAULETTE);
    c.line(28, 20, 30, 20, GOLD);

    // Front vertical shirt placket + buttons
    c.line(22, 23, 22, 30, KHAKI_SHADE);
    c.px(22, 24, WHITE);
    c.px(22, 27, WHITE);
    c.px(22, 29, WHITE);

    // Two symmetrical buttoned chest pockets + gold teacher name-tag on right chest
    c.rect(16, 23, 4, 3, KHAKI_SHADE);
    c.rect(17, 24, 2, 2, KHAKI_BASE);
    c.px(18, 24, GOLD);
    c.rect(25, 23, 4, 3, KHAKI_SHADE);
    c.rect(26, 24, 2, 2, KHAKI_BASE);
    c.line(25, 22, 28, 22, GOLD); // gold name-tag bar

    // Dark Leather Belt across Round Waist + Crisp Silver Rectangular Buckle
    c.rect(13, 31, 19, 2, BELT);
    c.rect(21, 31, 3, 2, BUCKLE);
    c.px(22, 31, WHITE);

    // 5) Darker Khaki Civil-Servant Trousers (y=33..39) & Black Polished Teacher Shoes (y=39..41)
    c.rect(14, 33, 17, 3, PANTS_BASE);
    c.rect(15, 36, 6, 4, PANTS_BASE);
    c.rect(15, 36, 2, 4, PANTS_DARK);
    c.rect(24, 36, 6, 4, PANTS_BASE);
    c.rect(28, 36, 2, 4, PANTS_DARK);
    // Polished black leather teacher shoes
    c.rect(14, 39, 7, 3, SHOE);
    c.line(15, 40, 17, 40, SHOE_SHINE);
    c.rect(24, 39, 7, 3, SHOE);
    c.line(26, 40, 29, 40, SHOE_SHINE);

    // 6) 100% CONNECTED LEFT ARM (resting solidly on left hip/belt, x=9..14)
    // Left khaki short-sleeve connected to shoulder
    c.rect(10, 20, 4, 5, KHAKI_BASE);
    c.line(10, 20, 13, 20, KHAKI_LIGHT);
    c.line(10, 24, 13, 24, KHAKI_SHADE);
    // Bent forearm & hand touching belt solidly
    c.line(10, 25, 10, 29, SKIN);
    c.line(11, 25, 11, 29, SKIN_SHADE);
    c.rect(11, 29, 4, 2, SKIN);
    c.px(13, 30, SKIN_SHADE);

    // 7) 100% CONNECTED RIGHT ARM + CLOSED FIST GRIPPING RATTAN CANE (ZERO FLOATING PARTS!)
    // Right khaki short-sleeve extending out from right shoulder (x=30..34)
    c.rect(30, 20, 5, 5, KHAKI_BASE);
    c.line(31, 20, 34, 20, KHAKI_LIGHT);
    c.line(31, 24, 34, 24, KHAKI_SHADE);
    // Forearm bending smoothly upward & forward to closed fist
    c.rect(32, 22 + armLift, 4, 3, SKIN_SHADE);
    c.line(33, 24, 35, 22 + armLift, SKIN);
    c.line(34, 24, 36, 22 + armLift, SKIN);

    // 8) Rattan Cane (ไม้เรียว) Drawn Directly Through Closed Right Fist -> Up-Right Tip!
    const caneTipX = frameIdx === 1 ? 40 : 41;
    const caneTipY = frameIdx === 1 ? 5 : 7;
    const gripX = 35;
    const gripY = 21 + armLift;
    // Slight butt end below fist + main rattan shaft up to tip
    c.line(gripX - 1, gripY + 2, caneTipX, caneTipY, CANE_DARK);
    c.line(gripX - 1, gripY + 1, caneTipX - 1, caneTipY, CANE_LIGHT);
    // Segmented bamboo/rattan node ticks along shaft
    c.px(37, 16 + armLift, CANE_NODE);
    c.px(39, 11 + armLift, CANE_NODE);
    // Closed skin-colored fist visibly wrapped around cane shaft!
    c.rect(33, 19 + armLift, 4, 4, SKIN);
    c.line(33, 22 + armLift, 36, 22 + armLift, SKIN_SHADE);
    c.px(34, 20 + armLift, SKIN_SHADE); // curled thumb knuckle gripping cane
    c.px(36, 20 + armLift, SKIN_SHADE);

    // Tiny comedic motion swoosh pixels near cane tip on Frame 1
    if (frameIdx === 1) {
      c.px(37, 5, SWOOSH);
      c.px(38, 4, SWOOSH);
      c.px(42, 7, SWOOSH);
    }

    // 9) Auto-outline entire teacher, arms, fist & rattan cane as ONE cohesive sprite!
    c.autoOutline(OUTLINE, skipSwoosh);
    return c;
  };

  return [buildFrame(0), buildFrame(1)];
}

export const BOSS_ROSTER = [
  {
    id: 'slime',
    nameTh: 'สไลม์มรกต',
    accentColor: '#10b981',
    glowColor: 'rgba(16, 185, 129, 0.44)',
    palette: {
      K: '#181425', // dark pixel outline
      D: '#047857', // deep emerald shadow puddle
      M: '#059669', // lower shadow shade
      G: '#10b981', // primary emerald gelatin
      B: '#34d399', // bright translucent midtone
      L: '#6ee7b7', // lime top-left highlight curve
      W: '#ffffff', // crisp white specular glint
      E: '#064e3b', // fierce dark-green eyes
      Y: '#bef264', // bright lime eye glow
    },
    frames: [
      // Frame 0: Tall bouncy dome (28x24)
      [
        '............................',
        '............................',
        '............................',
        '............................',
        '...........KKKKKK...........',
        '........KKKLLBBGGKKK........',
        '......KKLLWWLLBGGGGGGK......',
        '.....KLLWWLLBBBGGGGGGGK.....',
        '....KLLWLLBBGGGGGGGGGGGK....',
        '...KLLBBBGGGGGGGGGGGGGGGK...',
        '...KBBBGGGGGGGGGGGGGGMGGK...',
        '..KBBGGGEKKGGGGGGKKEGGMGGK..',
        '..KBBGGGEYKGGGGGGKYEGGMGGK..',
        '..KGGGGGEKKGGGGGGKKEGGMGGK..',
        '..KGGGGGGGGGGKKGGGGGGMMGGK..',
        '..KGGMGGGGGGGGGGGGGGMMMGGK..',
        '..KGMMGGGGGGGGGGGGMMMMMGGK..',
        '..KMMMMGGGGGGGGGGMMMMMDGGK..',
        '...KMMMMMGGGGGGMMMMMMDDDKK..',
        '...KKDDDDMMMMMMMMDDDDDDKK...',
        '.....KKDDDDDDDDDDDDDDKK.....',
        '.......KKKKKKKKKKKKKK.......',
        '............................',
        '............................',
      ],
      // Frame 1: Squished wider puddle bounce (28x24)
      [
        '............................',
        '............................',
        '............................',
        '............................',
        '............................',
        '............................',
        '.........KKKKKKKKKK.........',
        '......KKKLLLBBBGGGGKKK......',
        '....KKLLWWLLLBBBGGGGGGKK....',
        '...KLLWWLLBBBBGGGGGGGGGGK...',
        '..KLLWLLBBBGGGGGGGGGGGGGGK..',
        '..KBBBGGGGGGGGGGGGGGGGMGGK..',
        '.KBBGGGGEKKGGGGGGKKEGGGMGGK.',
        '.KBBGGGGEYKGGGGGGKYEGGGMGGK.',
        '.KGGGGGGGEKKGGGGKKEGGGMMGGK.',
        '.KGGMGGGGGGGGKKGGGGGGMMMGGK.',
        '.KGMMMGGGGGGGGGGGGGGMMMMGGK.',
        '.KMMMMMGGGGGGGGGGGGMMMMDGGK.',
        '.KDDMMMMMGGGGGGGGMMMMDDDDKK.',
        '..KKDDDDDDMMMMMMDDDDDDDDKK..',
        '....KKKDDDDDDDDDDDDDDKKK....',
        '.......KKKKKKKKKKKKKK.......',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'bat',
    nameTh: 'ค้างคาวรัตติกาล',
    accentColor: '#a855f7',
    glowColor: 'rgba(168, 85, 247, 0.46)',
    palette: {
      K: '#181425', // dark pixel outline
      C: '#27272a', // dark charcoal body & ribs
      S: '#52525b', // charcoal highlight
      P: '#581c87', // deep purple wing shadow
      V: '#9333ea', // scalloped purple membrane
      L: '#c084fc', // bright lilac wing highlight
      R: '#ef4444', // glowing red eyes
      W: '#ffffff', // white eye glint
      Y: '#facc15', // sharp yellow fangs & claws
    },
    frames: [
      // Frame 0: Wide wings swept UP (28x24)
      [
        '............................',
        '..KK....................KK..',
        '.KCCK..................KCCK.',
        'KCSCCK....K......K....KCCSCK',
        'KCLVVCK..KCK....KCK..KCVVLCK',
        'KCVLVVCK.KCSK..KSCK.KCVVLVCK',
        'KCVVVPVPKKCSCKKCSCKKPVPVVVCK',
        'KCPVVPVVPKCCCCCCCCKPVVPVVPCK',
        '.KCPVVPVPKCCSSSCCCKPVPVVPCK.',
        '.KCPVPPVPKCRWCCWRCKPVPPVPCK.',
        '..KCPPCPK.KCCCCCCK.KPCPPCK..',
        '..KCK.KPK.KCYKKYCK.KPK.KCK..',
        '...K...KK..KCCCCK..KK...K...',
        '...........KCSCCK...........',
        '..........KCCCCCCK..........',
        '..........KCCSSCCK..........',
        '...........KCCCCK...........',
        '..........KCK..KCK..........',
        '..........KYK..KYK..........',
        '...........K....K...........',
        '............................',
        '............................',
        '............................',
        '............................',
      ],
      // Frame 1: Wide wings swept DOWN (28x24)
      [
        '............................',
        '............................',
        '..........K......K..........',
        '.........KCK....KCK.........',
        '.........KCSK..KSCK.........',
        '.........KCSCKKCSCK.........',
        '........KKCCCCCCCCKK........',
        '.....KKKCCCSSSSCCCKKK.......',
        '...KKCCCWKCRWCCWRCKCCCKK....',
        '..KCCLVVPKCCCCCCCCKPVVLCCK..',
        '.KCVLVVVPKCCYKKYCCKPVVVVLCK.',
        'KCVVVPVVPKCCCCCCCCKPVVPVVVCK',
        'KCPVVPVPPKCCCSSCCCKPPVPVCVCK',
        'KCPVVPPK..KCCCCCCK..KPPVVPCK',
        'KCPPPK.....KCCCCK.....KPPPCK',
        'KCPPK.....KCK..KCK.....KPPCK',
        '.KPK......KYK..KYK......KPK.',
        '.KK........K....K........KK.',
        '............................',
        '............................',
        '............................',
        '............................',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'spider',
    nameTh: 'แมงมุมตาแดง',
    accentColor: '#ef4444',
    glowColor: 'rgba(239, 68, 68, 0.44)',
    palette: {
      K: '#1f1829', // dark outline
      D: '#451a03', // deep brown shadow
      B: '#78350f', // hairy brown body & legs
      M: '#b45309', // warm amber-brown midtone
      L: '#d97706', // carapace highlight
      R: '#ef4444', // glowing red eyes
      W: '#ffffff', // crisp white eye glints
      F: '#e7e5e4', // front chelicerae fangs
    },
    frames: [
      // Frame 0: Neutral 8-leg spider stance (28x24)
      [
        '............................',
        '............................',
        '....KK................KK....',
        '...KBBK...KKKKKKKK...KBBK...',
        '..KBBK..KKMMLBBMMBKK..KBBK..',
        '.KBBK..KMLLMBBBBMBBBK..KBBK.',
        '.KBK..KMLMMBBBBBBBBBDK..KBK.',
        '..KKK.KMBBBBBBBBBBBDDK.KKK..',
        '.KBBBK.KBBBBBBBBBBDDK.KBBBK.',
        'KBBKBBKKDDDDDDDDDDDDKKBBKBBK',
        'KBK..KBBKKBBBBBBBBKKBBK..KBK',
        'KK..KKKBBKBMMLBBMMKBBKKK..KK',
        '...KBBK.KKBBRWWRBBKK.KBBK...',
        '..KBBK..KBBBRRBRRBBK..KBBK..',
        '.KBBK..KBKBBBBBBBBKBK..KBBK.',
        '.KBK..KBBKBBDDDDDBKBBK..KBK.',
        '.KK..KBBK..KFKKFK..KBBK..KK.',
        '....KBBK...KFK.KFK..KBBK....',
        '....KBK.....K...K....KBK....',
        '....KK................KK....',
        '............................',
        '............................',
        '............................',
        '............................',
      ],
      // Frame 1: Alternate legs shift & skitter (28x24)
      [
        '............................',
        '.....KK..............KK.....',
        '....KBBK............KBBK....',
        '...KBBK...KKKKKKKK...KBBK...',
        '..KBBK..KKMMLBBMMBKK..KBBK..',
        '..KBK..KMLLMBBBBMBBBK..KBK..',
        '.KKK..KMLMMBBBBBBBBBDK..KKK.',
        'KBBBK.KMBBBBBBBBBBBDDK.KBBBK',
        'KBKBBK.KBBBBBBBBBBDDK.KBBKBK',
        'KK..KBKKDDDDDDDDDDDDKKBK..KK',
        '...KKBBKKKBBBBBBBBKKKBBKK...',
        '..KBBK.KBBBMMLBBMMBBK.KBBK..',
        '.KBBK...KKBBRWWRBBKK...KBBK.',
        '.KBK...KKBBBRRBRRBBKK...KBK.',
        '.KK...KBBKBBBBBBBBKBBK...KK.',
        '.....KBBK.KBDDDDDBK.KBBK....',
        '....KBBK...KFKKFK...KBBK....',
        '...KBBK....KFK.KFK...KBBK...',
        '...KBK......K...K.....KBK...',
        '...KK..................KK...',
        '............................',
        '............................',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'goblin',
    nameTh: 'ก็อบลินป่าทมิฬ',
    accentColor: '#84cc16',
    glowColor: 'rgba(132, 204, 22, 0.44)',
    palette: {
      K: '#181425', // dark outline
      D: '#166534', // dark green shadow
      G: '#22c55e', // goblin green skin
      L: '#86efac', // bright green highlight
      R: '#ef4444', // fierce red eyes
      W: '#ffffff', // jagged teeth & eye glints
      B: '#78350f', // wooden club & ragged loincloth
      N: '#b45309', // club wood highlight
      S: '#cbd5e1', // steel club spikes
    },
    frames: [
      // Frame 0: Neutral stance, spiked club raised diagonally right (28x24)
      [
        '............................',
        '......................KSK...',
        '.....................KBNBK..',
        '........KKKKKKKK....KBBBNK..',
        '......KKLLGGGGGGKK.KSBBBBK..',
        '..KKKKLLGGGGGGGGGGKKBBNBK...',
        '.KLLLLGGGGGGGGGGGGLLKBBK....',
        '..KKKGGGRWKGGGKWRGGKKBK.....',
        '.....KGGGGGGGGGGGGK.KBK.....',
        '.....KGGGKWWWWKGGGK.KBK.....',
        '......KGGKBBBBKGGK.KGGK.....',
        '.......KKDDDDDDKK.KGGGK.....',
        '.....KKGGDDDDDDGGKGGGK......',
        '....KLLGGGBBBBGGGGGKK.......',
        '...KGGKGGGBNNBGGGGK.........',
        '...KDK.KGGGBBGGGDK..........',
        '.......KKBBBBBBKK...........',
        '......KBBBNBBBBBBK..........',
        '......KBKKDDDDKKBK..........',
        '.......K.KGGKGGK.K..........',
        '.........KDDKDDK............',
        '........KGGK.KGGK...........',
        '........KKK...KKK...........',
        '............................',
      ],
      // Frame 1: Club & shoulders bob upward ready to swing (28x24)
      [
        '.....................KSK....',
        '....................KBNBK...',
        '...................KBBBNK...',
        '........KKKKKKKK..KSBBBBK...',
        '......KKLLGGGGGGKK.KBBNBK...',
        '..KKKKLLGGGGGGGGGGKKKBBK....',
        '.KLLLLGGGGGGGGGGGGLLKBK.....',
        '..KKKGGGRWKGGGKWRGGKKBK.....',
        '.....KGGGGGGGGGGGGK.KGGK....',
        '.....KGGGKWWWWKGGGK.KGGGK...',
        '......KGGKBBBBKGGKKGGGGK....',
        '.....KKGGDDDDDDGGGGGGKK.....',
        '....KLLGGGBBBBGGGGGKK.......',
        '...KGGKGGGBNNBGGGGK.........',
        '...KDK.KGGGBBGGGDK..........',
        '.......KKBBBBBBKK...........',
        '......KBBBNBBBBBBK..........',
        '......KBKKDDDDKKBK..........',
        '.......K.KGGKGGK.K..........',
        '.........KDDKDDK............',
        '........KGGK.KGGK...........',
        '........KKK...KKK...........',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'skeleton',
    nameTh: 'นักรบโครงกระดูก',
    accentColor: '#e2e8f0',
    glowColor: 'rgba(226, 232, 240, 0.40)',
    palette: {
      K: '#181425', // dark outline
      W: '#f8fafc', // bright bone white
      B: '#cbd5e1', // bone shadow
      D: '#64748b', // deep bone & steel shadow
      S: '#e2e8f0', // silver broadsword edge
      E: '#09090b', // dark sunken eye sockets
      R: '#ef4444', // red eye embers, sword fuller & cloth
      T: '#991b1b', // dark tattered loincloth shade
      Y: '#facc15', // gold crossguard & pommel
    },
    frames: [
      // Frame 0: Upright broadsword held steady (28x24)
      [
        '.......................K....',
        '......................KSK...',
        '........KKKKKK.......KSDSK..',
        '......KKWWWWWWKK.....KSRSK..',
        '.....KWWWWBBWWWWK....KSRSK..',
        '....KWWWKKEKKWKKWK...KSRSK..',
        '....KWWWKREKWRKWWK...KSRSK..',
        '....KWWWWWKWWKWWWK...KSRSK..',
        '.....KWWBBBBBBWWK....KSDSK..',
        '......KWKWKWKWKK....KYYYYYK.',
        '.......KKKKKKKK......KDDDK..',
        '.....KKWWBBBBWWKK....KWYBK..',
        '....KWWKWWWWWWKWWK..KWWBK...',
        '...KBBK.KWWKKWWKWWKKWWBK....',
        '...KDK..KBBKKBBK.KKWWKK.....',
        '........KWWKKWWK............',
        '.......KKRTRRTRKK...........',
        '......KRRTTRRRTRRK..........',
        '......KTKKWWWWKKTK..........',
        '.........KWWKWWK............',
        '.........KBBKBBK............',
        '........KWWK.KWWK...........',
        '........KKK...KKK...........',
        '............................',
      ],
      // Frame 1: Sword tilts/raises slightly & ribcage bobs (28x24)
      [
        '........................K...',
        '.......................KSK..',
        '.......................KSSK.',
        '........KKKKKK........KSRSK.',
        '......KKWWWWWWKK......KSRSK.',
        '.....KWWWWBBWWWWK.....KSRSK.',
        '....KWWWKKEKKWKKWK....KSRSK.',
        '....KWWWKREKWRKWWK....KSRSK.',
        '....KWWWWWKWWKWWWK...KSDSK..',
        '.....KWWBBBBBBWWK...KYYYYYK.',
        '......KWKWKWKWKK.....KDDDK..',
        '.....KKWWBBBBWWKK....KWYBK..',
        '....KWWKWWWWWWKWWK..KWWBK...',
        '...KBBK.KWWKKWWKWWKKWWBK....',
        '...KDK..KBBKKBBK.KKWWKK.....',
        '........KWWKKWWK............',
        '.......KKRTRRTRKK...........',
        '......KRRTTRRRTRRK..........',
        '......KTKKWWWWKKTK..........',
        '.........KWWKWWK............',
        '.........KBBKBBK............',
        '........KWWK.KWWK...........',
        '........KKK...KKK...........',
        '............................',
      ],
    ],
  },
  {
    id: 'zombie',
    nameTh: 'ซอมบี้คลั่ง',
    accentColor: '#84cc16',
    glowColor: 'rgba(132, 204, 22, 0.38)',
    palette: {
      K: '#181425', // dark outline
      G: '#65a30d', // muted olive-green skin
      D: '#3f6212', // dark olive shade
      L: '#a3e635', // pale highlight
      E: '#1c1917', // sunken dark eye sockets
      R: '#ef4444', // sunken red eyes & wound accents
      W: '#f1f5f9', // jagged teeth & eye glint
      S: '#475569', // torn slate shirt
      T: '#64748b', // shirt highlight
      P: '#78350f', // ragged brown pants
      B: '#451a03', // dark pants shade
    },
    frames: [
      // Frame 0: Shambling arms reaching left/forward (28x24)
      [
        '............................',
        '............................',
        '.........KKKKKKKK...........',
        '.......KKLLGGGGGGKK.........',
        '......KLLGGGGGRGGGGK........',
        '.....KLLGGGGGGGGGGGDK.......',
        '.....KGGGKREKGGKREKGK.......',
        '.....KGGGGGGGGGGGGGDK.......',
        '......KGGGKWWWWKGGDK........',
        '......KGGGKRRRRKGDK.........',
        '.......KKDDDDDDDDK..........',
        '...KKKKKKSTTTTTSSKK.........',
        '..KLLGGGGSTTTSSSTGGKK.......',
        '.KGGGGGKKSTSRTSSTGGGGK......',
        '.KDDKKK..KSTTTTSSKGGDK......',
        '.........KSSSTTSTKDDK.......',
        '.........KKPPPPPPK..........',
        '........KPPPBPPPPPK.........',
        '........KPPPKKPPPPK.........',
        '........KBBPK.KPPBK.........',
        '........KPPK...KPPK.........',
        '.......KGGDK...KDDGK........',
        '.......KKKK.....KKKK........',
        '............................',
      ],
      // Frame 1: Shambling head tilt & arms shift (28x24)
      [
        '............................',
        '........KKKKKKKK............',
        '......KKLLGGGGGGKK..........',
        '.....KLLGGGGGRGGGGK.........',
        '....KLLGGGGGGGGGGGDK........',
        '....KGGGKREKGGKREKGK........',
        '....KGGGGGGGGGGGGGDK........',
        '.....KGGGKWWWWKGGDK.........',
        '.....KGGGKRRRRKGDK..........',
        '......KKDDDDDDDDK...........',
        '..KKKKKKKSTTTTTSSKK.........',
        '.KLLGGGGGSTTTSSSTGGKK.......',
        '.KDDDDKKKSTSRTSSTGGGGK......',
        '.........KSTTTTSSKGGDK......',
        '.........KSSSTTSTKDDK.......',
        '.........KKPPPPPPK..........',
        '........KPPPBPPPPPK.........',
        '........KPPPKKPPPPK.........',
        '........KBBPK.KPPBK.........',
        '........KPPK...KPPK.........',
        '.......KGGDK...KDDGK........',
        '.......KKKK.....KKKK........',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'kraken',
    nameTh: 'หมึกยักษ์สามตา',
    accentColor: '#06b6d4',
    glowColor: 'rgba(6, 182, 212, 0.46)',
    palette: {
      K: '#181425', // dark pixel outline
      D: '#0e7490', // deep teal shade
      C: '#06b6d4', // cyan-blue body
      L: '#67e8f9', // shiny aqua dome highlight
      W: '#ffffff', // white specular glint
      O: '#f97316', // 3 glowing orange eyes
      Y: '#fef08a', // bright yellow eye cores
      S: '#a5f3fc', // tentacle sucker accents
    },
    frames: [
      // Frame 0: 3 glowing eyes + wide curling tentacles (28x24)
      [
        '............................',
        '.........KKKKKKKKKK.........',
        '.......KKLLLCCCCCCCKK.......',
        '.....KKLLWWLLCCCCCCCCK......',
        '....KLLWWLLCCCCCCCCCCCK.....',
        '...KLLWLLCCCCCCCCCCCCDCK....',
        '...KLLCCCCCCCCCCCCCCCCDK....',
        '..KCLCCCCCCCCCCCCCCCCCCDK...',
        '..KCCCKOYOKCKOYOKCKOYOKDK...',
        '..KCCCKOYOKCKOYOKCKOYOKDK...',
        '..KCCCCKKKCCCKKKCCCKKKCDK...',
        '..KCCCCCCCCCCCCCCCCCCCCDK...',
        '...KCCCCCKKKKKKKKKCCCCDK....',
        '...KDDDDCCCCCCCCCCCDDDDK....',
        '..KKDDDDCCCCCCCCCCCDDDDKK...',
        '.KCCKDDKCCCDDDDDCCCKDDKCCK..',
        'KCCKDDKCCKDDKCKDDKCCKDDKCCK.',
        'KCSKDK.KCKDK.K.KDKCK.KDKSCK.',
        'KCCK..KCSKDK...KDKSCK..KCCK.',
        '.KKK..KCCKDK...KDKCCK..KKK..',
        '.......KKK.......KKK........',
        '............................',
        '............................',
        '............................',
      ],
      // Frame 1: Tentacle tips wave & dome bobs 1px (28x24)
      [
        '............................',
        '............................',
        '.........KKKKKKKKKK.........',
        '.......KKLLLCCCCCCCKK.......',
        '.....KKLLWWLLCCCCCCCCK......',
        '....KLLWWLLCCCCCCCCCCCK.....',
        '...KLLWLLCCCCCCCCCCCCDCK....',
        '...KLLCCCCCCCCCCCCCCCCDK....',
        '..KCLCCCCCCCCCCCCCCCCCCDK...',
        '..KCCCKOYOKCKOYOKCKOYOKDK...',
        '..KCCCKOYOKCKOYOKCKOYOKDK...',
        '..KCCCCKKKCCCKKKCCCKKKCDK...',
        '..KCCCCCCCCCCCCCCCCCCCCDK...',
        '...KCCCCCKKKKKKKKKCCCCDK....',
        '..KKDDDDCCCCCCCCCCCDDDDKK...',
        '.KCCKDDKCCCDDDDDCCCKDDKCCK..',
        'KCSKDDKCCKDDKCKDDKCCKDDKSCK.',
        'KCCK.KDKCKDK.K.KDKCKDK.KCCK.',
        '.KKK.KCSKDK.....KDKSCK.KKK..',
        '.....KCCKK.......KKCCK......',
        '......KKK.........KKK.......',
        '............................',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'orc',
    nameTh: 'ขุนพลออร์คเกราะเหล็ก',
    accentColor: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.44)',
    palette: {
      K: '#181425', // dark outline
      G: '#15803d', // muscular orc green
      L: '#22c55e', // green highlight
      D: '#14532d', // deep green shadow
      A: '#334155', // dark iron plate
      M: '#64748b', // steel armor midtone
      S: '#cbd5e1', // bright steel spikes & rivets
      W: '#f8fafc', // ivory tusks & specular metal glint
      Y: '#facc15', // fierce yellow eyes & gold belt buckle
    },
    frames: [
      // Frame 0: Heavy armored stance (28x24)
      [
        '............................',
        '......K..............K......',
        '.....KSKK..KKKKKK..KKSK.....',
        '.....KSSKKSMMMMMMSKKSSK.....',
        '......KKSMMWMMMMMMSKK.......',
        '.......KSMMSMMMMMMSK........',
        '.......KAAAAAAAAAAAAK.......',
        '.......KGGKYKGGKYKGGK.......',
        '.......KGGGGGGGGGGGGK.......',
        '...K...KGWKGGGGGGKWGK...K...',
        '..KSKKKGGKDDDDDDDDKGGKKKSK..',
        '.KSSSMMKKAAAAAAAAAAKKMMSSSK.',
        'KSSMMMMKAAASMMMMSAAAKMMMMSSK',
        'KMMAAAAKAAAMMMMMMAAAKAAAAMMK',
        '.KKKGGGKAAAAAAAAAAAAKGGGKKK.',
        '...KGGGKAAAAMMMMAAAAKGGGK...',
        '..KSMMMKAAAKYYYYKAAAKMMMSK..',
        '..KSAAMKAAAAAAAAAAAAKMAASK..',
        '...KKKK.KAAAKKKKAAAK.KKKK...',
        '........KMMMK..KMMMK........',
        '........KAAAK..KAAAK........',
        '.......KSMMMK..KMMMSK.......',
        '.......KKKKKK..KKKKKK.......',
        '............................',
      ],
      // Frame 1: Shoulders & armor heave 1px up (breathing powerhouse) (28x24)
      [
        '......K..............K......',
        '.....KSKK..KKKKKK..KKSK.....',
        '.....KSSKKSMMMMMMSKKSSK.....',
        '......KKSMMWMMMMMMSKK.......',
        '.......KSMMSMMMMMMSK........',
        '.......KAAAAAAAAAAAAK.......',
        '.......KGGKYKGGKYKGGK.......',
        '.......KGGGGGGGGGGGGK.......',
        '...K...KGWKGGGGGGKWGK...K...',
        '..KSKKKGGKDDDDDDDDKGGKKKSK..',
        '.KSSSMMKKAAAAAAAAAAKKMMSSSK.',
        'KSSMMMMKAAASMMMMSAAAKMMMMSSK',
        'KMMAAAAKAAAMMMMMMAAAKAAAAMMK',
        '.KKKGGGKAAAAAAAAAAAAKGGGKKK.',
        '...KGGGKAAAAMMMMAAAAKGGGK...',
        '..KSMMMKAAAKYYYYKAAAKMMMSK..',
        '..KSAAMKAAAAAAAAAAAAKMAASK..',
        '...KKKK.KAAAKKKKAAAK.KKKK...',
        '........KMMMK..KMMMK........',
        '........KAAAK..KAAAK........',
        '.......KSMMMK..KMMMSK.......',
        '.......KKKKKK..KKKKKK.......',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'dragon',
    nameTh: 'มังกรเพลิงแดง',
    accentColor: '#f43f5e',
    glowColor: 'rgba(244, 63, 94, 0.48)',
    palette: {
      K: '#1f1829', // dark crimson outline
      D: '#991b1b', // deep crimson wings & shade
      R: '#dc2626', // primary crimson dragon scales
      L: '#f87171', // bright crimson highlight
      Y: '#facc15', // gold horns, eye & segmented belly
      O: '#f97316', // fiery orange flame & wing accent
      W: '#fef9c3', // blazing flame core & glint
      P: '#94a3b8', // grey pixel smoke puff near snout
    },
    frames: [
      // Frame 0: Facing left, wide wings arched up, flame tip & snout smoke (28x24)
      [
        '............................',
        '.........KK......KKK........',
        '........KYYK....KDDDK.......',
        '........KYYK...KDRRROK......',
        '.....KKKKRRKK.KDRRROOKK.....',
        '....KLLRRRRRRKKDRROOODDK....',
        '..P.KLRRYWRRRRKDRRRODDDK....',
        '.PP.KRRRRRRRRKKDRRRODDK.....',
        '....KKRRRRRKK..KDDDRDK......',
        '......KKRYYK...KRRRRDK......',
        '.......KRRYYKKKRRRRRDK...K..',
        '.......KRRRYYRRRRRRRDK..KOW.',
        '......KRRRRYYRRRRRRRRK.KOYWK',
        '......KDRRRYYRRRRRRDDK.KOOK.',
        '.......KDRRYYRRRRRDDK.KROK..',
        '.......KDRRYYRRRRRDKKKRRK...',
        '........KDDYYDRRRDDDRRRK....',
        '........KRRKKRRRRRRRRKK.....',
        '.......KRRRK..KRRRK.........',
        '.......KDRK....KDRK.........',
        '......KYYKK....KYYKK........',
        '......KKKK.....KKKK.........',
        '............................',
        '............................',
      ],
      // Frame 1: Wings flap lower/wider, tail flame flickers taller, smoke drifts up-left (28x24)
      [
        '............................',
        '.........KK.................',
        '........KYYK................',
        '........KYYK................',
        '.P...KKKKRRKK....KKKK.......',
        'PP..KLLRRRRRRKK.KDDDRKK.....',
        '....KLRRYWRRRRKDRRROODDK....',
        '....KRRRRRRRRKKDRROOODDDK...',
        '....KKRRRRRKK.KDRRROOODDK.K.',
        '......KKRYYK..KDRRROODDK.KWW',
        '.......KRRYYKKKDRRRDDDK.KOYW',
        '.......KRRRYYRRRRRRRDK..KOYK',
        '......KRRRRYYRRRRRRRRK.KROK.',
        '......KDRRRYYRRRRRRDDKKRRK..',
        '.......KDRRYYRRRRRDDDRRRK...',
        '.......KDRRYYRRRRRDDRRRK....',
        '........KDDYYDRRRDDKKK......',
        '........KRRKKRRRRRK.........',
        '.......KRRRK..KRRRK.........',
        '.......KDRK....KDRK.........',
        '......KYYKK....KYYKK........',
        '......KKKK.....KKKK.........',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'tung_sahur',
    nameTh: 'ทุงทุงทุงซาฮัว',
    accentColor: '#d97706',
    glowColor: 'rgba(217, 119, 6, 0.46)',
    palette: {
      K: '#181425', // dark pixel outline
      D: '#78350f', // deep bark/wood shadow & stick limbs
      B: '#b45309', // primary wood log tone
      M: '#d97706', // warm amber wood midtone
      L: '#f59e0b', // bright wood highlight
      W: '#ffffff', // huge staring white eyes & grin teeth
      H: '#fef3c7', // wooden bat top specular
      R: '#451a03', // mouth interior & wood grain
    },
    frames: [
      // Frame 0: Standing log creature with wooden bat raised right (28x24)
      [
        '............................',
        '......................KKK...',
        '.........KKKKKKKK....KHLBK..',
        '........KLLMMMMBBK..KHLBBK..',
        '.......KLLMMMBBBBBK.KMBBK...',
        '.......KLMMMBBBBBBK.KBBK....',
        '.......KMMKWWKMKWWKKBBK.....',
        '.......KMMKWKKMKWKKMBK......',
        '.......KMMKWWKMKWWKKBK......',
        '.......KLMMMBBBBBBKBBK......',
        '.......KLMKWWWWWWKBBK.......',
        '.......KLMMKRRRRKBBK........',
        '.....KKKLLMMMBBBBBKK........',
        '....KDDKLLMMMBBBBBKDK.......',
        '....KDK.KLMMMBBBBBKDK.......',
        '....KK..KLLMMBBBBBKDK.......',
        '........KLLMMBBBBBK.K.......',
        '........KLMMMBBBBBK.........',
        '........KBBBBDDDDDK.........',
        '.........KKKKKKKKK..........',
        '..........KDK..KDK..........',
        '..........KDK..KDK..........',
        '.........KDDK..KDDK.........',
        '.........KKK....KKK.........',
      ],
      // Frame 1: Legs bob & wooden bat swings slightly forward/down (28x24)
      [
        '............................',
        '............................',
        '.........KKKKKKKK...........',
        '........KLLMMMMBBK....KKK...',
        '.......KLLMMMBBBBBK..KHLBK..',
        '.......KLMMMBBBBBBK.KHLBBK..',
        '.......KMMKWWKMKWWKKMMBBK...',
        '.......KMMKWKKMKWKKMMBBK....',
        '.......KMMKWWKMKWWKKBBK.....',
        '.......KLMMMBBBBBBKBBK......',
        '.......KLMKWWWWWWKBBK.......',
        '......KKLMMKRRRRKBBK........',
        '....KKDKLLMMMBBBBBKK........',
        '....KDK.KLMMMBBBBBKDK.......',
        '....KK..KLLMMBBBBBKDK.......',
        '........KLLMMBBBBBKDK.......',
        '........KLMMMBBBBBK.K.......',
        '........KBBBBDDDDDK.........',
        '.........KKKKKKKKK..........',
        '..........KDK...KDK.........',
        '.........KDDK...KDK.........',
        '.........KKK....KDDK........',
        '................KKK.........',
        '............................',
      ],
    ],
  },
  {
    id: 'tralalero',
    nameTh: 'ทาราเรโรทาราร่า',
    accentColor: '#0284c7',
    glowColor: 'rgba(2, 132, 199, 0.46)',
    palette: {
      K: '#181425', // dark outline
      D: '#475569', // deep dorsal fin & shadow
      S: '#64748b', // grey-blue shark skin
      L: '#94a3b8', // shark highlight
      W: '#f8fafc', // white belly, sharp teeth & sneaker soles
      E: '#0f172a', // confident eyes
      B: '#2563eb', // chunky bright blue sneakers
      C: '#38bdf8', // bright blue sneaker accent
      R: '#e11d48', // mouth interior
    },
    frames: [
      // Frame 0: Shark standing upright in chunky blue-and-white sneakers (28x24)
      [
        '............................',
        '..............KKK...........',
        '.............KDDK...........',
        '............KSDDK...........',
        '........KKKKSSDDKK..........',
        '......KKLLLSSSSSDDK.........',
        '....KKLLSSSSSSSDDDKK........',
        '...KLLSSKWKSSSDDDDDK........',
        '..KLLSSSKWKSSSSDDDDDK.......',
        '.KLLSSSSSSSSSSSDDDDDK.......',
        '..KKKWWWWWWWWSSSDDDDK.......',
        '....KRRRRRRWWSSSDDDDDKK.....',
        '....KKWWWWWSSSDDDDDKSDK.....',
        '.....KWWWWWSSSDDDDK.KDK.....',
        '.....KWWWWWSSSDDDK...KK.....',
        '......KWWWWSSSDDK...........',
        '......KWWWSSSDDK............',
        '.......KSSKKSSK.............',
        '......KKBBKKBBKK............',
        '.....KBCBBKKBCBBK...........',
        '....KBBWBBKKBBWBBK..........',
        '....KWWWWWK.KWWWWWK.........',
        '....KKKKKK..KKKKKK..........',
        '............................',
      ],
      // Frame 1: Strutting bounce in blue-and-white sneakers (28x24)
      [
        '..............KKK...........',
        '.............KDDK...........',
        '............KSDDK...........',
        '........KKKKSSDDKK..........',
        '......KKLLLSSSSSDDK.........',
        '....KKLLSSSSSSSDDDKK........',
        '...KLLSSKWKSSSDDDDDK........',
        '..KLLSSSKWKSSSSDDDDDK.......',
        '.KLLSSSSSSSSSSSDDDDDK.......',
        '..KKKWWWWWWWWSSSDDDDK.......',
        '....KRRRRRRWWSSSDDDDDKK.....',
        '....KKWWWWWSSSDDDDDKSDK.....',
        '.....KWWWWWSSSDDDDK.KDK.....',
        '.....KWWWWWSSSDDDK...KK.....',
        '......KWWWWSSSDDK...........',
        '......KWWWSSSDDK............',
        '.......KSSKKSSK.............',
        '......KKBBK.KKBBKK..........',
        '.....KBCBBK.KBCBBK..........',
        '....KBBWBBK.KBBWBBK.........',
        '....KWWWWWK..KWWWWWK........',
        '....KKKKKK...KKKKKK.........',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'hydra_derp',
    nameTh: 'มังกรสามหัว',
    accentColor: '#eab308',
    glowColor: 'rgba(234, 179, 8, 0.48)',
    palette: {
      K: '#1f1829', // dark outline
      D: '#854d0e', // deep gold-brown shadow & wings
      G: '#ca8a04', // golden-amber dragon scales
      Y: '#facc15', // bright gold highlight & horns
      R: '#ef4444', // fierce red eyes (left & center)
      W: '#ffffff', // sharp fangs & goofy big white eyes (right)
      B: '#0f172a', // off-center derpy pupils (right head)
      P: '#f472b6', // bright pink derpy tongue sticking out!
    },
    frames: [
      // Frame 0: Fierce left/center dragons + goofy cross-eyed pink-tongue right head (28x24)
      [
        '...........K....K...........',
        '..K...K...KYK..KYK..........',
        '.KYK.KYK..KGGKKGGK...KKKK...',
        '.KGGGGGK.KGYGGGGYGK.KGGGGK..',
        'KGRGGGRGK.KGRGGRGK.KGWBGWBK.',
        'KGGGGGGGK.KGGGGGGK.KWWGKWWK.',
        'KGWKKKWGK.KGWKKWGK.KGGGGGGK.',
        '.KKGGGDKK..KKGGKK..KGGGGKPPK',
        '..KGGDDK....KGGK...KGGDKPKK.',
        '.KKDDGGK....KGGK...KGGDKK...',
        'KDDKGGGDKK.KGGGGK.KKGGGKDDK.',
        'KDDKGGGGGGKGGGGGGKGGGGGKKDDK',
        'KDDKDDGGGGYYGGGGYYGGGGDDKDDK',
        '.KK..KDDGGYYYYYYYYGGDDK..KK.',
        '......KDDDYYYYYYYYDDDK......',
        '.......KDDYYYYYYYYDDK.......',
        '.......KGGGGYYYYGGGGK.......',
        '........KGGGGGGGGGGK........',
        '........KDDKK..KKDDK........',
        '.......KGGGK....KGGGK.......',
        '.......KYYK......KYYK.......',
        '.......KKK........KKK.......',
        '............................',
        '............................',
      ],
      // Frame 1: Fierce heads flare higher; derpy right head wobbles eyes & flicks pink tongue (28x24)
      [
        '..........KY....YK..........',
        '.KY...YK..KGGKKGGK..........',
        '.KGGGGGK.KGYGGGGYGK.........',
        'KGRGGGRGK.KGRGGRGK...KKKK...',
        'KGGGGGGGK.KGGGGGGK..KGGGGK..',
        'KGWKKKWGK.KGWKKWGK.KWWGKWWK.',
        '.KKGGGDKK..KKGGKK..KBWGKWBK.',
        '..KGGDDK....KGGK...KGGGGGGK.',
        '.KKDDGGK....KGGK...KGGGKKPK.',
        'KDDKGGGDKK.KGGGGK.KKGGDKPPK.',
        'KDDKGGGGGGKGGGGGGKGGGGGKKDDK',
        'KDDKDDGGGGYYGGGGYYGGGGDDKDDK',
        '.KK..KDDGGYYYYYYYYGGDDK..KK.',
        '......KDDDYYYYYYYYDDDK......',
        '.......KDDYYYYYYYYDDK.......',
        '.......KGGGGYYYYGGGGK.......',
        '........KGGGGGGGGGGK........',
        '........KDDKK..KKDDK........',
        '.......KGGGK....KGGGK.......',
        '.......KYYK......KYYK.......',
        '.......KKK........KKK.......',
        '............................',
        '............................',
        '............................',
      ],
    ],
  },
  {
    id: 'creator_god',
    nameTh: 'เทพผู้สร้าง',
    accentColor: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.52)',
    auraVariant: 'celestial',
    gridWidth: 48,
    gridHeight: 44,
    buildFrames: buildCreatorGodFrames,
  },
  {
    id: 'demon_lord',
    nameTh: 'จอมมารซาตาน',
    accentColor: '#dc2626',
    glowColor: 'rgba(220, 38, 38, 0.54)',
    auraVariant: 'hellfire',
    gridWidth: 48,
    gridHeight: 44,
    buildFrames: buildDemonLordFrames,
  },
  {
    id: 'kru_pae',
    nameTh: 'ครูเป้',
    isSecretBoss: true,
    accentColor: '#b45309',
    glowColor: 'rgba(245, 158, 11, 0.56)',
    auraVariant: 'secret',
    gridWidth: 44,
    gridHeight: 44,
    buildFrames: buildKruPaeFrames,
  },
];

const BOSS_MAP = new Map(BOSS_ROSTER.map((boss) => [boss.id, boss]));

const STAGE_START_INDEX = {
  STAGE_1: 0,
  STAGE_2: 1,
  STAGE_3: 2,
  STAGE_4: 3,
  STAGE_5: 4,
  STAGE_6: 5,
  STAGE_7: 6,
  STAGE_8: 7,
  STAGE_9: 8,
  STAGE_10: 8,
};

export function getBossByGlobalIndex(globalIndex = 0) {
  const safeGlobal = Math.max(0, Math.floor(Number(globalIndex) || 0));
  const bossIndex = ((safeGlobal % BOSS_ROSTER.length) + BOSS_ROSTER.length) % BOSS_ROSTER.length;
  const tier = Math.floor(safeGlobal / BOSS_ROSTER.length) + 1;
  const boss = BOSS_ROSTER[bossIndex];
  return {
    ...boss,
    bossIndex,
    tier,
    bossNumber: safeGlobal + 1,
    isSecretBoss: Boolean(boss.isSecretBoss),
    auraVariant: boss.auraVariant || null,
    displayName: tier > 1 ? `${boss.nameTh} (Tier ${tier})` : boss.nameTh,
  };
}

export function getBossForStageAndWave(stageId, waveIndex = 0) {
  const startIdx = STAGE_START_INDEX[stageId] ?? 0;
  const safeWave = Math.max(0, Math.floor(Number(waveIndex) || 0));
  return getBossByGlobalIndex(startIdx + safeWave);
}

function buildFrameRects(grid, palette) {
  const rects = [];
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      const fill = palette[ch];
      if (!fill) {
        x += 1;
        continue;
      }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) {
        run += 1;
      }
      rects.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${fill}"/>`);
      x += run;
    }
  }
  return rects.join('');
}

const BOSS_SVG_CACHE = new Map();

export function renderPixelBossSvg(bossId) {
  const boss = BOSS_MAP.get(bossId) || BOSS_ROSTER[0];
  if (BOSS_SVG_CACHE.has(boss.id)) {
    return BOSS_SVG_CACHE.get(boss.id);
  }

  let w = 28;
  let h = 24;
  let frame0Rects = '';
  let frame1Rects = '';

  if (typeof boss.buildFrames === 'function') {
    const built = boss.buildFrames();
    const c0 = built[0];
    const c1 = built[1] || c0;
    w = c0.w;
    h = c0.h;
    frame0Rects = c0.toSvgRects();
    frame1Rects = c1.toSvgRects();
  } else {
    const f0 = boss.frames[0];
    const f1 = boss.frames[1] || f0;
    h = f0.length;
    w = f0[0]?.length || 28;
    frame0Rects = buildFrameRects(f0, boss.palette);
    frame1Rects = buildFrameRects(f1, boss.palette);
  }

  // Generous internal safe padding guarantees zero head/horn/foot clipping across all 15 bosses
  const padX = 2;
  const padYTop = 3;
  const padYBottom = 2;
  const vbW = w + padX * 2;
  const vbH = h + padYTop + padYBottom;

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-padX} ${-padYTop} ${vbW} ${vbH}" preserveAspectRatio="xMidYMid meet" overflow="visible" shape-rendering="crispEdges" class="pixel-boss-svg" role="img" aria-label="${boss.nameTh}">`,
    `<g class="pixel-boss-frame pixel-boss-frame-0">${frame0Rects}</g>`,
    `<g class="pixel-boss-frame pixel-boss-frame-1">${frame1Rects}</g>`,
    '</svg>',
  ].join('');

  BOSS_SVG_CACHE.set(boss.id, svg);
  return svg;
}
