import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

import {
  getForwardVector,
  getRightVector,
  mat4Create,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  projectPoint,
  rayVsAABB,
  rayVsSphere,
  rayVsTriangle,
} from '../src/engine/math.js';
import {
  buildRampGeometry,
  createCylinder,
  createSphere,
  createUnitBox,
} from '../src/engine/meshBuilder.js';
import { MAP_DEFINITIONS, createMapById } from '../src/game/maps.js';
import {
  PLAYER_RADIUS,
  STAND_HEIGHT,
  getRampSurfaceY,
  isWalkableLineClear,
  overlapsBlockXZ,
  raycastActors,
  raycastMap,
  resolveEntityMovement,
} from '../src/game/physics.js';
import { findWaypointPath } from '../src/game/bots.js';
import { FFA_TARGET_KILLS, GameSimulation } from '../src/game/simulation.js';
import { attachRoomRelay } from '../server/roomRelay.js';
import { createAppServer } from '../server/standalone.js';
import {
  MOBILE_BUTTON_DEFS,
  getDefaultMobileLayout,
  loadMobileLayout,
  loadUserSettings,
  saveMobileLayout,
  saveUserSettings,
} from '../src/game/mobileLayout.js';

function assertMeshWindingValid(geom, label) {
  for (let i = 0; i < geom.indices.length; i += 3) {
    const i0 = geom.indices[i] * 3;
    const i1 = geom.indices[i + 1] * 3;
    const i2 = geom.indices[i + 2] * 3;
    const v0 = [geom.positions[i0], geom.positions[i0 + 1], geom.positions[i0 + 2]];
    const v1 = [geom.positions[i1], geom.positions[i1 + 1], geom.positions[i1 + 2]];
    const v2 = [geom.positions[i2], geom.positions[i2 + 1], geom.positions[i2 + 2]];
    const e1 = [v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]];
    const e2 = [v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]];
    const gx = e1[1] * e2[2] - e1[2] * e2[1];
    const gy = e1[2] * e2[0] - e1[0] * e2[2];
    const gz = e1[0] * e2[1] - e1[1] * e2[0];
    const glen = Math.hypot(gx, gy, gz);
    assert.ok(glen > 1e-7, `${label} tri ${i / 3} degenerate`);

    const nx = (geom.normals[i0] + geom.normals[i1] + geom.normals[i2]) / 3;
    const ny = (geom.normals[i0 + 1] + geom.normals[i1 + 1] + geom.normals[i2 + 1]) / 3;
    const nz = (geom.normals[i0 + 2] + geom.normals[i1 + 2] + geom.normals[i2 + 2]) / 3;
    const dot = (gx * nx + gy * ny + gz * nz) / glen;
    assert.ok(dot > 0.9, `${label} tri ${i / 3} inverted winding dot=${dot}`);
  }
}

test('3D math vectors, projection, and ray tests', () => {
  const f = getForwardVector(0, 0);
  assert.deepEqual(f.map((n) => Math.round(n * 1000) / 1000), [0, 0, -1]);

  const r = getRightVector(0);
  assert.deepEqual(r.map((n) => Math.round(n * 1000) / 1000), [1, 0, 0]);

  const proj = mat4Perspective(mat4Create(), Math.PI / 2, 16 / 9, 0.1, 100);
  const view = mat4LookAt(mat4Create(), [0, 2, 5], [0, 2, 0], [0, 1, 0]);
  const vp = mat4Multiply(mat4Create(), proj, view);
  const center = projectPoint([0, 2, 0], vp, 1280, 720);
  assert.equal(center.visible, true);
  assert.ok(Math.abs(center.x - 640) < 0.5);
  assert.ok(Math.abs(center.y - 360) < 0.5);

  const boxHit = rayVsAABB([0, 0, 5], [0, 0, -1], [-1, -1, -1], [1, 1, 1], 50);
  assert.ok(boxHit && Math.abs(boxHit.t - 4) < 1e-5 && boxHit.nz === 1);

  const sphHit = rayVsSphere([0, 0, 5], [0, 0, -1], [0, 0, 0], 1, 50);
  assert.ok(sphHit && Math.abs(sphHit.t - 4) < 1e-5);

  const triHit = rayVsTriangle([0, 0, 5], [0, 0, -1], [-1, -1, 0], [1, -1, 0], [0, 1, 0], 50);
  assert.ok(triHit && Math.abs(triHit.t - 5) < 1e-5);
});

