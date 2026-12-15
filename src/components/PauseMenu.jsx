import React from 'react';
import { PRIMARY_WEAPON_IDS, WEAPONS } from '../game/weapons.js';

export default function PauseMenu({
  config,
  onUpdateConfig,
  onResume,
  onRestart,
  onMainMenu,
  volume,
  onChangeVolume,
  isClientMp,
  onOpenLayoutEditor,
}) {
  return (
    <div className="overlay-backdrop">
      <div className="modal-panel" style={{ width: 'min(500px, 100%)' }}>
        <div className="modal-head">
          <div>
            <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: '0.08em' }}>PAUSED</div>
            <div style={{ fontSize: 11, color: '#8c96a6', fontWeight: 700 }}>
              {config.mode.toUpperCase()} {isClientMp ? '· MULTIPLAYER MATCH' : ''}
            </div>
          </div>
          <button
            type="button"
            className="action-btn"
            style={{ width: 'auto', padding: '9px 20px' }}
            onClick={onResume}
          >
            RESUME
          </button>
        </div>

        <div className="dock-heading">Switch Primary Weapon</div>
        <div className="seg-row" style={{ marginBottom: 16 }}>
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

        <div className="slider-row" style={{ marginBottom: 12 }}>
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

        <label className="check-row" style={{ marginBottom: 10 }}>
          <input
            type="checkbox"
            checked={Boolean(config.mobileControls)}
            onChange={(e) => onUpdateConfig({ mobileControls: e.target.checked })}
          />
          <span>Mobile Touch Controls</span>
        </label>

        {config.mobileControls && (
          <div style={{ marginBottom: 12 }}>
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
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          {!isClientMp && (
            <button type="button" className="ghost-btn" style={{ flex: 1 }} onClick={onRestart}>
              RESTART MATCH
            </button>
          )}
          <button type="button" className="ghost-btn" style={{ flex: 1 }} onClick={onMainMenu}>
            LEAVE MATCH
          </button>
        </div>
      </div>
    </div>
  );
}
