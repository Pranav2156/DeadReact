/**
 * 5 Richly Layered, Multi-Elevation City & Village Maps (Maps 7-11)
 * Inspired by Novigrad (Witcher 3) & Deadshot.io:
 * - Stepped multi-elevation terrain plateaus & sloped cobblestone/timber/stone street ramps
 * - Pitched-roof multi-story enterable townhouses with jettied upper stories & warm windows
 * - Vaulted tunnels dug straight underneath elevated plazas & cliffside terraces
 * - Packed street life: markets, wells, fountains, bridges, trees, carts, boats/trams, streetlamps
 * - Towering outer city horizon silhouettes completely hiding bare arena perimeter edges
 */

function addTerrainTier(blocks, xMin, xMax, zMin, zMax, topY, opts = {}) {
  const { makeBox } = opts.h;
  const surfTex = opts.surfTex ?? 'floor';
  const cliffTex = opts.cliffTex ?? 'wall';
  const surfCol = opts.surfColor ?? [0.64, 0.62, 0.58, 1];
  const cliffCol = opts.cliffColor ?? [0.46, 0.43, 0.40, 1];
  const trimCol = opts.trimColor ?? [0.34, 0.32, 0.30, 1];
  const rimH = Math.min(0.32, topY * 0.25);

  if (topY > rimH + 0.05) {
    blocks.push(
      makeBox(xMin, xMax, 0, topY - rimH, zMin, zMax, cliffTex, cliffCol, {
        texScale: 0.28,
        isTerrain: true,
      })
    );
  }
  blocks.push(
    makeBox(xMin - 0.12, xMax + 0.12, Math.max(0, topY - rimH), topY, zMin - 0.12, zMax + 0.12, surfTex, surfCol, {
      texScale: 0.34,
      isTerrain: true,
    })
  );
  // Crisp stone coping trim around cliff edge strictly below topY so walkable surface texture stays 100% exposed!
  if (opts.trim !== false && topY > 0.25) {
    blocks.push(
      makeBox(xMin - 0.18, xMax + 0.18, topY - 0.16, topY - 0.02, zMin - 0.18, zMax + 0.18, 'solid', trimCol, {
        collider: false,
        castShadow: false,
      })
    );
  }
}

function addTerracedStall(blocks, h, cx, cz, axis, y0, canopyColor) {
  const { makeBox } = h;
  const postCol = [0.46, 0.30, 0.16, 1];
  const woodCol = [0.70, 0.52, 0.32, 1];
  if (axis === 'x') {
    blocks.push(makeBox(cx - 2.1, cx + 2.1, y0, y0 + 1.05, cz - 1.0, cz + 1.0, 'crate', woodCol));
    blocks.push(makeBox(cx - 2.0, cx - 1.8, y0, y0 + 2.7, cz - 1.0, cz - 0.8, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx + 1.8, cx + 2.0, y0, y0 + 2.7, cz - 1.0, cz - 0.8, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx - 2.0, cx - 1.8, y0, y0 + 2.7, cz + 0.8, cz + 1.0, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx + 1.8, cx + 2.0, y0, y0 + 2.7, cz + 0.8, cz + 1.0, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx - 2.35, cx + 2.35, y0 + 2.65, y0 + 2.9, cz - 1.3, cz + 1.3, 'solid', canopyColor, { collider: false }));
  } else {
    blocks.push(makeBox(cx - 1.0, cx + 1.0, y0, y0 + 1.05, cz - 2.1, cz + 2.1, 'crate', woodCol));
    blocks.push(makeBox(cx - 1.0, cx - 0.8, y0, y0 + 2.7, cz - 2.0, cz - 1.8, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx + 0.8, cx + 1.0, y0, y0 + 2.7, cz - 2.0, cz - 1.8, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx - 1.0, cx - 0.8, y0, y0 + 2.7, cz + 1.8, cz + 2.0, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx + 0.8, cx + 1.0, y0, y0 + 2.7, cz + 1.8, cz + 2.0, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx - 1.3, cx + 1.3, y0 + 2.65, y0 + 2.9, cz - 2.35, cz + 2.35, 'solid', canopyColor, { collider: false }));
  }
}

function addTerracedPine(blocks, h, cx, cz, y0 = 0, snowCap = true) {
  const { makeBox, makeCyl } = h;
  blocks.push(makeCyl(cx, cz, 0.36, y0, y0 + 2.4, 'wood', [0.38, 0.24, 0.14, 1]));
  blocks.push(makeBox(cx - 1.8, cx + 1.8, y0 + 2.2, y0 + 3.8, cz - 1.8, cz + 1.8, 'foliage', [0.16, 0.36, 0.20, 1], { collider: false }));
  blocks.push(makeBox(cx - 1.25, cx + 1.25, y0 + 3.7, y0 + 5.1, cz - 1.25, cz + 1.25, 'foliage', [0.18, 0.42, 0.22, 1], { collider: false, castShadow: false }));
  if (snowCap) {
    blocks.push(makeBox(cx - 0.75, cx + 0.75, y0 + 5.0, y0 + 5.8, cz - 0.75, cz + 0.75, 'solid', [0.90, 0.94, 0.98, 1], { collider: false, castShadow: false }));
  }
}

function addBroadTree(blocks, h, cx, cz, y0 = 0, leafCol = [0.22, 0.46, 0.20, 1], tall = false) {
  const { makeBox, makeCyl } = h;
  const trunkH = tall ? 3.2 : 2.3;
  blocks.push(makeCyl(cx, cz, 0.34, y0, y0 + trunkH, 'wood', [0.42, 0.28, 0.16, 1]));
  const r1 = tall ? 2.2 : 1.75;
  const r2 = tall ? 1.55 : 1.25;
  blocks.push(
    makeBox(cx - r1, cx + r1, y0 + trunkH - 0.3, y0 + trunkH + 1.5, cz - r1, cz + r1, 'foliage', leafCol, {
      collider: false,
    })
  );
  blocks.push(
    makeBox(cx - r2, cx + r2, y0 + trunkH + 1.3, y0 + trunkH + 2.6, cz - r2, cz + r2, 'foliage', [
      Math.min(1, leafCol[0] * 1.15),
      Math.min(1, leafCol[1] * 1.15),
      Math.min(1, leafCol[2] * 1.1),
      1,
    ], {
      collider: false,
      castShadow: false,
    })
  );
}

/**
 * Multi-story Novigrad-style enterable townhouse with upper jetty overhang, warm lit windows & stepped pitched roof.
 */