test('Procedural meshes have valid outward CCW triangle winding', () => {
  assertMeshWindingValid(createUnitBox(), 'UnitBox');
  assertMeshWindingValid(createCylinder(12), 'Cylinder');
  assertMeshWindingValid(createSphere(8, 12), 'Sphere');

  const ramp = buildRampGeometry({
    xMin: -2,
    xMax: 2,
    zMin: 0,
    zMax: 6,
    yLow: 0,
    yHigh: 3,
    axis: 'z',
    dir: 1,
  });
  assertMeshWindingValid(ramp.mesh, 'Ramp');
});

test('All 12 maps have clear spawns, pickups, and 100% connected unobstructed waypoint graphs', () => {
  assert.equal(MAP_DEFINITIONS.length, 12, 'Should have 12 total maps');

  for (const def of MAP_DEFINITIONS) {
    const map = createMapById(def.id);
    assert.ok(map.spawns.length >= 8, `${def.id} should have >= 8 spawns`);
    assert.ok(map.pickups.length >= 3, `${def.id} should have pickups`);
    assert.ok(map.ramps.length >= 4, `${def.id} should have ramps`);

    // Check spawns clear blocks & have forward space
    for (const sp of map.spawns) {
      for (const b of map.blocks) {
        if (sp.y + 0.5 >= b.max[1] || sp.y + STAND_HEIGHT <= b.min[1]) continue;
        assert.equal(
          overlapsBlockXZ(sp.x, sp.z, PLAYER_RADIUS, b),
          false,
          `${def.id} spawn (${sp.x}, ${sp.z}) overlaps block`
        );
      }
      const fwd = getForwardVector(sp.yaw, 0);
      const wallHit = raycastMap([sp.x, sp.y + 1.4, sp.z], fwd, map, 4.0);
      assert.equal(wallHit, null, `${def.id} spawn (${sp.x}, ${sp.z}) faces too close to obstacle`);
    }

    // Check waypoint connectivity from node 0
    for (let i = 0; i < map.waypoints.length; i++) {
      const path = findWaypointPath(0, i, map.waypoints);
      assert.equal(path[0], 0, `${def.id} waypoint ${i} unreachable from 0`);
      assert.equal(path[path.length - 1], i, `${def.id} path to ${i} invalid`);
    }

    // Check every waypoint link is clear
    for (let i = 0; i < map.waypoints.length; i++) {
      const a = map.waypoints[i];
      for (const j of a.links) {
        const b = map.waypoints[j];
        const clear = isWalkableLineClear(a.x, a.z, a.y, b.x, b.z, b.y, map, 0.36);
        assert.equal(clear, true, `${def.id} link ${i} (${a.x},${a.z}) -> ${j} (${b.x},${b.z}) blocked`);
      }
    }
  }
});

test('Physics ramp climbing, jump pad boost, and headshot vs bodyshot raycasting', () => {
  const map = createMapById('bastion');

  const entity = {
    x: -23.5,
    y: 0,
    z: -24.5,
    vx: 0,
    vy: 0,
    vz: 7.5,
    radius: PLAYER_RADIUS,
    height: STAND_HEIGHT,
    onGround: true,
  };

  for (let step = 0; step < 80; step++) {
    entity.vz = 7.5;
    resolveEntityMovement(entity, map, 0.02);
  }
  assert.ok(entity.y > 3.1 && entity.y <= 3.25, `Expected entity at catwalk y~3.2, got ${entity.y}`);
  assert.equal(entity.onGround, true);

  const pad = map.jumpPads[0];
  const padEnt = {
    x: pad.x,
    y: pad.y,
    z: pad.z,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: PLAYER_RADIUS,
    height: STAND_HEIGHT,
    onGround: true,
  };
  const padRes = resolveEntityMovement(padEnt, map, 0.016);
  assert.equal(padRes.jumpPadTriggered, true);
  assert.ok(padEnt.vy > 10);

  const rampHit = raycastMap([-23.5, 2.5, -20.0], [0, -1, 0], map, 20);
  const expectedY = getRampSurfaceY(map.ramps[0], -23.5, -20.0);
  assert.ok(rampHit && Math.abs(rampHit.y - expectedY) < 0.02);

  const botTarget = { id: 'b0', alive: true, x: 0, y: 0, z: -10, crouching: false };
  const headHit = raycastActors([0, 1.54, 0], [0, 0, -1], [botTarget], 50, 'player');
  assert.ok(headHit && headHit.headshot === true);

  const bodyHit = raycastActors([0, 0.95, 0], [0, 0, -1], [botTarget], 50, 'player');
  assert.ok(bodyHit && bodyHit.headshot === false);
});

