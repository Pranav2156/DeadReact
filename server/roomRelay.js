import crypto from 'node:crypto';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function encodeFrame(text, opcode = 0x1) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendFrame(client, frameBuf) {
  if (!client || client.closed || !client.socket.writable) return;
  try {
    client.socket.write(frameBuf);
  } catch {
    client.closed = true;
  }
}

function sendJSON(client, obj) {
  if (!client || client.closed || !client.socket.writable) return;
  sendFrame(client, encodeFrame(JSON.stringify(obj), 0x1));
}

function decodeFrames(state, onMessage, onClose) {
  while (state.buffer.length >= 2) {
    const b0 = state.buffer[0];
    const b1 = state.buffer[1];
    const fin = (b0 & 0x80) !== 0;
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let payloadLen = b1 & 0x7f;
    let offset = 2;

    if (payloadLen === 126) {
      if (state.buffer.length < 4) return;
      payloadLen = state.buffer.readUInt16BE(2);
      offset = 4;
    } else if (payloadLen === 127) {
      if (state.buffer.length < 10) return;
      payloadLen = Number(state.buffer.readBigUInt64BE(2));
      offset = 10;
    }

    const maskLen = masked ? 4 : 0;
    const totalLen = offset + maskLen + payloadLen;
    if (state.buffer.length < totalLen) return;

    let payload = state.buffer.subarray(offset + maskLen, totalLen);
    if (masked) {
      const mask = state.buffer.subarray(offset, offset + 4);
      const unmasked = Buffer.allocUnsafe(payloadLen);
      for (let i = 0; i < payloadLen; i++) {
        unmasked[i] = payload[i] ^ mask[i & 3];
      }
      payload = unmasked;
    }

    state.buffer = state.buffer.subarray(totalLen);

    if (opcode === 0x8) {
      onClose();
      return;
    }
    if (opcode === 0x9) {
      // Ping -> Pong
      try {
        state.socket.write(encodeFrame(payload.toString('utf8'), 0xA));
      } catch {}
      continue;
    }
    if (opcode === 0xA) continue; // Pong

    if (opcode === 0x1 || opcode === 0x0) {
      state.fragments.push(payload);
      if (fin) {
        const full = Buffer.concat(state.fragments).toString('utf8');
        state.fragments = [];
        onMessage(full);
      }
    }
  }
}

