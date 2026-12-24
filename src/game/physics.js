import { clamp, rayVsAABB, rayVsOBB, rayVsSphere, rayVsTriangle } from '../engine/math.js';

export const GRAVITY = 26.0;
export const PLAYER_RADIUS = 0.4;
export const STAND_HEIGHT = 1.75;
export const CROUCH_HEIGHT = 1.18;
export const STAND_EYE = 1.56;
export const CROUCH_EYE = 1.02;

export function getRampSurfaceY(ramp, x, z, margin = 0) {
  if (
    x < ramp.xMin - margin ||
    x > ramp.xMax + margin ||
    z < ramp.zMin - margin ||
    z > ramp.zMax + margin
  ) {
    return null;
  }
  let t;
  if (ramp.axis === 'z') {
    const u = clamp((z - ramp.zMin) / (ramp.zMax - ramp.zMin), 0, 1);
    t = ramp.dir > 0 ? u : 1 - u;
  } else {
    const u = clamp((x - ramp.xMin) / (ramp.xMax - ramp.xMin), 0, 1);
    t = ramp.dir > 0 ? u : 1 - u;
  }
  return ramp.yLow + t * (ramp.yHigh - ramp.yLow);
}

function pushCircleOutOfBox2D(entity, minX, maxX, minZ, maxZ) {
  const r = entity.radius;
  const cx = entity.x;
  const cz = entity.z;
  const closestX = clamp(cx, minX, maxX);
  const closestZ = clamp(cz, minZ, maxZ);
  const dx = cx - closestX;
  const dz = cz - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= r * r) return;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const pen = r - dist;
    entity.x += (dx / dist) * pen;
    entity.z += (dz / dist) * pen;
  } else {
    // Center is inside box; push out along shortest axis
    const left = cx - minX;
    const right = maxX - cx;
    const back = cz - minZ;
    const front = maxZ - cz;
    const m = Math.min(left, right, back, front);
    if (m === left) entity.x = minX - r;
    else if (m === right) entity.x = maxX + r;
    else if (m === back) entity.z = minZ - r;
    else entity.z = maxZ + r;
  }
}

function pushCircleOutOfBlock2D(entity, b) {
  if (!b.rotY) {
    pushCircleOutOfBox2D(entity, b.min[0], b.max[0], b.min[2], b.max[2]);
    return;
  }
  const cos = b.cosY ?? Math.cos(b.rotY);
  const sin = b.sinY ?? Math.sin(b.rotY);
  const dxW = entity.x - b.cx;
  const dzW = entity.z - b.cz;
  const lx = dxW * cos - dzW * sin;
  const lz = dxW * sin + dzW * cos;

  const closestX = clamp(lx, -b.halfX, b.halfX);
  const closestZ = clamp(lz, -b.halfZ, b.halfZ);
  const dxL = lx - closestX;
  const dzL = lz - closestZ;
  const r = entity.radius;
  const distSq = dxL * dxL + dzL * dzL;
  if (distSq >= r * r) return;

  let pushLX = 0;
  let pushLZ = 0;
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const pen = r - dist;
    pushLX = (dxL / dist) * pen;
    pushLZ = (dzL / dist) * pen;
  } else {
    const left = lx + b.halfX;
    const right = b.halfX - lx;
    const back = lz + b.halfZ;
    const front = b.halfZ - lz;
    const m = Math.min(left, right, back, front);
    if (m === left) pushLX = -b.halfX - r - lx;
    else if (m === right) pushLX = b.halfX + r - lx;
    else if (m === back) pushLZ = -b.halfZ - r - lz;
    else pushLZ = b.halfZ + r - lz;
  }

  entity.x += pushLX * cos + pushLZ * sin;
  entity.z += -pushLX * sin + pushLZ * cos;
}

export function overlapsBlockXZ(x, z, r, b) {
  if (
    x + r <= b.min[0] ||
    x - r >= b.max[0] ||
    z + r <= b.min[2] ||
    z - r >= b.max[2]
  ) {
    return false;
  }
  if (!b.rotY) return true;
  const cos = b.cosY ?? Math.cos(b.rotY);
  const sin = b.sinY ?? Math.sin(b.rotY);
  const dx = x - b.cx;
  const dz = z - b.cz;
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return (
    lx + r > -b.halfX &&
    lx - r < b.halfX &&
    lz + r > -b.halfZ &&
    lz - r < b.halfZ
  );
}

