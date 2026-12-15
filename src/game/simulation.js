import {
  clamp,
  damp,
  getForwardVector,
  getRightVector,
  lerpAngle,
  projectPoint,
  wrapAngle,
} from '../engine/math.js';
import { createMapById } from './maps.js';
import {
  CROUCH_EYE,
  CROUCH_HEIGHT,
  PLAYER_RADIUS,
  STAND_EYE,
  STAND_HEIGHT,
  raycastActors,
  raycastMap,
  resolveEntityMovement,
} from './physics.js';
import { WEAPONS } from './weapons.js';
import { createBot, updateBotAI } from './bots.js';
import { loadMobileLayout, loadUserSettings, saveMobileLayout, saveUserSettings } from './mobileLayout.js';

export const MATCH_DURATION = 180;
export const FFA_TARGET_KILLS = 25;
export const TDM_TARGET_KILLS = 35;

export class GameSimulation {
  constructor(soundEngine) {
    this.sound = soundEngine;

    const isLikelyTouch =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches && !window.matchMedia?.('(hover: hover)').matches);

    const savedSettings = loadUserSettings();

    this.config = {
      mapId: 'bastion',
      mode: 'ffa', // 'ffa' | 'tdm'
      botCount: 6,
      difficulty: 'medium',
      primaryWeapon: 'ar',
      playerName: 'YOU',
      sensitivity: 1.0,
      adsSensMult: 0.65,
      fov: 88,
      mobileControls: isLikelyTouch,
      touchSensitivity: 1.25,
      mobileBtnScale: 1.0,
      mobileAutoFire: false,
      ...savedSettings,
      mobileLayout: loadMobileLayout(),
    };

    this.map = createMapById(this.config.mapId);
    this.time = 0;
    this.matchTimeLeft = MATCH_DURATION;
    this.matchEnded = false;
    this.winnerText = '';

    // Networking state ('solo' | 'host' | 'client')
    this.netRole = 'solo';
    this.netClient = null;
    this.netUnsub = null;
    this.netSendAccum = 0;
    this.metaSendAccum = 0;
    this.metaDirty = false;
    this.remoteActors = new Map(); // id -> actor state

    this.player = this._createPlayer(this.config.primaryWeapon);
    this.bots = [];
    this.pickups = [];
    this.tracers = [];
    this.particles = [];
    this.floatingDamage = [];
    this.damageIndicators = [];
    this.killfeed = [];

    this.muzzleFlash = { pos: [0, 0, 0], intensity: 0 };
    this.hitmarker = { timer: 0, headshot: false, kill: false };
    this.banner = { text: '', subtext: '', timer: 0, color: '#ff6b2b' };

