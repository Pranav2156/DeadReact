import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './engine/audio.js';
import { GameSimulation } from './game/simulation.js';
import { loadUserSettings, saveUserSettings } from './game/mobileLayout.js';
import { MultiplayerClient } from './net/multiplayer.js';
import GameCanvas from './components/GameCanvas.jsx';
import HUD from './components/HUD.jsx';
import MainMenu from './components/MainMenu.jsx';
import PauseMenu from './components/PauseMenu.jsx';
import MatchEndOverlay from './components/MatchEndOverlay.jsx';
import MobileControls from './components/MobileControls.jsx';
import HudLayoutEditor from './components/HudLayoutEditor.jsx';

export default function App() {
  const soundRef = useRef(null);
  const simRef = useRef(null);
  const netRef = useRef(null);
  const canvasRef = useRef(null);
  const rootRef = useRef(null);

  if (!soundRef.current) {
    soundRef.current = new SoundEngine();
  }
  if (!simRef.current) {
    simRef.current = new GameSimulation(soundRef.current);
  }
  if (!netRef.current) {
    netRef.current = new MultiplayerClient();
  }

  const [phase, setPhase] = useState('menu'); // 'menu' | 'playing' | 'paused' | 'gameover'
  const [config, setConfig] = useState(() => ({ ...simRef.current.config }));
  const [volume, setVolume] = useState(() => {
    const savedVol = loadUserSettings().volume;
    const vol = typeof savedVol === 'number' ? savedVol : 0.6;
    soundRef.current.setVolume(vol);
    return vol;
  });
  const [hud, setHud] = useState(() => simRef.current.getHudSnapshot());
  const [pointerLocked, setPointerLocked] = useState(false);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [editingMobileHud, setEditingMobileHud] = useState(false);
  const [webglError, setWebglError] = useState('');

  const [roomState, setRoomState] = useState(null);
  const [netMode, setNetMode] = useState('ws');
  const [netError, setNetError] = useState('');

  const enterFullscreen = useCallback(() => {
    const el = rootRef.current || document.documentElement;
    if (!el) return;
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (!isFs) {
      try {
        const req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) {
          const res = req.call(el, { navigationUI: 'hide' });
          if (res && typeof res.catch === 'function') res.catch(() => {});
        }
      } catch {
        // Ignore if browser/OS blocks fullscreen (e.g. iPhone Safari or sandbox)
      }
    }
    if (simRef.current.config.mobileControls) {
      try {
        const lockRes = window.screen?.orientation?.lock?.('landscape');
        if (lockRes && typeof lockRes.catch === 'function') lockRes.catch(() => {});
      } catch {}
    }
  }, []);

  const exitFullscreen = useCallback(() => {
    const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (isFs) {
      try {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        const res = exit?.call(document);
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {}
    }
    try {
      window.screen?.orientation?.unlock?.();
    } catch {}
  }, []);

  const requestLock = useCallback(() => {
    if (simRef.current.config.mobileControls) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const res = canvas.requestPointerLock?.();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // Safe fallback: user can click canvas again to lock
    }
  }, []);

  // Listen to multiplayer room & match lifecycle events
  useEffect(() => {
    const net = netRef.current;
    return net.onEvent((evt) => {
      setNetMode(net.mode);
      if (
        evt.type === 'room_created' ||
        evt.type === 'room_joined' ||
        evt.type === 'room_updated' ||
        evt.type === 'peer_joined' ||
        evt.type === 'peer_left'
      ) {
        if (evt.room) {
          const isHost = evt.room.hostId === net.clientId;
          setRoomState({ ...evt.room, isHost });
          setNetError('');
          if (evt.room.mapId && simRef.current.map.id !== evt.room.mapId) {
            simRef.current.setMap(evt.room.mapId);
            setConfig({ ...simRef.current.config });
          }
          // If joining a match already in progress, deploy immediately
          if (evt.type === 'room_joined' && evt.room.phase === 'playing') {
            soundRef.current.unlock();
            simRef.current.setMultiplayerSession('client', net, evt.room);
            setHud(simRef.current.getHudSnapshot());
            setPhase('playing');
          }
        }
      } else if (evt.type === 'match_started' && evt.room) {
        const isHost = evt.room.hostId === net.clientId;
        setRoomState({ ...evt.room, isHost });
        soundRef.current.unlock();
        simRef.current.setMultiplayerSession(isHost ? 'host' : 'client', net, evt.room);
        setConfig({ ...simRef.current.config });
        setHud(simRef.current.getHudSnapshot());
        setPhase('playing');
        requestLock();
      } else if (evt.type === 'room_closed') {
        simRef.current.setMultiplayerSession('solo', null, null);
        setRoomState(null);
        setNetError(evt.reason || 'Room closed.');
        if (document.pointerLockElement) document.exitPointerLock?.();
        setPhase('menu');
      }
    });
  }, [requestLock]);

  const radarBlocks = useMemo(() => {
    void hud?.mapId;
    return simRef.current.map.blocks.filter((b) => {
      if (b.isTerrain || b.skyline || b.collider === false) return false;
      if (b.min[1] < 0 || b.min[1] >= 5.0 || b.max[1] <= 0.35) return false;
      const w = (b.halfX ?? b.sx * 0.5) * 2;
      const d = (b.halfZ ?? b.sz * 0.5) * 2;
      return Math.min(w, d) >= 0.2 && Math.max(w, d) >= 0.55;
    });
  }, [hud?.mapId]);

  const handleUpdateConfig = useCallback((partial) => {
    simRef.current.updateConfig(partial);
    setConfig({ ...simRef.current.config });
    if (partial.primaryWeapon || partial.playerName) {
      netRef.current.updatePlayerMeta({
        weaponId: simRef.current.config.primaryWeapon,
        name: simRef.current.config.playerName,
      });
    }
  }, []);

  const handleChangeVolume = useCallback((v) => {
    setVolume(v);
    soundRef.current.setVolume(v);
    saveUserSettings({ volume: v });
  }, []);

  const handleDeploySolo = useCallback(() => {
    soundRef.current.unlock();
    enterFullscreen();
    simRef.current.setMultiplayerSession('solo', null, null);
    simRef.current.resetMatch(simRef.current.config);
    setHud(simRef.current.getHudSnapshot());
    setPhase('playing');
    requestLock();
  }, [enterFullscreen, requestLock]);

  const handleHostRoom = useCallback(async () => {
    setNetError('');
    try {
      const cfg = simRef.current.config;
      await netRef.current.hostRoom({
        name: cfg.playerName || 'HOST',
        weaponId: cfg.primaryWeapon,
        mapId: cfg.mapId,
        mode: cfg.mode,
        fillBots: true,
        botCount: Math.min(6, cfg.botCount),
        difficulty: cfg.difficulty,
      });
    } catch (err) {
      setNetError(err.message || 'Could not create room.');
    }
  }, []);

  const handleJoinRoom = useCallback(async (code) => {
    setNetError('');
    try {
      const cfg = simRef.current.config;
      await netRef.current.joinRoom({
        code,
        name: cfg.playerName || 'Player',
        weaponId: cfg.primaryWeapon,
      });
    } catch (err) {
      setNetError(err.message || 'Could not join room.');
    }
  }, []);

  const handleLeaveRoom = useCallback(() => {
    netRef.current.leaveRoom();
    simRef.current.setMultiplayerSession('solo', null, null);
    setRoomState(null);
    setNetError('');
  }, []);

  const handleUpdateRoomConfig = useCallback((partial) => {
    netRef.current.updateRoomConfig(partial);
    if (partial.mapId) {
      simRef.current.setMap(partial.mapId);
      setConfig({ ...simRef.current.config });
    }
  }, []);

  const handleStartMpMatch = useCallback(() => {
    enterFullscreen();
    netRef.current.startMatch();
  }, [enterFullscreen]);

  const handleResume = useCallback(() => {
    soundRef.current.unlock();
    enterFullscreen();
    setPhase('playing');
    requestLock();
  }, [enterFullscreen, requestLock]);

  const handleRestart = useCallback(() => {
    soundRef.current.unlock();
    enterFullscreen();
    if (simRef.current.netRole === 'host' && roomState) {
      netRef.current.startMatch();
    } else {
      simRef.current.resetMatch(simRef.current.config);
      setHud(simRef.current.getHudSnapshot());
      setPhase('playing');
      requestLock();
    }
  }, [enterFullscreen, requestLock, roomState]);

  const handleMainMenu = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    exitFullscreen();
    if (simRef.current.netRole !== 'solo') {
      netRef.current.leaveRoom();
      simRef.current.setMultiplayerSession('solo', null, null);
      setRoomState(null);
    }
    setShowScoreboard(false);
    setPhase('menu');
  }, [exitFullscreen]);

  const handlePause = useCallback(() => {
    setShowScoreboard(false);
    setPhase((prev) => (prev === 'playing' ? 'paused' : prev));
  }, []);

  const handleMatchEnd = useCallback(() => {
    setShowScoreboard(false);
    setPhase('gameover');
  }, []);

  const isClientMp = Boolean(roomState && !roomState.isHost);

  return (
    <div ref={rootRef} className="game-root">
      <GameCanvas
        simRef={simRef}
        phase={phase}
        mobileControls={Boolean(config.mobileControls)}
        canvasRefExternal={canvasRef}
        onHudUpdate={setHud}
        onPause={handlePause}
        onMatchEnd={handleMatchEnd}
        onPointerLockChange={setPointerLocked}
        onScoreboardChange={setShowScoreboard}
        onRequestFullscreen={enterFullscreen}
        onError={setWebglError}
      />

      {webglError && (
        <div className="overlay-backdrop">
          <div className="modal-panel" style={{ maxWidth: 460, textAlign: 'center' }}>
            <h2 style={{ marginBottom: 8, color: '#ef4444' }}>WebGL2 Required</h2>
            <p style={{ color: '#cbd5e1', fontSize: 14 }}>{webglError}</p>
          </div>
        </div>
      )}

      {!webglError && phase === 'playing' && (
        <>
          <HUD
            hud={hud}
            showScoreboard={showScoreboard}
            pointerLocked={pointerLocked}
            mapBlocks={radarBlocks}
            mobileControls={Boolean(config.mobileControls)}
          />
          {config.mobileControls && (
            <MobileControls
              simRef={simRef}
              hud={hud}
              btnScale={config.mobileBtnScale || 1.0}
              mobileLayout={config.mobileLayout}
              onPause={handlePause}
              onToggleScoreboard={() => setShowScoreboard((s) => !s)}
              onRequestFullscreen={enterFullscreen}
            />
          )}
        </>
      )}

      {!webglError && phase === 'menu' && (
        <MainMenu
          config={config}
          onUpdateConfig={handleUpdateConfig}
          onDeploy={handleDeploySolo}
          volume={volume}
          onChangeVolume={handleChangeVolume}
          roomState={roomState}
          netMode={netMode}
          netError={netError}
          onHostRoom={handleHostRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onUpdateRoomConfig={handleUpdateRoomConfig}
          onStartMpMatch={handleStartMpMatch}
          onOpenLayoutEditor={() => setEditingMobileHud(true)}
        />
      )}

      {!webglError && phase === 'paused' && (
        <PauseMenu
          config={config}
          onUpdateConfig={handleUpdateConfig}
          onResume={handleResume}
          onRestart={handleRestart}
          onMainMenu={handleMainMenu}
          volume={volume}
          onChangeVolume={handleChangeVolume}
          isClientMp={isClientMp}
          onOpenLayoutEditor={() => setEditingMobileHud(true)}
        />
      )}

      {!webglError && phase === 'gameover' && (
        <MatchEndOverlay
          hud={hud}
          onPlayAgain={handleRestart}
          onMainMenu={handleMainMenu}
          isClientMp={isClientMp}
        />
      )}

      {editingMobileHud && (
        <HudLayoutEditor
          initialLayout={config.mobileLayout}
          btnScale={config.mobileBtnScale || 1.0}
          touchSensitivity={config.touchSensitivity || 1.25}
          onSave={(newLayout, extraSettings) => {
            handleUpdateConfig({ mobileLayout: newLayout, ...(extraSettings || {}) });
            setEditingMobileHud(false);
          }}
          onCancel={() => setEditingMobileHud(false)}
        />
      )}
    </div>
  );
}