function resolveHorizontalCollisions(entity, map) {
  const stepUp = 0.48;
  const h = entity.height;
  const yBottom = entity.y;
  const yTop = yBottom + h;

  for (let iter = 0; iter < 2; iter++) {
    // Solid map blocks
    for (let i = 0; i < map.blocks.length; i++) {
      const b = map.blocks[i];
      if (yBottom + stepUp >= b.max[1]) continue;
      if (yTop <= b.min[1] + 0.05) continue;
      pushCircleOutOfBlock2D(entity, b);
    }

    // Ramp vertical side/back walls when entity is below the ramp surface
    for (let i = 0; i < map.ramps.length; i++) {
      const r = map.ramps[i];
      if (yTop <= r.yLow + 0.05 || yBottom >= r.yHigh) continue;
      const surfY = getRampSurfaceY(r, entity.x, entity.z, entity.radius);
      if (surfY !== null && yBottom + 0.65 < surfY) {
        pushCircleOutOfBox2D(entity, r.xMin, r.xMax, r.zMin, r.zMax);
      }
    }

    // Clamp to arena bounds
    const bound = map.halfSize - entity.radius;
    entity.x = clamp(entity.x, -bound, bound);
    entity.z = clamp(entity.z, -bound, bound);
  }
}

export function resolveEntityMovement(entity, map, dt) {
  const wasOnGround = entity.onGround;
  const prevY = entity.y;

  // Substep horizontal displacement to avoid tunneling at high slide/jump-pad speeds
  const totalDx = entity.vx * dt;
  const totalDz = entity.vz * dt;
  const horizDist = Math.hypot(totalDx, totalDz);
  const steps = Math.max(1, Math.ceil(horizDist / (entity.radius * 0.45)));

  for (let s = 0; s < steps; s++) {
    entity.x += totalDx / steps;
    entity.z += totalDz / steps;
    resolveHorizontalCollisions(entity, map);
  }

  // Gravity & Vertical motion
  entity.vy -= GRAVITY * dt;
  entity.y += entity.vy * dt;

  const r = entity.radius * 0.85;
  let groundY = -999;

  // Supporting blocks
  for (let i = 0; i < map.blocks.length; i++) {
    const b = map.blocks[i];
    if (overlapsBlockXZ(entity.x, entity.z, r, b)) {
      if (b.max[1] <= prevY + 0.56 && b.max[1] > groundY) {
        groundY = b.max[1];
      }
      // Ceiling check
      if (b.min[1] >= prevY + entity.height - 0.15 && entity.y + entity.height > b.min[1]) {
        entity.y = b.min[1] - entity.height;
        if (entity.vy > 0) entity.vy = 0;
      }
    }
  }

  // Supporting ramps
  for (let i = 0; i < map.ramps.length; i++) {
    const ramp = map.ramps[i];
    const surfY = getRampSurfaceY(ramp, entity.x, entity.z, entity.radius * 0.45);
    if (surfY !== null && surfY <= prevY + 0.65 && surfY > groundY) {
      groundY = surfY;
    }
  }

  // Ground snap / ramp stickiness
  if (entity.y <= groundY + 0.01 && entity.vy <= 0.5) {
    entity.y = groundY;
    entity.vy = 0;
    entity.onGround = true;
  } else if (wasOnGround && entity.vy <= 0 && entity.y - groundY > 0 && entity.y - groundY <= 0.34) {
    entity.y = groundY;
    entity.vy = 0;
    entity.onGround = true;
  } else {
    entity.onGround = false;
  }

  // Jump Pads
  let jumpPadTriggered = false;
  for (let i = 0; i < map.jumpPads.length; i++) {
    const pad = map.jumpPads[i];
    if (
      Math.hypot(entity.x - pad.x, entity.z - pad.z) <= pad.radius + 0.25 &&
      Math.abs(entity.y - pad.y) <= 0.6
    ) {
      entity.vy = pad.boostVy;
      entity.vx += pad.boostVx;
      entity.vz += pad.boostVz;
      entity.onGround = false;
      entity.y = pad.y + 0.12;
      jumpPadTriggered = true;
      break;
    }
  }

  return { jumpPadTriggered };
}

