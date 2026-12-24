import React, { useState } from 'react';
import { PRIMARY_WEAPON_IDS, WEAPONS } from '../game/weapons.js';
import { MAP_DEFINITIONS } from '../game/maps.js';
import { DIFFICULTY_CONFIG } from '../game/bots.js';

function WeaponIcon({ id }) {
  if (id === 'sniper') {
    return (
      <svg width="46" height="16" viewBox="0 0 46 16" fill="none">
        <rect x="2" y="7" width="16" height="4" fill="currentColor" />
        <rect x="18" y="8" width="26" height="2" fill="currentColor" />
        <rect x="12" y="3" width="14" height="3" fill="#ff5c1a" />
        <rect x="10" y="11" width="3" height="4" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'smg') {
    return (
      <svg width="36" height="16" viewBox="0 0 36 16" fill="none">
        <rect x="3" y="5" width="18" height="4" fill="currentColor" />
        <rect x="21" y="6" width="10" height="2" fill="currentColor" />
        <rect x="14" y="9" width="3" height="6" fill="#ff5c1a" />
        <rect x="6" y="9" width="3" height="4" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'shotgun') {
    return (
      <svg width="44" height="16" viewBox="0 0 44 16" fill="none">
        <rect x="2" y="6" width="18" height="4" fill="currentColor" />
        <rect x="20" y="5.5" width="20" height="2" fill="currentColor" />
        <rect x="20" y="8.5" width="16" height="2" fill="#ff5c1a" />
        <rect x="6" y="10" width="4" height="4" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="42" height="16" viewBox="0 0 42 16" fill="none">
      <rect x="2" y="6" width="22" height="4" fill="currentColor" />
      <rect x="24" y="7" width="14" height="2" fill="currentColor" />
      <rect x="14" y="3.5" width="6" height="2.5" fill="#ff5c1a" />
      <rect x="13" y="10" width="3" height="5" fill="currentColor" />
    </svg>
  );
}

export default function MainMenu({
  config,
  onUpdateConfig,
  onDeploy,
  volume,
  onChangeVolume,
  roomState,
  netMode,
  netError,
  onHostRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateRoomConfig,
  onStartMpMatch,
  onOpenLayoutEditor,
}) {
  const [tab, setTab] = useState('solo'); // 'solo' | 'mp' | 'settings'
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const currentMapMeta = MAP_DEFINITIONS.find((m) => m.id === (roomState?.mapId || config.mapId)) || MAP_DEFINITIONS[0];

  const handleCopyCode = () => {
    if (!roomState?.code) return;
    navigator.clipboard?.writeText(roomState.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="lobby-layer">
      {/* Top Bar */}
      <div className="lobby-topbar">
        <div className="lobby-brand">
          <div className="brand-mark">
            DEAD<span>REACT</span>
          </div>
          <div className="nav-tabs">
            <button
              type="button"
              className={`nav-tab ${tab === 'solo' ? 'active' : ''}`}
              onClick={() => setTab('solo')}
            >
              SOLO PLAY
            </button>
            <button
              type="button"
              className={`nav-tab ${tab === 'mp' ? 'active' : ''}`}
              onClick={() => setTab('mp')}
            >
              MULTIPLAYER CODE
            </button>
            <button
              type="button"
              className={`nav-tab ${tab === 'settings' ? 'active' : ''}`}
              onClick={() => setTab('settings')}
            >
              SETTINGS
            </button>
          </div>
        </div>

        <div className="callsign-wrap">
          <label className="topbar-check" title="Enable on-screen touch controls">
            <input
              type="checkbox"
              checked={Boolean(config.mobileControls)}
              onChange={(e) => onUpdateConfig({ mobileControls: e.target.checked })}
            />
            <span>MOBILE</span>
          </label>
          <span>CALLSIGN</span>
          <input
            type="text"
            className="tactical-input"
            maxLength={14}
            value={config.playerName}
            onChange={(e) => onUpdateConfig({ playerName: e.target.value })}
            style={{ width: 118 }}
          />
        </div>
      </div>

      {/* Main Dock + Live 3D Map Preview Space */}
      <div className="lobby-body">
        <div className="lobby-dock">
          {tab === 'solo' && (
            <>
              <div>
                <div className="dock-heading">Primary Weapon</div>
                <div className="weapon-list">
                  {PRIMARY_WEAPON_IDS.map((id) => {
                    const w = WEAPONS[id];
                    const selected = config.primaryWeapon === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`weapon-item ${selected ? 'selected' : ''}`}
                        onClick={() => onUpdateConfig({ primaryWeapon: id })}
                      >
                        <div className="weapon-item-top">
                          <span>{w.name}</span>
                          <WeaponIcon id={id} />
                        </div>
                        <div className="weapon-item-meta">
                          DMG {w.damage} · {w.magSize} RDS · {w.role.split(' ')[0].toUpperCase()}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="dock-heading">Select Map ({MAP_DEFINITIONS.length} Arenas)</div>
                <div className="map-grid">
                  {MAP_DEFINITIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`map-tile ${config.mapId === m.id ? 'selected' : ''}`}
                      onClick={() => onUpdateConfig({ mapId: m.id })}
                    >
                      <div className="map-tile-name">{m.name}</div>
                      <div className="map-tile-size">{m.size} · {m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <div className="dock-heading">Mode</div>
                  <div className="seg-row">
                    <button
                      type="button"
                      className={`seg-btn ${config.mode === 'ffa' ? 'active' : ''}`}
                      onClick={() => onUpdateConfig({ mode: 'ffa' })}
                    >
                      FFA
                    </button>
                    <button
                      type="button"
                      className={`seg-btn ${config.mode === 'tdm' ? 'active' : ''}`}
                      onClick={() => onUpdateConfig({ mode: 'tdm' })}
                    >
                      TDM
                    </button>
                  </div>
                </div>
                <div>
                  <div className="dock-heading">Bot Skill</div>
                  <div className="seg-row">
                    {Object.entries(DIFFICULTY_CONFIG).map(([key, d]) => (
                      <button
                        key={key}
                        type="button"
                        className={`seg-btn ${config.difficulty === key ? 'active' : ''}`}
                        onClick={() => onUpdateConfig({ difficulty: key })}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="slider-row" style={{ marginBottom: 2 }}>
                <div className="slider-head">
                  <span>Bots</span>
                  <span className="tabular">{config.botCount}</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="10"
                  step="1"
                  value={config.botCount}
                  onChange={(e) => onUpdateConfig({ botCount: Number(e.target.value) })}
                />
              </div>

              <label className="check-row">
                <input
                  type="checkbox"
                  checked={Boolean(config.mobileControls)}
                  onChange={(e) => onUpdateConfig({ mobileControls: e.target.checked })}
                />
                <span>Mobile Touch Controls</span>
                {config.mobileControls && (
                  <span style={{ marginLeft: 'auto', fontSize: 10, color: '#ff8552' }}>ACTIVE</span>
                )}
              </label>

              <button type="button" className="action-btn" onClick={onDeploy}>
                PLAY {currentMapMeta.name.toUpperCase()}
              </button>
            </>
          )}

          {tab === 'mp' && (
            <>
              {!roomState ? (
                <>
                  <div>
                    <div className="dock-heading">Join With Room Code</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        type="text"
                        className="tactical-input"
                        placeholder="ENTER CODE (E.G. K7M4P)"
                        maxLength={6}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        style={{ flex: 1, letterSpacing: '0.12em', fontFamily: 'ui-monospace, monospace' }}
                      />
                      <button
                        type="button"
                        className="action-btn"
                        style={{ width: 'auto', padding: '8px 18px' }}
                        onClick={() => onJoinRoom(joinCode)}
                      >
                        JOIN
                      </button>
                    </div>
                    {netError && (
                      <div style={{ color: '#ef4444', fontSize: 12, fontWeight: 700, marginTop: 6 }}>
                        {netError}
                      </div>
                    )}
                  </div>

                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 12 }}>
                    <div className="dock-heading">Host Private Match</div>
                    <p style={{ fontSize: 12, color: '#8c96a6', marginBottom: 10 }}>
                      Create a 5-character room code so friends can join your lobby on LAN or browser tabs.
                    </p>
                    <div className="dock-heading" style={{ marginBottom: 6 }}>
                      Host Map ({currentMapMeta.name})
                    </div>
                    <div className="map-grid" style={{ maxHeight: 152, overflowY: 'auto', marginBottom: 10 }}>
                      {MAP_DEFINITIONS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`map-tile ${config.mapId === m.id ? 'selected' : ''}`}
                          onClick={() => onUpdateConfig({ mapId: m.id })}
                        >
                          <div className="map-tile-name">{m.name}</div>
                          <div className="map-tile-size">{m.size}</div>
                        </button>
                      ))}
                    </div>
                    <label className="check-row" style={{ marginBottom: 10 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(config.mobileControls)}
                        onChange={(e) => onUpdateConfig({ mobileControls: e.target.checked })}
                      />
                      <span>Mobile Touch Controls</span>
                    </label>
                    <button type="button" className="action-btn" onClick={onHostRoom}>
                      CREATE ROOM CODE
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="room-code-box">
                    <div>
                      <div style={{ fontSize: 10, color: '#8c96a6', fontWeight: 800 }}>
                        ROOM CODE · {netMode === 'ws' ? 'RELAY ONLINE' : 'LOCAL TAB BUS'}
                      </div>
                      <div className="room-code-val">{roomState.code}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="ghost-btn" onClick={handleCopyCode}>
                        {copied ? 'COPIED' : 'COPY'}
                      </button>
                      <button type="button" className="ghost-btn" onClick={onLeaveRoom}>
                        LEAVE
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="dock-heading">Your Loadout</div>
                    <div className="seg-row">
                      {PRIMARY_WEAPON_IDS.map((id) => (
                        <button
                          key={id}
                          type="button"
                          className={`seg-btn ${config.primaryWeapon === id ? 'active' : ''}`}
                          onClick={() => onUpdateConfig({ primaryWeapon: id })}
                        >
                          {WEAPONS[id].shortName}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="dock-heading">Players in Room ({roomState.players.length}/10)</div>
                    <div className="peer-list">
                      {roomState.players.map((p) => (
                        <div key={p.id} className="peer-row">
                          <span>
                            {p.name} {p.isHost && <b style={{ color: '#ff5c1a', fontSize: 10 }}>[HOST]</b>}
                          </span>
                          <span style={{ color: '#8c96a6', fontSize: 11 }}>
                            {WEAPONS[p.weaponId]?.shortName || 'AR-15'} · {p.team.toUpperCase()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {roomState.isHost ? (
                    <>
                      <div>
                        <div className="dock-heading">Host Map</div>
                        <div className="map-grid">
                          {MAP_DEFINITIONS.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              className={`map-tile ${roomState.mapId === m.id ? 'selected' : ''}`}
                              onClick={() => onUpdateRoomConfig({ mapId: m.id })}
                            >
                              <div className="map-tile-name">{m.name}</div>
                              <div className="map-tile-size">{m.size}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <div>
                          <div className="dock-heading">Mode</div>
                          <div className="seg-row">
                            <button
                              type="button"
                              className={`seg-btn ${roomState.mode === 'ffa' ? 'active' : ''}`}
                              onClick={() => onUpdateRoomConfig({ mode: 'ffa' })}
                            >
                              FFA
                            </button>
                            <button
                              type="button"
                              className={`seg-btn ${roomState.mode === 'tdm' ? 'active' : ''}`}
                              onClick={() => onUpdateRoomConfig({ mode: 'tdm' })}
                            >
                              TDM
                            </button>
                          </div>
                        </div>
                        <div>
                          <div className="dock-heading">Fill With Bots</div>
                          <div className="seg-row">
                            <button
                              type="button"
                              className={`seg-btn ${roomState.fillBots ? 'active' : ''}`}
                              onClick={() => onUpdateRoomConfig({ fillBots: true })}
                            >
                              ON ({roomState.botCount})
                            </button>
                            <button
                              type="button"
                              className={`seg-btn ${!roomState.fillBots ? 'active' : ''}`}
                              onClick={() => onUpdateRoomConfig({ fillBots: false })}
                            >
                              PVP ONLY
                            </button>
                          </div>
                        </div>
                      </div>

                      <button type="button" className="action-btn" onClick={onStartMpMatch}>
                        START MATCH FOR ALL
                      </button>
                    </>
                  ) : (
                    <div
                      style={{
                        padding: 12,
                        background: '#171c25',
                        border: '1px solid rgba(255,255,255,0.1)',
                        fontSize: 12,
                        color: '#cbd5e1',
                      }}
                    >
                      Waiting for Host to launch <b>{currentMapMeta.name}</b> ({currentMapMeta.size} · {roomState.mode.toUpperCase()})...
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {tab === 'settings' && (
            <>
              <div className="dock-heading">Aim &amp; Display</div>
              <div className="slider-row">
                <div className="slider-head">
                  <span>Mouse Sensitivity</span>
                  <span className="tabular">{config.sensitivity.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.25"
                  max="2.5"
                  step="0.05"
                  value={config.sensitivity}
                  onChange={(e) => onUpdateConfig({ sensitivity: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-head">
                  <span>ADS Sensitivity</span>
                  <span className="tabular">{config.adsSensMult.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min="0.25"
                  max="1.2"
                  step="0.05"
                  value={config.adsSensMult}
                  onChange={(e) => onUpdateConfig({ adsSensMult: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-head">
                  <span>Field of View (FOV)</span>
                  <span className="tabular">{config.fov}°</span>
                </div>
                <input
                  type="range"
                  min="70"
                  max="110"
                  step="1"
                  value={config.fov}
                  onChange={(e) => onUpdateConfig({ fov: Number(e.target.value) })}
                />
              </div>
              <div className="slider-row">
                <div className="slider-head">
                  <span>Master Volume</span>
                  <span className="tabular">{Math.round(volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={volume}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                />
              </div>

              <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 12 }}>
                <div className="dock-heading">Mobile &amp; Touch Settings</div>
                <label className="check-row" style={{ marginBottom: 10 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(config.mobileControls)}
                    onChange={(e) => onUpdateConfig({ mobileControls: e.target.checked })}
                  />
                  <span>Enable Mobile Touch Controls</span>
                </label>

                {config.mobileControls && (
                  <>
                    <div className="slider-row">
                      <div className="slider-head">
                        <span>Touch Look Sensitivity</span>
                        <span className="tabular">{config.touchSensitivity.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min="0.4"
                        max="3.0"
                        step="0.05"
                        value={config.touchSensitivity}
                        onChange={(e) => onUpdateConfig({ touchSensitivity: Number(e.target.value) })}
                      />
                    </div>
                    <div className="slider-row">
                      <div className="slider-head">
                        <span>Touch Button Size</span>
                        <span className="tabular">{config.mobileBtnScale.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.65"
                        max="1.6"
                        step="0.05"
                        value={config.mobileBtnScale}
                        onChange={(e) => onUpdateConfig({ mobileBtnScale: Number(e.target.value) })}
                      />
                    </div>
                    <label className="check-row" style={{ marginBottom: 8 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(config.mobileAutoFire)}
                        onChange={(e) => onUpdateConfig({ mobileAutoFire: e.target.checked })}
                      />
                      <span>Auto-Fire on Crosshair Target</span>
                    </label>
                    <button type="button" className="ghost-btn" style={{ width: '100%' }} onClick={onOpenLayoutEditor}>
                      CUSTOMIZE TOUCH BUTTON LAYOUT
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Live 3D Arena Preview Tag */}
        <div className="lobby-preview-tag">
          <div style={{ fontSize: 10, fontWeight: 800, color: '#ff5c1a', letterSpacing: '0.1em' }}>
            ARENA PREVIEW
          </div>
          <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: '0.06em' }}>
            {currentMapMeta.name.toUpperCase()}
          </div>
          <div style={{ fontSize: 12, color: '#cbd5e1' }}>
            {currentMapMeta.size} · {currentMapMeta.desc}
          </div>
        </div>
      </div>

      {/* Bottom Controls Strip */}
      <div className="lobby-bottombar">
        <span className="key-chip"><b>WASD</b> Move</span>
        <span className="key-chip"><b>SPACE</b> Jump</span>
        <span className="key-chip"><b>SHIFT / C</b> Slide</span>
        <span className="key-chip"><b>LMB</b> Shoot</span>
        <span className="key-chip"><b>RMB / E</b> ADS Scope</span>
        <span className="key-chip"><b>R</b> Reload</span>
        <span className="key-chip"><b>1 / 2 / Q</b> Swap</span>
        <span className="key-chip"><b>TAB</b> Scoreboard</span>
      </div>
    </div>
  );
}