function addTownhouse(blocks, xMin, xMax, zMin, zMax, opts = {}) {
  const { makeBox } = opts.h;
  const y0 = opts.y0 ?? 0;
  const wt = opts.wallThick ?? 0.44;
  const h1 = 3.0; // Enterable ground floor height
  const h2 = opts.twoStory === false ? 0 : 2.4; // Upper floor height
  const wallTex = opts.wallTex ?? 'brick';
  const wallCol = opts.wallColor ?? [0.74, 0.46, 0.34, 1];
  const upperTex = opts.upperTex ?? 'wood';
  const upperCol = opts.upperColor ?? [0.84, 0.80, 0.72, 1];
  const roofCol = opts.roofColor ?? [0.68, 0.28, 0.20, 1];
  const trimCol = opts.trimColor ?? [0.28, 0.20, 0.14, 1];
  const glowCol = opts.windowGlow ?? [1.0, 0.78, 0.42];
  const doors = new Set(opts.doors ?? ['n', 's']);
  const windows = new Set(opts.windows ?? ['e', 'w']);

  const cx = (xMin + xMax) * 0.5;
  const cz = (zMin + zMax) * 0.5;
  const doorHalf = 1.45;
  const doorH = 2.55;
  const winHalf = 1.1;
  const sillH = 1.1;
  const winTop = 2.35;

  const buildNSWall = (zA, zB, side) => {
    if (doors.has(side)) {
      blocks.push(makeBox(xMin, cx - doorHalf, y0, y0 + h1, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx + doorHalf, xMax, y0, y0 + h1, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx - doorHalf, cx + doorHalf, y0 + doorH, y0 + h1, zA, zB, wallTex, wallCol, { castShadow: false }));
    } else if (windows.has(side)) {
      blocks.push(makeBox(xMin, cx - winHalf, y0, y0 + h1, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx + winHalf, xMax, y0, y0 + h1, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx - winHalf, cx + winHalf, y0, y0 + sillH, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx - winHalf, cx + winHalf, y0 + winTop, y0 + h1, zA, zB, wallTex, wallCol, { castShadow: false }));
    } else {
      blocks.push(makeBox(xMin, xMax, y0, y0 + h1, zA, zB, wallTex, wallCol));
    }
  };

  const buildEWWall = (xA, xB, side) => {
    if (doors.has(side)) {
      blocks.push(makeBox(xA, xB, y0, y0 + h1, zMin + wt, cz - doorHalf, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0, y0 + h1, cz + doorHalf, zMax - wt, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0 + doorH, y0 + h1, cz - doorHalf, cz + doorHalf, wallTex, wallCol, { castShadow: false }));
    } else if (windows.has(side)) {
      blocks.push(makeBox(xA, xB, y0, y0 + h1, zMin + wt, cz - winHalf, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0, y0 + h1, cz + winHalf, zMax - wt, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0, y0 + sillH, cz - winHalf, cz + winHalf, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0 + winTop, y0 + h1, cz - winHalf, cz + winHalf, wallTex, wallCol, { castShadow: false }));
    } else {
      blocks.push(makeBox(xA, xB, y0, y0 + h1, zMin + wt, zMax - wt, wallTex, wallCol));
    }
  };

  buildNSWall(zMin, zMin + wt, 'n');
  buildNSWall(zMax - wt, zMax, 's');
  buildEWWall(xMin, xMin + wt, 'w');
  buildEWWall(xMax - wt, xMax, 'e');

  // Ceiling slab over enterable ground room (blocks bullets & roof access cleanly)
  blocks.push(makeBox(xMin - 0.15, xMax + 0.15, y0 + h1, y0 + h1 + 0.25, zMin - 0.15, zMax + 0.15, 'wood', trimCol, { castShadow: false }));

  // Interior warm lantern + corner cover crates
  blocks.push(makeBox(cx - 0.35, cx + 0.35, y0 + h1 - 0.18, y0 + h1, cz - 0.35, cz + 0.35, 'solid', [...glowCol, 1], { emissive: glowCol, collider: false, castShadow: false }));
  if (opts.interiorCrate !== false) {
    blocks.push(makeBox(xMin + wt + 0.9, xMin + wt + 2.0, y0, y0 + 1.05, zMin + wt + 0.9, zMin + wt + 2.0, 'crate', [0.68, 0.50, 0.30, 1], { castShadow: false }));
  }

  // Overhanging upper story (non-collider aesthetic facade + dramatic shadows on alleys!)
  const topFloorY = y0 + h1 + 0.25;
  if (h2 > 0) {
    const ov = 0.26;
    blocks.push(
      makeBox(xMin - ov, xMax + ov, topFloorY, topFloorY + h2, zMin - ov, zMax + ov, upperTex, upperCol, {
        collider: false,
      })
    );
    // Dark timber beam belt & vertical half-timber ribs
    blocks.push(makeBox(xMin - ov - 0.05, xMax + ov + 0.05, topFloorY - 0.08, topFloorY + 0.14, zMin - ov - 0.05, zMax + ov + 0.05, 'wood', trimCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx - 0.16, cx + 0.16, topFloorY, topFloorY + h2, zMin - ov - 0.04, zMax + ov + 0.04, 'wood', trimCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(xMin - ov - 0.04, xMax + ov + 0.04, topFloorY, topFloorY + h2, cz - 0.16, cz + 0.16, 'wood', trimCol, { collider: false, castShadow: false }));
    // Twin paned casement windows framed cleanly on both axes
    const wy0 = topFloorY + 0.72;
    const wy1 = topFloorY + 1.48;
    for (const off of [-1.4, 1.4]) {
      blocks.push(makeBox(cx + off - 0.52, cx + off + 0.52, wy0, wy1, zMin - ov - 0.06, zMax + ov + 0.06, 'solid', [...glowCol, 1], { emissive: glowCol, collider: false, castShadow: false }));
      blocks.push(makeBox(xMin - ov - 0.06, xMax + ov + 0.06, wy0, wy1, cz + off - 0.52, cz + off + 0.52, 'solid', [...glowCol, 1], { emissive: glowCol, collider: false, castShadow: false }));
    }
  }

  // Stepped Pitched Gable Roof + Brick Chimney
  const roofBase = topFloorY + h2;
  const sx = xMax - xMin;
  const sz = zMax - zMin;
  const tiers = 3;
  for (let t = 0; t < tiers; t++) {
    const shrink = t * 0.95;
    const ry0 = roofBase + t * 0.65;
    const ry1 = ry0 + 0.68;
    const rX0 = xMin - 0.45 + (sx >= sz ? shrink * 0.35 : shrink);
    const rX1 = xMax + 0.45 - (sx >= sz ? shrink * 0.35 : shrink);
    const rZ0 = zMin - 0.45 + (sz > sx ? shrink * 0.35 : shrink);
    const rZ1 = zMax + 0.45 - (sz > sx ? shrink * 0.35 : shrink);
    if (rX1 > rX0 + 0.5 && rZ1 > rZ0 + 0.5) {
      blocks.push(makeBox(rX0, rX1, ry0, ry1, rZ0, rZ1, 'brick', roofCol, { collider: false, castShadow: false }));
    }
  }
  // Chimney stack
  blocks.push(makeBox(xMin + 0.9, xMin + 1.85, roofBase, roofBase + 2.6, zMin + 0.9, zMin + 1.85, 'brick', [0.46, 0.30, 0.24, 1], { collider: false, castShadow: false }));
}

function addTunnel(blocks, xMin, xMax, zMin, zMax, opts = {}) {
  const { makeBox } = opts.h;
  const h = opts.height ?? 3.05;
  const deckH = opts.deckThick ?? 0.35;
  const wt = opts.wallThick ?? 0.48;
  const axis = opts.axis ?? 'x';
  const wallTex = opts.wallTex ?? 'wall';
  const roofTex = opts.roofTex ?? 'wall';
  const wallCol = opts.wallColor ?? [0.56, 0.53, 0.48, 1];
  const roofCol = opts.roofColor ?? [0.42, 0.40, 0.37, 1];
  const glowCol = opts.glowColor ?? [1.0, 0.76, 0.38];
  const sideDoors = opts.sideDoors ?? [];
  const doorHalf = opts.doorHalf ?? 1.65;
  const doorH = 2.6;

  const buildLongWallX = (zA, zB) => {
    const cuts = [...sideDoors].sort((a, b) => a - b);
    let cursor = xMin;
    for (const dx of cuts) {
      const d0 = Math.max(xMin, dx - doorHalf);
      const d1 = Math.min(xMax, dx + doorHalf);
      if (d0 > cursor + 0.15) blocks.push(makeBox(cursor, d0, 0, h, zA, zB, wallTex, wallCol));
      if (d1 > d0 + 0.1) blocks.push(makeBox(d0, d1, doorH, h, zA, zB, wallTex, wallCol, { castShadow: false }));
      cursor = d1;
    }
    if (xMax > cursor + 0.15) blocks.push(makeBox(cursor, xMax, 0, h, zA, zB, wallTex, wallCol));
  };

  const buildLongWallZ = (xA, xB) => {
    const cuts = [...sideDoors].sort((a, b) => a - b);
    let cursor = zMin;
    for (const dz of cuts) {
      const d0 = Math.max(zMin, dz - doorHalf);
      const d1 = Math.min(zMax, dz + doorHalf);
      if (d0 > cursor + 0.15) blocks.push(makeBox(xA, xB, 0, h, cursor, d0, wallTex, wallCol));
      if (d1 > d0 + 0.1) blocks.push(makeBox(xA, xB, doorH, h, d0, d1, wallTex, wallCol, { castShadow: false }));
      cursor = d1;
    }
    if (zMax > cursor + 0.15) blocks.push(makeBox(xA, xB, 0, h, cursor, zMax, wallTex, wallCol));
  };

  if (axis === 'x') {
    if (!opts.skipNorthWall) buildLongWallX(zMin, zMin + wt);
    if (!opts.skipSouthWall) buildLongWallX(zMax - wt, zMax);
    blocks.push(makeBox(xMin, xMax, h, h + deckH, zMin, zMax, roofTex, roofCol, { castShadow: false }));
    const cz = (zMin + zMax) * 0.5;
    for (let lx = xMin + 4; lx <= xMax - 4; lx += 8) {
      blocks.push(makeBox(lx - 0.55, lx + 0.55, h - 0.08, h + 0.01, cz - 0.25, cz + 0.25, 'solid', [...glowCol, 1], { emissive: glowCol, collider: false, castShadow: false }));
    }
  } else {
    if (!opts.skipWestWall) buildLongWallZ(xMin, xMin + wt);
    if (!opts.skipEastWall) buildLongWallZ(xMax - wt, xMax);
    blocks.push(makeBox(xMin, xMax, h, h + deckH, zMin, zMax, roofTex, roofCol, { castShadow: false }));
    const cx = (xMin + xMax) * 0.5;
    for (let lz = zMin + 4; lz <= zMax - 4; lz += 8) {
      blocks.push(makeBox(cx - 0.25, cx + 0.25, h - 0.08, h + 0.01, lz - 0.55, lz + 0.55, 'solid', [...glowCol, 1], { emissive: glowCol, collider: false, castShadow: false }));
    }
  }
}

/**
 * Wraps the entire arena boundary in layered city battlements, towers, pitched roofs & spires
 * beyond the playable edge so there are ZERO bare empty perimeter walls anywhere!
 */
function addCitySkyline(blocks, half, opts = {}) {
  const { makeBox, makeCyl } = opts.h;
  const wallCol = opts.wallColor ?? [0.54, 0.50, 0.45, 1];
  const darkCol = opts.darkColor ?? [0.24, 0.25, 0.29, 1];
  const roofCol = opts.roofColor ?? [0.66, 0.28, 0.20, 1];
  const accentCol = opts.accentColor ?? [1.0, 0.74, 0.36];
  const warmWallA = opts.warmColorA ?? [0.80, 0.72, 0.62, 1];
  const warmWallB = opts.warmColorB ?? [0.70, 0.46, 0.34, 1];
  const isNatural = opts.natural === true;

  // Perimeter Battlement Merlons & Corner Towers inside/on boundary walls
  for (let p = -half + 6; p <= half - 6; p += 7) {
    blocks.push(makeBox(p - 1.2, p + 1.2, 6.2, 7.6, -half - 1.2, -half + 0.15, 'wall', wallCol, { skyline: true, collider: false }));
    blocks.push(makeBox(p - 1.2, p + 1.2, 6.2, 7.6, half - 0.15, half + 1.2, 'wall', wallCol, { skyline: true, collider: false }));
    blocks.push(makeBox(-half - 1.2, -half + 0.15, 6.2, 7.6, p - 1.2, p + 1.2, 'wall', wallCol, { skyline: true, collider: false }));
    blocks.push(makeBox(half - 0.15, half + 1.2, 6.2, 7.6, p - 1.2, p + 1.2, 'wall', wallCol, { skyline: true, collider: false }));
  }

  // Towering outer skyline buildings/peaks around all 4 edges (collider: false, skyline: true!)
  for (let i = -half + 4; i <= half - 4; i += 14) {
    const hVar = 8.5 + ((Math.abs(i * 17) % 7) * 0.95);
    const colUse = Math.abs(i) % 28 < 14 ? warmWallA : warmWallB;
    const wSpan = 5.4;
    if (isNatural) {
      // Mountain jagged rock ridges + high alpine pines outside walls
      blocks.push(makeBox(i - 6.5, i + 6.5, 0, hVar + 3.5, -half - 12, -half - 1.4, 'wall', wallCol, { skyline: true, collider: false }));
      blocks.push(makeBox(i - 6.5, i + 6.5, 0, hVar + 3.5, half + 1.4, half + 12, 'wall', wallCol, { skyline: true, collider: false }));
      blocks.push(makeBox(-half - 12, -half - 1.4, 0, hVar + 2.5, i - 6.5, i + 6.5, 'wall', wallCol, { skyline: true, collider: false }));
      blocks.push(makeBox(half + 1.4, half + 12, 0, hVar + 2.5, i - 6.5, i + 6.5, 'wall', wallCol, { skyline: true, collider: false }));
    } else {
      // North skyline pitched-roof townhouses + glowing upper windows
      blocks.push(makeBox(i - wSpan, i + wSpan, 0, hVar, -half - 10, -half - 1.5, 'brick', colUse, { skyline: true, collider: false }));
      blocks.push(makeBox(i - wSpan - 0.4, i + wSpan + 0.4, hVar, hVar + 2.2, -half - 9.5, -half - 1.8, 'brick', roofCol, { skyline: true, collider: false }));
      blocks.push(makeBox(i - 1.1, i + 1.1, hVar - 2.6, hVar - 1.2, -half - 1.6, -half - 1.35, 'solid', [...accentCol, 1], { emissive: accentCol, skyline: true, collider: false }));
      // South skyline
      blocks.push(makeBox(i - wSpan, i + wSpan, 0, hVar + 0.8, half + 1.5, half + 10, 'brick', colUse, { skyline: true, collider: false }));
      blocks.push(makeBox(i - wSpan - 0.4, i + wSpan + 0.4, hVar + 0.8, hVar + 3.0, half + 1.8, half + 9.5, 'brick', roofCol, { skyline: true, collider: false }));
      blocks.push(makeBox(i - 1.1, i + 1.1, hVar - 2.2, hVar - 0.8, half + 1.35, half + 1.6, 'solid', [...accentCol, 1], { emissive: accentCol, skyline: true, collider: false }));
      // West skyline
      blocks.push(makeBox(-half - 10, -half - 1.5, 0, hVar + 0.5, i - wSpan, i + wSpan, 'brick', colUse, { skyline: true, collider: false }));
      blocks.push(makeBox(-half - 9.5, -half - 1.8, hVar + 0.5, hVar + 2.7, i - wSpan - 0.4, i + wSpan + 0.4, 'brick', roofCol, { skyline: true, collider: false }));
      // East skyline
      blocks.push(makeBox(half + 1.5, half + 10, 0, hVar + 1.2, i - wSpan, i + wSpan, 'brick', colUse, { skyline: true, collider: false }));
      blocks.push(makeBox(half + 1.8, half + 9.5, hVar + 1.2, hVar + 3.4, i - wSpan - 0.4, i + wSpan + 0.4, 'brick', roofCol, { skyline: true, collider: false }));
    }
  }

  // Towering Cathedral / Watchtower Spires in Distance!
  if (!isNatural) {
    for (const [tx, tz, th] of [[-half - 8, -22, 18], [half + 8, 22, 20], [-20, -half - 9, 17], [20, half + 9, 19]]) {
      blocks.push(makeBox(tx - 3.6, tx + 3.6, 0, th, tz - 3.6, tz + 3.6, 'wall', darkCol, { skyline: true, collider: false }));
      blocks.push(makeBox(tx - 2.2, tx + 2.2, th, th + 5.5, tz - 2.2, tz + 2.2, 'brick', roofCol, { skyline: true, collider: false }));
      blocks.push(makeBox(tx - 1.4, tx + 1.4, th - 3.0, th - 1.2, tz - 3.7, tz + 3.7, 'solid', [...accentCol, 1], { emissive: accentCol, skyline: true, collider: false }));
    }
  } else {
    for (const [tx, tz, th] of [[-half - 7, -20, 17], [half + 7, 20, 18], [-22, half + 7, 16], [22, -half - 7, 16]]) {
      blocks.push(makeCyl(tx, tz, 4.5, 0, th, 'wall', wallCol, { skyline: true, collider: false }));
    }
  }
}

function addWellOrFountain(blocks, h, cx, cz, y0 = 0, canopyCol = [0.68, 0.28, 0.20, 1]) {
  const { makeBox, makeCyl } = h;
  blocks.push(makeCyl(cx, cz, 1.35, y0, y0 + 1.05, 'wall', [0.56, 0.56, 0.58, 1]));
  blocks.push(makeCyl(cx, cz, 1.05, y0 + 0.9, y0 + 1.08, 'solid', [0.14, 0.48, 0.64, 1], { spec: 0.9, collider: false, castShadow: false }));
  blocks.push(makeBox(cx - 1.15, cx - 0.95, y0, y0 + 2.7, cz - 1.15, cz - 0.95, 'wood', [0.44, 0.28, 0.16, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(cx + 0.95, cx + 1.15, y0, y0 + 2.7, cz + 0.95, cz + 1.15, 'wood', [0.44, 0.28, 0.16, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(cx - 1.45, cx + 1.45, y0 + 2.65, y0 + 3.1, cz - 1.45, cz + 1.45, 'brick', canopyCol, { collider: false }));
}

function addCrateCart(blocks, h, cx, cz, axis = 'x', y0 = 0) {
  const { makeBox, makeCyl } = h;
  const wCol = [0.52, 0.34, 0.18, 1];
  if (axis === 'x') {
    blocks.push(makeBox(cx - 1.4, cx + 1.4, y0 + 0.3, y0 + 1.08, cz - 0.85, cz + 0.85, 'crate', [0.76, 0.58, 0.36, 1]));
    for (const wx of [cx - 0.9, cx + 0.9]) {
      for (const wz of [cz - 0.92, cz + 0.92]) {
        blocks.push(makeCyl(wx, wz, 0.38, y0, y0 + 0.58, 'wood', wCol, { collider: false, castShadow: false }));
      }
    }
  } else {
    blocks.push(makeBox(cx - 0.85, cx + 0.85, y0 + 0.3, y0 + 1.08, cz - 1.4, cz + 1.4, 'crate', [0.76, 0.58, 0.36, 1]));
    for (const wz of [cz - 0.9, cz + 0.9]) {
      for (const wx of [cx - 0.92, cx + 0.92]) {
        blocks.push(makeCyl(wx, wz, 0.38, y0, y0 + 0.58, 'wood', wCol, { collider: false, castShadow: false }));
      }
    }
  }
}

// ============================================================================
// 7. NOVIGRAD HARBOR (kasbah, 92x92) - Layered Medieval Port, Terraced Market, Smuggler Tunnel & Upper Square
// ============================================================================
function buildNovigradHarbor(h) {
  const { makeBox, makeCyl, addPerimeter, addMarketStall, addDrumCluster, addLampPost, finalizeMap } = h;
  const half = 46;
  const blocks = [];
  addPerimeter(blocks, half, 7.6, 'floor', [0.56, 0.54, 0.50, 1], [0.56, 0.52, 0.46, 1], [0.24, 0.22, 0.20, 1], [0.92, 0.46, 0.16, 1]);
  addCitySkyline(blocks, half, {
    h, wallColor: [0.54, 0.50, 0.45, 1], roofColor: [0.68, 0.28, 0.20, 1],
    warmColorA: [0.84, 0.78, 0.68, 1], warmColorB: [0.74, 0.46, 0.32, 1], accentColor: [1.0, 0.76, 0.36],
  });

  const cStone = [0.60, 0.58, 0.54, 1];
  const cCliff = [0.46, 0.43, 0.39, 1];
  const cRoofRed = [0.68, 0.28, 0.20, 1];
  const cRoofSlate = [0.26, 0.30, 0.36, 1];
  const cTimber = [0.44, 0.28, 0.16, 1];

  // --- TERRAIN ELEVATION 1: Harbor Quay & Shallow Water Basin on West edge (x: -46..-32) ---
  blocks.push(makeBox(-46, -34, 0, 0.03, -46, 46, 'solid', [0.12, 0.44, 0.56, 1], { spec: 0.9, collider: false, castShadow: false }));
  // Walkable dry stone quay & wooden pier decks along the harbor water!
  blocks.push(makeBox(-36, -30, 0, 0.35, -46, 46, 'floor', cStone, { isTerrain: true }));
  blocks.push(makeBox(-45, -34, 0, 0.35, -24, -15, 'wood', cTimber, { isTerrain: true }));
  blocks.push(makeBox(-45, -34, 0, 0.35, 15, 24, 'wood', cTimber, { isTerrain: true }));
  // Moored wooden Harbor Cargo Boats resting cleanly on canal water!
  blocks.push(makeBox(-43, -36.5, 0.02, 1.35, -8, 8, 'wood', [0.48, 0.30, 0.18, 1]));
  blocks.push(makeBox(-41, -38.5, 1.35, 2.75, -3, 3, 'crate', [0.74, 0.56, 0.36, 1]));

  // --- TERRAIN ELEVATION 2: Central Stepped Market Terrace (y = 1.6m, split for clean alleys) ---
  addTerrainTier(blocks, -18, 12, -45, -16, 1.6, { h, surfTex: 'floor', surfColor: [0.66, 0.62, 0.56, 1], cliffColor: cCliff });
  addTerrainTier(blocks, -18, 12, 16, 45, 1.6, { h, surfTex: 'floor', surfColor: [0.66, 0.62, 0.56, 1], cliffColor: cCliff });

  // --- TERRAIN ELEVATION 3: Upper Hilltop Cathedral Square on East (y = 3.2m) ---
  // Carved stair shafts at x: 34..42, z: -17.5..-5.5 & 5.5..17.5 let the Smuggler Tunnel exit UP behind Upper Town!
  addTerrainTier(blocks, 14, 46, -46, -18, 3.2, { h, surfTex: 'floor', surfColor: [0.70, 0.66, 0.60, 1], cliffColor: cCliff });
  addTerrainTier(blocks, 20, 34, -18, -3.8, 3.2, { h, surfTex: 'floor', surfColor: [0.70, 0.66, 0.60, 1], cliffColor: cCliff });
  addTerrainTier(blocks, 42.5, 46, -18, 18, 3.2, { h, surfTex: 'floor', surfColor: [0.70, 0.66, 0.60, 1], cliffColor: cCliff });
  addTerrainTier(blocks, 14, 46, 18, 46, 3.2, { h, surfTex: 'floor', surfColor: [0.70, 0.66, 0.60, 1], cliffColor: cCliff });
  addTerrainTier(blocks, 20, 34, 3.8, 18, 3.2, { h, surfTex: 'floor', surfColor: [0.70, 0.66, 0.60, 1], cliffColor: cCliff });
  // Vaulted Stone Smuggler Tunnel running from West Harbor Square (x=12) straight through to East Cellar Stairwell Vestibule (x=34..42.5)!
  addTunnel(blocks, 12, 34, -4.4, 4.4, {
    h, axis: 'x', height: 2.85, deckThick: 0.35, wallTex: 'wall', wallColor: cCliff, roofColor: [0.68, 0.64, 0.58, 1],
    sideDoors: [], glowColor: [1.0, 0.72, 0.32],
  });
  // Stone canopy roof over tunnel junction vestibule (x: 34..42.5, z: -4.4..4.4, y: 2.85..3.2) connecting N & S upper catwalks
  blocks.push(makeBox(34, 42.6, 2.85, 3.2, -4.4, 4.4, 'floor', [0.70, 0.66, 0.60, 1], { isTerrain: true, castShadow: false }));

  // --- DENSE ENTERABLE MULTI-STORY NOVIGRAD TOWNHOUSES ACROSS ALL 3 ELEVATIONS ---
  // Level 0 (Harbor Alley): Riverside Tavern & Guild Storage
  addTownhouse(blocks, -30, -20, -34, -22, { h, y0: 0, wallTex: 'brick', wallColor: [0.74, 0.44, 0.32, 1], roofColor: cRoofRed, doors: ['n', 'e'], windows: ['s', 'w'] });
  addTownhouse(blocks, -30, -20, 22, 34, { h, y0: 0, wallTex: 'brick', wallColor: [0.66, 0.54, 0.40, 1], roofColor: cRoofSlate, doors: ['s', 'e'], windows: ['n', 'w'] });
  addTownhouse(blocks, -30, -21, -7, 7, { h, y0: 0, wallTex: 'sandstone', wallColor: [0.80, 0.72, 0.58, 1], roofColor: cRoofRed, doors: ['n', 's'], windows: ['e', 'w'] });

  // Level 1 (y = 1.6m Mid Market Terrace): Shops & Market Warehouses
  addTownhouse(blocks, -13, -3, -38, -28, { h, y0: 1.6, wallTex: 'brick', wallColor: [0.72, 0.38, 0.28, 1], roofColor: cRoofSlate, doors: ['s', 'e'], windows: ['n', 'w'] });
  addTownhouse(blocks, -13, -3, 28, 38, { h, y0: 1.6, wallTex: 'sandstone', wallColor: [0.82, 0.74, 0.62, 1], roofColor: cRoofRed, doors: ['n', 'e'], windows: ['s', 'w'] });

  // Level 2 (y = 3.2m Upper Town Square): High Merchant Estates & Edge Manor Flanking Perimeter!
  addTownhouse(blocks, 22, 34, -36, -24, { h, y0: 3.2, wallTex: 'brick', wallColor: [0.76, 0.48, 0.36, 1], roofColor: cRoofRed, doors: ['w', 's'], windows: ['n', 'e'] });
  addTownhouse(blocks, 22, 34, 24, 36, { h, y0: 3.2, wallTex: 'brick', wallColor: [0.68, 0.44, 0.34, 1], roofColor: cRoofSlate, doors: ['w', 'n'], windows: ['s', 'e'] });
  // Overhead Enclosed Skybridge connecting mid buildings cleanly above central lower square!
  blocks.push(makeBox(-20, 14, 3.2, 3.6, -15, -9, 'wood', cTimber, { castShadow: false }));

  // Packed Village Details: Fountain/Well, Market Awnings, Carts, Trees & Lanterns across streets!
  addWellOrFountain(blocks, h, -6, 0, 0, cRoofRed);
  addWellOrFountain(blocks, h, 28, 0, 3.2, cRoofSlate);
  addMarketStall(blocks, -10, -21, 'x', [0.86, 0.34, 0.22, 1]); // placed cleanly on lower/mid edge
  addMarketStall(blocks, -10, 21, 'x', [0.16, 0.56, 0.62, 1]);
  addCrateCart(blocks, h, -24, -14, 'z', 0);
  addCrateCart(blocks, h, -24, 14, 'z', 0);
  addCrateCart(blocks, h, 26, -14, 'x', 3.2);
  addCrateCart(blocks, h, 26, 14, 'x', 3.2);
  addDrumCluster(blocks, -33, -11);
  addDrumCluster(blocks, -33, 11);
  for (const [tx, tz, ty] of [[-16, -42, 1.6], [-16, 42, 1.6], [44, -20, 3.2], [44, 20, 3.2], [-22, -41, 0], [-22, 41, 0]]) {
    addBroadTree(blocks, h, tx, tz, ty, [0.22, 0.46, 0.20, 1], true);
  }
  for (const [lx, lz, ly] of [[-26, -2, 0], [-26, 2, 0], [-14, -22, 1.6], [-14, 22, 1.6], [20, -18, 3.2], [20, 18, 3.2]]) {
    blocks.push(makeCyl(lx, lz, 0.14, ly, ly + 4.4, 'metal', [0.18, 0.20, 0.24, 1], { collider: false, castShadow: false }));
    blocks.push(makeBox(lx - 0.3, lx + 0.3, ly + 4.3, ly + 4.65, lz - 0.3, lz + 0.3, 'solid', [1.0, 0.80, 0.42, 1], { emissive: [1.0, 0.80, 0.42], collider: false, castShadow: false }));
  }

  // Wide Sloped Cobblestone Street Ramps ascending smoothly between all 3 terrain elevations & out of Smuggler Tunnel!
  const rampDefs = [
    // Level 0 (x = -26..-17.4) -> Level 1 Mid Terrace (y = 1.6)
    { xMin: -25.5, xMax: -17.4, zMin: -24, zMax: -17, yLow: 0, yHigh: 1.6, axis: 'x', dir: 1, tex: 'floor', color: cStone },
    { xMin: -25.5, xMax: -17.4, zMin: 17, zMax: 24, yLow: 0, yHigh: 1.6, axis: 'x', dir: 1, tex: 'floor', color: cStone },
    // Level 1 Mid (x = 7..14.6) -> Level 2 East Hilltop (y = 3.2)
    { xMin: 6.5, xMax: 14.6, zMin: -24, zMax: -17, yLow: 1.6, yHigh: 3.2, axis: 'x', dir: 1, tex: 'floor', color: cStone },
    { xMin: 6.5, xMax: 14.6, zMin: 17, zMax: 24, yLow: 1.6, yHigh: 3.2, axis: 'x', dir: 1, tex: 'floor', color: cStone },
    // Direct Central Market Stair Ramps up into y = 1.6 from z = ±16..±9
    { xMin: -8, xMax: -1, zMin: -16.6, zMax: -9, yLow: 0, yHigh: 1.6, axis: 'z', dir: -1, tex: 'floor', color: cStone },
    { xMin: -8, xMax: -1, zMin: 9, zMax: 16.6, yLow: 0, yHigh: 1.6, axis: 'z', dir: 1, tex: 'floor', color: cStone },
    // Staircase ramps beside tunnel West mouth (y = 0 -> y = 3.2m Square)
    { xMin: 12, xMax: 20.6, zMin: -12.5, zMax: -5.5, yLow: 0, yHigh: 3.2, axis: 'x', dir: 1, tex: 'floor', color: cStone },
    { xMin: 12, xMax: 20.6, zMin: 5.5, zMax: 12.5, yLow: 0, yHigh: 3.2, axis: 'x', dir: 1, tex: 'floor', color: cStone },
    // Underground Smuggler Tunnel EAST Stairwell Exits (x = 34.5..42, z: -18.5..-5 & 5..18.5 climbing UP onto Upper Cathedral Square!)
    { xMin: 34.5, xMax: 42, zMin: -18.6, zMax: -5.2, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, tex: 'floor', color: cStone },
    { xMin: 34.5, xMax: 42, zMin: 5.2, zMax: 18.6, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, tex: 'floor', color: cStone },
  ];

  const spawns = [
    { x: -39, y: 0.35, z: -19, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -39, y: 0.35, z: 19, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -32, y: 0.35, z: -38, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -32, y: 0.35, z: 38, team: 'blue', yaw: Math.PI * 0.5 },
    { x: 40, y: 3.2, z: -28, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 40, y: 3.2, z: 28, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 28, y: 3.2, z: -42, team: 'red', yaw: Math.PI },
    { x: 28, y: 3.2, z: 42, team: 'red', yaw: 0 },
    { x: -12, y: 0, z: -8, team: 'any' },
    { x: -12, y: 0, z: 8, team: 'any' },
  ];

  const nodes = [
    // Level 0 Docks & Central Market Gorge (0..14)
    /* 0 */ { x: -15, y: 0, z: 0 },
    /* 1 */ { x: -15, y: 0, z: -11 },
    /* 2 */ { x: -15, y: 0, z: 11 },
    /* 3 */ { x: 4, y: 0, z: 0 },
    /* 4 */ { x: 4, y: 0, z: -12 },
    /* 5 */ { x: 4, y: 0, z: 12 },
    /* 6 */ { x: -25.5, y: 0, z: -11 },
    /* 7 */ { x: -25.5, y: 0, z: 11 },
    /* 8 */ { x: -25.5, y: 0, z: 0 }, // inside harbor tavern
    /* 9 */ { x: -25, y: 0, z: -28 }, // inside N harbor house
    /* 10 */ { x: -25, y: 0, z: 28 }, // inside S harbor house
    /* 11 */ { x: -19.2, y: 0, z: -28 },
    /* 12 */ { x: -19.2, y: 0, z: 28 },
    /* 13 */ { x: -32, y: 0.35, z: -20 },
    /* 14 */ { x: -32, y: 0.35, z: 20 },
    // Smuggler Underground Vault Tunnel (y = 0) & Ramp Bottoms (15..20)
    /* 15 */ { x: 11.5, y: 0, z: 0 },
    /* 16 */ { x: 23, y: 0, z: 0 },
    /* 17 */ { x: 11.2, y: 0, z: -9 },
    /* 18 */ { x: 11.2, y: 0, z: 9 },
    // Level 1 Mid Terraced Square (y = 1.6) (19..28)
    /* 19 */ { x: -4.5, y: 1.6, z: -17.2 },
    /* 20 */ { x: -4.5, y: 1.6, z: 17.2 },
    /* 21 */ { x: -16.8, y: 1.6, z: -20.5 },
    /* 22 */ { x: -16.8, y: 1.6, z: 20.5 },
    /* 23 */ { x: -8, y: 1.6, z: -33 }, // inside N mid house
    /* 24 */ { x: -8, y: 1.6, z: 33 }, // inside S mid house
    /* 25 */ { x: 4, y: 1.6, z: -20.5 },
    /* 26 */ { x: 4, y: 1.6, z: 20.5 },
    /* 27 */ { x: 4, y: 1.6, z: -33 },
    /* 28 */ { x: 4, y: 1.6, z: 33 },
    // Level 2 Upper Cathedral Hill Square (y = 3.2) (29..39)
    /* 29 */ { x: 15.2, y: 3.2, z: -20.5 },
    /* 30 */ { x: 15.2, y: 3.2, z: 20.5 },
    /* 31 */ { x: 21.4, y: 3.2, z: -9 },
    /* 32 */ { x: 21.4, y: 3.2, z: 9 },
    /* 33 */ { x: 38.2, y: 3.2, z: -19.5 },
    /* 34 */ { x: 38, y: 3.2, z: 0 },
    /* 35 */ { x: 38.2, y: 3.2, z: 19.5 },
    /* 36 */ { x: 28, y: 3.2, z: -30 }, // inside NE manor
    /* 37 */ { x: 28, y: 3.2, z: 30 }, // inside SE manor
    /* 38 */ { x: 18, y: 3.2, z: -30 },
    /* 39 */ { x: 18, y: 3.2, z: 30 },
    // Ramp base nodes connecting neatly across levels (40..50)
    /* 40 */ { x: -26, y: 0, z: -20.5 },
    /* 41 */ { x: -26, y: 0, z: 20.5 },
    /* 42 */ { x: -4.5, y: 0, z: -8.5 },
    /* 43 */ { x: -4.5, y: 0, z: 8.5 },
    /* 44 */ { x: -25, y: 0, z: -38 }, // N harbor door
    /* 45 */ { x: -25, y: 0, z: 38 }, // S harbor door
    /* 46 */ { x: -19.2, y: 0, z: -20.5 }, // corridor outside N harbor house & terrace cliff
    /* 47 */ { x: -19.2, y: 0, z: 20.5 }, // corridor outside S harbor house & terrace cliff
    /* 48 */ { x: 38.2, y: 0, z: 0 }, // East cellar vestibule at end of Smuggler Tunnel
    /* 49 */ { x: 38.2, y: 0, z: -4.5 }, // N stairwell base
    /* 50 */ { x: 38.2, y: 0, z: 4.5 }, // S stairwell base
  ];

  const explicitEdges = [
    // Level 0 -> Level 1 ramps
    [40, 21], [41, 22], [42, 19], [43, 20],
    // Level 1 -> Level 2 ramps
    [25, 29], [26, 30],
    // Level 0 (beside tunnel mouth) -> Level 2 steep alley ramps
    [17, 31], [18, 32],
    // Underground Smuggler Tunnel East Cellar Stairwells (y = 0 -> y = 3.2 Square!)
    [49, 33], [50, 35],
    // Walk across stepped dock quay (y 0 <-> 0.35)
    [6, 13], [7, 14],
  ];

  return finalizeMap({
    id: 'kasbah',
    name: 'NOVIGRAD HARBOR',
    subtitle: '92m Tiered Port Town & Smuggler Vaults',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: 3.5, y: 0, z: -6, radius: 1.35, boostVy: 12.0, boostVx: 4.0, boostVz: -2.0 },
      { x: 3.5, y: 0, z: 6, radius: 1.35, boostVy: 12.0, boostVx: 4.0, boostVz: 2.0 },
      { x: -33, y: 0.35, z: 0, radius: 1.35, boostVy: 11.4, boostVx: 4.5, boostVz: 0 },
    ],
    pickups: [
      { id: 'nv_hp1', type: 'health', x: 23, y: 0, z: 0, amount: 50, respawn: 12 },
      { id: 'nv_sh1', type: 'shield', x: 38, y: 3.2, z: 0, amount: 50, respawn: 14 },
      { id: 'nv_hp2', type: 'health', x: -3, y: 1.6, z: -20, amount: 45, respawn: 12 },
      { id: 'nv_hp3', type: 'health', x: -3, y: 1.6, z: 20, amount: 45, respawn: 12 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 24,
    theme: {
      zenith: [0.18, 0.34, 0.62],
      midSky: [0.68, 0.72, 0.80],
      fogColor: [0.88, 0.82, 0.74],
      fogDensity: 0.0044,
      sunDir: [-0.52, 0.62, 0.58],
      sunColor: [1.0, 0.90, 0.76],
    },
  });
}

// ============================================================================
// 8. OLDTOWN DISTRICT (subway, 92x92) - Raised City Boulevards, Arched Viaducts & Sunken Tram Plaza
// ============================================================================
function buildOldtownDistrict(h) {
  const { makeBox, makeCyl, addPerimeter, addWalkthroughContainer, addSedan, addDrumCluster, addJerseyBarrier, addLampPost, finalizeMap } = h;
  const half = 46;
  const blocks = [];
  addPerimeter(blocks, half, 7.6, 'asphalt', [0.36, 0.39, 0.44, 1], [0.56, 0.54, 0.52, 1], [0.22, 0.24, 0.28, 1], [0.95, 0.56, 0.16, 1]);
  addCitySkyline(blocks, half, {
    h, wallColor: [0.52, 0.50, 0.52, 1], roofColor: [0.28, 0.32, 0.38, 1],
    warmColorA: [0.68, 0.44, 0.36, 1], warmColorB: [0.60, 0.62, 0.66, 1], accentColor: [1.0, 0.78, 0.40],
  });

  const cPave = [0.62, 0.64, 0.68, 1];
  const cWallBrick = [0.68, 0.42, 0.34, 1];
  const cWallStone = [0.68, 0.66, 0.62, 1];
  const cSlate = [0.26, 0.30, 0.36, 1];

  // --- TERRAIN ELEVATION 2: Encircling Raised Urban Boulevards (y = 2.4m) framing sunken central plaza! ---
  addTerrainTier(blocks, -46, 46, -46, -21, 2.4, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.42, 0.44, 0.48, 1] });
  addTerrainTier(blocks, -46, 46, 21, 46, 2.4, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.42, 0.44, 0.48, 1] });
  // West & East Side Raised Terraces split symmetrically around E-W tramway tunnel opening (z = -4.2..4.2)!
  addTerrainTier(blocks, -46, -22, -21, -4.4, 2.4, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.42, 0.44, 0.48, 1] });
  addTerrainTier(blocks, -46, -22, 4.4, 21, 2.4, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.42, 0.44, 0.48, 1] });
  addTerrainTier(blocks, 22, 46, -21, -4.4, 2.4, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.42, 0.44, 0.48, 1] });
  addTerrainTier(blocks, 22, 46, 4.4, 21, 2.4, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.42, 0.44, 0.48, 1] });

  // Under-Boulevard Metro/Tram Tunnels entering West & East beneath upper street bridges (y=0, ceiling y=2.1..2.4? Note headroom must be >= 2.7m! Let upper cross-bridges span at y = 2.4..2.75 where Wait: if roof is 2.4, headroom is ONLY 2.15 — too tight for smooth jumping & bot 1.6+0.5 check! Let tunnel roof span y = 2.8m with small stepped sidewalk transition OR keep elevated tram terraces at y = 2.8m!!)
  // YES! Making Oldtown raised boulevards y = 2.8m (exact flush 2.8m ceiling!) guarantees crisp 2.5m–2.8m tunnel clearance underneath!
  // (We adjust the 6 addTerrainTier calls above cleanly by extracting `yCity = 2.8`—let's keep zero mismatch below!)
  blocks.length = 0; // Reset cleanly and build with yCity = 2.8m!
  addPerimeter(blocks, half, 8.0, 'asphalt', [0.36, 0.39, 0.44, 1], [0.56, 0.54, 0.52, 1], [0.22, 0.24, 0.28, 1], [0.95, 0.56, 0.16, 1]);
  addCitySkyline(blocks, half, {
    h, wallColor: [0.52, 0.50, 0.52, 1], roofColor: [0.28, 0.32, 0.38, 1],
    warmColorA: [0.68, 0.44, 0.36, 1], warmColorB: [0.60, 0.62, 0.66, 1], accentColor: [1.0, 0.78, 0.40],
  });

  const yCity = 3.15;
  addTerrainTier(blocks, -46, 46, -46, -18.5, yCity, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.40, 0.43, 0.48, 1] });
  addTerrainTier(blocks, -46, 46, 18.5, 46, yCity, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.40, 0.43, 0.48, 1] });
  // Carved stair wells at x: -45..-37 & 37..45, z: -18.5..-4.2 & 4.2..18.5 let Metro Tunnels surface straight onto Boulevards!
  addTerrainTier(blocks, -37, -22, -18.5, -4.2, yCity, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.40, 0.43, 0.48, 1] });
  addTerrainTier(blocks, -37, -22, 4.2, 18.5, yCity, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.40, 0.43, 0.48, 1] });
  addTerrainTier(blocks, 22, 37, -18.5, -4.2, yCity, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.40, 0.43, 0.48, 1] });
  addTerrainTier(blocks, 22, 37, 4.2, 18.5, yCity, { h, surfTex: 'floor', surfColor: cPave, cliffColor: [0.40, 0.43, 0.48, 1] });

  // Vaulted West & East Metro Street-Car Tunnels going UNDER raised boulevards & exiting out Stairwell Vestibules (y = 0, height = 2.8m!)
  addTunnel(blocks, -37, -21, -4.6, 4.6, {
    h, axis: 'x', height: 2.8, deckThick: 0.35, wallTex: 'brick', wallColor: cWallBrick, roofColor: cPave,
    glowColor: [0.45, 0.88, 1.0],
  });
  addTunnel(blocks, 21, 37, -4.6, 4.6, {
    h, axis: 'x', height: 2.8, deckThick: 0.35, wallTex: 'brick', wallColor: cWallBrick, roofColor: cPave,
    glowColor: [0.45, 0.88, 1.0],
  });
  // Central Elevated Viaduct Footbridge spanning straight across the sunken plaza (x = -4.5..4.5, z = -18.6..18.6)
  blocks.push(makeBox(-4.6, 4.6, 2.8, yCity, -18.6, 18.6, 'floor', cPave, { isTerrain: true, castShadow: false }));
  // Twin stone archway pillars supporting center bridge without blocking sunken plaza lanes!
  blocks.push(makeBox(-4.4, -3.6, 0, 2.8, -10.5, -9.5, 'wall', cWallStone));
  blocks.push(makeBox(3.6, 4.4, 0, 2.8, -10.5, -9.5, 'wall', cWallStone));
  blocks.push(makeBox(-4.4, -3.6, 0, 2.8, 9.5, 10.5, 'wall', cWallStone));
  blocks.push(makeBox(3.6, 4.4, 0, 2.8, 9.5, 10.5, 'wall', cWallStone));

  // Dense Urban City Brownstones on ALL 4 Upper Boulevards (y0 = 2.8m -> skyline height 10m+)!
  addTownhouse(blocks, -36, -24, -40, -28, { h, y0: yCity, wallTex: 'brick', wallColor: cWallBrick, roofColor: cSlate, doors: ['e', 's'], windows: ['n', 'w'] });
  addTownhouse(blocks, 24, 36, -40, -28, { h, y0: yCity, wallTex: 'sandstone', wallColor: cWallStone, roofColor: cSlate, doors: ['w', 's'], windows: ['n', 'e'] });
  addTownhouse(blocks, -36, -24, 28, 40, { h, y0: yCity, wallTex: 'sandstone', wallColor: cWallStone, roofColor: cSlate, doors: ['e', 'n'], windows: ['s', 'w'] });
  addTownhouse(blocks, 24, 36, 28, 40, { h, y0: yCity, wallTex: 'brick', wallColor: cWallBrick, roofColor: cSlate, doors: ['w', 'n'], windows: ['s', 'e'] });
  // Mid-block Townhouses in North/South Boulevards + Walk-through Streetcars in Sunken Plaza (y = 0)!
  addTownhouse(blocks, -6, 6, -41, -30, { h, y0: yCity, wallTex: 'brick', wallColor: [0.62, 0.42, 0.36, 1], roofColor: cSlate, doors: ['e', 'w', 's'], windows: ['n'] });
  addTownhouse(blocks, -6, 6, 30, 41, { h, y0: yCity, wallTex: 'brick', wallColor: [0.62, 0.42, 0.36, 1], roofColor: cSlate, doors: ['e', 'w', 'n'], windows: ['s'] });
  addWalkthroughContainer(blocks, -13, 0, 'z', [0.16, 0.56, 0.66, 1]);
  addWalkthroughContainer(blocks, 13, 0, 'z', [0.88, 0.42, 0.18, 1]);

  // Packed Sunken Square & Boulevard Street Furniture: fountains, awnings, parked taxis, trees, barriers, lamps!
  addWellOrFountain(blocks, h, -29, -11, yCity, cSlate);
  addWellOrFountain(blocks, h, 29, 11, yCity, cSlate);
  addTerracedStall(blocks, h, -31, 11, 'z', yCity, cWallBrick);
  addTerracedStall(blocks, h, 31, -11, 'z', yCity, cWallBrick);
  addTerracedStall(blocks, h, -7.5, -16, 'x', 0, [0.16, 0.54, 0.64, 1]);
  addTerracedStall(blocks, h, 7.5, 16, 'x', 0, [0.88, 0.42, 0.18, 1]);
  addCrateCart(blocks, h, -9, -29, 'x', yCity);
  addCrateCart(blocks, h, 9, 29, 'x', yCity);
  addSedan(blocks, -15, -33, 'x', [0.94, 0.72, 0.16, 1], yCity);
  addSedan(blocks, 15, 33, 'x', [0.22, 0.48, 0.78, 1], yCity);
  addSedan(blocks, -13, -13, 'x', [0.82, 0.24, 0.20, 1], 0);
  addSedan(blocks, 13, 13, 'x', [0.22, 0.62, 0.42, 1], 0);
  addJerseyBarrier(blocks, 0, -16, 'x', 4.5);
  addJerseyBarrier(blocks, 0, 16, 'x', 4.5);
  addDrumCluster(blocks, -19, 14);
  addDrumCluster(blocks, 19, -14);
  for (const [tx, tz, ty] of [[-18, -24, yCity], [18, -24, yCity], [-18, 24, yCity], [18, 24, yCity], [-41, -24, yCity], [41, 24, yCity]]) {
    addBroadTree(blocks, h, tx, tz, ty, [0.22, 0.48, 0.22, 1]);
  }
  for (const [lx, lz, ly] of [[-10, -21, yCity], [10, -21, yCity], [-10, 21, yCity], [10, 21, yCity], [-8, -8, 0], [8, 8, 0]]) {
    blocks.push(makeCyl(lx, lz, 0.14, ly, ly + 4.4, 'metal', [0.18, 0.20, 0.24, 1], { collider: false, castShadow: false }));
    blocks.push(makeBox(lx - 0.3, lx + 0.3, ly + 4.3, ly + 4.65, lz - 0.3, lz + 0.3, 'solid', [1.0, 0.84, 0.48, 1], { emissive: [1.0, 0.84, 0.48], collider: false, castShadow: false }));
  }

  // Wide Cobblestone Avenue Ramps + Outer Metro Tunnel Exit Stairwells (y = 0 -> yCity = 3.15)!
  const rampDefs = [
    { xMin: -21.5, xMax: -10, zMin: -19.1, zMax: -12.5, yLow: 0, yHigh: yCity, axis: 'z', dir: -1, tex: 'floor', color: cPave },
    { xMin: 10, xMax: 21.5, zMin: -19.1, zMax: -12.5, yLow: 0, yHigh: yCity, axis: 'z', dir: -1, tex: 'floor', color: cPave },
    { xMin: -21.5, xMax: -10, zMin: 12.5, zMax: 19.1, yLow: 0, yHigh: yCity, axis: 'z', dir: 1, tex: 'floor', color: cPave },
    { xMin: 10, xMax: 21.5, zMin: 12.5, zMax: 19.1, yLow: 0, yHigh: yCity, axis: 'z', dir: 1, tex: 'floor', color: cPave },
    // West & East Underground Metro Tunnel Surface Stairways (climbing N & S out of tunnels onto outer Boulevards!)
    { xMin: -44.8, xMax: -37.2, zMin: -19.1, zMax: -5.0, yLow: 0, yHigh: yCity, axis: 'z', dir: -1, tex: 'floor', color: cPave },
    { xMin: -44.8, xMax: -37.2, zMin: 5.0, zMax: 19.1, yLow: 0, yHigh: yCity, axis: 'z', dir: 1, tex: 'floor', color: cPave },
    { xMin: 37.2, xMax: 44.8, zMin: -19.1, zMax: -5.0, yLow: 0, yHigh: yCity, axis: 'z', dir: -1, tex: 'floor', color: cPave },
    { xMin: 37.2, xMax: 44.8, zMin: 5.0, zMax: 19.1, yLow: 0, yHigh: yCity, axis: 'z', dir: 1, tex: 'floor', color: cPave },
  ];

  const spawns = [
    { x: -41, y: yCity, z: -26, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -41, y: yCity, z: 26, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -16, y: yCity, z: -42, team: 'blue', yaw: Math.PI },
    { x: -16, y: yCity, z: 42, team: 'blue', yaw: 0 },
    { x: 41, y: yCity, z: 26, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 41, y: yCity, z: -26, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 16, y: yCity, z: 42, team: 'red', yaw: 0 },
    { x: 16, y: yCity, z: -42, team: 'red', yaw: Math.PI },
    { x: -6, y: 0, z: -12, team: 'any' },
    { x: 6, y: 0, z: 12, team: 'any' },
  ];

  const nodes = [
    // Sunken plaza & underpass tunnels (0..12)
    /* 0 */ { x: 0, y: 0, z: 0 },
    /* 1 */ { x: -7, y: 0, z: -7 },
    /* 2 */ { x: 7, y: 0, z: -7 },
    /* 3 */ { x: -7, y: 0, z: 7 },
    /* 4 */ { x: 7, y: 0, z: 7 },
    /* 5 */ { x: -18, y: 0, z: 0 },
    /* 6 */ { x: 18, y: 0, z: 0 },
    /* 7 */ { x: -30, y: 0, z: 0 },
    /* 8 */ { x: 30, y: 0, z: 0 },
    /* 9 */ { x: -16, y: 0, z: -11.5 },
    /* 10 */ { x: 16, y: 0, z: -11.5 },
    /* 11 */ { x: -16, y: 0, z: 11.5 },
    /* 12 */ { x: 16, y: 0, z: 11.5 },
    // Upper boulevards & bridge (y = 3.15) (13..34)
    /* 13 */ { x: -16, y: yCity, z: -20 },
    /* 14 */ { x: 16, y: yCity, z: -20 },
    /* 15 */ { x: -16, y: yCity, z: 20 },
    /* 16 */ { x: 16, y: yCity, z: 20 },
    /* 17 */ { x: 0, y: yCity, z: -20 },
    /* 18 */ { x: 0, y: yCity, z: 20 },
    /* 19 */ { x: 0, y: yCity, z: 0 },
    /* 20 */ { x: -30, y: yCity, z: -34 }, // inside NW building
    /* 21 */ { x: 30, y: yCity, z: -34 }, // inside NE building
    /* 22 */ { x: -30, y: yCity, z: 34 }, // inside SW building
    /* 23 */ { x: 30, y: yCity, z: 34 }, // inside SE building
    /* 24 */ { x: -30, y: yCity, z: -23 },
    /* 25 */ { x: 30, y: yCity, z: -23 },
    /* 26 */ { x: -30, y: yCity, z: 23 },
    /* 27 */ { x: 30, y: yCity, z: 23 },
    /* 28 */ { x: 0, y: yCity, z: -35.5 }, // inside N center building
    /* 29 */ { x: 0, y: yCity, z: 35.5 }, // inside S center building
    /* 30 */ { x: -12, y: yCity, z: -35.5 },
    /* 31 */ { x: 12, y: yCity, z: -35.5 },
    /* 32 */ { x: -12, y: yCity, z: 35.5 },
    /* 33 */ { x: 12, y: yCity, z: 35.5 },
    /* 34 */ { x: -12.45, y: 0, z: -9 }, // W tram door clear corridor
    /* 35 */ { x: -12.45, y: 0, z: 9 },
    /* 36 */ { x: 13.45, y: 0, z: -9 }, // E tram door clear corridor
    /* 37 */ { x: 13.45, y: 0, z: 9 },
    // Outer Metro Stairwell Bases & Tops (38..47)
    /* 38 */ { x: -41, y: 0, z: 0 },
    /* 39 */ { x: 41, y: 0, z: 0 },
    /* 40 */ { x: -41, y: 0, z: -4.4 },
    /* 41 */ { x: -41, y: 0, z: 4.4 },
    /* 42 */ { x: 41, y: 0, z: -4.4 },
    /* 43 */ { x: 41, y: 0, z: 4.4 },
    /* 44 */ { x: -41, y: yCity, z: -20 },
    /* 45 */ { x: -41, y: yCity, z: 20 },
    /* 46 */ { x: 41, y: yCity, z: -20 },
    /* 47 */ { x: 41, y: yCity, z: 20 },
  ];

  const explicitEdges = [
    [9, 13], [10, 14], [11, 15], [12, 16],
    [40, 44], [41, 45], [42, 46], [43, 47],
  ];

  return finalizeMap({
    id: 'subway',
    name: 'OLDTOWN DISTRICT',
    subtitle: '92m City Boulevards & Underpass Trams',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: 0, y: 0, z: -12, radius: 1.35, boostVy: 11.4, boostVx: 0, boostVz: -4.2 },
      { x: 0, y: 0, z: 12, radius: 1.35, boostVy: 11.4, boostVx: 0, boostVz: 4.2 },
    ],
    pickups: [
      { id: 'ot_hp1', type: 'health', x: 0, y: 0, z: 0, amount: 50, respawn: 12 },
      { id: 'ot_sh1', type: 'shield', x: 0, y: yCity, z: 0, amount: 50, respawn: 14 },
      { id: 'ot_hp2', type: 'health', x: -30, y: 0, z: 0, amount: 45, respawn: 12 },
      { id: 'ot_hp3', type: 'health', x: 30, y: 0, z: 0, amount: 45, respawn: 12 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 24,
    theme: {
      zenith: [0.18, 0.34, 0.56],
      midSky: [0.58, 0.68, 0.80],
      fogColor: [0.80, 0.84, 0.89],
      fogDensity: 0.0044,
      sunDir: [0.48, 0.72, 0.50],
      sunColor: [1.0, 0.96, 0.88],
    },
  });
}