test('Full simulation combat, map switching, slide, reload, weapon swap, and match end', () => {
  const sim = new GameSimulation(null);
  sim.setMap('overpass');
  assert.equal(sim.map.id, 'overpass');
  assert.equal(sim.map.halfSize, 56);

  sim.setMap('bastion');
  sim.resetMatch({
    mapId: 'bastion',
    mode: 'ffa',
    botCount: 4,
    difficulty: 'medium',
    primaryWeapon: 'ar',
  });

  sim.input.forward = true;
  sim.player.onGround = true;
  sim.triggerSlide();
  assert.ok(sim.player.slideTimer > 0.4);
  assert.ok(Math.hypot(sim.player.vx, sim.player.vz) > 14);

  sim.player.slideTimer = 0;
  sim.player.x = 0;
  sim.player.y = 0;
  sim.player.z = -12;
  sim.player.yaw = 0;
  sim.player.pitch = 0;
  sim.player.spawnProtect = 10;
  sim.player.eyeHeight = 1.54;

  const victim = sim.bots[0];
  victim.x = 0;
  victim.y = 0;
  victim.z = -18;
  victim.alive = true;
  victim.spawnProtect = 0;
  victim.hp = 100;

  sim.input.forward = false;
  sim.input.fireHeld = true;
  for (let i = 0; i < 35; i++) {
    if (victim.alive) {
      const dx = victim.x - sim.player.x;
      const dy = victim.y + 1.2 - (sim.player.y + sim.player.eyeHeight);
      const dz = victim.z - sim.player.z;
      sim.player.yaw = Math.atan2(dx, -dz);
      sim.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    }
    sim.step(0.03, true);
  }
  sim.input.fireHeld = false;

  assert.ok(sim.player.damageDealt > 0);
  assert.ok(sim.player.kills >= 1);
  assert.ok(sim.killfeed.length >= 1);

  sim.player.spawnProtect = 10;
  sim.switchSlot(1);
  assert.equal(sim.player.activeSlot, 1);
  sim.player.slots[1].ammo = 3;
  sim.triggerReload();
  assert.ok(sim.player.reloadTimer > 0);
  for (let i = 0; i < 60; i++) sim.step(0.03, true);
  assert.equal(sim.player.slots[1].ammo, 14);

  for (let i = 0; i < 150; i++) {
    sim.step(0.033, true);
  }
  for (const bot of sim.bots) {
    assert.ok(Number.isFinite(bot.x) && Number.isFinite(bot.y) && Number.isFinite(bot.z));
    assert.ok(Math.abs(bot.x) <= sim.map.halfSize && Math.abs(bot.z) <= sim.map.halfSize);
  }

  sim.player.kills = FFA_TARGET_KILLS;
  sim.step(0.016, true);
  assert.equal(sim.matchEnded, true);
  assert.match(sim.winnerText, /VICTORY/);
});

