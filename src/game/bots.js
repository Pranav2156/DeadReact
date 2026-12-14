import { clamp, lerpAngle, wrapAngle } from '../engine/math.js';
import {
  PLAYER_RADIUS,
  STAND_HEIGHT,
  CROUCH_HEIGHT,
  hasLineOfSight,
  resolveEntityMovement,
} from './physics.js';
import { WEAPONS } from './weapons.js';

export const BOT_NAMES = [
  'Viper',
  'Kestrel',
  'NeonFox',
  'GhostByte',
  'Specter',
  'Riptide',
  'Cobalt',
  'Stryker',
  'Valkyrie',
  'Nova',
  'Talon',
  'Maverick',
];

const BOT_COLORS = [
  [0.92, 0.3, 0.28, 1],
  [0.95, 0.56, 0.16, 1],
  [0.64, 0.34, 0.92, 1],
  [0.16, 0.78, 0.56, 1],
  [0.92, 0.26, 0.62, 1],
  [0.88, 0.76, 0.2, 1],
  [0.24, 0.62, 0.96, 1],
  [0.85, 0.42, 0.24, 1],
  [0.32, 0.85, 0.85, 1],
];

export const DIFFICULTY_CONFIG = {
  easy: {
    label: 'Chill',
    reactionTime: 0.42,
    aimSpeed: 5.5,
    spreadBonus: 0.082,
    burstMin: 0.25,
    burstMax: 0.55,
    dodgeChance: 0.15,
    speedMult: 0.86,
  },
  medium: {
    label: 'Tactical',
    reactionTime: 0.24,
    aimSpeed: 9.0,
    spreadBonus: 0.044,
    burstMin: 0.3,
    burstMax: 0.75,
    dodgeChance: 0.38,
    speedMult: 0.96,
  },
  hard: {
    label: 'Sweaty',
    reactionTime: 0.12,
    aimSpeed: 14.5,
    spreadBonus: 0.022,
    burstMin: 0.35,
    burstMax: 0.95,
    dodgeChance: 0.65,
    speedMult: 1.04,
  },
};

