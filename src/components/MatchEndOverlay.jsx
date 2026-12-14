import React from 'react';

export default function MatchEndOverlay({ hud, onPlayAgain, onMainMenu, isClientMp }) {
  if (!hud) return null;
  const stats = hud.playerStats;
  const kd = stats.deaths > 0 ? (stats.kills / stats.deaths).toFixed(2) : stats.kills.toFixed(2);

  return (
    <div className="overlay-backdrop">
      <div className="modal-panel" style={{ width: 'min(720px, 100%)' }}>
        <div className="modal-head">
          <div>
            <div style={{ fontSize: 26, fontWeight: 900, letterSpacing: '0.07em', color: '#ff5c1a' }}>
              {hud.winnerText || 'MATCH COMPLETE'}
            </div>
            <div style={{ fontSize: 11, color: '#8c96a6', fontWeight: 700 }}>
              {hud.mapName} · {hud.mode === 'tdm' ? 'TEAM DEATHMATCH' : 'FREE-FOR-ALL'}
            </div>
          </div>
          {hud.mode === 'tdm' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <span className="score-chip blue tabular">BLUE {hud.blueScore}</span>
              <span className="score-chip red tabular">RED {hud.redScore}</span>
            </div>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: 8,
            marginBottom: 16,
          }}
        >
          {[
            ['KILLS', stats.kills],
            ['DEATHS', stats.deaths],
            ['K/D', kd],
            ['HEADSHOTS', stats.headshots],
            ['ACCURACY', `${stats.accuracy}%`],
          ].map(([label, val]) => (
            <div
              key={label}
              style={{
                background: '#171c25',
                border: '1px solid rgba(255,255,255,0.1)',
                textAlign: 'center',
                padding: '9px 6px',
              }}
            >
              <div style={{ fontSize: 10, color: '#8c96a6', fontWeight: 800 }}>{label}</div>
              <div className="tabular" style={{ fontSize: 20, fontWeight: 900, color: '#ffffff', marginTop: 2 }}>
                {val}
              </div>
            </div>
          ))}
        </div>

        <div style={{ background: '#171c25', border: '1px solid rgba(255,255,255,0.1)', padding: 10, marginBottom: 16 }}>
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
                  <td>{row.name}</td>
                  <td className="tabular">{row.kills}</td>
                  <td className="tabular">{row.deaths}</td>
                  <td className="tabular">{row.headshots}</td>
                  <td className="tabular">{row.damageDealt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {!isClientMp ? (
            <button type="button" className="action-btn" style={{ flex: 1.5 }} onClick={onPlayAgain}>
              PLAY AGAIN
            </button>
          ) : (
            <div style={{ flex: 1.5, fontSize: 12, color: '#94a3b8', fontWeight: 700 }}>
              Waiting for Host to start next round...
            </div>
          )}
          <button type="button" className="ghost-btn" style={{ flex: 1 }} onClick={onMainMenu}>
            MAIN LOBBY
          </button>
        </div>
      </div>
    </div>
  );
}