// ============================================================================
// 9. OXENFURT CANALS (airfield, 92x92) - Winding River Canals, Arched Bridges & Stepped Mansions
// ============================================================================
function buildOxenfurtCanals(h) {
  const { makeBox, makeCyl, addPerimeter, addMarketStall, addDrumCluster, finalizeMap } = h;
  const half = 46;
  const blocks = [];
  addPerimeter(blocks, half, 7.6, 'floor', [0.58, 0.56, 0.52, 1], [0.58, 0.52, 0.46, 1], [0.24, 0.22, 0.20, 1], [0.16, 0.62, 0.72, 1]);
  addCitySkyline(blocks, half, {
    h, wallColor: [0.56, 0.50, 0.44, 1], roofColor: [0.22, 0.38, 0.44, 1],
    warmColorA: [0.86, 0.78, 0.64, 1], warmColorB: [0.76, 0.46, 0.34, 1], accentColor: [1.0, 0.78, 0.42],
  });

  const cQuay = [0.64, 0.60, 0.54, 1];
  const cMoss = [0.28, 0.44, 0.24, 1];
  const cRoofBlue = [0.22, 0.38, 0.46, 1];
  const cRoofOrange = [0.74, 0.34, 0.20, 1];

  // --- LEVEL 0: Sunken Canal Stream (x: -4.2..4.2 water highlight) + Dry Stone Canal Towpaths (x: -11..11) ---
  blocks.push(makeBox(-3.6, 3.6, 0, 0.03, -46, 46, 'solid', [0.12, 0.46, 0.58, 1], { spec: 0.9, collider: false, castShadow: false }));
  // 3 Wooden/Stone Canal Footbridges crossing water cleanly at y = 0.25m (low seamless step-up!)
  for (const bz of [-26, 0, 26]) {
    blocks.push(makeBox(-5.2, 5.2, 0, 0.3, bz - 2.6, bz + 2.6, 'wood', [0.50, 0.34, 0.20, 1]));
  }

  // --- LEVEL 1: West & East Embankment Village Quays (y = 1.6m) ---
  addTerrainTier(blocks, -32, -12, -46, -4.4, 1.6, { h, surfTex: 'floor', surfColor: cQuay, cliffColor: [0.46, 0.44, 0.40, 1] });
  addTerrainTier(blocks, -32, -12, 4.4, 46, 1.6, { h, surfTex: 'floor', surfColor: cQuay, cliffColor: [0.46, 0.44, 0.40, 1] });
  addTerrainTier(blocks, 12, 32, -46, -4.4, 1.6, { h, surfTex: 'floor', surfColor: cQuay, cliffColor: [0.46, 0.44, 0.40, 1] });
  addTerrainTier(blocks, 12, 32, 4.4, 46, 1.6, { h, surfTex: 'floor', surfColor: cQuay, cliffColor: [0.46, 0.44, 0.40, 1] });

  // Vaulted Stone Under-Bank Wine Cellar Tunnels cutting East-West through Embankments!
  addTunnel(blocks, -30, -12, -4.8, 4.8, { h, axis: 'x', height: 2.85, deckThick: 0.35, wallTex: 'wall', wallColor: cQuay, glowColor: [1.0, 0.72, 0.32] });
  addTunnel(blocks, 12, 30, -4.8, 4.8, { h, axis: 'x', height: 2.85, deckThick: 0.35, wallTex: 'wall', wallColor: cQuay, glowColor: [1.0, 0.72, 0.32] });

  // --- LEVEL 2: Outer Elevated Manor Hills on West & East (x: ±32..46, y = 3.2m, carved with cellar stairwell exits!) ---
  addTerrainTier(blocks, -46, -40.5, -46, 46, 3.2, { h, surfTex: 'floor', surfColor: [0.68, 0.64, 0.56, 1], cliffColor: [0.44, 0.42, 0.38, 1] });
  addTerrainTier(blocks, -40.5, -32, -46, -18.2, 3.2, { h, surfTex: 'floor', surfColor: [0.68, 0.64, 0.56, 1], cliffColor: [0.44, 0.42, 0.38, 1] });
  addTerrainTier(blocks, -40.5, -32, 18.2, 46, 3.2, { h, surfTex: 'floor', surfColor: [0.68, 0.64, 0.56, 1], cliffColor: [0.44, 0.42, 0.38, 1] });
  addTerrainTier(blocks, 40.5, 46, -46, 46, 3.2, { h, surfTex: 'floor', surfColor: [0.68, 0.64, 0.56, 1], cliffColor: [0.44, 0.42, 0.38, 1] });
  addTerrainTier(blocks, 32, 40.5, -46, -18.2, 3.2, { h, surfTex: 'floor', surfColor: [0.68, 0.64, 0.56, 1], cliffColor: [0.44, 0.42, 0.38, 1] });
  addTerrainTier(blocks, 32, 40.5, 18.2, 46, 3.2, { h, surfTex: 'floor', surfColor: [0.68, 0.64, 0.56, 1], cliffColor: [0.44, 0.42, 0.38, 1] });
  // Cellar Vestibule Roof Bridges linking outer ridge to tunnel decks overhead (y = 2.85..3.2m)
  blocks.push(makeBox(-40.6, -29.8, 2.85, 3.2, -4.8, 4.8, 'wall', cQuay, { isTerrain: true, castShadow: false }));
  blocks.push(makeBox(29.8, 40.6, 2.85, 3.2, -4.8, 4.8, 'wall', cQuay, { isTerrain: true, castShadow: false }));

  // Elevated High Canal Viaduct Bridge spanning straight between West and East Level-1 neighborhoods overhead (y = 3.2m)!
  blocks.push(makeBox(-12.5, 12.5, 2.85, 3.2, -16, -9.5, 'wall', cQuay, { isTerrain: true, castShadow: false }));
  blocks.push(makeBox(-12.5, 12.5, 2.85, 3.2, 9.5, 16, 'wall', cQuay, { isTerrain: true, castShadow: false }));

  // Enterable Canal-side Taverns, Shops & High Manor Estates across elevations!
  addTownhouse(blocks, -28, -17, -34, -22, { h, y0: 1.6, wallTex: 'sandstone', wallColor: [0.84, 0.76, 0.62, 1], roofColor: cRoofBlue, doors: ['e', 's'], windows: ['n', 'w'] });
  addTownhouse(blocks, 17, 28, -34, -22, { h, y0: 1.6, wallTex: 'brick', wallColor: [0.76, 0.46, 0.34, 1], roofColor: cRoofOrange, doors: ['w', 's'], windows: ['n', 'e'] });
  addTownhouse(blocks, -28, -17, 22, 34, { h, y0: 1.6, wallTex: 'brick', wallColor: [0.76, 0.46, 0.34, 1], roofColor: cRoofOrange, doors: ['e', 'n'], windows: ['s', 'w'] });
  addTownhouse(blocks, 17, 28, 22, 34, { h, y0: 1.6, wallTex: 'sandstone', wallColor: [0.84, 0.76, 0.62, 1], roofColor: cRoofBlue, doors: ['w', 'n'], windows: ['s', 'e'] });
  // Upper Edge Keep Cottages on y = 3.2m terraces (clear of cellar stairwell exits!)
  addTownhouse(blocks, -44, -34, -31, -20.5, { h, y0: 3.2, wallTex: 'brick', wallColor: [0.72, 0.44, 0.34, 1], roofColor: cRoofOrange, doors: ['e', 'n'], windows: ['s', 'w'] });
  addTownhouse(blocks, 34, 44, 20.5, 31, { h, y0: 3.2, wallTex: 'brick', wallColor: [0.72, 0.44, 0.34, 1], roofColor: cRoofBlue, doors: ['w', 's'], windows: ['n', 'e'] });

  // Riverside Trees, Wells, Market Awnings, Carts & Barrels filling streets!
  addWellOrFountain(blocks, h, -22, 12, 1.6, cRoofBlue);
  addWellOrFountain(blocks, h, 22, -12, 1.6, cRoofOrange);
  addCrateCart(blocks, h, -16, -40, 'x', 1.6);
  addCrateCart(blocks, h, 16, 40, 'x', 1.6);
  addDrumCluster(blocks, -8, -18);
  addDrumCluster(blocks, 8, 18);
  for (const [tx, tz, ty] of [[-14, -40, 1.6], [14, -40, 1.6], [-14, 40, 1.6], [14, 40, 1.6], [-42, -41, 3.2], [42, 41, 3.2], [-42, 24, 3.2], [42, -24, 3.2]]) {
    addBroadTree(blocks, h, tx, tz, ty, cMoss, true);
  }
  addMarketStall(blocks, -7.5, -6, 'z', cRoofBlue);
  addMarketStall(blocks, 7.5, 6, 'z', cRoofOrange);

  // Ramps seamlessly linking Level 0 Towpath <-> Level 1 Quays <-> Level 2 Hilltop Manors + Cellar Stairwells + High Bridges!
  const rampDefs = [
    // Level 0 Towpath (x = ±5.5..±12.6) -> Level 1 Quays (y = 1.6)
    { xMin: -12.6, xMax: -5.5, zMin: -40, zMax: -34, yLow: 0, yHigh: 1.6, axis: 'x', dir: -1, tex: 'floor', color: cQuay },
    { xMin: 5.5, xMax: 12.6, zMin: -40, zMax: -34, yLow: 0, yHigh: 1.6, axis: 'x', dir: 1, tex: 'floor', color: cQuay },
    { xMin: -12.6, xMax: -5.5, zMin: 34, zMax: 40, yLow: 0, yHigh: 1.6, axis: 'x', dir: -1, tex: 'floor', color: cQuay },
    { xMin: 5.5, xMax: 12.6, zMin: 34, zMax: 40, yLow: 0, yHigh: 1.6, axis: 'x', dir: 1, tex: 'floor', color: cQuay },
    // Level 1 Quays (y = 1.6) -> High Canal Bridges (y = 3.2) at z = ±16..±9.5
    { xMin: -21, xMax: -12.2, zMin: -15.5, zMax: -10, yLow: 1.6, yHigh: 3.2, axis: 'x', dir: 1, tex: 'wood', color: [0.54, 0.36, 0.22, 1] },
    { xMin: 12.2, xMax: 21, zMin: 10, zMax: 15.5, yLow: 1.6, yHigh: 3.2, axis: 'x', dir: -1, tex: 'wood', color: [0.54, 0.36, 0.22, 1] },
    // Level 1 Quays (y = 1.6) -> Outer Hilltop Terraces (y = 3.2)
    { xMin: -32.6, xMax: -24, zMin: -42, zMax: -35, yLow: 1.6, yHigh: 3.2, axis: 'x', dir: -1, tex: 'floor', color: cQuay },
    { xMin: 24, xMax: 32.6, zMin: 35, zMax: 42, yLow: 1.6, yHigh: 3.2, axis: 'x', dir: 1, tex: 'floor', color: cQuay },
    { xMin: -32.6, xMax: -24, zMin: 35, zMax: 42, yLow: 1.6, yHigh: 3.2, axis: 'x', dir: -1, tex: 'floor', color: cQuay },
    { xMin: 24, xMax: 32.6, zMin: -42, zMax: -35, yLow: 1.6, yHigh: 3.2, axis: 'x', dir: 1, tex: 'floor', color: cQuay },
    // Cellar Tunnel Exit Stairwells (y = 0 -> y = 3.2) ascending North & South to Upper Manor Terraces!
    { xMin: -40.5, xMax: -32.0, zMin: -18.6, zMax: -4.8, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, tex: 'floor', color: cQuay },
    { xMin: -40.5, xMax: -32.0, zMin: 4.8, zMax: 18.6, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, tex: 'floor', color: cQuay },
    { xMin: 32.0, xMax: 40.5, zMin: -18.6, zMax: -4.8, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, tex: 'floor', color: cQuay },
    { xMin: 32.0, xMax: 40.5, zMin: 4.8, zMax: 18.6, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, tex: 'floor', color: cQuay },
  ];

  const spawns = [
    { x: -37, y: 3.2, z: -36.5, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -37, y: 3.2, z: 32, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -22, y: 1.6, z: -40, team: 'blue', yaw: Math.PI },
    { x: -22, y: 1.6, z: 40, team: 'blue', yaw: 0 },
    { x: 37, y: 3.2, z: 36.5, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 37, y: 3.2, z: -32, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 22, y: 1.6, z: 40, team: 'red', yaw: 0 },
    { x: 22, y: 1.6, z: -40, team: 'red', yaw: Math.PI },
    { x: -6.5, y: 0, z: -18, team: 'any' },
    { x: 6.5, y: 0, z: 18, team: 'any' },
  ];

  const nodes = [
    // Level 0 Canal Towpaths & Footbridges (0..8)
    /* 0 */ { x: -6.5, y: 0, z: 0 },
    /* 1 */ { x: 6.5, y: 0, z: 0 },
    /* 2 */ { x: -6.5, y: 0, z: -26 },
    /* 3 */ { x: 6.5, y: 0, z: -26 },
    /* 4 */ { x: -6.5, y: 0, z: 26 },
    /* 5 */ { x: 6.5, y: 0, z: 26 },
    /* 6 */ { x: -21, y: 0, z: 0 }, // inside W embankment tunnel
    /* 7 */ { x: 21, y: 0, z: 0 }, // inside E embankment tunnel
    /* 8 */ { x: -15, y: 1.6, z: 28 }, // outside SW tavern E door
    // Canal footbridges (y = 0.3) (9..14)
    /* 9 */ { x: 0, y: 0.3, z: 0 },
    /* 10 */ { x: 0, y: 0.3, z: -26 },
    /* 11 */ { x: 0, y: 0.3, z: 26 },
    // Level 0 Ramp Bottoms (12..15)
    /* 12 */ { x: -5.0, y: 0, z: -37 },
    /* 13 */ { x: 5.0, y: 0, z: -37 },
    /* 14 */ { x: -5.0, y: 0, z: 37 },
    /* 15 */ { x: 5.0, y: 0, z: 37 },
    // Level 1 Embankment Quays (y = 1.6) (16..27)
    /* 16 */ { x: -13.2, y: 1.6, z: -37 },
    /* 17 */ { x: 13.2, y: 1.6, z: -37 },
    /* 18 */ { x: -13.2, y: 1.6, z: 37 },
    /* 19 */ { x: 13.2, y: 1.6, z: 37 },
    /* 20 */ { x: -22.5, y: 1.6, z: -28 }, // inside NW tavern
    /* 21 */ { x: 22.5, y: 1.6, z: -28 }, // inside NE tavern
    /* 22 */ { x: -22.5, y: 1.6, z: 28 }, // inside SW tavern
    /* 23 */ { x: 22.5, y: 1.6, z: 28 }, // inside SE tavern
    /* 24 */ { x: -15, y: 1.6, z: -13 },
    /* 25 */ { x: 15, y: 1.6, z: -13 },
    /* 26 */ { x: -15, y: 1.6, z: 13 },
    /* 27 */ { x: 15, y: 1.6, z: 13 },
    // Level 1 -> Level 2 Bridges & Hilltops (y = 3.2) (28..41)
    /* 28 */ { x: -11.5, y: 3.2, z: -12.8 },
    /* 29 */ { x: 11.5, y: 3.2, z: -12.8 },
    /* 30 */ { x: 11.5, y: 3.2, z: 12.8 },
    /* 31 */ { x: -11.5, y: 3.2, z: 12.8 },
    /* 32 */ { x: -33.2, y: 3.2, z: -38.5 },
    /* 33 */ { x: 33.2, y: 3.2, z: 38.5 },
    /* 34 */ { x: -33.2, y: 3.2, z: 38.5 },
    /* 35 */ { x: 33.2, y: 3.2, z: -38.5 },
    /* 36 */ { x: -39, y: 3.2, z: -25.8 }, // inside NW manor
    /* 37 */ { x: 39, y: 3.2, z: 25.8 }, // inside SE manor
    /* 38 */ { x: -33, y: 3.2, z: -31 },
    /* 39 */ { x: 33, y: 3.2, z: 31 },
    /* 40 */ { x: -22, y: 1.6, z: -38.5 },
    /* 41 */ { x: 22, y: 1.6, z: 38.5 },
    /* 42 */ { x: -22, y: 1.6, z: 38.5 },
    /* 43 */ { x: 22, y: 1.6, z: -38.5 },
    /* 44 */ { x: -22, y: 1.6, z: -12.8 },
    /* 45 */ { x: 22, y: 1.6, z: 12.8 },
    /* 46 */ { x: 15, y: 1.6, z: -28 }, // outside NE tavern W door
    /* 47 */ { x: -33, y: 3.2, z: -25.8 }, // outside NW manor E door
    /* 48 */ { x: 33, y: 3.2, z: 25.8 }, // outside SE manor W door
    // Cellar Vestibules & Stairwell Exit Nodes (49..56)
    /* 49 */ { x: -36.2, y: 0, z: 0 }, // W cellar vestibule
    /* 50 */ { x: 36.2, y: 0, z: 0 }, // E cellar vestibule
    /* 51 */ { x: -33.0, y: 3.2, z: -19.4 }, // NW cellar stair top
    /* 52 */ { x: -33.0, y: 3.2, z: 19.4 }, // SW cellar stair top
    /* 53 */ { x: 33.0, y: 3.2, z: -19.4 }, // NE cellar stair top
    /* 54 */ { x: 33.0, y: 3.2, z: 19.4 }, // SE cellar stair top
    /* 55 */ { x: -39, y: 3.2, z: -32.5 }, // outside NW manor N door
    /* 56 */ { x: 39, y: 3.2, z: 32.5 }, // outside SE manor S door
  ];

  const explicitEdges = [
    // Bridges over canal stream (y=0 <-> 0.3)
    [0, 9], [9, 1], [2, 10], [10, 3], [4, 11], [11, 5],
    // Towpath -> Embankments (0 -> 1.6)
    [12, 16], [13, 17], [14, 18], [15, 19],
    // Quays -> High Canal Bridges (1.6 -> 3.2)
    [44, 28], [45, 30],
    // Quays -> Outer Manor Hills (1.6 -> 3.2)
    [40, 32], [41, 33], [42, 34], [43, 35],
    // Under-Bank Wine Cellar Tunnels <-> Canal Towpath & Stairwell Exits!
    [6, 0], [7, 1],
    [6, 49], [49, 51], [49, 52],
    [7, 50], [50, 53], [50, 54],
    [51, 47], [54, 48],
  ];

  return finalizeMap({
    id: 'airfield',
    name: 'OXENFURT CANALS',
    subtitle: '92m River Canals & Terraced Villages',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: 0, y: 0.3, z: 0, radius: 1.35, boostVy: 12.2, boostVx: 0, boostVz: 0 },
      { x: -16, y: 1.6, z: 22, radius: 1.35, boostVy: 10.6, boostVx: 2.5, boostVz: 0 },
      { x: 16, y: 1.6, z: -22, radius: 1.35, boostVy: 10.6, boostVx: -2.5, boostVz: 0 },
    ],
    pickups: [
      { id: 'ox_sh1', type: 'shield', x: 0, y: 3.2, z: -12.8, amount: 50, respawn: 14 },
      { id: 'ox_sh2', type: 'shield', x: 0, y: 3.2, z: 12.8, amount: 50, respawn: 14 },
      { id: 'ox_hp1', type: 'health', x: -21, y: 0, z: 0, amount: 50, respawn: 12 },
      { id: 'ox_hp2', type: 'health', x: 21, y: 0, z: 0, amount: 50, respawn: 12 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 26,
    theme: {
      zenith: [0.16, 0.38, 0.70],
      midSky: [0.62, 0.78, 0.92],
      fogColor: [0.84, 0.88, 0.93],
      fogDensity: 0.0040,
      sunDir: [0.54, 0.68, 0.48],
      sunColor: [1.0, 0.94, 0.84],
    },
  });
}