export function createRoomManager() {
  const rooms = new Map();
  let nextClientSeq = 1;

  function genCode() {
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < 5; i++) {
        code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
      }
      if (!rooms.has(code)) return code;
    }
    return `R${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  function serializeRoom(room) {
    return {
      code: room.code,
      hostId: room.hostId,
      mapId: room.mapId,
      mode: room.mode,
      fillBots: room.fillBots,
      botCount: room.botCount,
      difficulty: room.difficulty,
      phase: room.phase,
      players: Array.from(room.clients.values()).map((c) => ({
        id: c.id,
        name: c.name,
        weaponId: c.weaponId,
        team: c.team,
        isHost: c.id === room.hostId,
      })),
    };
  }

  function broadcastRoom(room, msg, exceptId = null) {
    const frame = encodeFrame(JSON.stringify(msg), 0x1);
    for (const c of room.clients.values()) {
      if (c.id !== exceptId) sendFrame(c, frame);
    }
  }

  function removeClient(client) {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    client.roomCode = null;
    if (!room) return;

    room.clients.delete(client.id);
    if (client.id === room.hostId) {
      broadcastRoom(room, { type: 'room_closed', reason: 'Host left the match' });
      for (const c of room.clients.values()) {
        c.roomCode = null;
      }
      rooms.delete(room.code);
    } else {
      broadcastRoom(room, {
        type: 'peer_left',
        peerId: client.id,
        room: serializeRoom(room),
      });
    }
  }

  function handlePacket(client, raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      sendJSON(client, { type: 'pong', t: msg.t });
      return;
    }

    if (msg.type === 'create_room') {
      removeClient(client);
      const code = genCode();
      client.name = String(msg.name || 'HOST').slice(0, 14);
      client.weaponId = msg.weaponId || 'ar';
      client.team = 'blue';
      client.roomCode = code;

      const room = {
        code,
        hostId: client.id,
        mapId: msg.mapId || 'bastion',
        mode: msg.mode || 'ffa',
        fillBots: msg.fillBots !== false,
        botCount: Math.max(0, Math.min(8, Number(msg.botCount ?? 4))),
        difficulty: msg.difficulty || 'medium',
        phase: 'lobby',
        clients: new Map([[client.id, client]]),
      };
      rooms.set(code, room);
      sendJSON(client, {
        type: 'room_created',
        clientId: client.id,
        room: serializeRoom(room),
      });
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJSON(client, { type: 'room_error', error: `Room "${code}" not found.` });
        return;
      }
      if (room.clients.size >= 10) {
        sendJSON(client, { type: 'room_error', error: 'Room is full (10/10 players).' });
        return;
      }
      removeClient(client);
      client.name = String(msg.name || `Player${client.id.slice(-2)}`).slice(0, 14);
      client.weaponId = msg.weaponId || 'ar';
      // Auto balance TDM team
      const blues = Array.from(room.clients.values()).filter((c) => c.team === 'blue').length;
      const reds = Array.from(room.clients.values()).filter((c) => c.team === 'red').length;
      client.team = blues <= reds ? 'blue' : 'red';
      client.roomCode = code;
      room.clients.set(client.id, client);

      const serialized = serializeRoom(room);
      sendJSON(client, {
        type: 'room_joined',
        clientId: client.id,
        room: serialized,
      });
      broadcastRoom(
        room,
        {
          type: 'peer_joined',
          player: serialized.players.find((p) => p.id === client.id),
          room: serialized,
        },
        client.id
      );
      return;
    }

    if (msg.type === 'leave_room') {
      removeClient(client);
      return;
    }

    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (!room) return;

    if (msg.type === 'room_config' && client.id === room.hostId) {
      if (msg.mapId) room.mapId = msg.mapId;
      if (msg.mode) room.mode = msg.mode;
      if (typeof msg.fillBots === 'boolean') room.fillBots = msg.fillBots;
      if (typeof msg.botCount === 'number') room.botCount = Math.max(0, Math.min(8, msg.botCount));
      if (msg.difficulty) room.difficulty = msg.difficulty;
      if (msg.phase) room.phase = msg.phase;
      broadcastRoom(room, { type: 'room_updated', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'player_meta') {
      if (msg.name) client.name = String(msg.name).slice(0, 14);
      if (msg.weaponId) client.weaponId = msg.weaponId;
      if (msg.team === 'blue' || msg.team === 'red') client.team = msg.team;
      broadcastRoom(room, { type: 'room_updated', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'start_match' && client.id === room.hostId) {
      room.phase = 'playing';
      broadcastRoom(room, { type: 'match_started', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'to_host') {
      const host = room.clients.get(room.hostId);
      if (host && host.id !== client.id) {
        sendJSON(host, {
          type: 'from_peer',
          peerId: client.id,
          payload: msg.payload,
        });
      }
      return;
    }

    if (msg.type === 'from_host' && client.id === room.hostId) {
      if (msg.targetId) {
        const target = room.clients.get(msg.targetId);
        if (target) sendJSON(target, { type: 'host_msg', payload: msg.payload });
      } else {
        broadcastRoom(room, { type: 'host_msg', payload: msg.payload }, client.id);
      }
    }
  }

  function handleUpgrade(req, socket, head) {
    const key = req.headers['sec-websocket-key'];
    if (!key) {
      socket.destroy();
      return;
    }
    const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
    const headers = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '',
      '',
    ].join('\r\n');
    socket.write(headers);
    socket.setNoDelay(true);

    const client = {
      id: `p_${nextClientSeq++}`,
      socket,
      closed: false,
      roomCode: null,
      name: 'Player',
      weaponId: 'ar',
      team: 'blue',
      buffer: head && head.length ? Buffer.from(head) : Buffer.alloc(0),
      fragments: [],
    };

    const cleanup = () => {
      if (client.closed) return;
      client.closed = true;
      removeClient(client);
      try {
        socket.destroy();
      } catch {}
    };

    socket.on('data', (chunk) => {
      if (client.closed) return;
      client.buffer = Buffer.concat([client.buffer, chunk]);
      decodeFrames(
        client,
        (text) => handlePacket(client, text),
        cleanup
      );
    });
    socket.on('close', cleanup);
    socket.on('error', cleanup);
  }

  return { handleUpgrade, rooms };
}

export function attachRoomRelay(httpServer) {
  if (!httpServer || httpServer.__deadreactRelayAttached) return;
  httpServer.__deadreactRelayAttached = true;

  const manager = createRoomManager();
  const allSockets = new Set();

  // Keep Render/reverse-proxy WebSocket connections alive every 20s
  const pingFrame = encodeFrame('hb', 0x9);
  const hbTimer = setInterval(() => {
    for (const sock of allSockets) {
      if (sock.destroyed || !sock.writable) {
        allSockets.delete(sock);
        continue;
      }
      try {
        sock.write(pingFrame);
      } catch {
        allSockets.delete(sock);
      }
    }
  }, 20000);
  hbTimer.unref?.();

  httpServer.on('close', () => clearInterval(hbTimer));
  httpServer.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/ws') {
      allSockets.add(socket);
      socket.once('close', () => allSockets.delete(socket));
      manager.handleUpgrade(req, socket, head);
    }
  });
}
