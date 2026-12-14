/**
 * Room-code multiplayer transport using native WebSocket (/ws) with
 * BroadcastChannel fallback for static multi-tab hosting.
 */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class MultiplayerClient {
  constructor() {
    this.ws = null;
    this.bc = null;
    this.mode = 'none'; // 'ws' | 'bc' | 'none'
    this.clientId = null;
    this.room = null;
    this.isHost = false;
    this.pingMs = null;
    this._pingTimer = null;
    this.listeners = new Set();
    this.bcRooms = new Map();
    this._pendingConnect = null;
  }

  onEvent(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit(evt) {
    for (const fn of this.listeners) {
      try {
        fn(evt);
      } catch (err) {
        console.error('Multiplayer listener error:', err);
      }
    }
  }

  async ensureConnected() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.mode = 'ws';
      return 'ws';
    }
    if (this._pendingConnect) return this._pendingConnect;

    this._pendingConnect = new Promise((resolve) => {
      if (typeof window === 'undefined' || !window.location.host) {
        this._initBroadcastFallback();
        resolve('bc');
        return;
      }

      const customWs = typeof import.meta !== 'undefined' && import.meta.env?.VITE_WS_URL;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = customWs || `${proto}//${window.location.host}/ws`;
      let settled = false;
      let ws;

      try {
        ws = new WebSocket(url);
      } catch {
        this._initBroadcastFallback();
        resolve('bc');
        return;
      }

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try { ws.close(); } catch {}
          this._initBroadcastFallback();
          resolve('bc');
        }
      }, 2200);

      ws.addEventListener('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.ws = ws;
        this.mode = 'ws';
        this._pendingConnect = null;
        this._startPingLoop();
        resolve('ws');
      });

      ws.addEventListener('message', (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.type === 'pong' && typeof msg.t === 'number') {
          this.pingMs = Math.max(1, Math.round(performance.now() - msg.t));
          return;
        }
        this._handleServerMsg(msg);
      });

      ws.addEventListener('error', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.ws = null;
        this._initBroadcastFallback();
        this._pendingConnect = null;
        resolve('bc');
      });

      ws.addEventListener('close', () => {
        if (this.ws === ws) {
          this.ws = null;
          this.pingMs = null;
          if (this._pingTimer) {
            clearInterval(this._pingTimer);
            this._pingTimer = null;
          }
          if (this.room) {
            this.room = null;
            this.isHost = false;
            this._emit({ type: 'room_closed', reason: 'Connection to relay lost' });
          }
        }
      });
    });

    const res = await this._pendingConnect;
    this._pendingConnect = null;
    return res;
  }

  _startPingLoop() {
    if (this._pingTimer) clearInterval(this._pingTimer);
    const sendPing = () => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this._sendWS({ type: 'ping', t: performance.now() });
      }
    };
    sendPing();
    this._pingTimer = setInterval(sendPing, 2500);
  }

  _initBroadcastFallback() {
    this.mode = 'bc';
    if (!this.bc && typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel('deadreact_room_bus');
      if (!this.clientId) {
        this.clientId = `tab_${Math.random().toString(36).slice(2, 8)}`;
      }
      this.bc.onmessage = (ev) => this._handleBCMessage(ev.data);
    }
  }

  _handleServerMsg(msg) {
    if (msg.clientId) this.clientId = msg.clientId;
    if (msg.room) {
      this.room = msg.room;
      this.isHost = msg.room.hostId === this.clientId;
    }
    if (msg.type === 'room_closed') {
      this.room = null;
      this.isHost = false;
    }
    this._emit(msg);
  }

  _handleBCMessage(msg) {
    if (!msg || msg.senderId === this.clientId) return;

    // Host processes incoming BroadcastChannel room events
    if (this.isHost && this.room) {
      if (msg.type === 'bc_join' && msg.code === this.room.code) {
        if (msg.targetHostOnly && this.room.players.length < 10) {
          const exists = this.room.players.find((p) => p.id === msg.senderId);
          if (!exists) {
            const blues = this.room.players.filter((p) => p.team === 'blue').length;
            const reds = this.room.players.filter((p) => p.team === 'red').length;
            this.room.players.push({
              id: msg.senderId,
              name: msg.name,
              weaponId: msg.weaponId || 'ar',
              team: blues <= reds ? 'blue' : 'red',
              isHost: false,
            });
          }
          this.bc.postMessage({
            type: 'bc_join_ack',
            senderId: this.clientId,
            targetId: msg.senderId,
            room: this.room,
          });
          this.bc.postMessage({
            type: 'bc_room_sync',
            senderId: this.clientId,
            code: this.room.code,
            room: this.room,
          });
          this._emit({ type: 'peer_joined', room: { ...this.room }, player: this.room.players[this.room.players.length - 1] });
        }
      } else if (msg.type === 'bc_to_host' && msg.code === this.room.code) {
        this._emit({ type: 'from_peer', peerId: msg.senderId, payload: msg.payload });
      } else if (msg.type === 'bc_leave' && msg.code === this.room.code) {
        this.room.players = this.room.players.filter((p) => p.id !== msg.senderId);
        this.bc.postMessage({
          type: 'bc_room_sync',
          senderId: this.clientId,
          code: this.room.code,
          room: this.room,
        });
        this._emit({ type: 'peer_left', peerId: msg.senderId, room: { ...this.room } });
      } else if (msg.type === 'bc_meta' && msg.code === this.room.code) {
        const p = this.room.players.find((x) => x.id === msg.senderId);
        if (p) {
          if (msg.name) p.name = msg.name;
          if (msg.weaponId) p.weaponId = msg.weaponId;
          if (msg.team) p.team = msg.team;
          this.bc.postMessage({ type: 'bc_room_sync', senderId: this.clientId, code: this.room.code, room: this.room });
          this._emit({ type: 'room_updated', room: { ...this.room } });
        }
      }
      return;
    }

    // Client processes BroadcastChannel messages from host
    if (msg.type === 'bc_join_ack' && msg.targetId === this.clientId) {
      this.room = msg.room;
      this.isHost = false;
      this._emit({ type: 'room_joined', clientId: this.clientId, room: msg.room });
    } else if (this.room && msg.code === this.room.code) {
      if (msg.type === 'bc_room_sync') {
        this.room = msg.room;
        this._emit({ type: 'room_updated', room: msg.room });
      } else if (msg.type === 'bc_start') {
        this.room = msg.room;
        this._emit({ type: 'match_started', room: msg.room });
      } else if (msg.type === 'bc_from_host' && (!msg.targetId || msg.targetId === this.clientId)) {
        this._emit({ type: 'host_msg', payload: msg.payload });
      } else if (msg.type === 'bc_closed') {
        this.room = null;
        this._emit({ type: 'room_closed', reason: 'Host left the match' });
      }
    }
  }

  _sendWS(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  async hostRoom(options) {
    const mode = await this.ensureConnected();
    if (mode === 'ws') {
      return new Promise((resolve, reject) => {
        const off = this.onEvent((evt) => {
          if (evt.type === 'room_created') {
            off();
            resolve(evt);
          } else if (evt.type === 'room_error') {
            off();
            reject(new Error(evt.error));
          }
        });
        this._sendWS({ type: 'create_room', ...options });
      });
    }

    // BroadcastChannel fallback
    let code = '';
    for (let i = 0; i < 5; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    this.isHost = true;
    this.room = {
      code,
      hostId: this.clientId,
      mapId: options.mapId || 'bastion',
      mode: options.mode || 'ffa',
      fillBots: options.fillBots !== false,
      botCount: options.botCount ?? 4,
      difficulty: options.difficulty || 'medium',
      phase: 'lobby',
      players: [
        {
          id: this.clientId,
          name: options.name || 'HOST',
          weaponId: options.weaponId || 'ar',
          team: 'blue',
          isHost: true,
        },
      ],
    };
    const evt = { type: 'room_created', clientId: this.clientId, room: this.room };
    this._emit(evt);
    return evt;
  }

  async joinRoom(options) {
    const code = String(options.code || '').trim().toUpperCase();
    if (!code) throw new Error('Enter a room code.');
    const mode = await this.ensureConnected();

    if (mode === 'ws') {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          off();
          reject(new Error('Join timed out.'));
        }, 4000);
        const off = this.onEvent((evt) => {
          if (evt.type === 'room_joined') {
            clearTimeout(timer);
            off();
            resolve(evt);
          } else if (evt.type === 'room_error') {
            clearTimeout(timer);
            off();
            reject(new Error(evt.error));
          }
        });
        this._sendWS({ type: 'join_room', ...options, code });
      });
    }

    if (!this.bc) throw new Error('No room relay available.');
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        reject(new Error(`Room "${code}" not found in local tabs or server.`));
      }, 1500);
      const off = this.onEvent((evt) => {
        if (evt.type === 'room_joined') {
          clearTimeout(timer);
          off();
          resolve(evt);
        }
      });
      this.bc.postMessage({
        type: 'bc_join',
        senderId: this.clientId,
        code,
        name: options.name || 'Player',
        weaponId: options.weaponId || 'ar',
        targetHostOnly: true,
      });
    });
  }

  updateRoomConfig(partial) {
    if (!this.room || !this.isHost) return;
    if (this.mode === 'ws') {
      this._sendWS({ type: 'room_config', ...partial });
    } else if (this.bc) {
      Object.assign(this.room, partial);
      this.bc.postMessage({ type: 'bc_room_sync', senderId: this.clientId, code: this.room.code, room: this.room });
      this._emit({ type: 'room_updated', room: { ...this.room } });
    }
  }

  updatePlayerMeta(meta) {
    if (!this.room) return;
    if (this.mode === 'ws') {
      this._sendWS({ type: 'player_meta', ...meta });
    } else if (this.bc) {
      if (this.isHost) {
        const me = this.room.players.find((p) => p.id === this.clientId);
        if (me) Object.assign(me, meta);
        this.bc.postMessage({ type: 'bc_room_sync', senderId: this.clientId, code: this.room.code, room: this.room });
        this._emit({ type: 'room_updated', room: { ...this.room } });
      } else {
        this.bc.postMessage({ type: 'bc_meta', senderId: this.clientId, code: this.room.code, ...meta });
      }
    }
  }

  startMatch() {
    if (!this.room || !this.isHost) return;
    if (this.mode === 'ws') {
      this._sendWS({ type: 'start_match' });
    } else if (this.bc) {
      this.room.phase = 'playing';
      this.bc.postMessage({ type: 'bc_start', senderId: this.clientId, code: this.room.code, room: this.room });
      this._emit({ type: 'match_started', room: { ...this.room } });
    }
  }

  sendToHost(payload) {
    if (!this.room || this.isHost) return;
    if (this.mode === 'ws') {
      this._sendWS({ type: 'to_host', payload });
    } else if (this.bc) {
      this.bc.postMessage({ type: 'bc_to_host', senderId: this.clientId, code: this.room.code, payload });
    }
  }

  broadcastFromHost(payload, targetId = null) {
    if (!this.room || !this.isHost) return;
    if (this.mode === 'ws') {
      this._sendWS({ type: 'from_host', payload, targetId });
    } else if (this.bc) {
      this.bc.postMessage({ type: 'bc_from_host', senderId: this.clientId, code: this.room.code, targetId, payload });
    }
  }

  leaveRoom() {
    if (!this.room) return;
    if (this.mode === 'ws') {
      this._sendWS({ type: 'leave_room' });
    } else if (this.bc) {
      if (this.isHost) {
        this.bc.postMessage({ type: 'bc_closed', senderId: this.clientId, code: this.room.code });
      } else {
        this.bc.postMessage({ type: 'bc_leave', senderId: this.clientId, code: this.room.code });
      }
    }
    this.room = null;
    this.isHost = false;
  }
}