// ============================================================================
// 10. CRAGSPIRE QUARRY (vault, 96x96) - Tiered Mountain Cliff Village & Mine Tunnels
// ============================================================================
function buildCragspireQuarry(h) {
  const { makeBox, makeCyl, addPerimeter, addDrumCluster, addPineTree, finalizeMap } = h;
  const half = 48;
  const blocks = [];
  addPerimeter(blocks, half, 8.4, 'wall', [0.46, 0.44, 0.42, 1], [0.44, 0.42, 0.40, 1], [0.22, 0.22, 0.24, 1], [0.95, 0.56, 0.16, 1]);
  addCitySkyline(blocks, half, { h, natural: true, wallColor: [0.44, 0.42, 0.40, 1] });

  const cRock = [0.48, 0.46, 0.43, 1];
  const cMoss = [0.34, 0.46, 0.30, 1];
  const cSlate = [0.28, 0.30, 0.34, 1];
  const cWood = [0.48, 0.32, 0.18, 1];

  // --- LEVEL 0: Deep Central Quarry Gorge (-20..20, y = 0) with Forge Hall & Minecarts! ---
  addTownhouse(blocks, -7, 7, -7, 7, { h, y0: 0, wallTex: 'wall', wallColor: [0.40, 0.38, 0.36, 1], roofColor: cSlate, doors: ['n', 's', 'e', 'w'], windows: [], twoStory: false });

  // --- LEVEL 1: Stepped Mid Cliff Ledges on North & South (y = 1.7m) ---
  addTerrainTier(blocks, -20, 20, -48, -22, 1.7, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, -20, 20, 22, 48, 1.7, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });

  // --- LEVEL 2: High Mountain Ridge Bastions on West & East (x: ±22..48, y = 3.2m, carved with mine stairwell exits!) ---
  addTerrainTier(blocks, -48, -45.5, -48, 48, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, -45.5, -22, -48, -18.2, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, -45.5, -22, 18.2, 48, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, -36.5, -22, -18.2, -4.4, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, -36.5, -22, 4.4, 18.2, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, 45.5, 48, -48, 48, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, 22, 45.5, -48, -18.2, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, 22, 45.5, 18.2, 48, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, 22, 36.5, -18.2, -4.4, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });
  addTerrainTier(blocks, 22, 36.5, 4.4, 18.2, 3.2, { h, surfTex: 'floor', surfColor: cMoss, cliffColor: cRock });

  // Vaulted Timber-Shored Mine Shaft Tunnels bored through cliffs -> illuminating open stairwells at x = ±37..±45.5!
  addTunnel(blocks, -37, -21, -4.8, 4.8, { h, axis: 'x', height: 2.85, deckThick: 0.35, wallTex: 'wood', wallColor: cWood, roofColor: cMoss, glowColor: [1.0, 0.72, 0.28] });
  addTunnel(blocks, 21, 37, -4.8, 4.8, { h, axis: 'x', height: 2.85, deckThick: 0.35, wallTex: 'wood', wallColor: cWood, roofColor: cMoss, glowColor: [1.0, 0.72, 0.28] });
  // Mine Vestibule Timber Roof Bridges (x: ±36.8..±45.6, y = 2.85..3.2m)
  blocks.push(makeBox(-45.6, -36.8, 2.85, 3.2, -4.8, 4.8, 'wood', cWood, { isTerrain: true, castShadow: false }));
  blocks.push(makeBox(36.8, 45.6, 2.85, 3.2, -4.8, 4.8, 'wood', cWood, { isTerrain: true, castShadow: false }));
  // High Suspended Mine Trestle Bridges across the central gorge at y = 3.2m (North & South!)
  blocks.push(makeBox(-22.4, 22.4, 2.85, 3.2, -16, -11, 'wood', cWood, { isTerrain: true, castShadow: false }));
  blocks.push(makeBox(-22.4, 22.4, 2.85, 3.2, 11, 16, 'wood', cWood, { isTerrain: true, castShadow: false }));

  // Enterable Miner Cottages perched at multiple heights + Rock Crags & Pines
  addTownhouse(blocks, -41, -31, -35, -25, { h, y0: 3.2, wallTex: 'brick', wallColor: [0.66, 0.44, 0.34, 1], roofColor: cSlate, doors: ['e', 's'], windows: ['n', 'w'] });
  addTownhouse(blocks, 31, 41, -35, -25, { h, y0: 3.2, wallTex: 'brick', wallColor: [0.66, 0.44, 0.34, 1], roofColor: cSlate, doors: ['w', 's'], windows: ['n', 'e'] });
  addTownhouse(blocks, -41, -31, 25, 35, { h, y0: 3.2, wallTex: 'wall', wallColor: cRock, roofColor: [0.62, 0.28, 0.20, 1], doors: ['e', 'n'], windows: ['s', 'w'] });
  addTownhouse(blocks, 31, 41, 25, 35, { h, y0: 3.2, wallTex: 'wall', wallColor: cRock, roofColor: [0.62, 0.28, 0.20, 1], roofTex: 'brick', doors: ['w', 'n'], windows: ['s', 'e'] });

  addTownhouse(blocks, -6, 6, -40, -30, { h, y0: 1.7, wallTex: 'wood', wallColor: cWood, roofColor: cSlate, doors: ['s', 'e'], windows: ['n', 'w'] });
  addTownhouse(blocks, -6, 6, 30, 40, { h, y0: 1.7, wallTex: 'wood', wallColor: cWood, roofColor: cSlate, doors: ['n', 'w'], windows: ['s', 'e'] });

  addCrateCart(blocks, h, -14, -12, 'x', 0);
  addCrateCart(blocks, h, 14, 12, 'x', 0);
  addDrumCluster(blocks, -14, 10);
  addDrumCluster(blocks, 14, -10);
  for (const [tx, tz, ty] of [[-45, -21, 3.2], [-45, 21, 3.2], [45, -21, 3.2], [45, 21, 3.2], [-18, -44, 1.7], [18, 44, 1.7]]) {
    addTerracedPine(blocks, h, tx, tz, ty, false);
  }

  // Switchback Cliff Ramps linking 0m Quarry <-> 1.7m N/S Shelves <-> 3.2m E/W Mountain Bastions + Mine Exits!
  const rampDefs = [
    // Level 0 Gorge -> Level 1 N/S Shelves (y = 1.7)
    { xMin: -18, xMax: -10, zMin: -22.6, zMax: -15.5, yLow: 0, yHigh: 1.7, axis: 'z', dir: -1, tex: 'wood', color: cWood },
    { xMin: 10, xMax: 18, zMin: 15.5, zMax: 22.6, yLow: 0, yHigh: 1.7, axis: 'z', dir: 1, tex: 'wood', color: cWood },
    { xMin: 10, xMax: 18, zMin: -22.6, zMax: -15.5, yLow: 0, yHigh: 1.7, axis: 'z', dir: -1, tex: 'wood', color: cWood },
    { xMin: -18, xMax: -10, zMin: 15.5, zMax: 22.6, yLow: 0, yHigh: 1.7, axis: 'z', dir: 1, tex: 'wood', color: cWood },
    // Level 1 N/S Shelves (y = 1.7) -> Level 2 E/W Ridges (y = 3.2)
    { xMin: -22.6, xMax: -14.5, zMin: -32, zMax: -25, yLow: 1.7, yHigh: 3.2, axis: 'x', dir: -1, tex: 'floor', color: cRock },
    { xMin: 14.5, xMax: 22.6, zMin: 25, zMax: 32, yLow: 1.7, yHigh: 3.2, axis: 'x', dir: 1, tex: 'floor', color: cRock },
    { xMin: -22.6, xMax: -14.5, zMin: 25, zMax: 32, yLow: 1.7, yHigh: 3.2, axis: 'x', dir: -1, tex: 'floor', color: cRock },
    { xMin: 14.5, xMax: 22.6, zMin: -32, zMax: -25, yLow: 1.7, yHigh: 3.2, axis: 'x', dir: 1, tex: 'floor', color: cRock },
    // Mine Shaft Exit Stairwells (y = 0 -> y = 3.2) climbing N & S onto West/East Ridges!
    { xMin: -45.5, xMax: -36.5, zMin: -18.6, zMax: -4.8, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, tex: 'wood', color: cWood },
    { xMin: -45.5, xMax: -36.5, zMin: 4.8, zMax: 18.6, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, tex: 'wood', color: cWood },
    { xMin: 36.5, xMax: 45.5, zMin: -18.6, zMax: -4.8, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, tex: 'wood', color: cWood },
    { xMin: 36.5, xMax: 45.5, zMin: 4.8, zMax: 18.6, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, tex: 'wood', color: cWood },
  ];

  const spawns = [
    { x: -30, y: 3.2, z: -20, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -30, y: 3.2, z: 20, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -41, y: 0, z: 0, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -16, y: 1.7, z: -42, team: 'blue', yaw: Math.PI },
    { x: 30, y: 3.2, z: 20, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 30, y: 3.2, z: -20, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 41, y: 0, z: 0, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 16, y: 1.7, z: 42, team: 'red', yaw: 0 },
    { x: -11, y: 0, z: -4, team: 'any' },
    { x: 11, y: 0, z: 4, team: 'any' },
  ];

  const nodes = [
    // Level 0 Quarry Gorge & Mine Shafts (0..12)
    /* 0 */ { x: 0, y: 0, z: -10 },
    /* 1 */ { x: 0, y: 0, z: 10 },
    /* 2 */ { x: -12, y: 0, z: 0 },
    /* 3 */ { x: 12, y: 0, z: 0 },
    /* 4 */ { x: 0, y: 0, z: 0 }, // inside central forge
    /* 5 */ { x: -30, y: 0, z: 0 }, // W mine tunnel
    /* 6 */ { x: 30, y: 0, z: 0 }, // E mine tunnel
    /* 7 */ { x: -14, y: 0, z: -14 },
    /* 8 */ { x: 14, y: 0, z: -14 },
    /* 9 */ { x: -14, y: 0, z: 14 },
    /* 10 */ { x: 14, y: 0, z: 14 },
    // Level 1 North & South Cliff Terraces (y = 1.7) (11..20)
    /* 11 */ { x: -14, y: 1.7, z: -23.2 },
    /* 12 */ { x: 14, y: 1.7, z: -23.2 },
    /* 13 */ { x: -14, y: 1.7, z: 23.2 },
    /* 14 */ { x: 14, y: 1.7, z: 23.2 },
    /* 15 */ { x: -14, y: 1.7, z: -28.5 },
    /* 16 */ { x: 14, y: 1.7, z: -28.5 },
    /* 17 */ { x: -14, y: 1.7, z: 28.5 },
    /* 18 */ { x: 14, y: 1.7, z: 28.5 },
    /* 19 */ { x: 0, y: 1.7, z: -35 }, // N house
    /* 20 */ { x: 0, y: 1.7, z: 35 }, // S house
    // Level 2 High Ridges & Trestle Bridges (y = 3.2) (21..32)
    /* 21 */ { x: -23.2, y: 3.2, z: -28.5 },
    /* 22 */ { x: 23.2, y: 3.2, z: -28.5 },
    /* 23 */ { x: -23.2, y: 3.2, z: 28.5 },
    /* 24 */ { x: 23.2, y: 3.2, z: 28.5 },
    /* 25 */ { x: -25, y: 3.2, z: -13.5 },
    /* 26 */ { x: 25, y: 3.2, z: -13.5 },
    /* 27 */ { x: -25, y: 3.2, z: 13.5 },
    /* 28 */ { x: 25, y: 3.2, z: 13.5 },
    /* 29 */ { x: 0, y: 3.2, z: -13.5 },
    /* 30 */ { x: 0, y: 3.2, z: 13.5 },
    /* 31 */ { x: -36, y: 3.2, z: -30 }, // NW cottage
    /* 32 */ { x: 36, y: 3.2, z: -30 }, // NE cottage
    /* 33 */ { x: -36, y: 3.2, z: 30 }, // SW cottage
    /* 34 */ { x: 36, y: 3.2, z: 30 }, // SE cottage
    /* 35 */ { x: 0, y: 1.7, z: -27 }, // outside N cliff house S door
    /* 36 */ { x: 0, y: 1.7, z: 27 }, // outside S cliff house N door
    // Mine Shaft Vestibules & Stairwell Exit Nodes (37..46)
    /* 37 */ { x: -41, y: 0, z: 0 }, // W mine vestibule
    /* 38 */ { x: 41, y: 0, z: 0 }, // E mine vestibule
    /* 39 */ { x: -38.0, y: 3.2, z: -19.4 }, // NW mine stair top
    /* 40 */ { x: -38.0, y: 3.2, z: 19.4 }, // SW mine stair top
    /* 41 */ { x: 38.0, y: 3.2, z: -19.4 }, // NE mine stair top
    /* 42 */ { x: 38.0, y: 3.2, z: 19.4 }, // SE mine stair top
    /* 43 */ { x: -30, y: 3.2, z: -20 },
    /* 44 */ { x: -30, y: 3.2, z: 20 },
    /* 45 */ { x: 30, y: 3.2, z: -20 },
    /* 46 */ { x: 30, y: 3.2, z: 20 },
  ];

  const explicitEdges = [
    [7, 11], [8, 12], [9, 13], [10, 14],
    [15, 21], [16, 22], [17, 23], [18, 24],
    [5, 2], [6, 3],
    // Mine shafts <-> Vestibules <-> N & S Upper Ridge Stairwells
    [5, 37], [37, 39], [37, 40],
    [6, 38], [38, 41], [38, 42],
    [39, 43], [43, 25], [40, 44], [44, 27],
    [41, 45], [45, 26], [42, 46], [46, 28],
  ];

  return finalizeMap({
    id: 'vault',
    name: 'CRAGSPIRE QUARRY',
    subtitle: '96m Cliff Village & Mine Tunnels',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: 0, y: 0, z: -18, radius: 1.35, boostVy: 11.4, boostVx: 0, boostVz: 4.5 },
      { x: 0, y: 0, z: 18, radius: 1.35, boostVy: 11.4, boostVx: 0, boostVz: -4.5 },
    ],
    pickups: [
      { id: 'cq_sh1', type: 'shield', x: 0, y: 3.2, z: -13.5, amount: 50, respawn: 14 },
      { id: 'cq_sh2', type: 'shield', x: 0, y: 3.2, z: 13.5, amount: 50, respawn: 14 },
      { id: 'cq_hp1', type: 'health', x: -30, y: 0, z: 0, amount: 50, respawn: 12 },
      { id: 'cq_hp2', type: 'health', x: 30, y: 0, z: 0, amount: 50, respawn: 12 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 26,
    theme: {
      zenith: [0.16, 0.28, 0.44],
      midSky: [0.54, 0.64, 0.74],
      fogColor: [0.76, 0.80, 0.85],
      fogDensity: 0.0044,
      sunDir: [0.52, 0.64, 0.56],
      sunColor: [0.98, 0.94, 0.88],
    },
  });
}

