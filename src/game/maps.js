import { buildRampGeometry } from '../engine/meshBuilder.js';
import { getRampSurfaceY, isWalkableLineClear, overlapsBlockXZ } from './physics.js';
import { buildExtraMaps } from './mapsExtra.js';
import { buildIronYardMap } from './mapsIronYard.js';

function makeBox(xMin, xMax, yMin, yMax, zMin, zMax, tex, color, opts = {}) {
  const cx = (xMin + xMax) * 0.5;
  const cy = (yMin + yMax) * 0.5;
  const cz = (zMin + zMax) * 0.5;
  const sx = xMax - xMin;
  const sy = yMax - yMin;
  const sz = zMax - zMin;
  const rotY = opts.rotY || 0;
  let minX = xMin, maxX = xMax, minZ = zMin, maxZ = zMax;
  let cosY = 1, sinY = 0;
  const halfX = sx * 0.5;
  const halfZ = sz * 0.5;
  if (Math.abs(rotY) > 1e-4) {
    cosY = Math.cos(rotY);
    sinY = Math.sin(rotY);
    const extX = Math.abs(cosY) * halfX + Math.abs(sinY) * halfZ;
    const extZ = Math.abs(sinY) * halfX + Math.abs(cosY) * halfZ;
    minX = cx - extX;
    maxX = cx + extX;
    minZ = cz - extZ;
    maxZ = cz + extZ;
  }
  return {
    min: [minX, yMin, minZ],
    max: [maxX, yMax, maxZ],
    cx,
    cy,
    cz,
    sx,
    sy,
    sz,
    halfX,
    halfZ,
    rotY,
    cosY,
    sinY,
    tex,
    color,
    shape: opts.shape || 'box',
    texScale: opts.texScale ?? 0.35,
    spec: opts.spec ?? 0.14,
    emissive: opts.emissive ?? [0, 0, 0],
    collider: opts.collider !== false,
    isTerrain: opts.isTerrain === true,
    skyline: opts.skyline === true,
    castShadow: opts.castShadow ?? (opts.collider !== false && yMin <= 0.05 && yMax > 0.35 && yMax < 7.2),
  };
}

function makeRotatedBox(cx, cz, sx, sy, sz, y0, rotY, tex, color, opts = {}) {
  return makeBox(cx - sx * 0.5, cx + sx * 0.5, y0, y0 + sy, cz - sz * 0.5, cz + sz * 0.5, tex, color, {
    ...opts,
    rotY,
  });
}

function addOrientedContainer(blocks, cx, cz, rotY, color, opts = {}) {
  const len = opts.len ?? 7.2;
  const w = opts.w ?? 3.0;
  const h = opts.h ?? 2.85;
  const t = opts.t ?? 0.24;
  const y0 = opts.y0 ?? 0;
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const toWorld = (lx, lz) => [cx + lx * cos + lz * sin, cz - lx * sin + lz * cos];

  // Side walls (open ends along Z so players & bullets pass right through at angle rotY)
  const [lxW, lzW] = toWorld(-(w * 0.5 - t * 0.5), 0);
  const [lxE, lzE] = toWorld(w * 0.5 - t * 0.5, 0);
  blocks.push(makeRotatedBox(lxW, lzW, t, h, len, y0, rotY, 'container', color, { texScale: 0.45 }));
  blocks.push(makeRotatedBox(lxE, lzE, t, h, len, y0, rotY, 'container', color, { texScale: 0.45 }));
  blocks.push(makeRotatedBox(cx, cz, w, t + 0.06, len, y0 + h - t, rotY, 'container', color, { texScale: 0.45, castShadow: false }));

  if (opts.interiorCrate) {
    const [kx, kz] = toWorld(-(w * 0.5 - t - 0.46), 0);
    blocks.push(makeRotatedBox(kx, kz, 0.9, 1.05, 1.1, y0, rotY, 'crate', [0.80, 0.63, 0.40, 1], { castShadow: false }));
  }
}

function makeCyl(cx, cz, radius, yMin, yMax, tex, color, opts = {}) {
  return makeBox(cx - radius, cx + radius, yMin, yMax, cz - radius, cz + radius, tex, color, {
    ...opts,
    shape: 'cyl',
  });
}

function addPerimeter(blocks, half, wh, floorTex, floorColor, cWall, cTrim, cAccent) {
  blocks.push(
    makeBox(-half, half, -0.6, 0, -half, half, floorTex, floorColor, {
      texScale: 0.24,
      spec: 0.08,
      castShadow: false,
    })
  );
  blocks.push(makeBox(-half - 1.5, half + 1.5, 0, wh, -half - 1.5, -half, 'wall', cWall, { texScale: 0.24, castShadow: false }));
  blocks.push(makeBox(-half - 1.5, half + 1.5, 0, wh, half, half + 1.5, 'wall', cWall, { texScale: 0.24, castShadow: false }));
  blocks.push(makeBox(-half - 1.5, -half, 0, wh, -half, half, 'wall', cWall, { texScale: 0.24, castShadow: false }));
  blocks.push(makeBox(half, half + 1.5, 0, wh, -half, half, 'wall', cWall, { texScale: 0.24, castShadow: false }));

  blocks.push(makeBox(-half - 1.6, half + 1.6, wh - 0.6, wh + 0.15, -half - 1.6, -half + 0.1, 'solid', cTrim, { castShadow: false }));
  blocks.push(makeBox(-half - 1.6, half + 1.6, wh - 0.6, wh + 0.15, half - 0.1, half + 1.6, 'solid', cTrim, { castShadow: false }));
  blocks.push(makeBox(-half - 1.6, -half + 0.1, wh - 0.6, wh + 0.15, -half, half, 'solid', cTrim, { castShadow: false }));
  blocks.push(makeBox(half - 0.1, half + 1.6, wh - 0.6, wh + 0.15, -half, half, 'solid', cTrim, { castShadow: false }));

  if (cAccent) {
    blocks.push(makeBox(-half, half, 0.0, 0.35, -half - 0.02, -half + 0.15, 'solid', cAccent, { collider: false, castShadow: false }));
    blocks.push(makeBox(-half, half, 0.0, 0.35, half - 0.15, half + 0.02, 'solid', cAccent, { collider: false, castShadow: false }));
  }
}

/**
 * Enterable real-world building with doorways, waist-high peek windows, roof, AC unit, & interior cover.
 */
function addBuilding(blocks, xMin, xMax, zMin, zMax, opts = {}) {
  const y0 = opts.y0 ?? 0;
  const h = opts.height ?? 3.6;
  const wt = opts.wallThick ?? 0.45;
  const wallTex = opts.wallTex ?? 'brick';
  const wallCol = opts.wallColor ?? [0.76, 0.44, 0.34, 1];
  const trimCol = opts.trimColor ?? [0.22, 0.25, 0.30, 1];
  const roofCol = opts.roofColor ?? [0.26, 0.29, 0.34, 1];
  const doors = new Set(opts.doors ?? ['n', 's']);
  const windows = new Set(opts.windows ?? ['e', 'w']);

  const cx = (xMin + xMax) * 0.5;
  const cz = (zMin + zMax) * 0.5;
  const doorHalf = 1.45; // 2.9m wide doorway
  const doorH = 2.55;
  const winHalf = 1.15;
  const sillH = 1.12;
  const winTop = 2.38;

  const buildNSWall = (zA, zB, side) => {
    if (doors.has(side)) {
      blocks.push(makeBox(xMin, cx - doorHalf, y0, y0 + h, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx + doorHalf, xMax, y0, y0 + h, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx - doorHalf, cx + doorHalf, y0 + doorH, y0 + h, zA, zB, wallTex, wallCol, { castShadow: false }));
    } else if (windows.has(side)) {
      blocks.push(makeBox(xMin, cx - winHalf, y0, y0 + h, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx + winHalf, xMax, y0, y0 + h, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx - winHalf, cx + winHalf, y0, y0 + sillH, zA, zB, wallTex, wallCol));
      blocks.push(makeBox(cx - winHalf, cx + winHalf, y0 + winTop, y0 + h, zA, zB, wallTex, wallCol, { castShadow: false }));
    } else {
      blocks.push(makeBox(xMin, xMax, y0, y0 + h, zA, zB, wallTex, wallCol));
    }
  };

  const buildEWWall = (xA, xB, side) => {
    if (doors.has(side)) {
      blocks.push(makeBox(xA, xB, y0, y0 + h, zMin + wt, cz - doorHalf, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0, y0 + h, cz + doorHalf, zMax - wt, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0 + doorH, y0 + h, cz - doorHalf, cz + doorHalf, wallTex, wallCol, { castShadow: false }));
    } else if (windows.has(side)) {
      blocks.push(makeBox(xA, xB, y0, y0 + h, zMin + wt, cz - winHalf, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0, y0 + h, cz + winHalf, zMax - wt, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0, y0 + sillH, cz - winHalf, cz + winHalf, wallTex, wallCol));
      blocks.push(makeBox(xA, xB, y0 + winTop, y0 + h, cz - winHalf, cz + winHalf, wallTex, wallCol, { castShadow: false }));
    } else {
      blocks.push(makeBox(xA, xB, y0, y0 + h, zMin + wt, zMax - wt, wallTex, wallCol));
    }
  };

  buildNSWall(zMin, zMin + wt, 'n');
  buildNSWall(zMax - wt, zMax, 's');
  buildEWWall(xMin, xMin + wt, 'w');
  buildEWWall(xMax - wt, xMax, 'e');

  // Roof + eaves overhang trim + rooftop HVAC unit
  if (opts.hasRoof !== false) {
    blocks.push(makeBox(xMin - 0.25, xMax + 0.25, y0 + h, y0 + h + 0.3, zMin - 0.25, zMax + 0.25, 'metal', roofCol, { castShadow: false }));
    blocks.push(makeBox(xMin - 0.28, xMax + 0.28, y0 + h - 0.1, y0 + h + 0.12, zMin - 0.28, zMax + 0.28, 'solid', trimCol, { collider: false, castShadow: false }));
    if (xMax - xMin >= 6 && zMax - zMin >= 6) {
      blocks.push(makeBox(cx - 0.9, cx + 0.9, y0 + h + 0.3, y0 + h + 0.95, cz - 0.7, cz + 0.7, 'metal', [0.48, 0.52, 0.58, 1], { castShadow: false }));
    }
  }

  // Interior cover crates tucked off-center so doorways stay open
  if (opts.interiorCrate) {
    const ix = xMin + wt + 1.1;
    const iz = zMin + wt + 1.1;
    blocks.push(makeBox(ix, ix + 1.25, y0, y0 + 1.25, iz, iz + 1.25, 'crate', [0.76, 0.60, 0.38, 1], { castShadow: false }));
  }
}

/**
 * Walk-through open-ended shipping container (tunnel hiding/ambush spot).
 */
function addWalkthroughContainer(blocks, cx, cz, axis, color) {
  const len = 7.0;
  const w = 2.8;
  const h = 2.85;
  const t = 0.24;
  if (axis === 'z') {
    const x0 = cx - w * 0.5, x1 = cx + w * 0.5;
    const z0 = cz - len * 0.5, z1 = cz + len * 0.5;
    blocks.push(makeBox(x0, x0 + t, 0, h, z0, z1, 'container', color, { texScale: 0.45 }));
    blocks.push(makeBox(x1 - t, x1, 0, h, z0, z1, 'container', color, { texScale: 0.45 }));
    blocks.push(makeBox(x0, x1, h - t, h + 0.08, z0, z1, 'container', color, { texScale: 0.45, castShadow: false }));
    // Small crate tucked inside corner
    blocks.push(makeBox(x0 + t, x0 + t + 0.9, 0, 1.05, cz - 0.55, cz + 0.55, 'crate', [0.78, 0.62, 0.40, 1], { castShadow: false }));
  } else {
    const x0 = cx - len * 0.5, x1 = cx + len * 0.5;
    const z0 = cz - w * 0.5, z1 = cz + w * 0.5;
    blocks.push(makeBox(x0, x1, 0, h, z0, z0 + t, 'container', color, { texScale: 0.45 }));
    blocks.push(makeBox(x0, x1, 0, h, z1 - t, z1, 'container', color, { texScale: 0.45 }));
    blocks.push(makeBox(x0, x1, h - t, h + 0.08, z0, z1, 'container', color, { texScale: 0.45, castShadow: false }));
    blocks.push(makeBox(cx - 0.55, cx + 0.55, 0, 1.05, z0 + t, z0 + t + 0.9, 'crate', [0.78, 0.62, 0.40, 1], { castShadow: false }));
  }
}