    this.input = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      analogForward: 0,
      analogRight: 0,
      jumpHeld: false,
      crouchHeld: false,
      fireHeld: false,
      adsHeld: false,
      jumpBuffer: 0,
      slideRequested: false,
    };

    this.lastViewProj = null;
    this.viewportWidth = 1280;
    this.viewportHeight = 720;

    this._initPickups();
    this.resetMatch(this.config);
  }

  _createPlayer(primaryId, name = 'YOU', id = 'player') {
    const pWeap = WEAPONS[primaryId] || WEAPONS.ar;
    const sWeap = WEAPONS.pistol;
    return {
      id,
      isPlayer: true,
      name: name || 'YOU',
      team: 'ffa',
      x: 0,
      y: 0,
      z: 14,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      radius: PLAYER_RADIUS,
      height: STAND_HEIGHT,
      eyeHeight: STAND_EYE,
      onGround: true,
      coyoteTimer: 0,
      crouching: false,

      slideTimer: 0,
      slideCooldown: 0,
      slideDirX: 0,
      slideDirZ: -1,

      hp: 100,
      maxHp: 100,
      shield: 0,
      maxShield: 50,
      alive: true,
      respawnTimer: 0,
      spawnProtect: 1.5,

      slots: [
        { weaponId: pWeap.id, ammo: pWeap.magSize },
        { weaponId: 'pistol', ammo: sWeap.magSize },
      ],
      activeSlot: 0,
      reloadTimer: 0,
      fireCooldown: 0,
      semiLocked: false,

      ads: 0,
      recoilKick: 0,
      recoilPitchOffset: 0,
      recoilYawOffset: 0,
      muzzleTimer: 0,
      bobPhase: 0,
      stepDist: 0,
      cameraShake: 0,
      cameraRoll: 0,
      equipTimer: 0.28,
      equipDuration: 0.28,
      swayX: 0,
      swayY: 0,
      landDip: 0,

      kills: 0,
      deaths: 0,
      assists: 0,
      headshots: 0,
      shotsFired: 0,
      shotsHit: 0,
      damageDealt: 0,
      streak: 0,
      bestStreak: 0,
      multiKillCount: 0,
      multiKillTimer: 0,
    };
  }

  _createRemoteActor(info) {
    return {
      id: info.id,
      isPlayer: false,
      isRemoteHuman: !info.isBot,
      name: info.name || 'Player',
      team: info.team || 'ffa',
      accentColor: info.isBot ? info.accentColor || [0.92, 0.42, 0.16, 1] : [0.16, 0.72, 0.96, 1],
      x: info.x ?? 0,
      y: info.y ?? 0,
      z: info.z ?? 0,
      targetX: info.x ?? 0,
      targetY: info.y ?? 0,
      targetZ: info.z ?? 0,
      targetVx: 0,
      targetVy: 0,
      targetVz: 0,
      driftTime: 0,
      spawnSeq: info.spawnSeq ?? 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: info.yaw ?? 0,
      targetYaw: info.yaw ?? 0,
      pitch: info.pitch ?? 0,
      targetPitch: info.pitch ?? 0,
      radius: PLAYER_RADIUS,
      height: STAND_HEIGHT,
      onGround: true,
      crouching: Boolean(info.crouching),

      hp: info.hp ?? 100,
      maxHp: 100,
      shield: info.shield ?? 0,
      maxShield: 50,
      alive: info.alive !== false,
      respawnTimer: 0,
      deathTimer: 0,
      spawnProtect: info.spawnProtect ?? 0,

      weaponId: info.weaponId || 'ar',
      ammo: 28,
      reloadTimer: 0,
      fireCooldown: 0,
      recoil: 0,
      muzzleTimer: 0,
      hitFlash: 0,
      walkPhase: 0,
      moveSpeed: 0,

      kills: info.kills ?? 0,
      deaths: info.deaths ?? 0,
      headshots: info.headshots ?? 0,
      damageDealt: info.damageDealt ?? 0,
    };
  }

  _initPickups() {
    this.pickups = this.map.pickups.map((p) => ({
      ...p,
      active: true,
      respawnTimer: 0,
    }));
  }

  setMap(mapId) {
    if (this.map.id !== mapId) {
      this.config.mapId = mapId;
      this.map = createMapById(mapId);
      this._initPickups();
      this.resetMatch(this.config);
    }
  }

  updateConfig(partial) {
    const mapChanged = partial.mapId && partial.mapId !== this.config.mapId;
    Object.assign(this.config, partial);
    if (mapChanged) {
      this.map = createMapById(this.config.mapId);
      this._initPickups();
    }
    if (partial.mobileLayout) {
      saveMobileLayout(partial.mobileLayout);
    }
    saveUserSettings(partial);
    if (partial.playerName && this.player) {
      this.player.name = String(partial.playerName).slice(0, 14) || 'YOU';
    }
    if (partial.primaryWeapon && this.player) {
      const w = WEAPONS[partial.primaryWeapon];
      if (w) {
        this.player.slots[0] = { weaponId: w.id, ammo: w.magSize };
        if (this.player.activeSlot === 0) {
          this.player.reloadTimer = 0;
        }
      }
    }
  }

  setMultiplayerSession(role, netClient, room) {
    if (this.netUnsub) {
      this.netUnsub();
      this.netUnsub = null;
    }

    this.netRole = role; // 'solo' | 'host' | 'client'
    this.netClient = netClient;
    this.remoteActors.clear();

    if (role === 'solo' || !netClient || !room) {
      this.netRole = 'solo';
      this.netClient = null;
      return;
    }

    // Apply room settings
    this.config.mapId = room.mapId || 'bastion';
    this.config.mode = room.mode || 'ffa';
    this.config.difficulty = room.difficulty || 'medium';
    this.config.botCount = room.fillBots ? room.botCount : 0;

    if (this.map.id !== this.config.mapId) {
      this.map = createMapById(this.config.mapId);
    }

    this.netUnsub = netClient.onEvent((evt) => {
      if (this.netRole === 'host') {
        if (evt.type === 'from_peer') {
          this._hostHandlePeerMsg(evt.peerId, evt.payload);
        } else if (evt.type === 'peer_joined' && evt.player) {
          this._hostAddPeer(evt.player);
        } else if (evt.type === 'peer_left' && evt.peerId) {
          this.remoteActors.delete(evt.peerId);
        }
      } else if (this.netRole === 'client') {
        if (evt.type === 'host_msg') {
          this._clientHandleHostMsg(evt.payload);
        }
      }
    });

    if (role === 'host') {
      this.resetMatch(this.config);
      for (const pl of room.players) {
        if (pl.id !== netClient.clientId) {
          this._hostAddPeer(pl);
        }
      }
      this.player.id = netClient.clientId;
      this.player.name = this.config.playerName || 'HOST';
    } else if (role === 'client') {
      this.resetMatch({ ...this.config, botCount: 0 });
      this.player.id = netClient.clientId;
      const myMeta = room.players.find((p) => p.id === netClient.clientId);
      this.player.name = myMeta?.name || this.config.playerName || 'YOU';
      this.player.team = this.config.mode === 'tdm' ? myMeta?.team || 'blue' : 'ffa';
    }
  }

  _hostAddPeer(pl) {
    if (this.remoteActors.has(pl.id)) return;
    const actor = this._createRemoteActor({
      id: pl.id,
      name: pl.name,
      isBot: false,
      team: this.config.mode === 'tdm' ? pl.team || 'red' : 'ffa',
      weaponId: pl.weaponId || 'ar',
    });
    const allActors = this._getAllActors();
    this._spawnActor(actor, allActors);
    this.remoteActors.set(pl.id, actor);
  }

  _hostHandlePeerMsg(peerId, msg) {
    const peer = this.remoteActors.get(peerId);
    if (!peer || !msg) return;

    if (msg.t === 'state') {
      if (!peer.alive) return;
      const dx = msg.x - peer.x;
      const dz = msg.z - peer.z;
      const moved = Math.hypot(dx, dz);
      peer.x = clamp(msg.x, -this.map.halfSize, this.map.halfSize);
      peer.y = clamp(msg.y, -1, 16);
      peer.z = clamp(msg.z, -this.map.halfSize, this.map.halfSize);
      peer.vx = Number(msg.vx) || 0;
      peer.vy = Number(msg.vy) || 0;
      peer.vz = Number(msg.vz) || 0;
      peer.yaw = msg.yaw;
      peer.pitch = msg.pitch;
      peer.crouching = Boolean(msg.crouching);
      peer.weaponId = msg.weaponId || peer.weaponId;
      peer.moveSpeed = Math.hypot(peer.vx, peer.vz) || moved * 30;
      if (moved > 0.02) peer.walkPhase += moved * 1.4;
    } else if (msg.t === 'fire') {
      if (!peer.alive || this.matchEnded) return;
      const weapon = WEAPONS[msg.weaponId] || WEAPONS.ar;
      peer.muzzleTimer = 0.06;
      peer.recoil = 1.0;

      // Broadcast tracer/sound to all clients & spawn on host
      const fx = {
        t: 'fx',
        shooterId: peer.id,
        weaponId: weapon.id,
        origin: msg.origin,
        endPoint: msg.endPoint,
        hitEntity: Boolean(msg.hitTargetId),
        normal: msg.normal || [0, 1, 0],
      };
      this._spawnRemoteTracerFX(fx);
      this.netClient?.broadcastFromHost(fx);

      if (msg.hitTargetId) {
        const allActors = this._getAllActors();
        const target = allActors.find((a) => a.id === msg.hitTargetId);
        if (target && target.alive && (peer.team === 'ffa' || target.team !== peer.team)) {
          const maxAllowedDmg = Math.round(weapon.damage * (msg.headshot ? weapon.headMult : 1)) + 2;
          const dmg = clamp(Number(msg.damage) || weapon.damage, 1, maxAllowedDmg);
          const { killed } = this._applyDamage(peer, target, dmg, Boolean(msg.headshot), weapon);
          this.netClient?.broadcastFromHost({
            t: 'dmg',
            attackerId: peer.id,
            victimId: target.id,
            damage: dmg,
            headshot: Boolean(msg.headshot),
            killed,
            weaponId: weapon.id,
          });
        }
      }
    } else if (msg.t === 'pickup') {
      const pk = this.pickups.find((p) => p.id === msg.pickupId && p.active);
      if (pk && peer.alive) {
        if (pk.type === 'health' && peer.hp < peer.maxHp) {
          peer.hp = Math.min(peer.maxHp, peer.hp + pk.amount);
          pk.active = false;
          pk.respawnTimer = pk.respawn;
          this.metaDirty = true;
        } else if (pk.type === 'shield' && peer.shield < peer.maxShield) {
          peer.shield = Math.min(peer.maxShield, peer.shield + pk.amount);
          pk.active = false;
          pk.respawnTimer = pk.respawn;
          this.metaDirty = true;
        }
      }
    }
  }

  _clientHandleHostMsg(msg) {
    if (!msg) return;
    if (msg.t === 'w') {
      this.matchTimeLeft = msg.tm;
      const seen = new Set();
      for (const tup of msg.a) {
        // [id, x, y, z, vx, vy, vz, yaw, pitch, flags(alive|crouch<<1), hp, sh, wp, spawnSeq, deathOrRespawn]
        const [id, x, y, z, vx, vy, vz, yaw, pitch, flags, hp, sh, wp, spawnSeq, timerVal] = tup;
        const alive = (flags & 1) !== 0;
        const crouching = (flags & 2) !== 0;

        if (id === this.player.id) {
          this.player.hp = hp;
          this.player.shield = sh;
          if (!alive && this.player.alive) {
            this.player.alive = false;
            this.player.respawnTimer = timerVal || 1.9;
            this.player.streak = 0;
          } else if (alive && (!this.player.alive || (spawnSeq && spawnSeq !== this.player.spawnSeq))) {
            this.player.alive = true;
            this.player.spawnSeq = spawnSeq;
            this.player.x = x;
            this.player.y = y;
            this.player.z = z;
            this.player.vx = 0;
            this.player.vy = 0;
            this.player.vz = 0;
            this.player.yaw = yaw;
            this.player.slots[0].ammo = WEAPONS[this.player.slots[0].weaponId].magSize;
            this.player.slots[1].ammo = WEAPONS.pistol.magSize;
          }
          continue;
        }

        seen.add(id);
        let ra = this.remoteActors.get(id);
        if (!ra) {
          ra = this._createRemoteActor({ id, x, y, z, yaw, pitch, hp, shield: sh, alive, crouching, weaponId: wp, spawnSeq });
          this.remoteActors.set(id, ra);
        }
        ra.targetX = x;
        ra.targetY = y;
        ra.targetZ = z;
        ra.targetVx = vx;
        ra.targetVy = vy;
        ra.targetVz = vz;
        ra.driftTime = 0;
        ra.targetYaw = yaw;
        ra.targetPitch = pitch;
        ra.crouching = crouching;
        ra.hp = hp;
        ra.shield = sh;
        ra.alive = alive;
        ra.deathTimer = alive ? 0 : timerVal;
        ra.weaponId = wp;
        if (spawnSeq !== ra.spawnSeq) {
          ra.spawnSeq = spawnSeq;
          ra.x = x;
          ra.y = y;
          ra.z = z;
        }
      }

      for (const id of this.remoteActors.keys()) {
        if (!seen.has(id)) this.remoteActors.delete(id);
      }
    } else if (msg.t === 'm') {
      this.matchTimeLeft = msg.tm;
      this.matchEnded = msg.end;
      this.winnerText = msg.win || '';
      this.killfeed = msg.kf || [];
      if (msg.pk) {
        for (let i = 0; i < this.pickups.length && i < msg.pk.length; i++) {
          this.pickups[i].active = Boolean(msg.pk[i]);
        }
      }
      if (msg.st) {
        for (const [id, name, isBot, team, k, d, hs, dmg, spProt] of msg.st) {
          if (id === this.player.id) {
            this.player.kills = k;
            this.player.deaths = d;
            this.player.headshots = hs;
            this.player.damageDealt = dmg;
            this.player.spawnProtect = spProt;
          } else {
            let ra = this.remoteActors.get(id);
            if (!ra) {
              ra = this._createRemoteActor({ id, name, isBot: Boolean(isBot), team });
              this.remoteActors.set(id, ra);
            }
            ra.name = name;
            ra.isRemoteHuman = !isBot;
            ra.team = team;
            ra.kills = k;
            ra.deaths = d;
            ra.headshots = hs;
            ra.damageDealt = dmg;
            ra.spawnProtect = spProt;
          }
        }
      }
    } else if (msg.t === 'fx') {
      if (msg.shooterId !== this.player.id) {
        this._spawnRemoteTracerFX(msg);
      }
    } else if (msg.t === 'dmg') {
      const weap = WEAPONS[msg.weaponId] || WEAPONS.ar;
      if (msg.victimId === this.player.id) {
        this.sound?.playHurt();
        this.player.cameraShake = Math.min(0.45, this.player.cameraShake + 0.18);
        const atk = this.remoteActors.get(msg.attackerId);
        if (atk) {
          const dx = atk.x - this.player.x;
          const dz = atk.z - this.player.z;
          const relAngle = wrapAngle(Math.atan2(dx, -dz) - this.player.yaw);
          this.damageIndicators.push({ id: Math.random(), angle: relAngle, life: 0.9, maxLife: 0.9 });
        }
      } else if (msg.attackerId === this.player.id && msg.killed) {
        this.player.streak++;
        this.player.bestStreak = Math.max(this.player.bestStreak, this.player.streak);
        const vic = this.remoteActors.get(msg.victimId);
        this.banner = {
          text: msg.headshot ? 'HEADSHOT!' : 'ELIMINATED',
          subtext: `${vic?.name || 'Enemy'} • ${weap.shortName}`,
          timer: 1.9,
          color: msg.headshot ? '#fbbf24' : '#ff6b2b',
        };
        this.sound?.playKill();
      }
    }
  }

  _spawnRemoteTracerFX(fx) {
    const weap = WEAPONS[fx.weaponId] || WEAPONS.ar;
    const shooter = this.remoteActors.get(fx.shooterId);
    if (shooter) {
      shooter.muzzleTimer = 0.06;
      shooter.recoil = 1.0;
    }
    if (fx.origin && fx.endPoint) {
      const dist = Math.hypot(fx.origin[0] - this.player.x, fx.origin[1] - this.player.y, fx.origin[2] - this.player.z);
      this.sound?.playGunshot(weap.id, dist);
      this.tracers.push({
        x1: fx.origin[0],
        y1: fx.origin[1],
        z1: fx.origin[2],
        x2: fx.endPoint[0],
        y2: fx.endPoint[1],
        z2: fx.endPoint[2],
        color: weap.tracerColor,
        thickness: weap.id === 'sniper' ? 0.065 : 0.04,
        life: weap.id === 'sniper' ? 0.24 : 0.085,
        maxLife: weap.id === 'sniper' ? 0.24 : 0.085,
      });
      this._spawnImpactParticles(fx.endPoint, fx.normal || [0, 1, 0], fx.hitEntity);
    }
  }

  _getAllActors() {
    if (this.netRole === 'client') {
      return [this.player, ...Array.from(this.remoteActors.values())];
    }
    return [this.player, ...this.bots, ...Array.from(this.remoteActors.values())];
  }

  resetMatch(newConfig = null) {
    if (newConfig) {
      const mapChanged = newConfig.mapId && newConfig.mapId !== this.map.id;
      Object.assign(this.config, newConfig);
      if (mapChanged) {
        this.map = createMapById(this.config.mapId);
      }
    }

    this.matchTimeLeft = MATCH_DURATION;
    this.matchEnded = false;
    this.winnerText = '';
    this.tracers = [];
    this.particles = [];
    this.floatingDamage = [];
    this.damageIndicators = [];
    this.killfeed = [];
    this.hitmarker = { timer: 0, headshot: false, kill: false };
    this.banner = { text: '', subtext: '', timer: 0, color: '#ff6b2b' };

    this._initPickups();

    const prevId = this.player?.id || 'player';
    this.player = this._createPlayer(this.config.primaryWeapon, this.config.playerName, prevId);
    this.player.team = this.config.mode === 'tdm' ? 'blue' : 'ffa';

    this.bots = [];
    const botTotal = this.netRole === 'client' ? 0 : clamp(this.config.botCount, 0, 11);
    for (let i = 0; i < botTotal; i++) {
      let team = 'ffa';
      if (this.config.mode === 'tdm') {
        team = i % 2 === 0 ? 'red' : 'blue';
      }
      this.bots.push(createBot(i, team));
    }

    const actors = this._getAllActors();
    for (const actor of actors) {
      this._spawnActor(actor, actors);
    }
  }

  _spawnActor(actor, actors) {
    const candidates = this.map.spawns.filter(
      (s) => actor.team === 'ffa' || s.team === 'any' || s.team === actor.team
    );
    const pool = candidates.length > 0 ? candidates : this.map.spawns;

    let bestSpawn = pool[0];
    let bestMinDist = -1;

    for (const sp of pool) {
      let minEnemyDist = 999;
      for (const other of actors) {
        if (!other.alive || other.id === actor.id) continue;
        if (actor.team !== 'ffa' && other.team === actor.team) continue;
        const d = Math.hypot(other.x - sp.x, other.z - sp.z);
        if (d < minEnemyDist) minEnemyDist = d;
      }
      const score = minEnemyDist + Math.random() * 1.5;
      if (score > bestMinDist) {
        bestMinDist = score;
        bestSpawn = sp;
      }
    }

    actor.x = bestSpawn.x + (Math.random() - 0.5) * 0.6;
    actor.y = bestSpawn.y;
    actor.z = bestSpawn.z + (Math.random() - 0.5) * 0.6;
    actor.vx = 0;
    actor.vy = 0;
    actor.vz = 0;
    actor.yaw = bestSpawn.yaw;
    actor.pitch = 0;
    actor.hp = actor.maxHp;
    actor.shield = 0;
    actor.alive = true;
    actor.crouching = false;
    actor.height = STAND_HEIGHT;
    actor.spawnProtect = 1.25;
    actor.spawnSeq = (actor.spawnSeq || 0) + 1;
    actor.reloadTimer = 0;

    if (actor.isPlayer) {
      actor.eyeHeight = STAND_EYE;
      actor.slideTimer = 0;
      actor.slots[0].ammo = WEAPONS[actor.slots[0].weaponId].magSize;
      actor.slots[1].ammo = WEAPONS.pistol.magSize;
      actor.recoilPitchOffset = 0;
      actor.recoilYawOffset = 0;
      actor.cameraRoll = 0;
      actor.equipDuration = 0.28;
      actor.equipTimer = 0.28;
      actor.swayX = 0;
      actor.swayY = 0;
      actor.landDip = 0;
      actor.streak = 0;
    } else if (!actor.isRemoteHuman) {
      actor.ammo = WEAPONS[actor.weaponId].magSize;
      actor.path = [];
      actor.repathTimer = 0;
      actor.targetId = null;
    }
  }

  applyMouseDelta(dx, dy) {
    if (!this.player.alive || this.matchEnded) return;
    const adsScale = 1 - this.player.ads * (1 - this.config.adsSensMult);
    const sens = 0.0021 * this.config.sensitivity * adsScale;
    this.player.yaw = wrapAngle(this.player.yaw + dx * sens);
    this.player.pitch = clamp(this.player.pitch - dy * sens, -1.48, 1.48);
    this.player.swayX = clamp((this.player.swayX || 0) - dx * sens * 0.035, -0.028, 0.028);
    this.player.swayY = clamp((this.player.swayY || 0) + dy * sens * 0.035, -0.025, 0.025);
  }

  applyTouchLook(dx, dy) {
    if (!this.player.alive || this.matchEnded) return;
    const adsScale = 1 - this.player.ads * (1 - this.config.adsSensMult);
    const sens = 0.0036 * this.config.touchSensitivity * adsScale;
    this.player.yaw = wrapAngle(this.player.yaw + dx * sens);
    this.player.pitch = clamp(this.player.pitch - dy * sens, -1.48, 1.48);
    this.player.swayX = clamp((this.player.swayX || 0) - dx * sens * 0.035, -0.028, 0.028);
    this.player.swayY = clamp((this.player.swayY || 0) + dy * sens * 0.035, -0.025, 0.025);
  }

  switchSlot(slotIdx) {
    if (!this.player.alive || this.matchEnded) return;
    if (slotIdx === this.player.activeSlot) return;
    if (slotIdx !== 0 && slotIdx !== 1) return;
    this.player.activeSlot = slotIdx;
    this.player.reloadTimer = 0;
    this.player.fireCooldown = 0.2;
    this.player.ads = 0;
    this.player.equipDuration = 0.26;
    this.player.equipTimer = 0.26;
    this.sound?.playReload();
  }

  triggerReload() {
    const p = this.player;
    if (!p.alive || this.matchEnded || p.reloadTimer > 0) return;
    const slot = p.slots[p.activeSlot];
    const w = WEAPONS[slot.weaponId];
    if (slot.ammo >= w.magSize) return;
    p.reloadTimer = w.reloadTime;
    this.sound?.playReload();
  }

  triggerSlide() {
    const p = this.player;
    if (!p.alive || !p.onGround || p.slideCooldown > 0 || p.slideTimer > 0) return;
    const fwd = getForwardVector(p.yaw, 0);
    const right = getRightVector(p.yaw);
    let moveX = 0;
    let moveZ = 0;
    if (this.input.forward) { moveX += fwd[0]; moveZ += fwd[2]; }
    if (this.input.backward) { moveX -= fwd[0]; moveZ -= fwd[2]; }
    if (this.input.right) { moveX += right[0]; moveZ += right[2]; }
    if (this.input.left) { moveX -= right[0]; moveZ -= right[2]; }
    if (Math.abs(this.input.analogForward) > 0.05 || Math.abs(this.input.analogRight) > 0.05) {
      moveX += fwd[0] * this.input.analogForward + right[0] * this.input.analogRight;
      moveZ += fwd[2] * this.input.analogForward + right[2] * this.input.analogRight;
    }
    const len = Math.hypot(moveX, moveZ);
    if (len < 0.1) {
      moveX = fwd[0];
      moveZ = fwd[2];
    } else {
      moveX /= len;
      moveZ /= len;
    }

    p.slideDirX = moveX;
    p.slideDirZ = moveZ;
    p.slideTimer = 0.48;
    p.slideCooldown = 0.92;
    p.vx = moveX * 15.6;
    p.vz = moveZ * 15.6;
    this.sound?.playSlide();
  }

  step(rawDt, isPlaying) {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;

    this._updateEffects(dt);

    if (!isPlaying || this.matchEnded) {
      return;
    }

    const actors = this._getAllActors();

    if (this.netRole === 'client') {
      this._updatePlayer(dt, actors);
      this._interpolateRemoteActors(dt);
      this.netSendAccum += dt;
      if (this.netSendAccum >= 0.033) {
        this.netSendAccum = 0;
        this.netClient?.sendToHost({
          t: 'state',
          x: Math.round(this.player.x * 100) / 100,
          y: Math.round(this.player.y * 100) / 100,
          z: Math.round(this.player.z * 100) / 100,
          vx: Math.round(this.player.vx * 10) / 10,
          vy: Math.round(this.player.vy * 10) / 10,
          vz: Math.round(this.player.vz * 10) / 10,
          yaw: Math.round(this.player.yaw * 1000) / 1000,
          pitch: Math.round(this.player.pitch * 1000) / 1000,
          crouching: this.player.crouching,
          weaponId: this.player.slots[this.player.activeSlot].weaponId,
        });
      }
      return;
    }

    this.matchTimeLeft = Math.max(0, this.matchTimeLeft - dt);
    this._updatePickups(dt, actors);
    this._updatePlayer(dt, actors);

    // Respawn remote peers if timer expired on host
    for (const peer of this.remoteActors.values()) {
      peer.hitFlash = Math.max(0, peer.hitFlash - dt);
      peer.muzzleTimer = Math.max(0, peer.muzzleTimer - dt);
      peer.recoil = Math.max(0, peer.recoil - dt * 5);
      peer.spawnProtect = Math.max(0, peer.spawnProtect - dt);
      if (!peer.alive) {
        peer.deathTimer = Math.max(0, peer.deathTimer - dt);
        peer.respawnTimer -= dt;
        if (peer.respawnTimer <= 0) {
          this._spawnActor(peer, actors);
        }
      }
    }

    for (let i = 0; i < this.bots.length; i++) {
      const bot = this.bots[i];
      if (!bot.alive && bot.respawnTimer <= 0) {
        this._spawnActor(bot, actors);
      } else {
        updateBotAI(bot, dt, {
          map: this.map,
          actors,
          pickups: this.pickups,
          difficulty: this.config.difficulty,
          fireWeaponCallback: (shooter, weapon, spread) => {
            this._fireWeapon(shooter, weapon, spread, actors);
          },
        });
      }
    }

    this._checkMatchEnd();

    // Host broadcasts compact world positions (25Hz) & metadata (2Hz or on events)
    if (this.netRole === 'host') {
      this.netSendAccum += dt;
      this.metaSendAccum += dt;
      if (this.netSendAccum >= 0.04) {
        this.netSendAccum = 0;
        this._hostBroadcastWorld(actors);
      }
      if (this.metaDirty || this.metaSendAccum >= 0.45) {
        this.metaSendAccum = 0;
        this.metaDirty = false;
        this._hostBroadcastMeta(actors);
      }
    }
  }

  _hostBroadcastWorld(actors) {
    this.netClient?.broadcastFromHost({
      t: 'w',
      tm: Math.round(this.matchTimeLeft * 10) / 10,
      a: actors.map((a) => [
        a.id,
        Math.round(a.x * 100) / 100,
        Math.round(a.y * 100) / 100,
        Math.round(a.z * 100) / 100,
        Math.round((a.vx || 0) * 10) / 10,
        Math.round((a.vy || 0) * 10) / 10,
        Math.round((a.vz || 0) * 10) / 10,
        Math.round(a.yaw * 1000) / 1000,
        Math.round(a.pitch * 1000) / 1000,
        (a.alive ? 1 : 0) | (a.crouching ? 2 : 0),
        Math.ceil(a.hp),
        Math.ceil(a.shield),
        a.isPlayer ? a.slots[a.activeSlot].weaponId : a.weaponId,
        a.spawnSeq || 0,
        a.alive ? 0 : Math.max(0, Math.round((a.isPlayer ? a.respawnTimer : a.deathTimer || 0) * 100) / 100),
      ]),
    });
  }

  _hostBroadcastMeta(actors) {
    this.netClient?.broadcastFromHost({
      t: 'm',
      tm: Math.round(this.matchTimeLeft * 10) / 10,
      end: this.matchEnded,
      win: this.winnerText,
      kf: this.killfeed,
      pk: this.pickups.map((p) => (p.active ? 1 : 0)),
      st: actors.map((a) => [
        a.id,
        a.name,
        !a.isPlayer && !a.isRemoteHuman ? 1 : 0,
        a.team,
        a.kills,
        a.deaths,
        a.headshots,
        a.damageDealt,
        Math.max(0, Math.round((a.spawnProtect || 0) * 10) / 10),
      ]),
    });
  }

  _interpolateRemoteActors(dt) {
    const f = 1 - Math.exp(-22 * dt);
    for (const ra of this.remoteActors.values()) {
      ra.hitFlash = Math.max(0, ra.hitFlash - dt);
      ra.muzzleTimer = Math.max(0, ra.muzzleTimer - dt);
      ra.recoil = Math.max(0, ra.recoil - dt * 5);
      ra.spawnProtect = Math.max(0, ra.spawnProtect - dt);

      // Velocity dead-reckoning capped at 100ms between packets
      if (ra.alive && ra.driftTime < 0.1) {
        const step = Math.min(dt, 0.1 - ra.driftTime);
        ra.driftTime += step;
        ra.targetX += ra.targetVx * step;
        ra.targetZ += ra.targetVz * step;
      }

      const dx = ra.targetX - ra.x;
      const dy = ra.targetY - ra.y;
      const dz = ra.targetZ - ra.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 6) {
        ra.x = ra.targetX;
        ra.y = ra.targetY;
        ra.z = ra.targetZ;
      } else {
        ra.x += dx * f;
        ra.y += dy * f;
        ra.z += dz * f;
      }
      ra.yaw = wrapAngle(lerpAngle(ra.yaw, ra.targetYaw, f));
      ra.pitch = ra.pitch + (ra.targetPitch - ra.pitch) * f;
      ra.moveSpeed = Math.hypot(ra.targetVx || 0, ra.targetVz || 0);
      if (ra.moveSpeed > 0.4) ra.walkPhase += Math.min(ra.moveSpeed, 10) * dt * 1.45;
    }
  }

  _updatePickups(dt, actors) {
    for (let i = 0; i < this.pickups.length; i++) {
      const pk = this.pickups[i];
      if (!pk.active) {
        pk.respawnTimer -= dt;
        if (pk.respawnTimer <= 0) pk.active = true;
        continue;
      }

      for (let j = 0; j < actors.length; j++) {
        const a = actors[j];
        if (!a.alive) continue;
        const d = Math.hypot(a.x - pk.x, a.y - pk.y, a.z - pk.z);
        if (d < 1.35) {
          if (pk.type === 'health' && a.hp < a.maxHp) {
            a.hp = Math.min(a.maxHp, a.hp + pk.amount);
            pk.active = false;
            pk.respawnTimer = pk.respawn;
            this.metaDirty = true;
            if (a.isPlayer) this.sound?.playPickup();
            break;
          } else if (pk.type === 'shield' && a.shield < a.maxShield) {
            a.shield = Math.min(a.maxShield, a.shield + pk.amount);
            pk.active = false;
            pk.respawnTimer = pk.respawn;
            this.metaDirty = true;
            if (a.isPlayer) this.sound?.playPickup();
            break;
          }
        }
      }
    }
  }

  _updatePlayer(dt, actors) {
    const p = this.player;
    this.input.jumpBuffer = Math.max(0, this.input.jumpBuffer - dt);
    this.hitmarker.timer = Math.max(0, this.hitmarker.timer - dt);
    this.banner.timer = Math.max(0, this.banner.timer - dt);
    this.muzzleFlash.intensity = Math.max(0, this.muzzleFlash.intensity - dt * 16);

    if (p.multiKillTimer > 0) {
      p.multiKillTimer -= dt;
      if (p.multiKillTimer <= 0) p.multiKillCount = 0;
    }

    if (!p.alive) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0 && this.netRole !== 'client') {
        this._spawnActor(p, actors);
      }
      return;
    }

    p.spawnProtect = Math.max(0, p.spawnProtect - dt);
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    p.muzzleTimer = Math.max(0, p.muzzleTimer - dt);
    p.equipTimer = Math.max(0, (p.equipTimer || 0) - dt);
    p.cameraShake = Math.max(0, p.cameraShake - dt * 4.5);
    p.recoilKick = damp(p.recoilKick, 0, 16, dt);
    p.recoilPitchOffset = damp(p.recoilPitchOffset, 0, 11, dt);
    p.recoilYawOffset = damp(p.recoilYawOffset, 0, 11, dt);
    p.swayX = damp(p.swayX || 0, 0, 12, dt);
    p.swayY = damp(p.swayY || 0, 0, 12, dt);
    p.landDip = damp(p.landDip || 0, 0, 14, dt);

    const slot = p.slots[p.activeSlot];
    const weapon = WEAPONS[slot.weaponId];

    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.reloadTimer = 0;
        slot.ammo = weapon.magSize;
      }
    }

    const targetAds = this.input.adsHeld && p.reloadTimer <= 0 ? 1 : 0;
    p.ads = damp(p.ads, targetAds, 14, dt);

    p.slideCooldown = Math.max(0, p.slideCooldown - dt);
    if (this.input.slideRequested) {
      this.input.slideRequested = false;
      this.triggerSlide();
    }

    if (p.slideTimer > 0) {
      p.slideTimer -= dt;
      p.crouching = true;
      const speed = 15.6 * (0.55 + 0.45 * (p.slideTimer / 0.48));
      p.vx = p.slideDirX * speed;
      p.vz = p.slideDirZ * speed;
    } else {
      p.crouching = this.input.crouchHeld;
    }

    p.height = p.crouching ? CROUCH_HEIGHT : STAND_HEIGHT;
    p.eyeHeight = damp(p.eyeHeight, p.crouching ? CROUCH_EYE : STAND_EYE, 15, dt);

    if (p.slideTimer <= 0) {
      const fwd = getForwardVector(p.yaw, 0);
      const right = getRightVector(p.yaw);
      let wishX = 0;
      let wishZ = 0;
      if (this.input.forward) { wishX += fwd[0]; wishZ += fwd[2]; }
      if (this.input.backward) { wishX -= fwd[0]; wishZ -= fwd[2]; }
      if (this.input.right) { wishX += right[0]; wishZ += right[2]; }
      if (this.input.left) { wishX -= right[0]; wishZ -= right[2]; }
      if (Math.abs(this.input.analogForward) > 0.04 || Math.abs(this.input.analogRight) > 0.04) {
        wishX += fwd[0] * this.input.analogForward + right[0] * this.input.analogRight;
        wishZ += fwd[2] * this.input.analogForward + right[2] * this.input.analogRight;
      }
      const wishLen = Math.hypot(wishX, wishZ);
      let throttle = 1;
      if (wishLen > 0.01) {
        throttle = Math.min(1, wishLen);
        wishX /= wishLen;
        wishZ /= wishLen;
      }

      const baseSpeed = p.crouching ? 4.6 : 8.5;
      const adsPenalty = 1 - p.ads * 0.28;
      const maxSpeed = baseSpeed * weapon.moveMult * adsPenalty * throttle;
      const accel = p.onGround ? 15.0 : 5.5;
      const factor = Math.min(1, accel * dt);

      if (p.onGround || wishLen > 0.01) {
        p.vx += (wishX * maxSpeed - p.vx) * factor;
        p.vz += (wishZ * maxSpeed - p.vz) * factor;
      } else {
        p.vx *= Math.exp(-0.55 * dt);
        p.vz *= Math.exp(-0.55 * dt);
      }
    }

    if (p.onGround) {
      p.coyoteTimer = 0.11;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (this.input.jumpBuffer > 0 && p.coyoteTimer > 0) {
      p.vy = 9.1;
      p.onGround = false;
      p.coyoteTimer = 0;
      this.input.jumpBuffer = 0;
      if (p.slideTimer > 0) {
        p.slideTimer = 0;
        p.vx *= 1.07;
        p.vz *= 1.07;
      }
      this.sound?.playJump(false);
    }

    const wasAirborne = !p.onGround;
    const fallSpeed = Math.abs(p.vy);
    const { jumpPadTriggered } = resolveEntityMovement(p, this.map, dt);
    if (jumpPadTriggered) {
      p.slideTimer = 0;
      this.sound?.playJump(true);
    } else if (wasAirborne && p.onGround && fallSpeed > 3.2) {
      p.landDip = Math.min(0.08, fallSpeed * 0.0085);
      if (fallSpeed > 5.5) this.sound?.playLand(fallSpeed);
    }

    const viewRight = getRightVector(p.yaw);
    const strafeVel = p.vx * viewRight[0] + p.vz * viewRight[2];
    const slideBank = p.slideTimer > 0 ? 0.045 : 0;
    const targetRoll = clamp(-strafeVel * 0.0032 - slideBank, -0.065, 0.065);
    p.cameraRoll = damp(p.cameraRoll || 0, targetRoll, 11, dt);

    // Client local pickup check -> notifies host
    if (this.netRole === 'client') {
      for (const pk of this.pickups) {
        if (!pk.active) continue;
        if (Math.hypot(p.x - pk.x, p.y - pk.y, p.z - pk.z) < 1.35) {
          if ((pk.type === 'health' && p.hp < p.maxHp) || (pk.type === 'shield' && p.shield < p.maxShield)) {
            pk.active = false;
            this.sound?.playPickup();
            this.netClient?.sendToHost({ t: 'pickup', pickupId: pk.id });
          }
        }
      }
    }

    const horizSpeed = Math.hypot(p.vx, p.vz);
    if (p.onGround && horizSpeed > 1.2 && p.slideTimer <= 0) {
      p.bobPhase += horizSpeed * dt * 1.4;
      p.stepDist += horizSpeed * dt;
      if (p.stepDist >= 2.55) {
        p.stepDist = 0;
        if (!p.crouching) this.sound?.playFootstep();
      }
    }

    let autoFireTarget = false;
    if (this.config.mobileControls && this.config.mobileAutoFire && p.reloadTimer <= 0 && slot.ammo > 0) {
      const origin = [p.x, p.y + p.eyeHeight, p.z];
      const aimDir = getForwardVector(p.yaw + p.recoilYawOffset, clamp(p.pitch + p.recoilPitchOffset, -1.49, 1.49));
      const mHit = raycastMap(origin, aimDir, this.map, weapon.range);
      const validTargets = actors.filter(
        (a) => a.alive && a.id !== p.id && (p.team === 'ffa' || a.team !== p.team)
      );
      const aHit = raycastActors(origin, aimDir, validTargets, mHit ? mHit.t : weapon.range, p.id);
      if (aHit) autoFireTarget = true;
    }

    const effectiveFireHeld = this.input.fireHeld || autoFireTarget;
    if (!effectiveFireHeld) {
      p.semiLocked = false;
    }

    const canFire =
      effectiveFireHeld &&
      p.reloadTimer <= 0 &&
      p.fireCooldown <= 0 &&
      (weapon.auto || !p.semiLocked);

    if (canFire) {
      if (slot.ammo > 0) {
        slot.ammo--;
        p.fireCooldown = 1 / weapon.fireRate;
        if (!weapon.auto) p.semiLocked = true;

        const moveRatio = clamp(horizSpeed / 8.5, 0, 1);
        const airSpread = p.onGround ? 0 : 0.028;
        const baseSpread = weapon.hipSpread * (1 - p.ads) + weapon.adsSpread * p.ads;
        const spread = baseSpread + weapon.moveSpread * moveRatio * (1 - p.ads * 0.7) + airSpread;

        p.recoilKick = 1.0;
        p.muzzleTimer = 0.055;
        p.shotsFired += weapon.pellets;

        this._fireWeapon(p, weapon, spread, actors);

        const recoilScale = 1 - p.ads * 0.35;
        p.recoilPitchOffset += weapon.recoilPitch * recoilScale;
        p.recoilYawOffset += (Math.random() - 0.5) * 2 * weapon.recoilYaw * recoilScale;

        if (slot.ammo === 0) {
          p.reloadTimer = weapon.reloadTime;
          this.sound?.playReload();
        }
      } else {
        this.triggerReload();
      }
    }
  }

  _fireWeapon(shooter, weapon, spread, actors) {
    const eyeY = shooter.isPlayer ? shooter.eyeHeight : shooter.crouching ? 1.04 : 1.45;
    const origin = [shooter.x, shooter.y + eyeY, shooter.z];

    const aimYaw = shooter.yaw + (shooter.recoilYawOffset || 0);
    const aimPitch = clamp(shooter.pitch + (shooter.recoilPitchOffset || 0), -1.49, 1.49);

    const fwd = getForwardVector(aimYaw, aimPitch);
    const right = getRightVector(aimYaw);
    const up = [
      right[1] * fwd[2] - right[2] * fwd[1],
      right[2] * fwd[0] - right[0] * fwd[2],
      right[0] * fwd[1] - right[1] * fwd[0],
    ];

    if (shooter.isPlayer) {
      this.sound?.playGunshot(weapon.id, 0);
      this.muzzleFlash.pos = [origin[0] + fwd[0] * 0.7, origin[1] + fwd[1] * 0.7, origin[2] + fwd[2] * 0.7];
      this.muzzleFlash.intensity = weapon.id === 'sniper' || weapon.id === 'shotgun' ? 2.4 : 1.6;
      this._spawnShellCasing(origin, fwd, right, up, shooter.ads);
    } else {
      const distToPlayer = Math.hypot(shooter.x - this.player.x, shooter.y - this.player.y, shooter.z - this.player.z);
      this.sound?.playGunshot(weapon.id, distToPlayer);
    }

    const barrelStart = shooter.isPlayer
      ? [
          origin[0] + fwd[0] * 0.55 + right[0] * 0.18 * (1 - shooter.ads) - up[0] * 0.14,
          origin[1] + fwd[1] * 0.55 + right[1] * 0.18 * (1 - shooter.ads) - up[1] * 0.14,
          origin[2] + fwd[2] * 0.55 + right[2] * 0.18 * (1 - shooter.ads) - up[2] * 0.14,
        ]
      : [
          shooter.x + fwd[0] * 0.65 + right[0] * 0.24,
          shooter.y + 1.13 + fwd[1] * 0.65,
          shooter.z + fwd[2] * 0.65 + right[2] * 0.24,
        ];

    const pellets = weapon.pellets || 1;
    let playerHitAny = false;
    let playerHeadshotAny = false;
    let playerKillAny = false;

    for (let k = 0; k < pellets; k++) {
      const angle = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * spread;
      const sx = Math.cos(angle) * rad;
      const sy = Math.sin(angle) * rad;

      let dx = fwd[0] + right[0] * sx + up[0] * sy;
      let dy = fwd[1] + right[1] * sx + up[1] * sy;
      let dz = fwd[2] + right[2] * sx + up[2] * sy;
      const len = Math.hypot(dx, dy, dz) || 1;
      dx /= len; dy /= len; dz /= len;
      const dir = [dx, dy, dz];

      const mapHit = raycastMap(origin, dir, this.map, weapon.range);
      const maxActorDist = mapHit ? mapHit.t : weapon.range;

      const validTargets = actors.filter(
        (a) => a.alive && a.id !== shooter.id && (shooter.team === 'ffa' || a.team !== shooter.team)
      );
      const actorHit = raycastActors(origin, dir, validTargets, maxActorDist, shooter.id);

      let endPoint;
      let hitNormal = [0, 1, 0];
      let dmg = 0;

      if (actorHit) {
        endPoint = [actorHit.x, actorHit.y, actorHit.z];
        hitNormal = [actorHit.nx, actorHit.ny, actorHit.nz];
        const target = actorHit.actor;

        dmg = weapon.damage;
        if (actorHit.t > weapon.falloffStart) {
          const tFall = clamp((actorHit.t - weapon.falloffStart) / (weapon.range - weapon.falloffStart), 0, 1);
          dmg *= 1 - tFall * 0.42;
        }
        if (actorHit.headshot) dmg *= weapon.headMult;
        dmg = Math.round(dmg);

        this._spawnImpactParticles(endPoint, hitNormal, true);

        if (this.netRole === 'client' && shooter.isPlayer) {
          // Client sends hit claim to Host for authoritative kill & damage apply
          shooter.shotsHit++;
          playerHitAny = true;
          if (actorHit.headshot) playerHeadshotAny = true;
          this.floatingDamage.push({
            id: Math.random(),
            x: target.x + (Math.random() - 0.5) * 0.3,
            y: target.y + (actorHit.headshot ? 1.85 : 1.4),
            z: target.z + (Math.random() - 0.5) * 0.3,
            amount: dmg,
            headshot: actorHit.headshot,
            life: 0.75,
            maxLife: 0.75,
          });
          this.netClient?.sendToHost({
            t: 'fire',
            weaponId: weapon.id,
            origin: barrelStart,
            endPoint,
            normal: hitNormal,
            hitTargetId: target.id,
            headshot: actorHit.headshot,
            damage: dmg,
          });
        } else {
          const { killed } = this._applyDamage(shooter, target, dmg, actorHit.headshot, weapon);
          if (this.netRole === 'host') {
            this.netClient?.broadcastFromHost({
              t: 'fx',
              shooterId: shooter.id,
              weaponId: weapon.id,
              origin: barrelStart,
              endPoint,
              normal: hitNormal,
              hitEntity: true,
            });
            this.netClient?.broadcastFromHost({
              t: 'dmg',
              attackerId: shooter.id,
              victimId: target.id,
              damage: dmg,
              headshot: actorHit.headshot,
              killed,
              weaponId: weapon.id,
            });
          }
          if (shooter.isPlayer) {
            shooter.shotsHit++;
            playerHitAny = true;
            if (actorHit.headshot) playerHeadshotAny = true;
            if (killed) playerKillAny = true;
            this.floatingDamage.push({
              id: Math.random(),
              x: target.x + (Math.random() - 0.5) * 0.3,
              y: target.y + (actorHit.headshot ? 1.85 : 1.4),
              z: target.z + (Math.random() - 0.5) * 0.3,
              amount: dmg,
              headshot: actorHit.headshot,
              life: 0.75,
              maxLife: 0.75,
            });
          }
        }
      } else {
        if (mapHit) {
          endPoint = [mapHit.x, mapHit.y, mapHit.z];
          hitNormal = [mapHit.nx, mapHit.ny, mapHit.nz];
          this._spawnImpactParticles(endPoint, hitNormal, false);
        } else {
          endPoint = [
            origin[0] + dx * weapon.range,
            origin[1] + dy * weapon.range,
            origin[2] + dz * weapon.range,
          ];
        }

        if (this.netRole === 'client' && shooter.isPlayer) {
          this.netClient?.sendToHost({
            t: 'fire',
            weaponId: weapon.id,
            origin: barrelStart,
            endPoint,
            normal: hitNormal,
            hitTargetId: null,
          });
        } else if (this.netRole === 'host') {
          this.netClient?.broadcastFromHost({
            t: 'fx',
            shooterId: shooter.id,
            weaponId: weapon.id,
            origin: barrelStart,
            endPoint,
            normal: hitNormal,
            hitEntity: false,
          });
        }
      }

      this.tracers.push({
        x1: barrelStart[0],
        y1: barrelStart[1],
        z1: barrelStart[2],
        x2: endPoint[0],
        y2: endPoint[1],
        z2: endPoint[2],
        color: weapon.tracerColor,
        thickness: weapon.id === 'sniper' ? 0.065 : 0.04,
        life: weapon.id === 'sniper' ? 0.24 : 0.085,
        maxLife: weapon.id === 'sniper' ? 0.24 : 0.085,
      });
    }

    if (shooter.isPlayer && playerHitAny) {
      this.hitmarker = {
        timer: 0.22,
        headshot: playerHeadshotAny,
        kill: playerKillAny,
      };
      this.sound?.playHit(playerHeadshotAny);
      if (playerKillAny) this.sound?.playKill();
    }
  }

  _applyDamage(attacker, victim, amount, headshot, weapon) {
    if (!victim.alive || victim.spawnProtect > 0) {
      return { killed: false };
    }

    let remaining = amount;
    if (victim.shield > 0) {
      const absorbed = Math.min(victim.shield, remaining);
      victim.shield -= absorbed;
      remaining -= absorbed;
    }
    victim.hp = Math.max(0, victim.hp - remaining);
    attacker.damageDealt += amount;

    if (!victim.isPlayer) {
      victim.hitFlash = 0.14;
      if (!victim.isRemoteHuman) victim.targetId = attacker.id;
    } else {
      this.sound?.playHurt();
      this.player.cameraShake = Math.min(0.45, this.player.cameraShake + 0.18);
      const dx = attacker.x - victim.x;
      const dz = attacker.z - victim.z;
      const worldAngle = Math.atan2(dx, -dz);
      const relAngle = wrapAngle(worldAngle - victim.yaw);
      this.damageIndicators.push({
        id: Math.random(),
        angle: relAngle,
        life: 0.9,
        maxLife: 0.9,
      });
    }

    if (victim.hp <= 0) {
      victim.alive = false;
      victim.deaths++;
      if (victim.isPlayer) {
        victim.respawnTimer = 1.9;
        victim.streak = 0;
        victim.multiKillCount = 0;
      } else {
        victim.deathTimer = 0.65;
        victim.respawnTimer = 2.4;
      }

      attacker.kills++;
      if (headshot) attacker.headshots++;

      if (attacker.isPlayer) {
        attacker.streak++;
        attacker.bestStreak = Math.max(attacker.bestStreak, attacker.streak);
        attacker.multiKillCount++;
        attacker.multiKillTimer = 3.8;

        let text = headshot ? 'HEADSHOT!' : 'ELIMINATED';
        let color = headshot ? '#fbbf24' : '#ff6b2b';
        if (attacker.multiKillCount === 2) { text = 'DOUBLE KILL!'; color = '#f97316'; }
        else if (attacker.multiKillCount === 3) { text = 'TRIPLE KILL!'; color = '#ef4444'; }
        else if (attacker.multiKillCount >= 4) { text = 'MEGA KILL!'; color = '#e11d48'; }
        else if (attacker.streak >= 5 && attacker.streak % 5 === 0) {
          text = `${attacker.streak} KILL STREAK!`;
          color = '#22c55e';
        }
        this.banner = {
          text,
          subtext: `${victim.name} • ${weapon.shortName}`,
          timer: 1.9,
          color,
        };
      }

      this.killfeed.unshift({
        id: Math.random(),
        attacker: attacker.name,
        attackerTeam: attacker.team,
        attackerIsPlayer: attacker.isPlayer,
        victim: victim.name,
        victimTeam: victim.team,
        victimIsPlayer: victim.isPlayer,
        weapon: weapon.shortName,
        headshot,
        life: 6.0,
      });
      if (this.killfeed.length > 5) this.killfeed.pop();
      this.metaDirty = true;

      return { killed: true };
    }

    return { killed: false };
  }

  _spawnShellCasing(origin, fwd, right, up, ads = 0) {
    if (this.particles.length > 140) return;
    const rxOff = 0.22 * (1 - ads * 0.7);
    this.particles.push({
      x: origin[0] + fwd[0] * 0.34 + right[0] * rxOff - up[0] * 0.12,
      y: origin[1] + fwd[1] * 0.34 + right[1] * rxOff - up[1] * 0.12,
      z: origin[2] + fwd[2] * 0.34 + right[2] * rxOff - up[2] * 0.12,
      vx: right[0] * (2.1 + Math.random() * 1.1) + fwd[0] * 0.4,
      vy: 2.2 + Math.random() * 1.0,
      vz: right[2] * (2.1 + Math.random() * 1.1) + fwd[2] * 0.4,
      rx: Math.random() * 3,
      ry: Math.random() * 3,
      size: 0.03,
      sx: 0.016,
      sy: 0.016,
      sz: 0.048,
      spec: 0.9,
      color: [0.92, 0.74, 0.28],
      emissive: false,
      isShell: true,
      life: 0.65,
      maxLife: 0.65,
    });
  }

  _spawnImpactParticles(pos, normal, isHitEntity) {
    const count = isHitEntity ? 7 : 5;
    for (let i = 0; i < count; i++) {
      const speed = isHitEntity ? 2.5 + Math.random() * 4.5 : 2.0 + Math.random() * 3.5;
      this.particles.push({
        x: pos[0] + normal[0] * 0.05,
        y: pos[1] + normal[1] * 0.05,
        z: pos[2] + normal[2] * 0.05,
        vx: (normal[0] * 0.6 + (Math.random() - 0.5) * 1.4) * speed,
        vy: (normal[1] * 0.6 + Math.random() * 0.9) * speed,
        vz: (normal[2] * 0.6 + (Math.random() - 0.5) * 1.4) * speed,
        rx: Math.random() * 3,
        ry: Math.random() * 3,
        size: isHitEntity ? 0.09 : 0.075,
        color: isHitEntity ? [1.0, 0.28, 0.22] : [1.0, 0.85, 0.45],
        emissive: !isHitEntity,
        life: 0.25 + Math.random() * 0.2,
        maxLife: 0.45,
      });
    }
  }

  _updateEffects(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) this.tracers.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 14 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      if (pt.isShell && pt.y <= 0.035 && pt.vy < 0) {
        pt.y = 0.035;
        pt.vy = -pt.vy * 0.42;
        pt.vx *= 0.65;
        pt.vz *= 0.65;
      }
      pt.rx += dt * (pt.isShell ? 14 : 8);
      pt.ry += dt * (pt.isShell ? 11 : 8);
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingDamage.length - 1; i >= 0; i--) {
      const fd = this.floatingDamage[i];
      fd.life -= dt;
      fd.y += dt * 1.1;
      if (fd.life <= 0) this.floatingDamage.splice(i, 1);
    }
    for (let i = this.damageIndicators.length - 1; i >= 0; i--) {
      this.damageIndicators[i].life -= dt;
      if (this.damageIndicators[i].life <= 0) this.damageIndicators.splice(i, 1);
    }
    for (let i = this.killfeed.length - 1; i >= 0; i--) {
      this.killfeed[i].life -= dt;
      if (this.killfeed[i].life <= 0) this.killfeed.splice(i, 1);
    }
  }

  _checkMatchEnd() {
    const actors = this._getAllActors();
    if (this.config.mode === 'tdm') {
      const blueKills = actors.filter((a) => a.team === 'blue').reduce((s, a) => s + a.kills, 0);
      const redKills = actors.filter((a) => a.team === 'red').reduce((s, a) => s + a.kills, 0);
      if (blueKills >= TDM_TARGET_KILLS || redKills >= TDM_TARGET_KILLS || this.matchTimeLeft <= 0) {
        this.matchEnded = true;
        this.metaDirty = true;
        if (blueKills > redKills) this.winnerText = 'BLUE TEAM VICTORY';
        else if (redKills > blueKills) this.winnerText = 'RED TEAM VICTORY';
        else this.winnerText = 'MATCH DRAW';
      }
    } else {
      const sorted = [...actors].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      if (sorted[0].kills >= FFA_TARGET_KILLS || this.matchTimeLeft <= 0) {
        this.matchEnded = true;
        this.metaDirty = true;
        this.winnerText = sorted[0].isPlayer ? 'VICTORY // #1 PLACE' : `${sorted[0].name.toUpperCase()} WINS`;
      }
    }
  }

  getRenderState(phase) {
    const p = this.player;
    const slot = p.slots[p.activeSlot];
    const weapon = WEAPONS[slot.weaponId];
    const otherActors =
      this.netRole === 'client'
        ? Array.from(this.remoteActors.values())
        : [...this.bots, ...Array.from(this.remoteActors.values())];

    if (phase === 'menu' || phase === 'lobby') {
      const angle = this.time * 0.19;
      const orbitR = this.map.halfSize * 0.72;
      const orbitY = 10.5 + this.map.halfSize * 0.14;
      const camX = Math.sin(angle) * orbitR;
      const camZ = Math.cos(angle) * orbitR;
      const camYaw = Math.atan2(-camX, camZ);
      return {
        cameraPos: [camX, orbitY, camZ],
        cameraYaw: camYaw,
        cameraPitch: -0.35,
        fovDeg: 75,
        map: this.map,
        bots: otherActors,
        pickups: this.pickups,
        tracers: this.tracers,
        particles: this.particles,
        muzzleFlash: null,
        viewmodel: { visible: false },
        time: this.time,
      };
    }

    const horizSpeed = Math.hypot(p.vx, p.vz);
    const bobScale = p.onGround && p.slideTimer <= 0 ? clamp(horizSpeed / 8.5, 0, 1) : 0;
    const bobX = Math.cos(p.bobPhase * 0.5) * 0.011 * bobScale;
    const bobY = Math.abs(Math.sin(p.bobPhase)) * -0.012 * bobScale;

    const shake = p.cameraShake > 0 ? (Math.random() - 0.5) * 0.03 * p.cameraShake : 0;
    const camYaw = p.yaw + p.recoilYawOffset + shake;
    const camPitch = clamp(p.pitch + p.recoilPitchOffset + shake * 0.6, -1.49, 1.49);

    const slideFovBoost = p.slideTimer > 0 ? 5.5 : 0;
    const baseFov = this.config.fov + slideFovBoost;
    const fovDeg = baseFov + (weapon.adsFov - baseFov) * p.ads;
    const hideGunForScope = weapon.hasScopeOverlay && p.ads > 0.68;

    return {
      cameraPos: [p.x, p.y + p.eyeHeight, p.z],
      cameraYaw: camYaw,
      cameraPitch: camPitch,
      cameraRoll: p.cameraRoll || 0,
      fovDeg,
      map: this.map,
      bots: otherActors,
      pickups: this.pickups,
      tracers: this.tracers,
      particles: this.particles,
      muzzleFlash: this.muzzleFlash,
      viewmodel: {
        visible: p.alive && !hideGunForScope,
        weaponId: weapon.id,
        accent: weapon.accent,
        ads: p.ads,
        recoil: p.recoilKick,
        reloadProgress: p.reloadTimer > 0 ? 1 - p.reloadTimer / weapon.reloadTime : 0,
        equipProgress: p.equipDuration > 0 ? clamp(1 - (p.equipTimer || 0) / p.equipDuration, 0, 1) : 1,
        bobX,
        bobY,
        swayX: p.swayX || 0,
        swayY: p.swayY || 0,
        landDip: p.landDip || 0,
        slideTilt: p.slideTimer > 0 ? 0.22 : 0,
        muzzleTimer: p.muzzleTimer,
      },
      time: this.time,
    };
  }

  getHudSnapshot() {
    const p = this.player;
    const slot = p.slots[p.activeSlot];
    const weapon = WEAPONS[slot.weaponId];
    const actors = this._getAllActors();
    const others = actors.filter((a) => a.id !== p.id);
    const horizSpeed = Math.hypot(p.vx, p.vz);

    const spreadRad =
      weapon.hipSpread * (1 - p.ads) +
      weapon.adsSpread * p.ads +
      weapon.moveSpread * clamp(horizSpeed / 8.5, 0, 1) * (1 - p.ads * 0.7) +
      (p.onGround ? 0 : 0.025) +
      p.recoilKick * 0.015;
    const crosshairGap = Math.round(clamp(spreadRad * 460, 4, 48));

    const dmgPopups = [];
    const nameplates = [];
    const pEye = [p.x, p.y + p.eyeHeight, p.z];

    if (this.lastViewProj) {
      for (const fd of this.floatingDamage) {
        const proj = projectPoint([fd.x, fd.y, fd.z], this.lastViewProj, this.viewportWidth, this.viewportHeight);
        if (proj.visible) {
          dmgPopups.push({
            id: fd.id,
            x: proj.x,
            y: proj.y,
            amount: fd.amount,
            headshot: fd.headshot,
            alpha: clamp(fd.life / fd.maxLife, 0, 1),
          });
        }
      }

      for (const a of others) {
        if (!a.alive) continue;
        // Only show floating nameplates + HP bars for TDM teammates; hide enemy HP & hiding spots
        const isAlly = this.config.mode === 'tdm' && a.team === p.team;
        if (!isAlly) continue;

        const d = Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z);
        if (d > 90) continue;
        const headTop = [a.x, a.y + (a.crouching ? 1.5 : 1.98), a.z];
        const proj = projectPoint(headTop, this.lastViewProj, this.viewportWidth, this.viewportHeight);
        if (proj.visible) {
          nameplates.push({
            id: a.id,
            x: proj.x,
            y: proj.y,
            name: a.name,
            hpPct: Math.max(0, Math.min(100, a.hp)),
            isAlly: true,
            isHuman: Boolean(a.isRemoteHuman),
          });
        }
      }
    }

    const radarDots = [];
    for (const a of others) {
      if (!a.alive) continue;
      const isTeammate = this.config.mode === 'tdm' && a.team === p.team;
      const dist = Math.hypot(a.x - p.x, a.z - p.z);
      const visible = isTeammate || a.muzzleTimer > 0 || dist < 20 || this._quickCanSee(pEye, a);
      if (visible) {
        radarDots.push({
          id: a.id,
          x: a.x,
          z: a.z,
          team: isTeammate ? 'ally' : 'enemy',
          firing: a.muzzleTimer > 0,
        });
      }
    }

    const leaderboard = actors
      .map((a) => ({
        id: a.id,
        name: a.name,
        isPlayer: a.id === p.id,
        isBot: !a.isPlayer && !a.isRemoteHuman,
        team: a.team,
        kills: a.kills,
        deaths: a.deaths,
        headshots: a.headshots,
        damageDealt: a.damageDealt,
      }))
      .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);

    const blueScore = actors.filter((a) => a.team === 'blue').reduce((s, a) => s + a.kills, 0);
    const redScore = actors.filter((a) => a.team === 'red').reduce((s, a) => s + a.kills, 0);

    return {
      mapId: this.map.id,
      mapName: this.map.name,
      mapHalfSize: this.map.halfSize,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      shield: Math.ceil(p.shield),
      maxShield: p.maxShield,
      alive: p.alive,
      respawnTimer: Math.max(0, p.respawnTimer),
      spawnProtect: p.spawnProtect > 0,

      activeSlot: p.activeSlot,
      slots: p.slots.map((s) => ({
        id: s.weaponId,
        name: WEAPONS[s.weaponId].name,
        shortName: WEAPONS[s.weaponId].shortName,
        ammo: s.ammo,
        magSize: WEAPONS[s.weaponId].magSize,
      })),
      reloadProgress: p.reloadTimer > 0 ? 1 - p.reloadTimer / weapon.reloadTime : 0,
      isReloading: p.reloadTimer > 0,

      ads: p.ads,
      isScoped: Boolean(weapon.hasScopeOverlay && p.ads > 0.68),
      crosshairGap,
      sliding: p.slideTimer > 0,
      slideReadyRatio: clamp(1 - p.slideCooldown / 0.92, 0, 1),

      hitmarker: { ...this.hitmarker },
      banner: { ...this.banner },
      dmgPopups,
      nameplates,
      damageIndicators: this.damageIndicators.map((d) => ({
        id: d.id,
        angle: d.angle,
        alpha: clamp(d.life / d.maxLife, 0, 1),
      })),
      killfeed: [...this.killfeed],

      playerPos: { x: p.x, z: p.z, yaw: p.yaw },
      radarDots,
      pickups: this.pickups.map((pk) => ({ x: pk.x, z: pk.z, type: pk.type, active: pk.active })),

      mode: this.config.mode,
      netRole: this.netRole,
      pingMs: this.netClient?.pingMs ?? null,
      matchTimeLeft: Math.ceil(this.matchTimeLeft),
      blueScore,
      redScore,
      targetKills: this.config.mode === 'tdm' ? TDM_TARGET_KILLS : FFA_TARGET_KILLS,
      leaderboard,

      playerStats: {
        kills: p.kills,
        deaths: p.deaths,
        headshots: p.headshots,
        bestStreak: p.bestStreak,
        streak: p.streak,
        accuracy: p.shotsFired > 0 ? Math.round((p.shotsHit / p.shotsFired) * 100) : 0,
      },
      matchEnded: this.matchEnded,
      winnerText: this.winnerText,
    };
  }

  _quickCanSee(pEye, bot) {
    const bPos = [bot.x, bot.y + 1.25, bot.z];
    const dx = bPos[0] - pEye[0];
    const dy = bPos[1] - pEye[1];
    const dz = bPos[2] - pEye[2];
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 55 || dist < 0.2) return false;
    return raycastMap(pEye, [dx / dist, dy / dist, dz / dist], this.map, dist - 0.2) === null;
  }
}