export function raycastMap(origin, dir, map, maxDist = 200) {
  let closest = null;
  let bestT = maxDist;

  for (let i = 0; i < map.blocks.length; i++) {
    const b = map.blocks[i];
    const hit = b.rotY ? rayVsOBB(origin, dir, b, bestT) : rayVsAABB(origin, dir, b.min, b.max, bestT);
    if (hit && hit.t < bestT) {
      bestT = hit.t;
      closest = hit;
    }
  }

  for (let i = 0; i < map.ramps.length; i++) {
    const tris = map.ramps[i].triangles;
    for (let k = 0; k < tris.length; k++) {
      const tri = tris[k];
      const hit = rayVsTriangle(origin, dir, tri[0], tri[1], tri[2], bestT);
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        closest = hit;
      }
    }
  }

  if (!closest) return null;
  return {
    t: closest.t,
    nx: closest.nx,
    ny: closest.ny,
    nz: closest.nz,
    x: origin[0] + dir[0] * closest.t,
    y: origin[1] + dir[1] * closest.t,
    z: origin[2] + dir[2] * closest.t,
  };
}

export function raycastActors(origin, dir, actors, maxDist, ignoreId) {
  let best = null;
  let bestT = maxDist;

  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (!a.alive || a.id === ignoreId) continue;

    const headCenter = [a.x, a.y + (a.crouching ? 1.12 : 1.54), a.z];
    const headHit = rayVsSphere(origin, dir, headCenter, 0.25, bestT);
    if (headHit && headHit.t < bestT) {
      bestT = headHit.t;
      best = {
        actor: a,
        t: headHit.t,
        headshot: true,
        nx: headHit.nx,
        ny: headHit.ny,
        nz: headHit.nz,
        x: origin[0] + dir[0] * headHit.t,
        y: origin[1] + dir[1] * headHit.t,
        z: origin[2] + dir[2] * headHit.t,
      };
    }

    const bodyMin = [a.x - 0.30, a.y + 0.02, a.z - 0.30];
    const bodyMax = [a.x + 0.30, a.y + (a.crouching ? 1.06 : 1.38), a.z + 0.30];
    const bodyHit = rayVsAABB(origin, dir, bodyMin, bodyMax, bestT);
    // Only register body hit if strictly closer than head hit (with slight head priority)
    if (bodyHit && bodyHit.t < bestT - (best && best.actor === a ? 0.14 : 0)) {
      bestT = bodyHit.t;
      best = {
        actor: a,
        t: bodyHit.t,
        headshot: false,
        nx: bodyHit.nx,
        ny: bodyHit.ny,
        nz: bodyHit.nz,
        x: origin[0] + dir[0] * bodyHit.t,
        y: origin[1] + dir[1] * bodyHit.t,
        z: origin[2] + dir[2] * bodyHit.t,
      };
    }
  }

  return best;
}

export function hasLineOfSight(posA, posB, map) {
  const dx = posB[0] - posA[0];
  const dy = posB[1] - posA[1];
  const dz = posB[2] - posA[2];
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-4) return true;
  const inv = 1 / dist;
  const hit = raycastMap(posA, [dx * inv, dy * inv, dz * inv], map, dist - 0.15);
  return hit === null;
}

export function isWalkableLineClear(x1, z1, y1, x2, z2, y2, map, radius = 0.42) {
  // Sample along segment checking solid blocks at walkable height (including ramps)
  const dist = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(4, Math.ceil(dist / 0.5));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = x1 + (x2 - x1) * t;
    const z = z1 + (z2 - z1) * t;
    let y = y1 + (y2 - y1) * t;
    for (let rIdx = 0; rIdx < map.ramps.length; rIdx++) {
      const sy = getRampSurfaceY(map.ramps[rIdx], x, z, 0.1);
      if (sy !== null && sy > y) y = sy;
    }
    for (let i = 0; i < map.blocks.length; i++) {
      const b = map.blocks[i];
      if (y + 0.5 >= b.max[1] || y + 1.6 <= b.min[1]) continue;
      if (overlapsBlockXZ(x, z, radius, b)) {
        return false;
      }
    }
  }
  return true;
}