/**
 * Realistic parked cargo truck with wheels, cab, glass windshield, and trailer box.
 */
function addTruck(blocks, cx, cz, axis, cargoColor, cabColor = [0.22, 0.25, 0.30, 1]) {
  const wheelCol = [0.10, 0.11, 0.13, 1];
  const glassCol = [0.65, 0.85, 0.95, 1];
  if (axis === 'z') {
    // Cargo trailer (-Z side) + Cab (+Z side)
    blocks.push(makeBox(cx - 1.25, cx + 1.25, 0.55, 3.0, cz - 3.6, cz + 1.2, 'container', cargoColor, { spec: 0.25 }));
    blocks.push(makeBox(cx - 1.15, cx + 1.15, 0.45, 2.35, cz + 1.3, cz + 3.4, 'solid', cabColor, { spec: 0.35 }));
    blocks.push(makeBox(cx - 1.0, cx + 1.0, 1.35, 2.15, cz + 3.32, cz + 3.44, 'glass', glassCol, { spec: 0.85, collider: false, castShadow: false }));
    for (const wx of [cx - 1.22, cx + 1.22]) {
      for (const wz of [cz - 2.6, cz + 0.2, cz + 2.5]) {
        blocks.push(makeCyl(wx, wz, 0.46, 0, 0.72, 'solid', wheelCol, { collider: false, castShadow: false }));
      }
    }
  } else {
    blocks.push(makeBox(cx - 3.6, cx + 1.2, 0.55, 3.0, cz - 1.25, cz + 1.25, 'container', cargoColor, { spec: 0.25 }));
    blocks.push(makeBox(cx + 1.3, cx + 3.4, 0.45, 2.35, cz - 1.15, cz + 1.15, 'solid', cabColor, { spec: 0.35 }));
    blocks.push(makeBox(cx + 3.32, cx + 3.44, 1.35, 2.15, cz - 1.0, cz + 1.0, 'glass', glassCol, { spec: 0.85, collider: false, castShadow: false }));
    for (const wz of [cz - 1.22, cz + 1.22]) {
      for (const wx of [cx - 2.6, cx + 0.2, cx + 2.5]) {
        blocks.push(makeCyl(wx, wz, 0.46, 0, 0.72, 'solid', wheelCol, { collider: false, castShadow: false }));
      }
    }
  }
}

/**
 * Compact parked sedan car for street crouch cover.
 */
function addSedan(blocks, cx, cz, axis, bodyColor, y0 = 0) {
  const wheelCol = [0.1, 0.11, 0.13, 1];
  const sh = y0 <= 0.05;
  if (axis === 'z') {
    blocks.push(makeBox(cx - 0.95, cx + 0.95, y0 + 0.3, y0 + 1.02, cz - 2.1, cz + 2.1, 'solid', bodyColor, { spec: 0.5, castShadow: sh }));
    blocks.push(makeBox(cx - 0.85, cx + 0.85, y0 + 1.02, y0 + 1.56, cz - 1.1, cz + 0.9, 'glass', [0.65, 0.85, 0.95, 1], { spec: 0.85, castShadow: false }));
    for (const wx of [cx - 0.9, cx + 0.9]) {
      for (const wz of [cz - 1.3, cz + 1.3]) {
        blocks.push(makeCyl(wx, wz, 0.34, y0, y0 + 0.56, 'solid', wheelCol, { collider: false, castShadow: false }));
      }
    }
  } else {
    blocks.push(makeBox(cx - 2.1, cx + 2.1, y0 + 0.3, y0 + 1.02, cz - 0.95, cz + 0.95, 'solid', bodyColor, { spec: 0.5, castShadow: sh }));
    blocks.push(makeBox(cx - 1.1, cx + 0.9, y0 + 1.02, y0 + 1.56, cz - 0.85, cz + 0.85, 'glass', [0.65, 0.85, 0.95, 1], { spec: 0.85, castShadow: false }));
    for (const wz of [cz - 0.9, cz + 0.9]) {
      for (const wx of [cx - 1.3, cx + 1.3]) {
        blocks.push(makeCyl(wx, wz, 0.34, y0, y0 + 0.56, 'solid', wheelCol, { collider: false, castShadow: false }));
      }
    }
  }
}

function addDrumCluster(blocks, cx, cz, color1 = [0.85, 0.24, 0.18, 1], color2 = [0.18, 0.48, 0.78, 1]) {
  blocks.push(makeCyl(cx - 0.46, cz - 0.35, 0.42, 0, 1.2, 'metal', color1, { spec: 0.35 }));
  blocks.push(makeCyl(cx + 0.46, cz + 0.3, 0.42, 0, 1.2, 'metal', color2, { spec: 0.35 }));
  blocks.push(makeCyl(cx - 0.1, cz + 0.55, 0.42, 0, 1.2, 'metal', color1, { spec: 0.35 }));
}

function addSandbags(blocks, cx, cz, axis, len = 4.2) {
  const col = [0.76, 0.69, 0.54, 1];
  if (axis === 'x') {
    blocks.push(makeBox(cx - len * 0.5, cx + len * 0.5, 0, 1.15, cz - 0.45, cz + 0.45, 'sandstone', col, { texScale: 0.9 }));
  } else {
    blocks.push(makeBox(cx - 0.45, cx + 0.45, 0, 1.15, cz - len * 0.5, cz + len * 0.5, 'sandstone', col, { texScale: 0.9 }));
  }
}

function addJerseyBarrier(blocks, cx, cz, axis, len = 4.5) {
  const col = [0.64, 0.67, 0.70, 1];
  if (axis === 'x') {
    blocks.push(makeBox(cx - len * 0.5, cx + len * 0.5, 0, 1.1, cz - 0.4, cz + 0.4, 'wall', col));
    blocks.push(makeBox(cx - len * 0.48, cx + len * 0.48, 0.85, 1.12, cz - 0.42, cz + 0.42, 'hazard', [1, 1, 1, 1], { collider: false, castShadow: false }));
  } else {
    blocks.push(makeBox(cx - 0.4, cx + 0.4, 0, 1.1, cz - len * 0.5, cz + len * 0.5, 'wall', col));
    blocks.push(makeBox(cx - 0.42, cx + 0.42, 0.85, 1.12, cz - len * 0.48, cz + len * 0.48, 'hazard', [1, 1, 1, 1], { collider: false, castShadow: false }));
  }
}

function addPineTree(blocks, cx, cz, snowCap = true) {
  blocks.push(makeCyl(cx, cz, 0.38, 0, 2.2, 'wood', [0.38, 0.24, 0.14, 1]));
  blocks.push(makeBox(cx - 1.9, cx + 1.9, 2.0, 3.6, cz - 1.9, cz + 1.9, 'foliage', [0.16, 0.36, 0.20, 1], { collider: false }));
  blocks.push(makeBox(cx - 1.35, cx + 1.35, 3.5, 5.0, cz - 1.35, cz + 1.35, 'foliage', [0.18, 0.42, 0.22, 1], { collider: false, castShadow: false }));
  if (snowCap) {
    blocks.push(makeBox(cx - 0.8, cx + 0.8, 4.9, 5.7, cz - 0.8, cz + 0.8, 'solid', [0.90, 0.94, 0.98, 1], { collider: false, castShadow: false }));
  }
}