test('HUD hides enemy HP and only exposes TDM teammates HP', () => {
  const sim = new GameSimulation(null);
  sim.lastViewProj = mat4Multiply(
    mat4Create(),
    mat4Perspective(mat4Create(), Math.PI / 2, 16 / 9, 0.1, 200),
    mat4LookAt(mat4Create(), [0, 1.56, 0], [0, 1.56, -10], [0, 1, 0])
  );
  sim.viewportWidth = 1280;
  sim.viewportHeight = 720;

  // TDM test: 1 blue teammate and 1 red enemy directly ahead
  sim.resetMatch({ mapId: 'bastion', mode: 'tdm', botCount: 4, difficulty: 'easy', primaryWeapon: 'ar' });
  sim.player.x = 0;
  sim.player.y = 0;
  sim.player.z = 0;
  sim.player.yaw = 0;
  sim.player.pitch = 0;

  const ally = sim.bots.find((b) => b.team === 'blue');
  const enemy = sim.bots.find((b) => b.team === 'red');
  ally.x = -1.5; ally.y = 0; ally.z = -10; ally.alive = true; ally.hp = 64;
  enemy.x = 1.5; enemy.y = 0; enemy.z = -10; enemy.alive = true; enemy.hp = 42;

  const hudTdm = sim.getHudSnapshot();
  assert.ok(hudTdm.nameplates.some((np) => np.id === ally.id && np.isAlly === true && np.hpPct === 64));
  assert.equal(hudTdm.nameplates.some((np) => np.id === enemy.id), false, 'Enemy nameplate/HP must stay hidden');

  // FFA test: zero enemy nameplates/HP shown
  sim.resetMatch({ mapId: 'bastion', mode: 'ffa', botCount: 2, difficulty: 'easy', primaryWeapon: 'ar' });
  sim.player.x = 0; sim.player.y = 0; sim.player.z = 0; sim.player.yaw = 0;
  sim.bots[0].x = 0; sim.bots[0].y = 0; sim.bots[0].z = -10; sim.bots[0].alive = true;
  const hudFfa = sim.getHudSnapshot();
  assert.equal(hudFfa.nameplates.length, 0);
});

test('Mobile analog joystick, touch look, and optional auto-fire work cleanly', () => {
  const sim = new GameSimulation(null);
  sim.resetMatch({ mapId: 'bastion', mode: 'ffa', botCount: 2, difficulty: 'easy', primaryWeapon: 'ar' });
  sim.updateConfig({ mobileControls: true, touchSensitivity: 1.5, mobileAutoFire: true });

  sim.player.x = 0;
  sim.player.y = 0;
  sim.player.z = -11;
  sim.player.yaw = 0;
  sim.player.pitch = 0;
  sim.player.spawnProtect = 0;

  // Touch look updates yaw/pitch
  sim.applyTouchLook(20, -10);
  assert.ok(sim.player.yaw > 0.05);
  assert.ok(sim.player.pitch > 0.02);

  // Reset aim straight at enemy bot and test analog forward + auto-fire
  sim.player.yaw = 0;
  sim.player.pitch = 0;
  sim.bots[0].x = 0;
  sim.bots[0].y = 0;
  sim.bots[0].z = -18;
  sim.bots[0].alive = true;
  sim.bots[0].spawnProtect = 0;
  sim.bots[0].hp = 100;

  sim.input.analogForward = 1.0;
  sim.input.analogRight = 0.0;
  const startZ = sim.player.z;
  for (let i = 0; i < 15; i++) sim.step(0.03, true);

  assert.ok(sim.player.z < startZ - 1.5, 'Analog joystick moves player forward');
  assert.ok(sim.player.shotsFired > 0, 'Auto-fire fires when crosshair aligns with enemy');
});

test('WebSocket room relay creates rooms, joins by code, and relays match packets', async () => {
  const server = http.createServer();
  attachRoomRelay(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  const connectWS = () =>
    new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      const queue = [];
      ws.addEventListener('message', (ev) => queue.push(JSON.parse(ev.data)));
      ws.addEventListener('open', () => resolve({ ws, queue }));
      ws.addEventListener('error', reject);
    });

  const nextMsg = async (conn, pred) => {
    const start = Date.now();
    while (Date.now() - start < 2000) {
      const idx = conn.queue.findIndex(pred);
      if (idx !== -1) return conn.queue.splice(idx, 1)[0];
      await new Promise((r) => setTimeout(r, 15));
    }
    throw new Error('Timeout waiting for WS message');
  };

  const host = await connectWS();
  const peer = await connectWS();

  try {
    host.ws.send(JSON.stringify({ type: 'create_room', name: 'Alpha', mapId: 'overpass', mode: 'ffa' }));
    const created = await nextMsg(host, (m) => m.type === 'room_created');
    assert.ok(created.room.code.length === 5);
    assert.equal(created.room.mapId, 'overpass');

    peer.ws.send(JSON.stringify({ type: 'join_room', code: created.room.code, name: 'Bravo' }));
    const joined = await nextMsg(peer, (m) => m.type === 'room_joined');
    assert.equal(joined.room.players.length, 2);

    const hostSawPeer = await nextMsg(host, (m) => m.type === 'peer_joined');
    assert.equal(hostSawPeer.player.name, 'Bravo');

    // Start match and relay state
    host.ws.send(JSON.stringify({ type: 'start_match' }));
    const peerStarted = await nextMsg(peer, (m) => m.type === 'match_started');
    assert.equal(peerStarted.room.phase, 'playing');

    peer.ws.send(JSON.stringify({ type: 'to_host', payload: { t: 'state', x: 5, y: 0, z: -3 } }));
    const relayed = await nextMsg(host, (m) => m.type === 'from_peer');
    assert.equal(relayed.payload.x, 5);
  } finally {
    host.ws.close();
    peer.ws.close();
    server.close();
  }
});

