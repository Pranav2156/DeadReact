import React from 'react';

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function HUD({ hud, showScoreboard, pointerLocked, mapBlocks, mobileControls }) {
  if (!hud) return null;

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const shieldPct = Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100));
  const hpColor = hpPct > 55 ? '#22c55e' : hpPct > 28 ? '#f59e0b' : '#ef4444';

  const activeWeapon = hud.slots[hud.activeSlot];
  const leaderKills = hud.leaderboard[0]?.kills || 0;
  const playerRank = hud.leaderboard.findIndex((r) => r.isPlayer) + 1;

  const half = hud.mapHalfSize || 32;
  const vbMin = -(half + 2);
  const vbSpan = (half + 2) * 2;
  const dotR = Math.max(1.5, half * 0.045);
  const coneLen = half * 0.3;

  return (
    <div className={`hud-layer ${mobileControls ? 'is-mobile' : ''}`}>
      {/* Sniper Scope Overlay */}
      {hud.alive && hud.isScoped && (
        <div className="scope-overlay">
          <div className="scope-ring">
            <div className="scope-h" />
            <div className="scope-v" />
            <div className="scope-dot" />
          </div>
        </div>
      )}

      {/* Dynamic Crosshair */}
      {hud.alive && !hud.isScoped && (
        <div className="crosshair">
          <div className="ch-dot" />
          <div className="ch-line ch-top" style={{ bottom: `${hud.crosshairGap}px` }} />
          <div className="ch-line ch-bot" style={{ top: `${hud.crosshairGap}px` }} />
          <div className="ch-line ch-left" style={{ right: `${hud.crosshairGap}px` }} />
          <div className="ch-line ch-right" style={{ left: `${hud.crosshairGap}px` }} />
        </div>
      )}

      {/* Hitmarker */}
      {hud.hitmarker.timer > 0 && (
        <div
          className={`hitmarker ${hud.hitmarker.headshot ? 'headshot' : ''} ${
            hud.hitmarker.kill ? 'kill' : ''
          }`}
        >
          <span className="hm-tick hm-tl" />
          <span className="hm-tick hm-tr" />
          <span className="hm-tick hm-bl" />
          <span className="hm-tick hm-br" />
        </div>
      )}

      {/* Directional Damage Indicators */}
      {hud.damageIndicators.map((di) => (
        <div
          key={di.id}
          className="dmg-arc-wrap"
          style={{
            transform: `rotate(${di.angle}rad)`,
            opacity: di.alpha,
          }}
        >
          <div className="dmg-arc" />
        </div>
      ))}

      {/* Overhead Projected Nameplates & HP Bars for Teammates Only (Enemy HP Hidden) */}
      {hud.nameplates &&
        hud.nameplates
          .filter((np) => np.isAlly)
          .map((np) => (
            <div key={np.id} className="nameplate" style={{ left: `${np.x}px`, top: `${np.y}px` }}>
              <span className="np-tag" style={{ color: '#60a5fa' }}>
                {np.name}
              </span>
              <div className="np-bar">
                <div
                  className="np-fill"
                  style={{
                    width: `${np.hpPct}%`,
                    background: np.hpPct > 45 ? '#3b82f6' : '#f59e0b',
                  }}
                />
              </div>
            </div>
          ))}

      {/* Floating Damage Popups */}
      {hud.dmgPopups.map((dp) => (
        <div
          key={dp.id}
          className={`dmg-popup tabular ${dp.headshot ? 'headshot' : ''}`}
          style={{
            left: `${dp.x}px`,
            top: `${dp.y}px`,
            opacity: dp.alpha,
          }}
        >
          {dp.headshot ? `${dp.amount}!` : dp.amount}
        </div>
      ))}

      {/* Top-Left Dynamic Radar Minimap */}
      <div className="hud-radar">
        <svg width="124" height="124" viewBox={`${vbMin} ${vbMin} ${vbSpan} ${vbSpan}`}>
          <rect x={-half} y={-half} width={half * 2} height={half * 2} fill="#0e1218" />
          {mapBlocks.map((b, i) => {
            const w = b.rotY ? b.halfX * 2 : b.sx;
            const d = b.rotY ? b.halfZ * 2 : b.sz;
            const x = b.rotY ? b.cx - b.halfX : b.min[0];
            const y = b.rotY ? b.cz - b.halfZ : b.min[2];
            const xform = b.rotY ? `rotate(${(-b.rotY * 180) / Math.PI}, ${b.cx}, ${b.cz})` : undefined;
            const isOrange = b.color && b.color[0] > 0.72 && b.color[2] < 0.3;
            const isCyan = b.color && b.color[2] > 0.65 && b.color[0] < 0.3;
            const fill = b.min[1] >= 2.2
              ? 'rgba(203,213,225,0.36)'
              : isOrange
                ? 'rgba(249,115,22,0.44)'
                : isCyan
                  ? 'rgba(56,189,248,0.40)'
                  : 'rgba(148,163,184,0.28)';
            return (
              <rect
                key={i}
                x={x}
                y={y}
                width={w}
                height={d}
                transform={xform}
                fill={fill}
              />
            );
          })}
          {hud.pickups.map(
            (pk, i) =>
              pk.active && (
                <circle
                  key={`pk-${i}`}
                  cx={pk.x}
                  cy={pk.z}
                  r={dotR * 0.85}
                  fill={pk.type === 'health' ? '#4ade80' : '#60a5fa'}
                />
              )
          )}
          {hud.radarDots.map((dot) => (
            <circle
              key={dot.id}
              cx={dot.x}
              cy={dot.z}
              r={dot.firing ? dotR * 1.25 : dotR}
              fill={dot.team === 'ally' ? '#60a5fa' : '#ef4444'}
              stroke="#090b10"
              strokeWidth={dotR * 0.35}
            />
          ))}
          <g
            transform={`translate(${hud.playerPos.x}, ${hud.playerPos.z}) rotate(${
              (hud.playerPos.yaw * 180) / Math.PI
            })`}
          >
            <polygon
              points={`0,0 ${-coneLen * 0.45},${-coneLen} ${coneLen * 0.45},${-coneLen}`}
              fill="rgba(255,92,26,0.28)"
            />
            <circle cx="0" cy="0" r={dotR * 1.15} fill="#ff5c1a" stroke="#ffffff" strokeWidth={dotR * 0.35} />
          </g>
        </svg>
        <div className="radar-label">{hud.mapName}</div>
      </div>

      {/* Top-Center Score & Timer */}
      <div className="hud-top-center">
        <div className="match-bar">
          {hud.mode === 'tdm' ? (
            <>
              <span className="score-chip blue tabular">BLUE {hud.blueScore}</span>
              <span className="timer-pill tabular">{formatTime(hud.matchTimeLeft)}</span>
              <span className="score-chip red tabular">RED {hud.redScore}</span>
            </>
          ) : (
            <>
              <span className="score-chip ffa tabular">
                #{playerRank} · {hud.playerStats.kills}/{hud.targetKills}
              </span>
              <span className="timer-pill tabular">{formatTime(hud.matchTimeLeft)}</span>
              <span className="score-chip ffa tabular">LEAD {leaderKills}</span>
            </>
          )}
          {hud.netRole !== 'solo' && hud.pingMs !== null && (
            <span
              className="score-chip ffa tabular"
              style={{
                color: hud.pingMs < 80 ? '#4ade80' : hud.pingMs < 150 ? '#fbbf24' : '#f87171',
              }}
            >
              {hud.pingMs}ms
            </span>
          )}
        </div>

        {hud.banner.timer > 0 && hud.banner.text && (
          <div className="kill-banner">
            <div className="kill-banner-title" style={{ color: hud.banner.color }}>
              {hud.banner.text}
            </div>
            <div className="kill-banner-sub">{hud.banner.subtext}</div>
          </div>
        )}
      </div>

      {/* Top-Right Killfeed */}
      <div className="hud-killfeed">
        {hud.killfeed.map((kf) => (
          <div key={kf.id} className="kf-row">
            <span
              style={{
                color: kf.attackerIsPlayer
                  ? '#ff8552'
                  : kf.attackerTeam === 'blue'
                    ? '#93c5fd'
                    : '#fca5a5',
              }}
            >
              {kf.attacker}
            </span>
            <span className="kf-weapon">{kf.weapon}</span>
            {kf.headshot && <span className="kf-hs">HS</span>}
            <span
              style={{
                color: kf.victimIsPlayer
                  ? '#ff8552'
                  : kf.victimTeam === 'blue'
                    ? '#93c5fd'
                    : '#fca5a5',
              }}
            >
              {kf.victim}
            </span>
          </div>
        ))}
      </div>

      {/* Bottom-Left Vitals */}
      <div className="hud-bottom-left">
        <div className="vitals-row">
          <div>
            <span className="hp-num tabular">{hud.hp}</span>
            <span style={{ fontSize: 11, color: '#8c96a6', marginLeft: 4, fontWeight: 700 }}>HP</span>
            {hud.spawnProtect && <span className="hp-protect-tag">SHIELDED</span>}
          </div>
          {hud.shield > 0 && <div className="shield-num tabular">+{hud.shield} SH</div>}
        </div>
        <div className="bar-track">
          <div className="bar-fill-hp" style={{ width: `${hpPct}%`, background: hpColor }} />
        </div>
        {hud.shield > 0 && (
          <div className="bar-track" style={{ height: 5 }}>
            <div className="bar-fill-shield" style={{ width: `${shieldPct}%` }} />
          </div>
        )}
        <div className="slide-row">
          <span>SLIDE [SHIFT]</span>
          <div className="slide-track">
            <div className="slide-fill" style={{ width: `${hud.slideReadyRatio * 100}%` }} />
          </div>
        </div>
      </div>

      {/* Bottom-Right Weapon & Ammo */}
      <div className="hud-bottom-right">
        <div style={{ fontSize: 11, fontWeight: 800, color: '#ff8552', letterSpacing: '0.06em', marginBottom: 2 }}>
          {activeWeapon.name.toUpperCase()}
        </div>
        <div className="ammo-display">
          <span
            className="ammo-cur tabular"
            style={{ color: activeWeapon.ammo <= Math.ceil(activeWeapon.magSize * 0.25) ? '#ef4444' : '#f8fafc' }}
          >
            {activeWeapon.ammo}
          </span>
          <span className="ammo-max tabular">/ {activeWeapon.magSize}</span>
        </div>

        {hud.isReloading && (
          <div className="reload-bar">
            <div className="reload-fill" style={{ width: `${hud.reloadProgress * 100}%` }} />
          </div>
        )}

        <div className="weapon-slots">
          {hud.slots.map((s, idx) => (
            <span key={s.id} className={`slot-pill ${idx === hud.activeSlot ? 'active' : ''}`}>
              [{idx + 1}] {s.shortName}
            </span>
          ))}
        </div>
      </div>

      {/* Respawn Overlay */}
      {!hud.alive && (
        <div className="respawn-banner">
          <div style={{ fontSize: 18, fontWeight: 900, color: '#ef4444', letterSpacing: '0.1em' }}>
            ELIMINATED
          </div>
          <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }} className="tabular">
            Respawning in {hud.respawnTimer.toFixed(1)}s
          </div>
        </div>
      )}

      {!pointerLocked && !mobileControls && (
        <div className="lock-hint">Click arena to lock mouse · ESC to pause</div>
      )}

      {/* TAB Scoreboard */}
      {showScoreboard && (
        <div className="scoreboard-modal">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginBottom: 10,
              fontWeight: 800,
              fontSize: 13,
              letterSpacing: '0.05em',
            }}
          >
            <span>
              {hud.mapName} · {hud.mode === 'tdm' ? 'TEAM DEATHMATCH' : 'FREE-FOR-ALL'}
            </span>
            <span style={{ color: '#ff5c1a' }}>GOAL {hud.targetKills}</span>
          </div>
          <table className="lb-table">
            <thead>
              <tr>
                <th>#</th>
                <th>PLAYER</th>
                <th>K</th>
                <th>D</th>
                <th>HS</th>
                <th>DMG</th>
              </tr>
            </thead>
            <tbody>
              {hud.leaderboard.map((row, idx) => (
                <tr key={row.id} className={row.isPlayer ? 'is-player' : ''}>
                  <td className="tabular">{idx + 1}</td>
                  <td>
                    {row.name}
                    {row.isBot && (
                      <span style={{ fontSize: 10, color: '#64748b', marginLeft: 5 }}>BOT</span>
                    )}
                    {row.team !== 'ffa' && (
                      <span
                        style={{
                          fontSize: 10,
                          marginLeft: 6,
                          color: row.team === 'blue' ? '#60a5fa' : '#f87171',
                        }}
                      >
                        {row.team.toUpperCase()}
                      </span>
                    )}
                  </td>
                  <td className="tabular">{row.kills}</td>
                  <td className="tabular">{row.deaths}</td>
                  <td className="tabular">{row.headshots}</td>
                  <td className="tabular">{row.damageDealt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