// ============================================================================
// 11. FROSTPINE VILLAGE (rig, 96x96) - Snowy Stepped Chalets, Snowsheds & Creek Gorge
// ============================================================================
function buildFrostpineVillage(h) {
  const { makeBox, makeCyl, addPerimeter, addPineTree, addDrumCluster, finalizeMap } = h;
  const half = 48;
  const blocks = [];
  addPerimeter(blocks, half, 8.2, 'floor', [0.84, 0.88, 0.93, 1], [0.46, 0.50, 0.56, 1], [0.22, 0.26, 0.32, 1], [0.16, 0.82, 0.96, 1]);
  addCitySkyline(blocks, half, {
    h, natural: false, wallColor: [0.44, 0.48, 0.54, 1], roofColor: [0.88, 0.92, 0.96, 1],
    warmColorA: [0.48, 0.32, 0.20, 1], warmColorB: [0.62, 0.66, 0.72, 1], accentColor: [1.0, 0.78, 0.36],
  });

  const cSnow = [0.88, 0.91, 0.96, 1];
  const cRock = [0.44, 0.48, 0.54, 1];
  const cTimber = [0.48, 0.30, 0.18, 1];
  const cRoofSnow = [0.86, 0.90, 0.95, 1];

  // --- LEVEL 0: Sunken Frozen Creek Valley running diagonally / centrally (z = -12..12 & central snow plaza) ---
  blocks.push(makeBox(-46, 46, 0, 0.03, -2.8, 2.8, 'solid', [0.36, 0.72, 0.88, 1], { spec: 0.92, collider: false, castShadow: false }));
  for (const bx of [-28, 0, 28]) {
    blocks.push(makeBox(bx - 2.6, bx + 2.6, 0, 0.28, -4.4, 4.4, 'wood', cTimber));
  }

  // --- LEVEL 1: North & South Mid Village Terraces (y = 1.7m, split at central cellar arch + side exit stairs!) ---
  addTerrainTier(blocks, -48, -4.4, -48, -14, 1.7, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, 14.2, 48, -48, -14, 1.7, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, 4.4, 14.2, -38.5, -14, 1.7, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, 4.4, 14.2, -48, -45.5, 1.7, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, -48, -14.2, 14, 48, 1.7, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, -14.2, -4.4, 14, 38.5, 1.7, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, -14.2, -4.4, 45.5, 48, 1.7, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, 4.4, 48, 14, 48, 1.7, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });

  // Covered Alpine Timber Cellar Tunnels passing underneath North & South Mid Terraces (x: -4.8..4.8, y: 0..2.9)!
  addTunnel(blocks, -4.8, 4.8, -36, -14, { h, axis: 'z', height: 2.9, deckThick: 0.35, wallTex: 'wood', wallColor: cTimber, roofColor: cSnow, glowColor: [1.0, 0.76, 0.38] });
  addTunnel(blocks, -4.8, 4.8, 14, 36, { h, axis: 'z', height: 2.9, deckThick: 0.35, wallTex: 'wood', wallColor: cTimber, roofColor: cSnow, glowColor: [1.0, 0.76, 0.38] });

  // --- LEVEL 2: High Summit Alpine Lodge Ridge & Guard Decks (North-West & South-East, y = 3.2m) ---
  addTerrainTier(blocks, -48, -24, -48, -22, 3.2, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, 24, 48, 22, 48, 3.2, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, -48, -24, 22, 48, 3.2, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });
  addTerrainTier(blocks, 24, 48, -48, -22, 3.2, { h, surfTex: 'floor', surfColor: cSnow, cliffColor: cRock });

  // Cozy Snow-Capped Chalets & Timber Taverns perched across Levels 1 & 2 + Central Creek Bridge Lodge!
  addTownhouse(blocks, -22, -11, -30, -19, { h, y0: 1.7, wallTex: 'wood', wallColor: cTimber, roofColor: cRoofSnow, doors: ['e', 's'], windows: ['n', 'w'] });
  addTownhouse(blocks, 11, 22, -30, -19, { h, y0: 1.7, wallTex: 'wood', wallColor: cTimber, roofColor: cRoofSnow, doors: ['w', 's'], windows: ['n', 'e'] });
  addTownhouse(blocks, -22, -11, 19, 30, { h, y0: 1.7, wallTex: 'wood', wallColor: cTimber, roofColor: cRoofSnow, doors: ['e', 'n'], windows: ['s', 'w'] });
  addTownhouse(blocks, 11, 22, 19, 30, { h, y0: 1.7, wallTex: 'wood', wallColor: cTimber, roofColor: cRoofSnow, doors: ['w', 'n'], windows: ['s', 'e'] });

  // High Summit Chalets on y = 3.2m ridges
  addTownhouse(blocks, -42, -31, -41, -30, { h, y0: 3.2, wallTex: 'brick', wallColor: [0.66, 0.42, 0.32, 1], roofColor: cRoofSnow, doors: ['e', 's'], windows: ['n', 'w'] });
  addTownhouse(blocks, 31, 42, 30, 41, { h, y0: 3.2, wallTex: 'brick', wallColor: [0.66, 0.42, 0.32, 1], roofColor: cRoofSnow, doors: ['w', 'n'], windows: ['s', 'e'] });

  // Creek valley snowsheds, firewood carts, pines & lanterns lining paths
  addCrateCart(blocks, h, -14, -8, 'x', 0);
  addCrateCart(blocks, h, 14, 8, 'x', 0);
  addDrumCluster(blocks, -20, 8);
  addDrumCluster(blocks, 20, -8);
  for (const [tx, tz, ty] of [[-42, -9, 0], [42, 9, 0], [-42, 9, 0], [42, -9, 0], [-14, 10, 0], [14, -10, 0], [-44, -26, 3.2], [44, 26, 3.2]]) {
    addTerracedPine(blocks, h, tx, tz, ty, true);
  }
  addWellOrFountain(blocks, h, -10, -43, 1.7, cRoofSnow);
  addWellOrFountain(blocks, h, 10, 43, 1.7, cRoofSnow);

  // Snowy Wooden Switchback Street Ramps connecting 0m Valley <-> 1.7m Mid Village <-> 3.2m Summit Ridges!
  const rampDefs = [
    { xMin: -28, xMax: -20, zMin: -14.6, zMax: -7, yLow: 0, yHigh: 1.7, axis: 'z', dir: -1, tex: 'wood', color: cTimber },
    { xMin: 20, xMax: 28, zMin: 7, zMax: 14.6, yLow: 0, yHigh: 1.7, axis: 'z', dir: 1, tex: 'wood', color: cTimber },
    { xMin: 20, xMax: 28, zMin: -14.6, zMax: -7, yLow: 0, yHigh: 1.7, axis: 'z', dir: -1, tex: 'wood', color: cTimber },
    { xMin: -28, xMax: -20, zMin: 7, zMax: 14.6, yLow: 0, yHigh: 1.7, axis: 'z', dir: 1, tex: 'wood', color: cTimber },
    // Level 1 -> Level 2 Summit Ridges
    { xMin: -24.6, xMax: -16, zMin: -40, zMax: -34, yLow: 1.7, yHigh: 3.2, axis: 'x', dir: -1, tex: 'wood', color: cTimber },
    { xMin: 16, xMax: 24.6, zMin: 34, zMax: 40, yLow: 1.7, yHigh: 3.2, axis: 'x', dir: 1, tex: 'wood', color: cTimber },
    { xMin: -24.6, xMax: -16, zMin: 34, zMax: 40, yLow: 1.7, yHigh: 3.2, axis: 'x', dir: -1, tex: 'wood', color: cTimber },
    { xMin: 16, xMax: 24.6, zMin: -40, zMax: -34, yLow: 1.7, yHigh: 3.2, axis: 'x', dir: 1, tex: 'wood', color: cTimber },
    // Snowshed Courtyard Exit Stairwells (y = 0 -> y = 1.7m onto Mid Village Terraces!)
    { xMin: 4.4, xMax: 14.4, zMin: -45.5, zMax: -38.5, yLow: 0, yHigh: 1.7, axis: 'x', dir: 1, tex: 'wood', color: cTimber },
    { xMin: -14.4, xMax: -4.4, zMin: 38.5, zMax: 45.5, yLow: 0, yHigh: 1.7, axis: 'x', dir: -1, tex: 'wood', color: cTimber },
  ];

  const spawns = [
    { x: -35, y: 3.2, z: -26, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -35, y: 3.2, z: 26, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -36, y: 0, z: 0, team: 'blue', yaw: Math.PI * 0.5 },
    { x: -16, y: 1.7, z: -42, team: 'blue', yaw: Math.PI },
    { x: 35, y: 3.2, z: 26, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 35, y: 3.2, z: -26, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 36, y: 0, z: 0, team: 'red', yaw: -Math.PI * 0.5 },
    { x: 16, y: 1.7, z: 42, team: 'red', yaw: 0 },
    { x: -14, y: 0, z: -5, team: 'any' },
    { x: 14, y: 0, z: 5, team: 'any' },
  ];

  const nodes = [
    // Level 0 Creek Valley & Cellars (0..13)
    /* 0 */ { x: 0, y: 0, z: -8 },
    /* 1 */ { x: 0, y: 0, z: 8 },
    /* 2 */ { x: -28, y: 0, z: -8 },
    /* 3 */ { x: 28, y: 0, z: 8 },
    /* 4 */ { x: -28, y: 0, z: 8 },
    /* 5 */ { x: 28, y: 0, z: -8 },
    /* 6 */ { x: 0, y: 0, z: -25 }, // N cellar snowshed
    /* 7 */ { x: 0, y: 0, z: 25 }, // S cellar snowshed
    /* 8 */ { x: 0, y: 0, z: -42 },
    /* 9 */ { x: 0, y: 0, z: 42 },
    // Creek plank bridges (y = 0.28) (10..12)
    /* 10 */ { x: 0, y: 0.28, z: 0 },
    /* 11 */ { x: -28, y: 0.28, z: 0 },
    /* 12 */ { x: 28, y: 0.28, z: 0 },
    // Level 0 Ramp Bottoms (13..16)
    /* 13 */ { x: -24, y: 0, z: -6 },
    /* 14 */ { x: 24, y: 0, z: 6 },
    /* 15 */ { x: 24, y: 0, z: -6 },
    /* 16 */ { x: -24, y: 0, z: 6 },
    // Level 1 Mid Village Terraces (y = 1.7) (17..28)
    /* 17 */ { x: -24, y: 1.7, z: -15.2 },
    /* 18 */ { x: 24, y: 1.7, z: 15.2 },
    /* 19 */ { x: 24, y: 1.7, z: -15.2 },
    /* 20 */ { x: -24, y: 1.7, z: 15.2 },
    /* 21 */ { x: -16.5, y: 1.7, z: -24.5 }, // NW chalet
    /* 22 */ { x: 16.5, y: 1.7, z: -24.5 }, // NE chalet
    /* 23 */ { x: -16.5, y: 1.7, z: 24.5 }, // SW chalet
    /* 24 */ { x: 16.5, y: 1.7, z: 24.5 }, // SE chalet
    /* 25 */ { x: -15, y: 1.7, z: -37 },
    /* 26 */ { x: 15, y: 1.7, z: 37 },
    /* 27 */ { x: -15, y: 1.7, z: 37 },
    /* 28 */ { x: 15, y: 1.7, z: -37 },
    // Level 2 High Ridges & Chalets (y = 3.2) (29..36)
    /* 29 */ { x: -25.2, y: 3.2, z: -37 },
    /* 30 */ { x: 25.2, y: 3.2, z: 37 },
    /* 31 */ { x: -25.2, y: 3.2, z: 37 },
    /* 32 */ { x: 25.2, y: 3.2, z: -37 },
    /* 33 */ { x: -36.5, y: 3.2, z: -35.5 }, // NW peak lodge
    /* 34 */ { x: 36.5, y: 3.2, z: 35.5 }, // SE peak lodge
    /* 35 */ { x: -35, y: 3.2, z: -25 },
    /* 36 */ { x: 35, y: 3.2, z: 25 },
    /* 37 */ { x: -16.5, y: 1.7, z: -16.5 }, // NW chalet S door
    /* 38 */ { x: 16.5, y: 1.7, z: -16.5 }, // NE chalet S door
    /* 39 */ { x: -16.5, y: 1.7, z: 16.5 }, // SW chalet N door
    /* 40 */ { x: 16.5, y: 1.7, z: 16.5 }, // SE chalet N door
    /* 41 */ { x: -28, y: 3.2, z: -35.5 }, // NW peak lodge E door
    /* 42 */ { x: 28, y: 3.2, z: 35.5 }, // SE peak lodge W door
    /* 43 */ { x: -8, y: 1.7, z: -24.5 }, // outside NW chalet E door
    /* 44 */ { x: 8, y: 1.7, z: -24.5 }, // outside NE chalet W door
    /* 45 */ { x: -8, y: 1.7, z: 24.5 }, // outside SW chalet E door
    /* 46 */ { x: 8, y: 1.7, z: 24.5 }, // outside SE chalet W door
    /* 47 */ { x: -8, y: 1.7, z: -36 },
    /* 48 */ { x: 8, y: 1.7, z: 36 },
    /* 49 */ { x: -8, y: 1.7, z: 36 },
    /* 50 */ { x: 8, y: 1.7, z: -36 },
    // Snowshed Courtyard Stairwell Exit Tops (51..52)
    /* 51 */ { x: 14.8, y: 1.7, z: -42 },
    /* 52 */ { x: -14.8, y: 1.7, z: 42 },
  ];

  const explicitEdges = [
    [0, 10], [10, 1], [2, 11], [11, 4], [5, 12], [12, 3],
    [13, 17], [14, 18], [15, 19], [16, 20],
    [25, 29], [26, 30], [27, 31], [28, 32],
    // Cellars open into Creek Valley & climb straight up onto NE / SW Mid Terraces!
    [0, 6], [6, 8], [8, 51], [51, 28],
    [1, 7], [7, 9], [9, 52], [52, 27],
  ];

  return finalizeMap({
    id: 'rig',
    name: 'FROSTPINE VILLAGE',
    subtitle: '96m Snowy Chalets & Cliffside Ridge',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: 0, y: 0.28, z: 0, radius: 1.35, boostVy: 12.0, boostVx: 0, boostVz: 0 },
      { x: -10, y: 1.7, z: -38, radius: 1.35, boostVy: 10.5, boostVx: -2.5, boostVz: 0 },
      { x: 10, y: 1.7, z: 38, radius: 1.35, boostVy: 10.5, boostVx: 2.5, boostVz: 0 },
    ],
    pickups: [
      { id: 'fp_hp1', type: 'health', x: 0, y: 0, z: -25, amount: 50, respawn: 12 },
      { id: 'fp_hp2', type: 'health', x: 0, y: 0, z: 25, amount: 50, respawn: 12 },
      { id: 'fp_sh1', type: 'shield', x: -35, y: 3.2, z: -25, amount: 50, respawn: 14 },
      { id: 'fp_sh2', type: 'shield', x: 35, y: 3.2, z: 25, amount: 50, respawn: 14 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 26,
    theme: {
      zenith: [0.22, 0.34, 0.50],
      midSky: [0.58, 0.70, 0.80],
      fogColor: [0.82, 0.87, 0.92],
      fogDensity: 0.0042,
      sunDir: [-0.45, 0.65, -0.60],
      sunColor: [0.95, 0.97, 1.0],
    },
  });
}

export function buildExtraMaps(helpers) {
  return [
    { id: 'kasbah', name: 'Novigrad Harbor', size: '92×92m', desc: 'Hilly harbor port & market', build: () => buildNovigradHarbor(helpers) },
    { id: 'subway', name: 'Oldtown District', size: '92×92m', desc: 'City avenues & tram underpass', build: () => buildOldtownDistrict(helpers) },
    { id: 'airfield', name: 'Oxenfurt Canals', size: '92×92m', desc: 'Canal town & arched bridges', build: () => buildOxenfurtCanals(helpers) },
    { id: 'vault', name: 'Cragspire Quarry', size: '96×96m', desc: 'Cliffside village & mine tunnels', build: () => buildCragspireQuarry(helpers) },
    { id: 'rig', name: 'Frostpine Village', size: '96×96m', desc: 'Snowy chalets & mountain ridge', build: () => buildFrostpineVillage(helpers) },
  ];
}