test('Production standalone server serves dist/ and /health alongside /ws relay', async () => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  try {
    const healthRes = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);

    const htmlRes = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(htmlRes.status, 200);
    const htmlText = await htmlRes.text();
    assert.match(htmlText, /DEADREACT/);
  } finally {
    server.close();
  }
});

test('Host compact world + meta packets sync client state and dead-reckoning', () => {
  const hostSim = new GameSimulation(null);
  const clientSim = new GameSimulation(null);

  const sentToClients = [];
  const sentToHost = [];

  const mockHostNet = {
    clientId: 'p_1',
    mode: 'ws',
    pingMs: 32,
    onEvent: () => () => {},
    broadcastFromHost: (payload) => sentToClients.push(payload),
    sendToHost: () => {},
  };
  const mockClientNet = {
    clientId: 'p_2',
    mode: 'ws',
    pingMs: 38,
    onEvent: () => () => {},
    broadcastFromHost: () => {},
    sendToHost: (payload) => sentToHost.push(payload),
  };

  const room = {
    code: 'FAST1',
    hostId: 'p_1',
    mapId: 'bastion',
    mode: 'ffa',
    fillBots: false,
    botCount: 0,
    difficulty: 'medium',
    players: [
      { id: 'p_1', name: 'HostPlayer', team: 'ffa', weaponId: 'ar' },
      { id: 'p_2', name: 'JoinPlayer', team: 'ffa', weaponId: 'sniper' },
    ],
  };

  hostSim.setMultiplayerSession('host', mockHostNet, room);
  clientSim.setMultiplayerSession('client', mockClientNet, room);

  hostSim.player.x = 4;
  hostSim.player.z = -5;
  hostSim.player.yaw = Math.PI / 2;
  hostSim.input.forward = true;
  hostSim.player.vx = 8.0;
  hostSim.player.kills = 3;
  hostSim.metaDirty = true;

  hostSim.step(0.045, true);
  assert.ok(sentToClients.some((p) => p.t === 'w'));
  assert.ok(sentToClients.some((p) => p.t === 'm'));

  for (const pkt of sentToClients) {
    clientSim._clientHandleHostMsg(pkt);
  }
  clientSim.step(0.033, true);

  const hostRemote = clientSim.remoteActors.get('p_1');
  assert.ok(hostRemote, 'Client should receive host actor via compact world packet');
  assert.equal(hostRemote.kills, 3);
  assert.ok(hostRemote.targetVx > 5.0);
});

test('Mobile layout defaults cover all touch buttons and initialize in simulation', () => {
  const layout = loadMobileLayout();
  for (const def of MOBILE_BUTTON_DEFS) {
    assert.ok(layout[def.id], `Missing layout entry for ${def.id}`);
    assert.equal(typeof layout[def.id].x, 'number');
    assert.equal(typeof layout[def.id].y, 'number');
    assert.equal(typeof layout[def.id].scale, 'number');
    assert.equal(typeof layout[def.id].alpha, 'number');
    assert.equal(layout[def.id].visible, true);
  }
  const sim = new GameSimulation(null);
  assert.deepEqual(Object.keys(sim.config.mobileLayout), Object.keys(getDefaultMobileLayout()));
});