export function findNearestWaypoint(x, y, z, waypoints) {
  let bestIdx = 0;
  let bestScore = Infinity;
  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    const d = Math.hypot(wp.x - x, (wp.y - y) * 2.8, wp.z - z);
    if (d < bestScore) {
      bestScore = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function findWaypointPath(startIdx, goalIdx, waypoints) {
  if (startIdx === goalIdx) return [goalIdx];
  const dist = new Float32Array(waypoints.length).fill(Infinity);
  const prev = new Int32Array(waypoints.length).fill(-1);
  const visited = new Uint8Array(waypoints.length);
  dist[startIdx] = 0;

  for (let iter = 0; iter < waypoints.length; iter++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < waypoints.length; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === goalIdx) break;
    visited[u] = 1;

    const wu = waypoints[u];
    for (let k = 0; k < wu.links.length; k++) {
      const v = wu.links[k];
      if (visited[v]) continue;
      const wv = waypoints[v];
      const cost = Math.hypot(wv.x - wu.x, wv.y - wu.y, wv.z - wu.z);
      if (dist[u] + cost < dist[v]) {
        dist[v] = dist[u] + cost;
        prev[v] = u;
      }
    }
  }

  const path = [];
  let cur = goalIdx;
  while (cur !== -1) {
    path.push(cur);
    if (cur === startIdx) break;
    cur = prev[cur];
  }
  path.reverse();
  return path.length > 0 && path[0] === startIdx ? path : [goalIdx];
}

export function createBot(index, team, weaponPool = ['ar', 'smg', 'shotgun', 'sniper']) {
  const weaponId = weaponPool[index % weaponPool.length];
  const weapon = WEAPONS[weaponId];
  return {
    id: `bot_${index}`,
    isPlayer: false,
    name: BOT_NAMES[index % BOT_NAMES.length],
    team, // 'ffa', 'blue', 'red'
    accentColor: BOT_COLORS[index % BOT_COLORS.length],
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    radius: PLAYER_RADIUS,
    height: STAND_HEIGHT,
    onGround: true,
    crouching: false,

    hp: 100,
    maxHp: 100,
    shield: 0,
    maxShield: 50,
    alive: true,
    respawnTimer: 0,
    deathTimer: 0,
    spawnProtect: 0,

    weaponId,
    ammo: weapon.magSize,
    reloadTimer: 0,
    fireCooldown: 0,
    recoil: 0,
    muzzleTimer: 0,
    hitFlash: 0,

    walkPhase: Math.random() * Math.PI * 2,
    moveSpeed: 0,

    // Stats
    kills: 0,
    deaths: 0,
    assists: 0,
    headshots: 0,
    damageDealt: 0,

    // AI state
    path: [],
    pathIdx: 0,
    repathTimer: 0,
    targetId: null,
    reactionTimer: 0,
    strafeDir: Math.random() < 0.5 ? -1 : 1,
    strafeTimer: 0.6 + Math.random(),
    burstTimer: 0.5,
    burstPause: 0,
    stuckTimer: 0,
    lastCheckX: 0,
    lastCheckZ: 0,
  };
}

export function updateBotAI(bot, dt, context) {
  const { map, actors, pickups, difficulty, fireWeaponCallback } = context;
  const diff = DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG.medium;
  const weapon = WEAPONS[bot.weaponId];

  if (!bot.alive) {
    bot.deathTimer = Math.max(0, bot.deathTimer - dt);
    bot.respawnTimer -= dt;
    return;
  }

  bot.spawnProtect = Math.max(0, bot.spawnProtect - dt);
  bot.hitFlash = Math.max(0, bot.hitFlash - dt);
  bot.muzzleTimer = Math.max(0, bot.muzzleTimer - dt);
  bot.recoil = Math.max(0, bot.recoil - dt * 5.0);
  bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);

  if (bot.reloadTimer > 0) {
    bot.reloadTimer -= dt;
    if (bot.reloadTimer <= 0) {
      bot.ammo = weapon.magSize;
    }
  } else if (bot.ammo <= 0) {
    bot.reloadTimer = weapon.reloadTime;
  }

  // 1. Target scanning (visible enemies)
  const botEye = [bot.x, bot.y + 1.45, bot.z];
  let bestEnemy = null;
  let bestScore = Infinity;

  for (let i = 0; i < actors.length; i++) {
    const other = actors[i];
    if (!other.alive || other.id === bot.id) continue;
    if (bot.team !== 'ffa' && other.team === bot.team) continue;

    const dist = Math.hypot(other.x - bot.x, other.y - bot.y, other.z - bot.z);
    if (dist > 76) continue;

    const targetChest = [other.x, other.y + (other.crouching ? 0.78 : 1.15), other.z];
    if (!hasLineOfSight(botEye, targetChest, map)) continue;

    // Prefer closer or low-HP targets
    const score = dist - (100 - other.hp) * 0.08;
    if (score < bestScore) {
      bestScore = score;
      bestEnemy = other;
    }
  }

  if (bestEnemy) {
    if (bot.targetId !== bestEnemy.id) {
      bot.targetId = bestEnemy.id;
      bot.reactionTimer = diff.reactionTime;
    }
  } else {
    bot.targetId = null;
  }

  // 2. Navigation & Movement Decision
  bot.repathTimer -= dt;
  bot.strafeTimer -= dt;
  if (bot.strafeTimer <= 0) {
    bot.strafeTimer = 0.45 + Math.random() * 0.9;
    bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
    if (bestEnemy && Math.random() < diff.dodgeChance * 0.45) {
      bot.crouching = !bot.crouching;
    } else if (!bestEnemy) {
      bot.crouching = false;
    }
  }
  bot.height = bot.crouching ? CROUCH_HEIGHT : STAND_HEIGHT;

  let moveDirX = 0;
  let moveDirZ = 0;
  let desiredSpeed = (bot.crouching ? 4.4 : 7.0) * weapon.moveMult * diff.speedMult;

  if (bestEnemy) {
    const dx = bestEnemy.x - bot.x;
    const dy = bestEnemy.y + (bestEnemy.crouching ? 0.9 : 1.32) - (bot.y + 1.45);
    const dz = bestEnemy.z - bot.z;
    const horizDist = Math.hypot(dx, dz) || 0.001;

    // Smooth aim tracking
    const targetYaw = Math.atan2(dx, -dz);
    const targetPitch = clamp(Math.atan2(dy, horizDist), -1.1, 1.1);
    bot.yaw = wrapAngle(lerpAngle(bot.yaw, targetYaw, 1 - Math.exp(-diff.aimSpeed * dt)));
    bot.pitch = bot.pitch + (targetPitch - bot.pitch) * (1 - Math.exp(-diff.aimSpeed * dt));

    // Tactical spacing & strafing
    const idealMin = bot.weaponId === 'shotgun' ? 4 : bot.weaponId === 'smg' ? 7 : bot.weaponId === 'sniper' ? 18 : 11;
    const idealMax = bot.weaponId === 'shotgun' ? 10 : bot.weaponId === 'smg' ? 14 : bot.weaponId === 'sniper' ? 32 : 20;

    const fwdX = dx / horizDist;
    const fwdZ = dz / horizDist;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    let radial = 0;
    if (horizDist > idealMax) radial = 0.7;
    else if (horizDist < idealMin) radial = -0.65;

    moveDirX = fwdX * radial + rightX * bot.strafeDir * 0.85;
    moveDirZ = fwdZ * radial + rightZ * bot.strafeDir * 0.85;

    // Occasional jump dodge in gunfights on hard/medium
    if (bot.onGround && Math.random() < diff.dodgeChance * 0.35 * dt) {
      bot.vy = 8.4;
      bot.onGround = false;
    }

    // Firing logic
    bot.reactionTimer = Math.max(0, bot.reactionTimer - dt);
    const aimDelta = Math.abs(wrapAngle(targetYaw - bot.yaw)) + Math.abs(targetPitch - bot.pitch);

    if (bot.reactionTimer <= 0 && bot.reloadTimer <= 0 && bot.ammo > 0 && aimDelta < 0.38) {
      if (bot.burstPause > 0) {
        bot.burstPause -= dt;
      } else {
        bot.burstTimer -= dt;
        if (bot.fireCooldown <= 0) {
          bot.ammo--;
          bot.fireCooldown = 1 / weapon.fireRate;
          bot.recoil = 1.0;
          bot.muzzleTimer = 0.055;

          const totalSpread = weapon.adsSpread + diff.spreadBonus + (bot.moveSpeed > 2 ? 0.012 : 0);
          fireWeaponCallback(bot, weapon, totalSpread);

          if (!weapon.auto || bot.burstTimer <= 0) {
            bot.burstPause = 0.14 + Math.random() * 0.24;
            bot.burstTimer = diff.burstMin + Math.random() * (diff.burstMax - diff.burstMin);
          }
        }
      }
    }
  } else {
    // Roam / seek pickup / hunt via waypoint graph
    if (bot.repathTimer <= 0 || bot.pathIdx >= bot.path.length) {
      const startWp = findNearestWaypoint(bot.x, bot.y, bot.z, map.waypoints);
      let goalWp = Math.floor(Math.random() * map.waypoints.length);

      // If hurt, seek nearest active health/shield pickup
      if (bot.hp < 55) {
        const activeHp = pickups.find((p) => p.active && p.type === 'health');
        if (activeHp) {
          goalWp = findNearestWaypoint(activeHp.x, activeHp.y, activeHp.z, map.waypoints);
        }
      } else if (Math.random() < 0.65) {
        // Gravitate toward enemy sectors
        const enemies = actors.filter((a) => a.alive && a.id !== bot.id && (bot.team === 'ffa' || a.team !== bot.team));
        if (enemies.length > 0) {
          const pick = enemies[Math.floor(Math.random() * enemies.length)];
          goalWp = findNearestWaypoint(pick.x, pick.y, pick.z, map.waypoints);
        }
      }

      bot.path = findWaypointPath(startWp, goalWp, map.waypoints);
      bot.pathIdx = 0;
      bot.repathTimer = 3.2 + Math.random() * 2.0;
    }

    const wpIdx = bot.path[bot.pathIdx];
    const wp = map.waypoints[wpIdx];
    if (wp) {
      const dx = wp.x - bot.x;
      const dz = wp.z - bot.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.35) {
        bot.pathIdx++;
      } else {
        moveDirX = dx / d;
        moveDirZ = dz / d;
        const lookYaw = Math.atan2(dx, -dz);
        bot.yaw = wrapAngle(lerpAngle(bot.yaw, lookYaw, 1 - Math.exp(-6.0 * dt)));
        bot.pitch = bot.pitch * Math.exp(-6.0 * dt);
      }
    }
  }

  // Normalize horizontal movement
  const mLen = Math.hypot(moveDirX, moveDirZ);
  if (mLen > 0.01) {
    moveDirX /= mLen;
    moveDirZ /= mLen;
  }

  // Smooth acceleration
  const accel = bot.onGround ? 14 : 6;
  bot.vx += (moveDirX * desiredSpeed - bot.vx) * Math.min(1, accel * dt);
  bot.vz += (moveDirZ * desiredSpeed - bot.vz) * Math.min(1, accel * dt);

  resolveEntityMovement(bot, map, dt);

  bot.moveSpeed = Math.hypot(bot.vx, bot.vz);
  if (bot.onGround && bot.moveSpeed > 0.4) {
    bot.walkPhase += bot.moveSpeed * dt * 1.45;
  }

  // Anti-stuck check
  bot.stuckTimer += dt;
  if (bot.stuckTimer >= 0.75) {
    const moved = Math.hypot(bot.x - bot.lastCheckX, bot.z - bot.lastCheckZ);
    if (moved < 0.35 && desiredSpeed > 1.0 && !bestEnemy) {
      bot.path = [];
      bot.repathTimer = 0;
      if (bot.onGround) {
        bot.vy = 8.4;
        bot.onGround = false;
      }
    }
    bot.lastCheckX = bot.x;
    bot.lastCheckZ = bot.z;
    bot.stuckTimer = 0;
  }
}