function addPalmTree(blocks, cx, cz) {
  blocks.push(makeCyl(cx, cz, 0.34, 0, 4.6, 'wood', [0.48, 0.33, 0.20, 1]));
  blocks.push(makeBox(cx - 2.4, cx + 2.4, 4.4, 5.0, cz - 0.7, cz + 0.7, 'foliage', [0.22, 0.52, 0.24, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(cx - 0.7, cx + 0.7, 4.4, 5.0, cz - 2.4, cz + 2.4, 'foliage', [0.22, 0.52, 0.24, 1], { collider: false, castShadow: false }));
}

function addMarketStall(blocks, cx, cz, axis, canopyColor) {
  const postCol = [0.46, 0.30, 0.16, 1];
  const woodCol = [0.70, 0.52, 0.32, 1];
  if (axis === 'x') {
    blocks.push(makeBox(cx - 2.1, cx + 2.1, 0, 1.05, cz - 1.0, cz + 1.0, 'crate', woodCol));
    blocks.push(makeBox(cx - 2.0, cx - 1.8, 0, 2.7, cz - 1.0, cz - 0.8, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx + 1.8, cx + 2.0, 0, 2.7, cz - 1.0, cz - 0.8, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx - 2.0, cx - 1.8, 0, 2.7, cz + 0.8, cz + 1.0, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx + 1.8, cx + 2.0, 0, 2.7, cz + 0.8, cz + 1.0, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx - 2.35, cx + 2.35, 2.65, 2.9, cz - 1.3, cz + 1.3, 'solid', canopyColor, { collider: false }));
  } else {
    blocks.push(makeBox(cx - 1.0, cx + 1.0, 0, 1.05, cz - 2.1, cz + 2.1, 'crate', woodCol));
    blocks.push(makeBox(cx - 1.0, cx - 0.8, 0, 2.7, cz - 2.0, cz - 1.8, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx + 0.8, cx + 1.0, 0, 2.7, cz - 2.0, cz - 1.8, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx - 1.0, cx - 0.8, 0, 2.7, cz + 1.8, cz + 2.0, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx + 0.8, cx + 1.0, 0, 2.7, cz + 1.8, cz + 2.0, 'wood', postCol, { collider: false, castShadow: false }));
    blocks.push(makeBox(cx - 1.3, cx + 1.3, 2.65, 2.9, cz - 2.35, cz + 2.35, 'solid', canopyColor, { collider: false }));
  }
}

function addLampPost(blocks, cx, cz, glowColor = [1.0, 0.88, 0.62]) {
  blocks.push(makeCyl(cx, cz, 0.14, 0, 5.4, 'metal', [0.18, 0.20, 0.24, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(cx - 0.35, cx + 0.35, 5.25, 5.5, cz - 0.35, cz + 0.35, 'solid', [...glowColor, 1], { emissive: glowColor, collider: false, castShadow: false }));
}

function hasFloorSupport(x, z, y, colliders, ramps) {
  if (Math.abs(y) < 0.08) return true;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (Math.abs(b.max[1] - y) < 0.25 && overlapsBlockXZ(x, z, 0.05, b)) {
      return true;
    }
  }
  for (let i = 0; i < ramps.length; i++) {
    const sy = getRampSurfaceY(ramps[i], x, z, 0.25);
    if (sy !== null && Math.abs(sy - y) < 0.45) return true;
  }
  return false;
}

function buildWaypointGraph(nodes, explicitEdges, colliders, ramps, maxDist = 20) {
  const mapStub = { blocks: colliders, ramps };
  const waypoints = nodes.map((n) => ({ ...n, links: [] }));

  const addLink = (i, j) => {
    if (i === j || !waypoints[i] || !waypoints[j]) return;
    if (!waypoints[i].links.includes(j)) waypoints[i].links.push(j);
    if (!waypoints[j].links.includes(i)) waypoints[j].links.push(i);
  };

  for (const [i, j] of explicitEdges) {
    addLink(i, j);
  }

  for (let i = 0; i < waypoints.length; i++) {
    for (let j = i + 1; j < waypoints.length; j++) {
      const a = waypoints[i];
      const b = waypoints[j];
      if (Math.abs(a.y - b.y) > 0.35) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d > maxDist || d < 0.5) continue;

      if (!isWalkableLineClear(a.x, a.z, a.y, b.x, b.z, b.y, mapStub, 0.44)) continue;

      if (a.y > 0.3) {
        let supported = true;
        const steps = Math.max(3, Math.ceil(d / 2.0));
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          if (!hasFloorSupport(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, a.y, colliders, ramps)) {
            supported = false;
            break;
          }
        }
        if (!supported) continue;
      }

      addLink(i, j);
    }
  }

  return waypoints;
}

function finalizeMap(spec) {
  const ramps = spec.rampDefs.map((r) => ({
    ...r,
    triangles: buildRampGeometry(r).triangles,
  }));
  const colliders = spec.blocks.filter((b) => b.collider !== false);
  const waypoints = buildWaypointGraph(spec.nodes, spec.explicitEdges || [], colliders, ramps, spec.maxLinkDist || 22);

  return {
    id: spec.id,
    name: spec.name,
    sizeLabel: `${spec.halfSize * 2}×${spec.halfSize * 2}m`,
    subtitle: spec.subtitle,
    halfSize: spec.halfSize,
    theme: spec.theme,
    blocks: colliders,
    renderBlocks: spec.blocks,
    ramps,
    jumpPads: spec.jumpPads,
    pickups: spec.pickups,
    spawns: spec.spawns.map((s) => ({
      ...s,
      yaw: s.yaw !== undefined ? s.yaw : Math.atan2(-s.x, s.z),
    })),
    waypoints,
  };
}

// ============================================================================
// 1. BASTION YARD (64x64) - Military Logistics Port & Warehouse
// ============================================================================
function buildBastionYard() {
  const half = 32;
  const blocks = [];
  addPerimeter(blocks, half, 7.6, 'floor', [0.74, 0.78, 0.82, 1], [0.82, 0.85, 0.89, 1], [0.2, 0.24, 0.3, 1], [0.95, 0.45, 0.14, 1]);

  const cTeal = [0.14, 0.56, 0.62, 1];
  const cOrange = [0.88, 0.40, 0.16, 1];
  const cNavy = [0.22, 0.34, 0.52, 1];
  const cMustard = [0.84, 0.66, 0.20, 1];
  const cCrate = [0.80, 0.64, 0.42, 1];
  const cSteel = [0.52, 0.58, 0.65, 1];
  const cPillar = [0.38, 0.44, 0.50, 1];
  const cTrim = [0.20, 0.24, 0.30, 1];

  // Elevated West & East Sniper Catwalks (y = 3.2)
  blocks.push(makeBox(-26.5, -20.5, 2.75, 3.2, -16, 16, 'metal', cSteel, { texScale: 0.45, spec: 0.28, castShadow: false }));
  blocks.push(makeBox(20.5, 26.5, 2.75, 3.2, -16, 16, 'metal', cSteel, { texScale: 0.45, spec: 0.28, castShadow: false }));
  for (const pz of [-15, -5, 5, 15]) {
    blocks.push(makeBox(-26.3, -25.3, 0, 2.75, pz - 0.5, pz + 0.5, 'wall', cPillar));
    blocks.push(makeBox(-21.7, -20.7, 0, 2.75, pz - 0.5, pz + 0.5, 'wall', cPillar));
    blocks.push(makeBox(25.3, 26.3, 0, 2.75, pz - 0.5, pz + 0.5, 'wall', cPillar));
    blocks.push(makeBox(20.7, 21.7, 0, 2.75, pz - 0.5, pz + 0.5, 'wall', cPillar));
  }
  blocks.push(makeBox(-20.9, -20.5, 3.2, 4.15, -13.5, -4.5, 'metal', cTrim, { castShadow: false }));
  blocks.push(makeBox(-20.9, -20.5, 3.2, 4.15, 4.5, 13.5, 'metal', cTrim, { castShadow: false }));
  blocks.push(makeBox(20.5, 20.9, 3.2, 4.15, -13.5, -4.5, 'metal', cTrim, { castShadow: false }));
  blocks.push(makeBox(20.5, 20.9, 3.2, 4.15, 4.5, 13.5, 'metal', cTrim, { castShadow: false }));

  // Central Enterable Logistics Warehouse (doors N/S, windows E/W, interior cover!)
  addBuilding(blocks, -4.6, 4.6, -4.6, 4.6, {
    height: 3.4,
    wallTex: 'brick',
    wallColor: [0.64, 0.67, 0.72, 1],
    roofColor: [0.28, 0.33, 0.40, 1],
    doors: ['n', 's'],
    windows: ['e', 'w'],
    interiorCrate: true,
  });

  // 2 Open Walk-through Shipping Containers (great hiding & ambush tunnels!)
  addWalkthroughContainer(blocks, -14.5, 0, 'z', cOrange);
  addWalkthroughContainer(blocks, 14.5, 0, 'z', cTeal);

  // Outer Solid Containers + Stacked Step Crates
  blocks.push(makeBox(-13.5, -7.0, 0, 2.8, -23.0, -20.2, 'container', cTeal, { texScale: 0.42 }));
  blocks.push(makeBox(-15.1, -13.5, 0, 1.35, -22.2, -20.6, 'crate', cCrate, { texScale: 0.7 }));
  blocks.push(makeBox(7.0, 13.5, 0, 2.8, 20.2, 23.0, 'container', cOrange, { texScale: 0.42 }));
  blocks.push(makeBox(13.5, 15.1, 0, 1.35, 20.6, 22.2, 'crate', cCrate, { texScale: 0.7 }));
  blocks.push(makeBox(7.0, 13.5, 0, 2.8, -23.0, -20.2, 'container', cNavy, { texScale: 0.42 }));
  blocks.push(makeBox(-13.5, -7.0, 0, 2.8, 20.2, 23.0, 'container', cMustard, { texScale: 0.42 }));

  // Parked Cargo Truck (South lane) & Security Gate Booth (North lane)
  addTruck(blocks, -1.5, 26.2, 'x', cNavy);
  addBuilding(blocks, -2.5, 2.5, -28.8, -24.8, {
    height: 2.9,
    wallTex: 'wall',
    wallColor: [0.78, 0.80, 0.84, 1],
    doors: ['e', 'w'],
    windows: ['s'],
  });

  // Inner Tactical Pillars, Drum Clusters, Hazard Curbs & Floodlights
  for (const [px, pz] of [[-10.2, -9.2], [10.2, 9.2], [-10.2, 9.2], [10.2, -9.2]]) {
    blocks.push(makeBox(px - 1.2, px + 1.2, 0, 3.8, pz - 1.2, pz + 1.2, 'wall', cPillar));
  }
  addDrumCluster(blocks, -5.2, -15.8);
  addDrumCluster(blocks, 5.2, 15.8);
  addJerseyBarrier(blocks, 5.5, -16.0, 'x', 3.4);
  addJerseyBarrier(blocks, -5.5, 16.0, 'x', 3.4);
  addLampPost(blocks, -18.5, -17.0);
  addLampPost(blocks, 18.5, 17.0);
  addLampPost(blocks, -18.5, 17.0);
  addLampPost(blocks, 18.5, -17.0);

  // Corner crate bunkers
  blocks.push(makeBox(-28.0, -25.2, 0, 1.7, -28.0, -25.2, 'crate', cCrate));
  blocks.push(makeBox(25.2, 28.0, 0, 1.7, 25.2, 28.0, 'crate', cCrate));
  blocks.push(makeBox(25.2, 28.0, 0, 1.7, -28.0, -25.2, 'crate', cCrate));
  blocks.push(makeBox(-28.0, -25.2, 0, 1.7, 25.2, 28.0, 'crate', cCrate));

  const rampDefs = [
    { xMin: -26.0, xMax: -21.0, zMin: -23.5, zMax: -16.0, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, color: cSteel },
    { xMin: -26.0, xMax: -21.0, zMin: 16.0, zMax: 23.5, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, color: cSteel },
    { xMin: 21.0, xMax: 26.0, zMin: -23.5, zMax: -16.0, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, color: cSteel },
    { xMin: 21.0, xMax: 26.0, zMin: 16.0, zMax: 23.5, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, color: cSteel },
  ];

  const spawns = [
    { x: -18.5, y: 0, z: -26.0, yaw: 1.57, team: 'blue' },
    { x: -18.5, y: 0, z: 26.0, yaw: 1.57, team: 'blue' },
    { x: -29.0, y: 0, z: 0.0, yaw: 1.57, team: 'blue' },
    { x: -10.5, y: 0, z: -26.5, yaw: 1.57, team: 'blue' },
    { x: 18.5, y: 0, z: 26.0, yaw: -1.57, team: 'red' },
    { x: 18.5, y: 0, z: -26.0, yaw: -1.57, team: 'red' },
    { x: 29.0, y: 0, z: 0.0, yaw: -1.57, team: 'red' },
    { x: 10.5, y: 0, z: 26.5, yaw: -1.57, team: 'red' },
    { x: 0, y: 0, z: -13.5, yaw: 3.14, team: 'any' },
    { x: 0, y: 0, z: 13.5, yaw: 0.0, team: 'any' },
  ];

  const nodes = [
    /* 0 */ { x: 0, y: 0, z: 0 }, // Inside central warehouse
    /* 1 */ { x: 0, y: 0, z: -7.5 },
    /* 2 */ { x: 0, y: 0, z: 7.5 },
    /* 3 */ { x: -7.2, y: 0, z: -13.0 },
    /* 4 */ { x: 7.2, y: 0, z: -13.0 },
    /* 5 */ { x: -7.2, y: 0, z: 13.0 },
    /* 6 */ { x: 7.2, y: 0, z: 13.0 },
    /* 7 */ { x: -18.5, y: 0, z: -13.5 },
    /* 8 */ { x: 18.5, y: 0, z: -13.5 },
    /* 9 */ { x: -18.5, y: 0, z: 13.5 },
    /* 10 */ { x: 18.5, y: 0, z: 13.5 },
    /* 11 */ { x: -23.5, y: 0, z: -26.0 },
    /* 12 */ { x: 23.5, y: 0, z: -26.0 },
    /* 13 */ { x: -23.5, y: 0, z: 26.0 },
    /* 14 */ { x: 23.5, y: 0, z: 26.0 },
    /* 15 */ { x: 0, y: 0, z: -13.0 },
    /* 16 */ { x: 0, y: 0, z: 13.0 },
    /* 17 */ { x: -18.5, y: 0, z: -6.5 },
    /* 18 */ { x: 18.5, y: 0, z: -6.5 },
    /* 19 */ { x: -18.5, y: 0, z: 6.5 },
    /* 20 */ { x: 18.5, y: 0, z: 6.5 },
    /* 21 */ { x: -23.5, y: 3.2, z: -14.0 },
    /* 22 */ { x: -23.5, y: 3.2, z: 14.0 },
    /* 23 */ { x: 23.5, y: 3.2, z: -14.0 },
    /* 24 */ { x: 23.5, y: 3.2, z: 14.0 },
    /* 25 */ { x: -23.5, y: 3.2, z: 0 },
    /* 26 */ { x: 23.5, y: 3.2, z: 0 },
    /* 27 */ { x: -7.2, y: 0, z: -5.0 },
    /* 28 */ { x: 7.2, y: 0, z: -5.0 },
    /* 29 */ { x: -7.2, y: 0, z: 5.0 },
    /* 30 */ { x: 7.2, y: 0, z: 5.0 },
    /* 31 */ { x: -18.5, y: 0, z: -26.0 },
    /* 32 */ { x: 18.5, y: 0, z: -26.0 },
    /* 33 */ { x: -18.5, y: 0, z: 26.0 },
    /* 34 */ { x: 18.5, y: 0, z: 26.0 },
    /* 35 */ { x: 0, y: 0, z: -21.0 },
    /* 36 */ { x: 0, y: 0, z: 21.0 },
    /* 37 */ { x: -10.5, y: 0, z: -26.5 },
    /* 38 */ { x: 10.5, y: 0, z: -26.5 },
    /* 39 */ { x: -10.5, y: 0, z: 26.5 },
    /* 40 */ { x: 10.5, y: 0, z: 26.5 },
  ];

  const explicitEdges = [
    [11, 21], [13, 22], [12, 23], [14, 24],
  ];

  return finalizeMap({
    id: 'bastion',
    name: 'BASTION YARD',
    subtitle: 'Logistics Port & Warehouse',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: -18.0, y: 0, z: 0, radius: 1.35, boostVy: 11.4, boostVx: -3.8, boostVz: 0 },
      { x: 18.0, y: 0, z: 0, radius: 1.35, boostVy: 11.4, boostVx: 3.8, boostVz: 0 },
    ],
    pickups: [
      { id: 'hp_n', type: 'health', x: 0, y: 0, z: -20.5, amount: 45, respawn: 12 },
      { id: 'hp_s', type: 'health', x: 0, y: 0, z: 20.5, amount: 45, respawn: 12 },
      { id: 'sh_w', type: 'shield', x: -23.5, y: 3.2, z: 0, amount: 40, respawn: 14 },
      { id: 'sh_e', type: 'shield', x: 23.5, y: 3.2, z: 0, amount: 40, respawn: 14 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 16,
    theme: {
      zenith: [0.16, 0.43, 0.76],
      midSky: [0.46, 0.72, 0.92],
      fogColor: [0.76, 0.87, 0.95],
      fogDensity: 0.007,
      sunDir: [0.46, 0.74, 0.49],
      sunColor: [1.0, 0.96, 0.88],
    },
  });
}

// ============================================================================
// 2. SKYLINE FOUNDRY (96x96) - Smelting Plant, Boiler Rooms & Control Houses
// ============================================================================
function buildSkylineFoundry() {
  const half = 48;
  const blocks = [];
  addPerimeter(blocks, half, 9.2, 'floor', [0.56, 0.59, 0.63, 1], [0.34, 0.37, 0.42, 1], [0.15, 0.17, 0.21, 1], [0.96, 0.42, 0.12, 1]);

  const cForge = [0.85, 0.34, 0.12, 1];
  const cSteel = [0.42, 0.47, 0.54, 1];
  const cDarkSteel = [0.22, 0.25, 0.30, 1];
  const cCrate = [0.74, 0.58, 0.38, 1];

  // Central Upper Forge Catwalk (y = 3.2) over glowing molten slag trough
  blocks.push(makeBox(-12, 12, 2.7, 3.2, -10, 10, 'metal', cSteel, { castShadow: false }));
  for (const [px, pz] of [[-11, -9], [11, -9], [-11, 9], [11, 9], [-11, 0], [11, 0]]) {
    blocks.push(makeBox(px - 0.8, px + 0.8, 0, 2.7, pz - 0.8, pz + 0.8, 'wall', cDarkSteel));
  }
  // Molten furnace vat underneath center gantry (visually hot orange + hazard curb!)
  blocks.push(makeBox(-4.2, 4.2, 0, 0.18, -3.5, 3.5, 'solid', [1.0, 0.42, 0.08, 1], { emissive: [0.95, 0.32, 0.04], collider: false, castShadow: false }));
  blocks.push(makeBox(-4.6, 4.6, 0, 0.65, -3.9, -3.5, 'hazard', [1, 1, 1, 1], { castShadow: false }));
  blocks.push(makeBox(-4.6, 4.6, 0, 0.65, 3.5, 3.9, 'hazard', [1, 1, 1, 1], { castShadow: false }));
  blocks.push(makeBox(-4.0, -1.5, 3.2, 4.2, -1.0, 1.0, 'crate', cCrate, { castShadow: false }));
  blocks.push(makeBox(1.5, 4.0, 3.2, 4.2, -1.0, 1.0, 'crate', cCrate, { castShadow: false }));

  // East & West Elevated Gantry Wings (y = 3.2)
  blocks.push(makeBox(-38, -28, 2.7, 3.2, -26, 26, 'metal', cSteel, { castShadow: false }));
  blocks.push(makeBox(28, 38, 2.7, 3.2, -26, 26, 'metal', cSteel, { castShadow: false }));
  for (const pz of [-24, -12, 0, 12, 24]) {
    blocks.push(makeBox(-37.5, -36.2, 0, 2.7, pz - 0.7, pz + 0.7, 'wall', cDarkSteel));
    blocks.push(makeBox(-29.8, -28.5, 0, 2.7, pz - 0.7, pz + 0.7, 'wall', cDarkSteel));
    blocks.push(makeBox(36.2, 37.5, 0, 2.7, pz - 0.7, pz + 0.7, 'wall', cDarkSteel));
    blocks.push(makeBox(28.5, 29.8, 0, 2.7, pz - 0.7, pz + 0.7, 'wall', cDarkSteel));
  }

  // Enterable Brick Control Rooms & Boiler Sheds (great indoor hiding spots!)
  addBuilding(blocks, -24.5, -16.5, -15.5, -7.5, {
    wallTex: 'brick',
    wallColor: [0.62, 0.36, 0.28, 1],
    doors: ['n', 's'],
    windows: ['e', 'w'],
    interiorCrate: true,
  });
  addBuilding(blocks, 16.5, 24.5, 7.5, 15.5, {
    wallTex: 'brick',
    wallColor: [0.62, 0.36, 0.28, 1],
    doors: ['n', 's'],
    windows: ['e', 'w'],
    interiorCrate: true,
  });
  addBuilding(blocks, 16.5, 24.5, -15.5, -7.5, {
    wallTex: 'wall',
    wallColor: [0.46, 0.50, 0.56, 1],
    doors: ['e', 'w'],
    windows: ['n', 's'],
    interiorCrate: true,
  });
  addBuilding(blocks, -24.5, -16.5, 7.5, 15.5, {
    wallTex: 'wall',
    wallColor: [0.46, 0.50, 0.56, 1],
    doors: ['e', 'w'],
    windows: ['n', 's'],
    interiorCrate: true,
  });

  // Cylindrical Blast Furnace Cooling Silos (shape: 'cyl'!)
  for (const [sx, sz] of [[-20, -24], [20, -24], [-20, 24], [20, 24]]) {
    blocks.push(makeCyl(sx, sz, 2.3, 0, 6.8, 'metal', cDarkSteel, { spec: 0.4 }));
    blocks.push(makeCyl(sx, sz, 2.42, 2.4, 2.9, 'solid', cForge, { collider: false, castShadow: false }));
  }

  // Loading Bay Cargo Trucks, Open Containers, Drum Clusters & Barriers
  addTruck(blocks, -18, -36, 'x', cForge);
  addTruck(blocks, 18, 36, 'x', [0.16, 0.52, 0.58, 1]);
  addWalkthroughContainer(blocks, 16, -36, 'x', [0.84, 0.64, 0.18, 1]);
  addWalkthroughContainer(blocks, -16, 36, 'x', cForge);
  addDrumCluster(blocks, -10, -26);
  addDrumCluster(blocks, 10, 26);
  addDrumCluster(blocks, -42, -12);
  addDrumCluster(blocks, 42, 12);
  addJerseyBarrier(blocks, 0, -28, 'x', 5.0);
  addJerseyBarrier(blocks, 0, 28, 'x', 5.0);
  addLampPost(blocks, -15, -20, [1.0, 0.78, 0.45]);
  addLampPost(blocks, 15, 20, [1.0, 0.78, 0.45]);

  const rampDefs = [
    { xMin: -3.2, xMax: 3.2, zMin: -18, zMax: -10, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, color: cSteel },
    { xMin: -3.2, xMax: 3.2, zMin: 10, zMax: 18, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, color: cSteel },
    { xMin: -36.5, xMax: -29.5, zMin: -34, zMax: -26, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, color: cSteel },
    { xMin: -36.5, xMax: -29.5, zMin: 26, zMax: 34, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, color: cSteel },
    { xMin: 29.5, xMax: 36.5, zMin: -34, zMax: -26, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, color: cSteel },
    { xMin: 29.5, xMax: 36.5, zMin: 26, zMax: 34, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, color: cSteel },
  ];

  const spawns = [
    { x: -42, y: 0, z: -26, team: 'blue' },
    { x: -42, y: 0, z: 26, team: 'blue' },
    { x: -28, y: 0, z: -42, team: 'blue' },
    { x: -28, y: 0, z: 42, team: 'blue' },
    { x: 42, y: 0, z: 26, team: 'red' },
    { x: 42, y: 0, z: -26, team: 'red' },
    { x: 28, y: 0, z: 42, team: 'red' },
    { x: 28, y: 0, z: -42, team: 'red' },
    { x: 0, y: 0, z: -22, team: 'any' },
    { x: 0, y: 0, z: 22, team: 'any' },
  ];

  const nodes = [
    /* 0 */ { x: 0, y: 3.2, z: -8.5 },
    /* 1 */ { x: 0, y: 3.2, z: 8.5 },
    /* 2 */ { x: -7, y: 3.2, z: 0 },
    /* 3 */ { x: 7, y: 3.2, z: 0 },
    /* 4 */ { x: 0, y: 0, z: -21 },
    /* 5 */ { x: 0, y: 0, z: 21 },
    /* 6 */ { x: -13.5, y: 0, z: -20 },
    /* 7 */ { x: 13.5, y: 0, z: -20 },
    /* 8 */ { x: -13.5, y: 0, z: 20 },
    /* 9 */ { x: 13.5, y: 0, z: 20 },
    /* 10 */ { x: -20.5, y: 0, z: -11.5 }, // Inside NW control room
    /* 11 */ { x: 20.5, y: 0, z: 11.5 },  // Inside SE control room
    /* 12 */ { x: 20.5, y: 0, z: -11.5 }, // Inside NE boiler room
    /* 13 */ { x: -20.5, y: 0, z: 11.5 }, // Inside SW boiler room
    /* 14 */ { x: -26, y: 0, z: 0 },
    /* 15 */ { x: 26, y: 0, z: 0 },
    /* 16 */ { x: -33, y: 0, z: -38 },
    /* 17 */ { x: -33, y: 0, z: 38 },
    /* 18 */ { x: 33, y: 0, z: -38 },
    /* 19 */ { x: 33, y: 0, z: 38 },
    /* 20 */ { x: -33, y: 3.2, z: -24 },
    /* 21 */ { x: -33, y: 3.2, z: 24 },
    /* 22 */ { x: 33, y: 3.2, z: -24 },
    /* 23 */ { x: 33, y: 3.2, z: 24 },
    /* 24 */ { x: -33, y: 3.2, z: 0 },
    /* 25 */ { x: 33, y: 3.2, z: 0 },
    /* 26 */ { x: -42, y: 0, z: -38 },
    /* 27 */ { x: -42, y: 0, z: 0 },
    /* 28 */ { x: -42, y: 0, z: 38 },
    /* 29 */ { x: 42, y: 0, z: -38 },
    /* 30 */ { x: 42, y: 0, z: 0 },
    /* 31 */ { x: 42, y: 0, z: 38 },
    /* 32 */ { x: 0, y: 0, z: -41 },
    /* 33 */ { x: 0, y: 0, z: 41 },
    /* 34 */ { x: -18, y: 0, z: -42 },
    /* 35 */ { x: 18, y: 0, z: -42 },
    /* 36 */ { x: -18, y: 0, z: 42 },
    /* 37 */ { x: 18, y: 0, z: 42 },
    /* 38 */ { x: -26, y: 0, z: -26 },
    /* 39 */ { x: 26, y: 0, z: -26 },
    /* 40 */ { x: -26, y: 0, z: 26 },
    /* 41 */ { x: 26, y: 0, z: 26 },
    /* 42 */ { x: -14, y: 0, z: 0 },
    /* 43 */ { x: 14, y: 0, z: 0 },
    /* 44 */ { x: -20.5, y: 0, z: -4.5 },
    /* 45 */ { x: 20.5, y: 0, z: 4.5 },
    /* 46 */ { x: -14, y: 0, z: 11.5 },
    /* 47 */ { x: 14, y: 0, z: -11.5 },
    /* 48 */ { x: -42, y: 0, z: -20 },
    /* 49 */ { x: -42, y: 0, z: 20 },
    /* 50 */ { x: 42, y: 0, z: -20 },
    /* 51 */ { x: 42, y: 0, z: 20 },
    /* 52 */ { x: -8, y: 0, z: -32 },
    /* 53 */ { x: 8, y: 0, z: 32 },
  ];

  const explicitEdges = [
    [4, 0], [5, 1],
    [16, 20], [17, 21], [18, 22], [19, 23],
  ];

  return finalizeMap({
    id: 'foundry',
    name: 'SKYLINE FOUNDRY',
    subtitle: '96m Smelting Plant & Control Rooms',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: -14, y: 0, z: 0, radius: 1.45, boostVy: 11.8, boostVx: 4.5, boostVz: 0 },
      { x: 14, y: 0, z: 0, radius: 1.45, boostVy: 11.8, boostVx: -4.5, boostVz: 0 },
      { x: -26, y: 0, z: -14, radius: 1.35, boostVy: 11.5, boostVx: -4.0, boostVz: 0 },
      { x: 26, y: 0, z: 14, radius: 1.35, boostVy: 11.5, boostVx: 4.0, boostVz: 0 },
    ],
    pickups: [
      { id: 'f_hp1', type: 'health', x: 0, y: 0, z: -38, amount: 50, respawn: 12 },
      { id: 'f_hp2', type: 'health', x: 0, y: 0, z: 38, amount: 50, respawn: 12 },
      { id: 'f_sh1', type: 'shield', x: 0, y: 3.2, z: 0, amount: 45, respawn: 15 },
      { id: 'f_sh2', type: 'shield', x: -33, y: 3.2, z: 0, amount: 40, respawn: 14 },
      { id: 'f_sh3', type: 'shield', x: 33, y: 3.2, z: 0, amount: 40, respawn: 14 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 24,
    theme: {
      zenith: [0.18, 0.30, 0.46],
      midSky: [0.54, 0.56, 0.60],
      fogColor: [0.80, 0.74, 0.68],
      fogDensity: 0.0058,
      sunDir: [0.55, 0.68, 0.48],
      sunColor: [1.0, 0.90, 0.78],
    },
  });
}

// ============================================================================
// 3. DESERT CITADEL (104x104) - Old Sandstone Village, Market Bazaar & Oasis
// ============================================================================
function buildDesertCitadel() {
  const half = 52;
  const blocks = [];
  addPerimeter(blocks, half, 9.6, 'sandstone', [0.84, 0.75, 0.60, 1], [0.82, 0.70, 0.52, 1], [0.54, 0.36, 0.22, 1], [0.76, 0.32, 0.16, 1]);

  const cSand = [0.82, 0.69, 0.51, 1];
  const cTerra = [0.74, 0.34, 0.20, 1];
  const cDarkSand = [0.58, 0.45, 0.32, 1];

  // Central Sandstone Keep Skybridge (y = 2.8)
  blocks.push(makeBox(-18, 18, 2.3, 2.8, -6, 6, 'sandstone', cSand, { castShadow: false }));
  for (const px of [-16, 0, 16]) {
    blocks.push(makeBox(px - 1.1, px + 1.1, 0, 2.3, -5.5, -3.5, 'sandstone', cDarkSand));
    blocks.push(makeBox(px - 1.1, px + 1.1, 0, 2.3, 3.5, 5.5, 'sandstone', cDarkSand));
  }

  // North & South Fortress Battlements (y = 2.8)
  blocks.push(makeBox(-22, 22, 2.3, 2.8, -36, -28, 'sandstone', cSand, { castShadow: false }));
  blocks.push(makeBox(-22, 22, 2.3, 2.8, 28, 36, 'sandstone', cSand, { castShadow: false }));
  for (const px of [-20, -7, 7, 20]) {
    blocks.push(makeBox(px - 1, px + 1, 0, 2.3, -35.5, -28.5, 'sandstone', cDarkSand));
    blocks.push(makeBox(px - 1, px + 1, 0, 2.3, 28.5, 35.5, 'sandstone', cDarkSand));
  }

  // 4 Enterable Sandstone Town Houses with windows, doors, & shaded interiors
  for (const [hx, hz, ds, ws] of [
    [-32, -18, ['n', 's'], ['e', 'w']],
    [32, -18, ['n', 's'], ['e', 'w']],
    [-32, 18, ['n', 's'], ['e', 'w']],
    [32, 18, ['n', 's'], ['e', 'w']],
  ]) {
    addBuilding(blocks, hx - 5, hx + 5, hz - 4.5, hz + 4.5, {
      height: 3.8,
      wallTex: 'sandstone',
      wallColor: cSand,
      trimColor: cTerra,
      roofColor: cDarkSand,
      doors: ds,
      windows: ws,
      interiorCrate: true,
    });
  }

  // Colorful Covered Market Bazaar Stalls + Oasis Palm Trees
  addMarketStall(blocks, -12, -17, 'x', [0.80, 0.28, 0.22, 1]);
  addMarketStall(blocks, 12, -17, 'x', [0.16, 0.56, 0.62, 1]);
  addMarketStall(blocks, -12, 17, 'x', [0.84, 0.62, 0.18, 1]);
  addMarketStall(blocks, 12, 17, 'x', [0.80, 0.28, 0.22, 1]);
  addPalmTree(blocks, -6, -11);
  addPalmTree(blocks, 6, 11);
  addPalmTree(blocks, -36, 0);
  addPalmTree(blocks, 36, 0);

  // Sandbag Bunkers, Timber Carts, Sandstone Courtyard Fountain
  addSandbags(blocks, -41, -4, 'z', 4.5);
  addSandbags(blocks, 41, 4, 'z', 4.5);
  addSandbags(blocks, 0, -22, 'x', 5.0);
  addSandbags(blocks, 0, 22, 'x', 5.0);
  addDrumCluster(blocks, -24, -10);
  addDrumCluster(blocks, 24, 10);

  const rampDefs = [
    { xMin: -27, xMax: -18, zMin: -4.5, zMax: 4.5, yLow: 0, yHigh: 2.8, axis: 'x', dir: 1, color: cSand },
    { xMin: 18, xMax: 27, zMin: -4.5, zMax: 4.5, yLow: 0, yHigh: 2.8, axis: 'x', dir: -1, color: cSand },
    { xMin: -30, xMax: -22, zMin: -35, zMax: -29, yLow: 0, yHigh: 2.8, axis: 'x', dir: 1, color: cSand },
    { xMin: 22, xMax: 30, zMin: -35, zMax: -29, yLow: 0, yHigh: 2.8, axis: 'x', dir: -1, color: cSand },
    { xMin: -30, xMax: -22, zMin: 29, zMax: 35, yLow: 0, yHigh: 2.8, axis: 'x', dir: 1, color: cSand },
    { xMin: 22, xMax: 30, zMin: 29, zMax: 35, yLow: 0, yHigh: 2.8, axis: 'x', dir: -1, color: cSand },
  ];

  const spawns = [
    { x: -45, y: 0, z: -32, team: 'blue' },
    { x: -45, y: 0, z: 32, team: 'blue' },
    { x: -32, y: 0, z: 0, team: 'blue' },
    { x: -18, y: 0, z: -45, team: 'blue' },
    { x: 45, y: 0, z: 32, team: 'red' },
    { x: 45, y: 0, z: -32, team: 'red' },
    { x: 32, y: 0, z: 0, team: 'red' },
    { x: 18, y: 0, z: 45, team: 'red' },
    { x: 0, y: 0, z: -12, team: 'any' },
    { x: 0, y: 0, z: 12, team: 'any' },
  ];

  const nodes = [
    /* 0 */ { x: -16, y: 2.8, z: 0 },
    /* 1 */ { x: 0, y: 2.8, z: 0 },
    /* 2 */ { x: 16, y: 2.8, z: 0 },
    /* 3 */ { x: -31, y: 0, z: 0 },
    /* 4 */ { x: 31, y: 0, z: 0 },
    /* 5 */ { x: -18, y: 0, z: -11 },
    /* 6 */ { x: 18, y: 0, z: -11 },
    /* 7 */ { x: -18, y: 0, z: 11 },
    /* 8 */ { x: 18, y: 0, z: 11 },
    /* 9 */ { x: 0, y: 0, z: -11 },
    /* 10 */ { x: 0, y: 0, z: 11 },
    /* 11 */ { x: 0, y: 0, z: -17 },
    /* 12 */ { x: 0, y: 0, z: 17 },
    /* 13 */ { x: -20, y: 0, z: -23 },
    /* 14 */ { x: 20, y: 0, z: -23 },
    /* 15 */ { x: -20, y: 0, z: 23 },
    /* 16 */ { x: 20, y: 0, z: 23 },
    /* 17 */ { x: -34, y: 0, z: -32 },
    /* 18 */ { x: 34, y: 0, z: -32 },
    /* 19 */ { x: -34, y: 0, z: 32 },
    /* 20 */ { x: 34, y: 0, z: 32 },
    /* 21 */ { x: -20, y: 2.8, z: -32 },
    /* 22 */ { x: 0, y: 2.8, z: -32 },
    /* 23 */ { x: 20, y: 2.8, z: -32 },
    /* 24 */ { x: -20, y: 2.8, z: 32 },
    /* 25 */ { x: 0, y: 2.8, z: 32 },
    /* 26 */ { x: 20, y: 2.8, z: 32 },
    /* 27 */ { x: -45, y: 0, z: -18 },
    /* 28 */ { x: -45, y: 0, z: 18 },
    /* 29 */ { x: 45, y: 0, z: -18 },
    /* 30 */ { x: 45, y: 0, z: 18 },
    /* 31 */ { x: -32, y: 0, z: -18 }, // Inside NW house
    /* 32 */ { x: 32, y: 0, z: -18 },  // Inside NE house
    /* 33 */ { x: -32, y: 0, z: 18 },  // Inside SW house
    /* 34 */ { x: 32, y: 0, z: 18 },   // Inside SE house
    /* 35 */ { x: 0, y: 0, z: -44 },
    /* 36 */ { x: 0, y: 0, z: 44 },
    /* 37 */ { x: -20, y: 0, z: -44 },
    /* 38 */ { x: 20, y: 0, z: -44 },
    /* 39 */ { x: -20, y: 0, z: 44 },
    /* 40 */ { x: 20, y: 0, z: 44 },
    /* 41 */ { x: -45, y: 0, z: -42 },
    /* 42 */ { x: 45, y: 0, z: -42 },
    /* 43 */ { x: -45, y: 0, z: 42 },
    /* 44 */ { x: 45, y: 0, z: 42 },
  ];

  const explicitEdges = [
    [3, 0], [4, 2],
    [17, 21], [18, 23], [19, 24], [20, 26],
  ];

  return finalizeMap({
    id: 'citadel',
    name: 'DESERT CITADEL',
    subtitle: '104m Sandstone Village & Bazaar',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: -16, y: 0, z: -22, radius: 1.4, boostVy: 11.4, boostVx: 0, boostVz: -4.5 },
      { x: 16, y: 0, z: 22, radius: 1.4, boostVy: 11.4, boostVx: 0, boostVz: 4.5 },
      { x: -6, y: 0, z: 11, radius: 1.4, boostVy: 11.0, boostVx: 0, boostVz: -4.5 },
      { x: 6, y: 0, z: -11, radius: 1.4, boostVy: 11.0, boostVx: 0, boostVz: 4.5 },
    ],
    pickups: [
      { id: 'c_hp1', type: 'health', x: -32, y: 0, z: 0, amount: 50, respawn: 12 },
      { id: 'c_hp2', type: 'health', x: 32, y: 0, z: 0, amount: 50, respawn: 12 },
      { id: 'c_sh1', type: 'shield', x: 0, y: 2.8, z: 0, amount: 45, respawn: 14 },
      { id: 'c_sh2', type: 'shield', x: 0, y: 2.8, z: -32, amount: 40, respawn: 14 },
      { id: 'c_sh3', type: 'shield', x: 0, y: 2.8, z: 32, amount: 40, respawn: 14 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 25,
    theme: {
      zenith: [0.16, 0.45, 0.78],
      midSky: [0.58, 0.76, 0.88],
      fogColor: [0.90, 0.85, 0.76],
      fogDensity: 0.005,
      sunDir: [0.58, 0.72, 0.38],
      sunColor: [1.0, 0.95, 0.84],
    },
  });
}

// ============================================================================
// 4. NEON DOCKS (108x108) - Night Harbor Terminal, Customs & Freight Trucks
// ============================================================================
function buildNeonDocks() {
  const half = 54;
  const blocks = [];
  addPerimeter(blocks, half, 8.8, 'asphalt', [0.24, 0.28, 0.34, 1], [0.22, 0.26, 0.33, 1], [0.12, 0.14, 0.19, 1], [0.06, 0.82, 0.96, 1]);

  const cCyan = [0.08, 0.65, 0.78, 1];
  const cMagenta = [0.76, 0.20, 0.56, 1];
  const cNavy = [0.18, 0.26, 0.42, 1];
  const cSlate = [0.34, 0.39, 0.47, 1];
  const cDark = [0.16, 0.19, 0.24, 1];

  // Painted Harbor Loading Zone Stripes on Asphalt (non-colliding)
  for (let z = -44; z <= 44; z += 8) {
    blocks.push(makeBox(-0.2, 0.2, 0.005, 0.02, z - 2, z + 2, 'solid', [0.85, 0.72, 0.18, 1], { collider: false, castShadow: false }));
  }

  // Twin Overhead Gantry Crane Decks (y = 3.4)
  blocks.push(makeBox(-24, -16, 2.9, 3.4, -26, 26, 'metal', cSlate, { castShadow: false }));
  blocks.push(makeBox(16, 24, 2.9, 3.4, -26, 26, 'metal', cSlate, { castShadow: false }));
  for (const pz of [-24, -10, 10, 24]) {
    blocks.push(makeBox(-23.5, -22.2, 0, 2.9, pz - 0.7, pz + 0.7, 'wall', cDark));
    blocks.push(makeBox(-17.8, -16.5, 0, 2.9, pz - 0.7, pz + 0.7, 'wall', cDark));
    blocks.push(makeBox(22.2, 23.5, 0, 2.9, pz - 0.7, pz + 0.7, 'wall', cDark));
    blocks.push(makeBox(16.5, 17.8, 0, 2.9, pz - 0.7, pz + 0.7, 'wall', cDark));
  }
  blocks.push(makeBox(-16.4, -16.0, 3.4, 4.1, -18, 18, 'solid', [0.1, 0.88, 1.0, 1], { emissive: [0.05, 0.45, 0.6], castShadow: false }));
  blocks.push(makeBox(16.0, 16.4, 3.4, 4.1, -18, 18, 'solid', [0.95, 0.25, 0.65, 1], { emissive: [0.55, 0.08, 0.35], castShadow: false }));

  // Enterable Central Harbor Customs Building (doors N/S, glass peek windows E/W)
  addBuilding(blocks, -5.8, 5.8, -5.2, 5.2, {
    height: 3.3,
    wallTex: 'wall',
    wallColor: cSlate,
    trimColor: cDark,
    doors: ['n', 's'],
    windows: ['e', 'w'],
    interiorCrate: true,
  });
  blocks.push(makeBox(-3.5, 3.5, 3.3, 3.7, -5.3, -5.1, 'solid', [0.1, 0.9, 1.0, 1], { emissive: [0.1, 0.7, 0.9], collider: false, castShadow: false }));

  // 4 Open Walk-Through Shipping Containers + Outer Container Stacks
  addWalkthroughContainer(blocks, -7.5, -13, 'x', cCyan);
  addWalkthroughContainer(blocks, 7.5, 13, 'x', cMagenta);
  addWalkthroughContainer(blocks, -36, -13, 'x', cMagenta);
  addWalkthroughContainer(blocks, 36, 13, 'x', cCyan);

  blocks.push(makeBox(2, 9, 0, 3.0, -14.5, -11.0, 'container', cCyan));
  blocks.push(makeBox(-9, -2, 0, 3.0, 11.0, 14.5, 'container', cNavy));
  blocks.push(makeBox(-40, -32, 0, 3.0, 11.0, 14.5, 'container', cCyan));
  blocks.push(makeBox(32, 40, 0, 3.0, -14.5, -11.0, 'container', cMagenta));

  // Parked Freight Trucks, Barrels, Jersey Barriers & Neon Harbor Streetlamps
  addTruck(blocks, -32, -32, 'z', cCyan);
  addTruck(blocks, 32, 32, 'z', cMagenta);
  addDrumCluster(blocks, -11, 22, [0.1, 0.7, 0.9, 1], [0.85, 0.25, 0.55, 1]);
  addDrumCluster(blocks, 11, -22, [0.85, 0.25, 0.55, 1], [0.1, 0.7, 0.9, 1]);
  addJerseyBarrier(blocks, 0, -36, 'x', 8.0);
  addJerseyBarrier(blocks, 0, 36, 'x', 8.0);
  addLampPost(blocks, -14, -26, [0.2, 0.9, 1.0]);
  addLampPost(blocks, 14, 26, [1.0, 0.3, 0.7]);
  addLampPost(blocks, -30, 0, [0.2, 0.9, 1.0]);
  addLampPost(blocks, 30, 0, [1.0, 0.3, 0.7]);

  const rampDefs = [
    { xMin: -23.5, xMax: -16.5, zMin: -35, zMax: -26, yLow: 0, yHigh: 3.4, axis: 'z', dir: 1, color: cSlate },
    { xMin: -23.5, xMax: -16.5, zMin: 26, zMax: 35, yLow: 0, yHigh: 3.4, axis: 'z', dir: -1, color: cSlate },
    { xMin: 16.5, xMax: 23.5, zMin: -35, zMax: -26, yLow: 0, yHigh: 3.4, axis: 'z', dir: 1, color: cSlate },
    { xMin: 16.5, xMax: 23.5, zMin: 26, zMax: 35, yLow: 0, yHigh: 3.4, axis: 'z', dir: -1, color: cSlate },
  ];

  const spawns = [
    { x: -46, y: 0, z: -26, team: 'blue' },
    { x: -46, y: 0, z: 26, team: 'blue' },
    { x: -30, y: 0, z: -44, team: 'blue' },
    { x: -30, y: 0, z: 44, team: 'blue' },
    { x: 46, y: 0, z: 26, team: 'red' },
    { x: 46, y: 0, z: -26, team: 'red' },
    { x: 30, y: 0, z: 44, team: 'red' },
    { x: 30, y: 0, z: -44, team: 'red' },
    { x: 0, y: 0, z: -24, team: 'any' },
    { x: 0, y: 0, z: 24, team: 'any' },
  ];

  const nodes = [
    /* 0 */ { x: 0, y: 0, z: 0 }, // Inside Customs Office
    /* 1 */ { x: 0, y: 0, z: -8 },
    /* 2 */ { x: 0, y: 0, z: 8 },
    /* 3 */ { x: 0, y: 0, z: -18 },
    /* 4 */ { x: 0, y: 0, z: 18 },
    /* 5 */ { x: -12, y: 0, z: 0 },
    /* 6 */ { x: 12, y: 0, z: 0 },
    /* 7 */ { x: -12, y: 0, z: -20 },
    /* 8 */ { x: 12, y: 0, z: -20 },
    /* 9 */ { x: -12, y: 0, z: 20 },
    /* 10 */ { x: 12, y: 0, z: 20 },
    /* 11 */ { x: -20, y: 0, z: -40 },
    /* 12 */ { x: -20, y: 0, z: 40 },
    /* 13 */ { x: 20, y: 0, z: -40 },
    /* 14 */ { x: 20, y: 0, z: 40 },
    /* 15 */ { x: -20, y: 3.4, z: -23 },
    /* 16 */ { x: -20, y: 3.4, z: 23 },
    /* 17 */ { x: 20, y: 3.4, z: -23 },
    /* 18 */ { x: 20, y: 3.4, z: 23 },
    /* 19 */ { x: -20, y: 3.4, z: 0 },
    /* 20 */ { x: 20, y: 3.4, z: 0 },
    /* 21 */ { x: -28, y: 0, z: 0 },
    /* 22 */ { x: 28, y: 0, z: 0 },
    /* 23 */ { x: -27, y: 0, z: -22 },
    /* 24 */ { x: 27, y: 0, z: -22 },
    /* 25 */ { x: -27, y: 0, z: 22 },
    /* 26 */ { x: 27, y: 0, z: 22 },
    /* 27 */ { x: -46, y: 0, z: 0 },
    /* 28 */ { x: 46, y: 0, z: 0 },
    /* 29 */ { x: -46, y: 0, z: -26 },
    /* 30 */ { x: -46, y: 0, z: 26 },
    /* 31 */ { x: 46, y: 0, z: -26 },
    /* 32 */ { x: 46, y: 0, z: 26 },
    /* 33 */ { x: 0, y: 0, z: -44 },
    /* 34 */ { x: 0, y: 0, z: 44 },
    /* 35 */ { x: -18, y: 0, z: -45 },
    /* 36 */ { x: 18, y: 0, z: -45 },
    /* 37 */ { x: -18, y: 0, z: 45 },
    /* 38 */ { x: 18, y: 0, z: 45 },
    /* 39 */ { x: -45, y: 0, z: -42 },
    /* 40 */ { x: 45, y: 0, z: 42 },
  ];

  const explicitEdges = [
    [11, 15], [12, 16], [13, 17], [14, 18],
  ];

  return finalizeMap({
    id: 'neondocks',
    name: 'NEON DOCKS',
    subtitle: '108m Night Harbor & Customs Yard',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: -28, y: 0, z: 0, radius: 1.45, boostVy: 12.2, boostVx: 4.8, boostVz: 0 },
      { x: 28, y: 0, z: 0, radius: 1.45, boostVy: 12.2, boostVx: -4.8, boostVz: 0 },
      { x: -11, y: 0, z: 0, radius: 1.35, boostVy: 12.0, boostVx: -4.6, boostVz: 0 },
      { x: 11, y: 0, z: 0, radius: 1.35, boostVy: 12.0, boostVx: 4.6, boostVz: 0 },
    ],
    pickups: [
      { id: 'n_hp1', type: 'health', x: 0, y: 0, z: -28, amount: 50, respawn: 12 },
      { id: 'n_hp2', type: 'health', x: 0, y: 0, z: 28, amount: 50, respawn: 12 },
      { id: 'n_sh1', type: 'shield', x: -20, y: 3.4, z: 0, amount: 45, respawn: 14 },
      { id: 'n_sh2', type: 'shield', x: 20, y: 3.4, z: 0, amount: 45, respawn: 14 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 25,
    theme: {
      zenith: [0.06, 0.11, 0.24],
      midSky: [0.16, 0.25, 0.44],
      fogColor: [0.28, 0.34, 0.48],
      fogDensity: 0.0056,
      sunDir: [-0.42, 0.64, 0.64],
      sunColor: [0.78, 0.88, 1.0],
    },
  });
}

// ============================================================================
// 5. ALPINE OUTPOST (104x104) - Snowy Pine Forest, Cabins & Helipad
// ============================================================================
function buildAlpineOutpost() {
  const half = 52;
  const blocks = [];
  addPerimeter(blocks, half, 9.0, 'floor', [0.88, 0.92, 0.96, 1], [0.76, 0.82, 0.88, 1], [0.20, 0.26, 0.34, 1], [0.86, 0.22, 0.20, 1]);

  const cSnow = [0.88, 0.92, 0.96, 1];
  const cSlate = [0.28, 0.34, 0.42, 1];
  const cRed = [0.82, 0.20, 0.18, 1];
  const cTimber = [0.46, 0.30, 0.18, 1];

  // Cleared Asphalt Access Roads to Helipad (non-colliding ground texture strips)
  blocks.push(makeBox(-3.5, 3.5, 0.005, 0.02, -48, 48, 'asphalt', [0.28, 0.31, 0.35, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(-48, 48, 0.005, 0.02, -3.5, 3.5, 'asphalt', [0.28, 0.31, 0.35, 1], { collider: false, castShadow: false }));

  // Central Elevated Helipad Deck (y = 3.2) with yellow painted 'H'
  blocks.push(makeBox(-12, 12, 2.7, 3.2, -12, 12, 'metal', cSlate, { castShadow: false }));
  for (const [px, pz] of [[-10.5, -10.5], [10.5, -10.5], [-10.5, 10.5], [10.5, 10.5]]) {
    blocks.push(makeBox(px - 1.0, px + 1.0, 0, 2.7, pz - 1.0, pz + 1.0, 'wall', cSlate));
  }
  blocks.push(makeBox(-3.2, 3.2, 3.2, 3.24, -0.7, 0.7, 'solid', [0.95, 0.78, 0.18, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(-3.2, -2.1, 3.2, 3.24, -3.5, 3.5, 'solid', [0.95, 0.78, 0.18, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(2.1, 3.2, 3.2, 3.24, -3.5, 3.5, 'solid', [0.95, 0.78, 0.18, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(-5.6, -4.1, 3.2, 4.3, -2.5, 2.5, 'crate', [0.64, 0.70, 0.76, 1], { castShadow: false }));
  blocks.push(makeBox(4.1, 5.6, 3.2, 4.3, -2.5, 2.5, 'crate', [0.64, 0.70, 0.76, 1], { castShadow: false }));

  // 4 Enterable Timber & Expedition Cabins in the quadrants
  for (const [bx, bz] of [[-29, -29], [29, -29], [-29, 29], [29, 29]]) {
    addBuilding(blocks, bx - 5, bx + 5, bz - 4.5, bz + 4.5, {
      height: 3.4,
      wallTex: 'wood',
      wallColor: cTimber,
      trimColor: cRed,
      roofColor: cSnow,
      doors: ['n', 's'],
      windows: ['e', 'w'],
      interiorCrate: true,
    });
  }

  // Natural Pine Tree Forest Clusters for concealment & ambush spots!
  const treeCoords = [
    [-18, -16], [18, -16], [-18, 16], [18, 16],
    [-42, -24], [-42, 24], [42, -24], [42, 24],
    [-22, -40], [22, -40], [-22, 40], [22, 40],
    [-34, -10], [34, 10],
  ];
  for (const [tx, tz] of treeCoords) {
    addPineTree(blocks, tx, tz, true);
  }

  // Parked Armored Snow-Cat Utility Trucks & Sandbag Trenches
  addTruck(blocks, -36, 7, 'z', cRed, cSlate);
  addTruck(blocks, 36, -7, 'z', cSlate, cRed);
  addSandbags(blocks, -35, -8, 'x', 4.5);
  addSandbags(blocks, 35, 8, 'x', 4.5);
  addSandbags(blocks, -8, -34, 'z', 4.5);
  addSandbags(blocks, 8, 34, 'z', 4.5);
  addDrumCluster(blocks, -15, -24, cRed, [0.9, 0.9, 0.9, 1]);
  addDrumCluster(blocks, 15, 24, cRed, [0.9, 0.9, 0.9, 1]);

  const rampDefs = [
    { xMin: -3.2, xMax: 3.2, zMin: -21, zMax: -12, yLow: 0, yHigh: 3.2, axis: 'z', dir: 1, color: cSlate },
    { xMin: -3.2, xMax: 3.2, zMin: 12, zMax: 21, yLow: 0, yHigh: 3.2, axis: 'z', dir: -1, color: cSlate },
    { xMin: -21, xMax: -12, zMin: -3.2, zMax: 3.2, yLow: 0, yHigh: 3.2, axis: 'x', dir: 1, color: cSlate },
    { xMin: 12, xMax: 21, zMin: -3.2, zMax: 3.2, yLow: 0, yHigh: 3.2, axis: 'x', dir: -1, color: cSlate },
  ];

  const spawns = [
    { x: -45, y: 0, z: -18, team: 'blue' },
    { x: -45, y: 0, z: 18, team: 'blue' },
    { x: -18, y: 0, z: -45, team: 'blue' },
    { x: -18, y: 0, z: 45, team: 'blue' },
    { x: 45, y: 0, z: 18, team: 'red' },
    { x: 45, y: 0, z: -18, team: 'red' },
    { x: 18, y: 0, z: 45, team: 'red' },
    { x: 18, y: 0, z: -45, team: 'red' },
    { x: -14, y: 0, z: -28, team: 'any' },
    { x: 14, y: 0, z: 28, team: 'any' },
  ];

  const nodes = [
    /* 0 */ { x: 0, y: 3.2, z: -11.2 },
    /* 1 */ { x: 0, y: 3.2, z: 11.2 },
    /* 2 */ { x: -11.2, y: 3.2, z: 0 },
    /* 3 */ { x: 11.2, y: 3.2, z: 0 },
    /* 4 */ { x: 0, y: 3.2, z: 0 },
    /* 5 */ { x: 0, y: 0, z: -22 },
    /* 6 */ { x: 0, y: 0, z: 22 },
    /* 7 */ { x: -22, y: 0, z: 0 },
    /* 8 */ { x: 22, y: 0, z: 0 },
    /* 9 */ { x: -12, y: 0, z: -22 },
    /* 10 */ { x: 12, y: 0, z: -22 },
    /* 11 */ { x: -12, y: 0, z: 22 },
    /* 12 */ { x: 12, y: 0, z: 22 },
    /* 13 */ { x: -29, y: 0, z: -29 }, // Inside NW cabin
    /* 14 */ { x: 29, y: 0, z: -29 },  // Inside NE cabin
    /* 15 */ { x: -29, y: 0, z: 29 },  // Inside SW cabin
    /* 16 */ { x: 29, y: 0, z: 29 },   // Inside SE cabin
    /* 17 */ { x: -45, y: 0, z: -16 },
    /* 18 */ { x: -45, y: 0, z: 16 },
    /* 19 */ { x: 45, y: 0, z: -16 },
    /* 20 */ { x: 45, y: 0, z: 16 },
    /* 21 */ { x: -45, y: 0, z: -40 },
    /* 22 */ { x: -45, y: 0, z: 40 },
    /* 23 */ { x: 45, y: 0, z: -40 },
    /* 24 */ { x: 45, y: 0, z: 40 },
    /* 25 */ { x: -15, y: 0, z: -44 },
    /* 26 */ { x: 15, y: 0, z: -44 },
    /* 27 */ { x: -15, y: 0, z: 44 },
    /* 28 */ { x: 15, y: 0, z: 44 },
    /* 29 */ { x: 0, y: 0, z: -42 },
    /* 30 */ { x: 0, y: 0, z: 42 },
    /* 31 */ { x: -29, y: 0, z: -17 },
    /* 32 */ { x: 29, y: 0, z: -17 },
    /* 33 */ { x: -29, y: 0, z: 17 },
    /* 34 */ { x: 29, y: 0, z: 17 },
    /* 35 */ { x: -29, y: 0, z: -40 },
    /* 36 */ { x: 29, y: 0, z: -40 },
    /* 37 */ { x: -29, y: 0, z: 40 },
    /* 38 */ { x: 29, y: 0, z: 40 },
    /* 39 */ { x: -26, y: 0, z: -12 },
    /* 40 */ { x: 26, y: 0, z: 12 },
  ];

  const explicitEdges = [
    [5, 0], [6, 1], [7, 2], [8, 3],
  ];

  return finalizeMap({
    id: 'alpine',
    name: 'ALPINE OUTPOST',
    subtitle: '104m Snowy Forest & Helipad Base',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: -14, y: 0, z: -14, radius: 1.45, boostVy: 11.8, boostVx: 3.5, boostVz: 3.5 },
      { x: 14, y: 0, z: 14, radius: 1.45, boostVy: 11.8, boostVx: -3.5, boostVz: -3.5 },
      { x: 14, y: 0, z: -14, radius: 1.45, boostVy: 11.8, boostVx: -3.5, boostVz: 3.5 },
      { x: -14, y: 0, z: 14, radius: 1.45, boostVy: 11.8, boostVx: 3.5, boostVz: -3.5 },
    ],
    pickups: [
      { id: 'a_hp1', type: 'health', x: -22, y: 0, z: 0, amount: 50, respawn: 12 },
      { id: 'a_hp2', type: 'health', x: 22, y: 0, z: 0, amount: 50, respawn: 12 },
      { id: 'a_sh1', type: 'shield', x: 0, y: 3.2, z: 0, amount: 50, respawn: 14 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 26,
    theme: {
      zenith: [0.22, 0.52, 0.84],
      midSky: [0.64, 0.82, 0.96],
      fogColor: [0.85, 0.91, 0.97],
      fogDensity: 0.0052,
      sunDir: [0.42, 0.78, 0.46],
      sunColor: [0.98, 0.99, 1.0],
    },
  });
}

// ============================================================================
// 6. OVERPASS APEX (112x112) - City Highway Viaduct, Gas Station & Diner
// ============================================================================
function buildOverpassApex() {
  const half = 56;
  const blocks = [];
  addPerimeter(blocks, half, 9.5, 'asphalt', [0.34, 0.37, 0.41, 1], [0.68, 0.72, 0.76, 1], [0.22, 0.25, 0.30, 1], [0.95, 0.65, 0.14, 1]);

  const cAsphalt = [0.28, 0.31, 0.36, 1];
  const cConcrete = [0.58, 0.61, 0.66, 1];
  const cOrange = [0.90, 0.44, 0.16, 1];
  const cBlue = [0.20, 0.44, 0.70, 1];

  // Sweeping Elevated Highway Viaduct (y = 3.6) with yellow road lane markings!
  blocks.push(makeBox(-44, 44, 3.0, 3.6, -8, 8, 'asphalt', cAsphalt, { texScale: 0.25, castShadow: false }));
  for (let lx = -40; lx <= 40; lx += 8) {
    blocks.push(makeBox(lx - 2, lx + 2, 3.6, 3.63, -0.18, 0.18, 'solid', [0.95, 0.76, 0.16, 1], { collider: false, castShadow: false }));
  }
  // Highway median Jersey barriers & stranded vehicles on bridge
  addSedan(blocks, -20, -4.2, 'x', [0.82, 0.22, 0.20, 1], 3.6);
  addSedan(blocks, 20, 4.2, 'x', [0.85, 0.72, 0.22, 1], 3.6);
  blocks.push(makeBox(-18, -10, 3.6, 6.2, 3.2, 6.0, 'container', cOrange, { castShadow: false }));
  blocks.push(makeBox(10, 18, 3.6, 6.2, -6.0, -3.2, 'container', cBlue, { castShadow: false }));
  blocks.push(makeBox(-9, -2.5, 3.6, 4.5, -0.45, 0.45, 'wall', cConcrete, { castShadow: false }));
  blocks.push(makeBox(2.5, 9, 3.6, 4.5, -0.45, 0.45, 'wall', cConcrete, { castShadow: false }));

  // Ground Boulevard Road Markings (N-S & E-W streets)
  for (let lz = -50; lz <= 50; lz += 8) {
    if (Math.abs(lz) > 10) {
      blocks.push(makeBox(-0.18, 0.18, 0.005, 0.02, lz - 2, lz + 2, 'solid', [0.92, 0.75, 0.18, 1], { collider: false, castShadow: false }));
    }
  }

  // Heavy Viaduct Support Pillars
  for (const px of [-36, -18, 0, 18, 36]) {
    blocks.push(makeBox(px - 1.3, px + 1.3, 0, 3.0, -7.5, -5.5, 'wall', cConcrete));
    blocks.push(makeBox(px - 1.3, px + 1.3, 0, 3.0, 5.5, 7.5, 'wall', cConcrete));
  }

  // SOUTH PLAZA: Roadside Gas Station (Enterable Store + Pump Islands + Canopy!)
  addBuilding(blocks, -24, -12, 27, 36, {
    height: 3.5,
    wallTex: 'brick',
    wallColor: [0.76, 0.40, 0.30, 1],
    trimColor: [0.92, 0.24, 0.18, 1],
    doors: ['n', 'e'],
    windows: ['w', 's'],
    interiorCrate: true,
  });
  // Gas Canopy & Fuel Pumps in front of store
  blocks.push(makeBox(-10, 2, 3.8, 4.3, 25, 34, 'metal', [0.90, 0.92, 0.95, 1], { castShadow: false }));
  blocks.push(makeBox(-10.1, 2.1, 4.1, 4.35, 24.9, 34.1, 'solid', [0.88, 0.20, 0.16, 1], { collider: false, castShadow: false }));
  blocks.push(makeBox(-8.5, -7.7, 0, 3.8, 26.2, 27.0, 'metal', [0.7, 0.74, 0.78, 1]));
  blocks.push(makeBox(-0.5, 0.3, 0, 3.8, 26.2, 27.0, 'metal', [0.7, 0.74, 0.78, 1]));
  blocks.push(makeBox(-8.5, -7.7, 0, 3.8, 32.0, 32.8, 'metal', [0.7, 0.74, 0.78, 1]));
  blocks.push(makeBox(-0.5, 0.3, 0, 3.8, 32.0, 32.8, 'metal', [0.7, 0.74, 0.78, 1]));
  blocks.push(makeBox(-5.2, -3.2, 0, 1.55, 26.0, 27.2, 'solid', [0.86, 0.22, 0.18, 1]));
  blocks.push(makeBox(-5.2, -3.2, 0, 1.55, 31.8, 33.0, 'solid', [0.86, 0.22, 0.18, 1]));

  // NORTH PLAZA: Brick Diner / Metro Shop & Alleyway Buildings
  addBuilding(blocks, 12, 24, -36, -27, {
    height: 3.6,
    wallTex: 'brick',
    wallColor: [0.58, 0.38, 0.32, 1],
    trimColor: [0.16, 0.54, 0.62, 1],
    doors: ['s', 'w'],
    windows: ['n', 'e'],
    interiorCrate: true,
  });
  addBuilding(blocks, -24, -14, -36, -27, {
    height: 3.4,
    wallTex: 'wall',
    wallColor: [0.64, 0.68, 0.72, 1],
    doors: ['s', 'e'],
    windows: ['n', 'w'],
    interiorCrate: true,
  });

  // Street Vehicles, Dumpster Alcoves, Streetlamps & Urban Plaza Trees
  addTruck(blocks, 18, 28, 'x', cBlue);
  addSedan(blocks, -18, -14, 'x', [0.82, 0.24, 0.20, 1]);
  addSedan(blocks, 18, 14, 'x', [0.22, 0.56, 0.78, 1]);
  addSedan(blocks, -42, -26, 'z', [0.85, 0.72, 0.22, 1]);
  addSedan(blocks, 42, 26, 'z', [0.32, 0.36, 0.42, 1]);
  addJerseyBarrier(blocks, 0, -21, 'x', 5.0);
  addJerseyBarrier(blocks, 0, 21, 'x', 5.0);
  addDrumCluster(blocks, -36, 26);
  addDrumCluster(blocks, 36, -26);
  addPineTree(blocks, -42, 40, false);
  addPineTree(blocks, 42, -40, false);
  addLampPost(blocks, -10, -19);
  addLampPost(blocks, 10, 19);
  addLampPost(blocks, 10, -19);
  addLampPost(blocks, -10, 19);

  const rampDefs = [
    { xMin: -34, xMax: -26, zMin: -18, zMax: -8, yLow: 0, yHigh: 3.6, axis: 'z', dir: 1, color: cConcrete },
    { xMin: 26, xMax: 34, zMin: -18, zMax: -8, yLow: 0, yHigh: 3.6, axis: 'z', dir: 1, color: cConcrete },
    { xMin: -34, xMax: -26, zMin: 8, zMax: 18, yLow: 0, yHigh: 3.6, axis: 'z', dir: -1, color: cConcrete },
    { xMin: 26, xMax: 34, zMin: 8, zMax: 18, yLow: 0, yHigh: 3.6, axis: 'z', dir: -1, color: cConcrete },
  ];

  const spawns = [
    { x: -48, y: 0, z: -28, team: 'blue' },
    { x: -48, y: 0, z: 28, team: 'blue' },
    { x: -32, y: 0, z: -46, team: 'blue' },
    { x: -32, y: 0, z: 46, team: 'blue' },
    { x: 48, y: 0, z: 28, team: 'red' },
    { x: 48, y: 0, z: -28, team: 'red' },
    { x: 32, y: 0, z: 46, team: 'red' },
    { x: 32, y: 0, z: -46, team: 'red' },
    { x: 4, y: 0, z: -24, team: 'any' },
    { x: 4, y: 0, z: 24, team: 'any' },
  ];

  const nodes = [
    // Highway upper deck
    /* 0 */ { x: -30, y: 3.6, z: -7.2 },
    /* 1 */ { x: -30, y: 3.6, z: 7.2 },
    /* 2 */ { x: 0, y: 3.6, z: -2.0 },
    /* 3 */ { x: 30, y: 3.6, z: -7.2 },
    /* 4 */ { x: 30, y: 3.6, z: 7.2 },
    /* 5 */ { x: -14, y: 3.6, z: -2.0 },
    /* 6 */ { x: 14, y: 3.6, z: 2.0 },
    // Underpass
    /* 7 */ { x: -27, y: 0, z: 0 },
    /* 8 */ { x: -9, y: 0, z: 0 },
    /* 9 */ { x: 9, y: 0, z: 0 },
    /* 10 */ { x: 27, y: 0, z: 0 },
    /* 11 */ { x: -48, y: 0, z: 0 },
    /* 12 */ { x: 48, y: 0, z: 0 },
    // On-ramp ground entrances
    /* 13 */ { x: -30, y: 0, z: -19 },
    /* 14 */ { x: 30, y: 0, z: -19 },
    /* 15 */ { x: -30, y: 0, z: 19 },
    /* 16 */ { x: 30, y: 0, z: 19 },
    // Streets, Gas Station, & Buildings
    /* 17 */ { x: -9, y: 0, z: -13 },
    /* 18 */ { x: 9, y: 0, z: -13 },
    /* 19 */ { x: -9, y: 0, z: 13 },
    /* 20 */ { x: 9, y: 0, z: 13 },
    /* 21 */ { x: 0, y: 0, z: -26 },
    /* 22 */ { x: 0, y: 0, z: 23 },
    /* 23 */ { x: -18, y: 0, z: 31.5 }, // Inside Gas Store
    /* 24 */ { x: 18, y: 0, z: -31.5 }, // Inside North Diner
    /* 25 */ { x: -19, y: 0, z: -31.5 }, // Inside North Metro
    /* 26 */ { x: -18, y: 0, z: 22 },
    /* 27 */ { x: 18, y: 0, z: -22 },
    /* 28 */ { x: -19, y: 0, z: -22 },
    /* 29 */ { x: -46, y: 0, z: -28 },
    /* 30 */ { x: -46, y: 0, z: 28 },
    /* 31 */ { x: 46, y: 0, z: -28 },
    /* 32 */ { x: 46, y: 0, z: 28 },
    /* 33 */ { x: -46, y: 0, z: -14 },
    /* 34 */ { x: 46, y: 0, z: -14 },
    /* 35 */ { x: -46, y: 0, z: 14 },
    /* 36 */ { x: 46, y: 0, z: 14 },
    /* 37 */ { x: 0, y: 0, z: -44 },
    /* 38 */ { x: 0, y: 0, z: 44 },
    /* 39 */ { x: -24, y: 0, z: -44 },
    /* 40 */ { x: 24, y: 0, z: -44 },
    /* 41 */ { x: -24, y: 0, z: 44 },
    /* 42 */ { x: 24, y: 0, z: 44 },
    /* 43 */ { x: -10, y: 0, z: 30 },
    /* 44 */ { x: 7, y: 0, z: -31.5 },
    /* 45 */ { x: -26, y: 3.6, z: -2.0 },
    /* 46 */ { x: 26, y: 3.6, z: 2.0 },
    /* 47 */ { x: 0, y: 3.6, z: 2.0 },
  ];

  const explicitEdges = [
    [13, 0], [14, 3], [15, 1], [16, 4],
  ];

  return finalizeMap({
    id: 'overpass',
    name: 'OVERPASS APEX',
    subtitle: '112m Highway Viaduct & Gas Plaza',
    halfSize: half,
    blocks,
    rampDefs,
    jumpPads: [
      { x: 0, y: 0, z: -13, radius: 1.5, boostVy: 12.6, boostVx: 0, boostVz: 4.0 },
      { x: 0, y: 0, z: 13, radius: 1.5, boostVy: 12.6, boostVx: 0, boostVz: -4.0 },
      { x: -47, y: 0, z: 0, radius: 1.45, boostVy: 12.4, boostVx: 4.5, boostVz: 0 },
      { x: 47, y: 0, z: 0, radius: 1.45, boostVy: 12.4, boostVx: -4.5, boostVz: 0 },
    ],
    pickups: [
      { id: 'o_hp1', type: 'health', x: 0, y: 0, z: -30, amount: 50, respawn: 12 },
      { id: 'o_hp2', type: 'health', x: -4.2, y: 0, z: 29.5, amount: 50, respawn: 12 },
      { id: 'o_sh1', type: 'shield', x: 0, y: 3.6, z: 0, amount: 50, respawn: 14 },
      { id: 'o_sh2', type: 'shield', x: 0, y: 0, z: 0, amount: 40, respawn: 14 },
    ],
    spawns,
    nodes,
    explicitEdges,
    maxLinkDist: 28,
    theme: {
      zenith: [0.22, 0.36, 0.58],
      midSky: [0.58, 0.66, 0.78],
      fogColor: [0.85, 0.79, 0.74],
      fogDensity: 0.0046,
      sunDir: [0.52, 0.68, 0.52],
      sunColor: [1.0, 0.92, 0.82],
    },
  });
}

const IRON_YARD_HELPER_BAG = {
  makeBox,
  makeRotatedBox,
  makeCyl,
  addPerimeter,
  addBuilding,
  addWalkthroughContainer,
  addOrientedContainer,
  addTruck,
  addSedan,
  addDrumCluster,
  addSandbags,
  addJerseyBarrier,
  addPineTree,
  addPalmTree,
  addMarketStall,
  addLampPost,
  finalizeMap,
};

const EXTRA_MAP_DEFINITIONS = buildExtraMaps({
  makeBox,
  makeCyl,
  addPerimeter,
  addBuilding,
  addWalkthroughContainer,
  addTruck,
  addSedan,
  addDrumCluster,
  addSandbags,
  addJerseyBarrier,
  addPineTree,
  addPalmTree,
  addMarketStall,
  addLampPost,
  finalizeMap,
});

export const MAP_DEFINITIONS = [
  { id: 'bastion', name: 'Bastion Yard', size: '64×64m', desc: 'Logistics yard & warehouse', build: buildBastionYard },
  { id: 'ironyard', name: 'Iron Yard', size: '72×72m', desc: '3-lane industrial foundry & cargo', build: () => buildIronYardMap(IRON_YARD_HELPER_BAG) },
  { id: 'foundry', name: 'Skyline Foundry', size: '96×96m', desc: 'Smelting plant & control rooms', build: buildSkylineFoundry },
  { id: 'citadel', name: 'Desert Citadel', size: '104×104m', desc: 'Sandstone village & bazaar', build: buildDesertCitadel },
  { id: 'neondocks', name: 'Neon Docks', size: '108×108m', desc: 'Night harbor & freight yard', build: buildNeonDocks },
  { id: 'alpine', name: 'Alpine Outpost', size: '104×104m', desc: 'Pine forest, cabins & helipad', build: buildAlpineOutpost },
  { id: 'overpass', name: 'Overpass Apex', size: '112×112m', desc: 'Highway viaduct & gas plaza', build: buildOverpassApex },
  ...EXTRA_MAP_DEFINITIONS,
];

export function createMapById(mapId = 'bastion') {
  const entry = MAP_DEFINITIONS.find((m) => m.id === mapId) || MAP_DEFINITIONS[0];
  return entry.build();
}