test('User settings and per-button scale/opacity persist cleanly to storage', () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };

  saveUserSettings(
    {
      mobileControls: true,
      touchSensitivity: 2.15,
      mobileBtnScale: 1.35,
      mobileAutoFire: true,
      fov: 96,
      volume: 0.45,
      playerName: 'Ranger',
    },
    mockStorage
  );
  const loaded = loadUserSettings(mockStorage);
  assert.equal(loaded.mobileControls, true);
  assert.equal(loaded.touchSensitivity, 2.15);
  assert.equal(loaded.mobileBtnScale, 1.35);
  assert.equal(loaded.mobileAutoFire, true);
  assert.equal(loaded.fov, 96);
  assert.equal(loaded.volume, 0.45);
  assert.equal(loaded.playerName, 'Ranger');

  const customLayout = getDefaultMobileLayout();
  customLayout.fire = { x: 0.85, y: 0.72, visible: true, scale: 1.5, alpha: 0.7 };
  customLayout.jump = { x: 0.9, y: 0.5, visible: false, scale: 99, alpha: 0.01 };
  saveMobileLayout(customLayout, mockStorage);

  const loadedLayout = loadMobileLayout(mockStorage);
  assert.equal(loadedLayout.fire.scale, 1.5);
  assert.equal(loadedLayout.fire.alpha, 0.7);
  assert.equal(loadedLayout.jump.visible, false);
  assert.equal(loadedLayout.jump.scale, 1.75);
  assert.equal(loadedLayout.jump.alpha, 0.35);
});

test('Viewmodel equip raise, look sway, strafe roll, and ejected brass shell casings animate properly', () => {
  const sim = new GameSimulation(null);
  sim.switchSlot(1);
  let rs = sim.getRenderState('playing');
  assert.ok(rs.viewmodel.equipProgress < 0.25, 'Weapon switch should trigger equip raise transition');

  for (let i = 0; i < 12; i++) sim.step(0.03, true);
  rs = sim.getRenderState('playing');
  assert.equal(rs.viewmodel.equipProgress, 1);

  sim.applyMouseDelta(60, -40);
  rs = sim.getRenderState('playing');
  assert.ok(Math.abs(rs.viewmodel.swayX) > 0.0005 && Math.abs(rs.viewmodel.swayY) > 0.0005);

  sim.input.right = true;
  for (let i = 0; i < 6; i++) sim.step(0.025, true);
  rs = sim.getRenderState('playing');
  assert.ok(Math.abs(rs.cameraRoll) > 0.001, 'Strafing should induce camera roll');
  sim.input.right = false;

  sim.input.fireHeld = true;
  sim.step(0.02, true);
  assert.ok(sim.particles.some((pt) => pt.isShell && pt.spec > 0.8), 'Firing should eject brass shell casing');
});

test('Iron Yard angled hollow containers, ramps, skill jumps, and map sync maintain 1:1 collision', () => {
  const map = createMapById('ironyard');
  assert.equal(map.spawns.length, 12, 'Iron Yard should have 12 tactical spawns');

  // Verify oriented blocks exist and fire ray passes cleanly along angled container axis while blocking walls
  const rotatedWalls = map.blocks.filter((b) => Math.abs(b.rotY || 0) > 0.1);
  assert.ok(rotatedWalls.length >= 6, 'Should include oriented walls for 2 hollow angled containers');

  // Ray through Red container axis (offset corridor from (-28.9, -21.75) to (-24.6, -11.6)) should stay unobstructed
  const dx = -24.6 - -28.9;
  const dz = -11.6 - -21.75;
  const len = Math.hypot(dx, dz);
  const throughHit = raycastMap([-28.9, 1.4, -21.75], [dx / len, 0, dz / len], map, len);
  assert.equal(throughHit, null, 'Bullets must pass cleanly through angled hollow container interior');

  // Ray fired sideways directly into the Red angled container side wall (-27.2, -16.5) must hit at wall distance < 4m
  const sideHit = raycastMap([-23.2, 1.4, -18.0], [-0.921, 0, 0.389], map, 6.0);
  assert.ok(sideHit && sideHit.t < 3.6, 'Bullets must hit angled shipping container side wall');

  // Entity walking into Mid South ramp climbs smoothly to Central Control Deck (y = 3.2)
  const runner = {
    x: 0,
    y: 0,
    z: 14.2,
    vx: 0,
    vy: 0,
    vz: -8.5,
    radius: PLAYER_RADIUS,
    height: STAND_HEIGHT,
    onGround: true,
  };
  for (let i = 0; i < 70; i++) {
    runner.vz = -8.5;
    resolveEntityMovement(runner, map, 0.02);
  }
  assert.ok(runner.y > 3.1 && runner.y <= 3.25, `Expected Mid deck y~3.2, got ${runner.y}`);
});
