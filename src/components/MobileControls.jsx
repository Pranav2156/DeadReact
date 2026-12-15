import React, { useEffect, useRef, useState } from 'react';
import { getDefaultMobileLayout } from '../game/mobileLayout.js';

export default function MobileControls({
  simRef,
  hud,
  btnScale = 1.0,
  mobileLayout,
  onPause,
  onToggleScoreboard,
  onRequestFullscreen,
}) {
  const layout = mobileLayout || getDefaultMobileLayout();

  const joyBaseRef = useRef(null);
  const joyTouchId = useRef(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const holdAimTouchId = useRef(null);
  const holdAimLast = useRef({ x: 0, y: 0 });
  const fireTouchId = useRef(null);
  const fireLast = useRef({ x: 0, y: 0 });
  const lastTouchActionMs = useRef(0);

  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [adsToggle, setAdsToggle] = useState(false);
  const [holdAimActive, setHoldAimActive] = useState(false);

  const adsToggleRef = useRef(false);
  const holdAimRef = useRef(false);

  useEffect(() => {
    const sim = simRef.current;
    return () => {
      if (!sim?.input) return;
      sim.input.analogRight = 0;
      sim.input.analogForward = 0;
      sim.input.fireHeld = false;
      sim.input.adsHeld = false;
      sim.input.jumpHeld = false;
      sim.input.crouchHeld = false;
    };
  }, [simRef]);

  const syncAdsState = (toggleVal, holdVal) => {
    adsToggleRef.current = toggleVal;
    holdAimRef.current = holdVal;
    setAdsToggle(toggleVal);
    setHoldAimActive(holdVal);
    simRef.current.input.adsHeld = Boolean(toggleVal || holdVal);
  };

  const joyScale = typeof layout.joy?.scale === 'number' ? layout.joy.scale : 1.0;
  const maxJoyRadius = 46 * btnScale;

  const updateJoystick = (clientX, clientY) => {
    const dx = (clientX - joyCenter.current.x) / joyScale;
    const dy = (clientY - joyCenter.current.y) / joyScale;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxJoyRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.01 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.01 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: kx, y: ky });

    const normX = kx / maxJoyRadius;
    const normY = ky / maxJoyRadius;
    simRef.current.input.analogRight = Math.abs(normX) < 0.045 ? 0 : normX;
    simRef.current.input.analogForward = Math.abs(normY) < 0.045 ? 0 : -normY;
  };

  const resetJoystick = () => {
    joyTouchId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    simRef.current.input.analogRight = 0;
    simRef.current.input.analogForward = 0;
  };

  const onJoyTouchStart = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    simRef.current.sound?.unlock();
    onRequestFullscreen?.();
    if (joyTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const rect = joyBaseRef.current.getBoundingClientRect();
    joyTouchId.current = touch.identifier;
    joyCenter.current = { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.5 };
    updateJoystick(touch.clientX, touch.clientY);
  };

  const onJoyTouchMove = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoystick(t.clientX, t.clientY);
      }
    }
  };

  const onJoyTouchEnd = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        resetJoystick();
      }
    }
  };

  // Top-Right Hold-to-Aim zone OR open drag-to-look zone
  const onScreenLookTouchStart = (e) => {
    if (e.cancelable) e.preventDefault();
    simRef.current.sound?.unlock();
    onRequestFullscreen?.();
    const vw = window.innerWidth || 844;
    const vh = window.innerHeight || 390;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      const inTopRight = touch.clientX >= vw * 0.62 && touch.clientY <= vh * 0.42;

      if (inTopRight && holdAimTouchId.current === null) {
        holdAimTouchId.current = touch.identifier;
        holdAimLast.current = { x: touch.clientX, y: touch.clientY };
        syncAdsState(adsToggleRef.current, true);
      } else if (lookTouchId.current === null) {
        lookTouchId.current = touch.identifier;
        lookLast.current = { x: touch.clientX, y: touch.clientY };
      }
    }
  };

  const onScreenLookTouchMove = (e) => {
    if (e.cancelable) e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === holdAimTouchId.current) {
        const dx = t.clientX - holdAimLast.current.x;
        const dy = t.clientY - holdAimLast.current.y;
        holdAimLast.current = { x: t.clientX, y: t.clientY };
        simRef.current.applyTouchLook(dx, dy);
      } else if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lookLast.current.x;
        const dy = t.clientY - lookLast.current.y;
        lookLast.current = { x: t.clientX, y: t.clientY };
        simRef.current.applyTouchLook(dx, dy);
      }
    }
  };

  const onScreenLookTouchEnd = (e) => {
    if (e.cancelable) e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === holdAimTouchId.current) {
        holdAimTouchId.current = null;
        syncAdsState(adsToggleRef.current, false);
      }
      if (t.identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  // Fire button (also supports dragging while firing!)
  const onFireTouchStart = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    simRef.current.sound?.unlock();
    const touch = e.changedTouches[0];
    if (!touch) return;
    fireTouchId.current = touch.identifier;
    fireLast.current = { x: touch.clientX, y: touch.clientY };
    simRef.current.input.fireHeld = true;
  };

  const onFireTouchMove = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === fireTouchId.current) {
        const dx = t.clientX - fireLast.current.x;
        const dy = t.clientY - fireLast.current.y;
        fireLast.current = { x: t.clientX, y: t.clientY };
        simRef.current.applyTouchLook(dx, dy);
      }
    }
  };

  const onFireTouchEnd = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === fireTouchId.current) {
        fireTouchId.current = null;
        simRef.current.input.fireHeld = false;
      }
    }
  };

  const guardTap = (e, cb) => {
    const now = performance.now();
    if (e.type === 'touchstart') {
      lastTouchActionMs.current = now;
    } else if (now - lastTouchActionMs.current < 380) {
      return;
    }
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    cb();
  };

  const handleToggleAds = (e) => {
    guardTap(e, () => {
      simRef.current.sound?.unlock();
      syncAdsState(!adsToggleRef.current, holdAimRef.current);
    });
  };

  const handleJumpStart = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    simRef.current.sound?.unlock();
    simRef.current.input.jumpBuffer = 0.14;
    simRef.current.input.jumpHeld = true;
  };

  const handleJumpEnd = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    simRef.current.input.jumpHeld = false;
  };

  const handleSlideStart = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    simRef.current.sound?.unlock();
    simRef.current.input.slideRequested = true;
    simRef.current.input.crouchHeld = true;
  };

  const handleSlideEnd = (e) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    simRef.current.input.crouchHeld = false;
  };

  const handleReload = (e) => {
    guardTap(e, () => {
      syncAdsState(false, false);
      simRef.current.triggerReload();
    });
  };

  const handleSwap = (e) => {
    guardTap(e, () => {
      syncAdsState(false, false);
      simRef.current.switchSlot(simRef.current.player.activeSlot === 0 ? 1 : 0);
    });
  };

  const posStyle = (id) => {
    const item = layout[id];
    if (!item || !item.visible) return null;
    const itemScale = typeof item.scale === 'number' ? item.scale : 1.0;
    const itemAlpha = typeof item.alpha === 'number' ? item.alpha : 0.9;
    return {
      left: `${item.x * 100}%`,
      top: `${item.y * 100}%`,
      transform: `translate(-50%, -50%) scale(${itemScale})`,
      opacity: itemAlpha,
    };
  };

  const joyStyle = posStyle('joy');
  const fireStyle = posStyle('fire');
  const adsStyle = posStyle('ads');
  const jumpStyle = posStyle('jump');
  const slideStyle = posStyle('slide');
  const reloadStyle = posStyle('reload');
  const swapStyle = posStyle('swap');
  const scoreStyle = posStyle('score');
  const pauseStyle = posStyle('pause');

  return (
    <div className="mobile-controls" style={{ '--btn-scale': btnScale }}>
      {/* Right Half Open Touch Look + Top-Right Hold-to-Aim Zone */}
      <div
        className="mobile-look-zone"
        onTouchStart={onScreenLookTouchStart}
        onTouchMove={onScreenLookTouchMove}
        onTouchEnd={onScreenLookTouchEnd}
        onTouchCancel={onScreenLookTouchEnd}
      />

      {/* Visual Hint Indicator for Top-Right Hold-to-Aim Zone */}
      <div className={`mob-hold-aim-zone ${holdAimActive ? 'active' : ''}`}>
        <span>{holdAimActive ? 'AIMING (HOLD)' : 'HOLD TOP-RIGHT TO AIM'}</span>
      </div>

      {/* Movable & Removable Scoreboard Button */}
      {scoreStyle && (
        <button
          type="button"
          className="mob-mini-btn mob-pos"
          style={scoreStyle}
          onTouchStart={(e) => guardTap(e, () => onToggleScoreboard?.())}
          onClick={(e) => guardTap(e, () => onToggleScoreboard?.())}
        >
          SCORE
        </button>
      )}

      {/* Movable & Removable Pause Button */}
      {pauseStyle && (
        <button
          type="button"
          className="mob-mini-btn mob-pos"
          style={pauseStyle}
          onTouchStart={(e) => guardTap(e, () => onPause?.())}
          onClick={(e) => guardTap(e, () => onPause?.())}
        >
          PAUSE
        </button>
      )}

      {/* Movable & Removable Analog Joystick */}
      {joyStyle && (
        <div
          ref={joyBaseRef}
          className="mob-joy-base mob-pos"
          style={joyStyle}
          onTouchStart={onJoyTouchStart}
          onTouchMove={onJoyTouchMove}
          onTouchEnd={onJoyTouchEnd}
          onTouchCancel={onJoyTouchEnd}
        >
          <div
            className="mob-joy-knob"
            style={{
              transform: `translate(calc(-50% + ${knobOffset.x}px), calc(-50% + ${knobOffset.y}px))`,
            }}
          />
        </div>
      )}

      {/* Movable & Removable Action Buttons */}
      {swapStyle && (
        <button
          type="button"
          className="mob-btn mob-btn-swap mob-pos"
          style={swapStyle}
          onTouchStart={handleSwap}
          onClick={handleSwap}
        >
          SWAP
        </button>
      )}

      {reloadStyle && (
        <button
          type="button"
          className="mob-btn mob-btn-reload mob-pos"
          style={reloadStyle}
          onTouchStart={handleReload}
          onClick={handleReload}
        >
          REL
        </button>
      )}

      {adsStyle && (
        <button
          type="button"
          className={`mob-btn mob-btn-ads mob-pos ${adsToggle || hud?.ads > 0.5 ? 'active' : ''}`}
          style={adsStyle}
          onTouchStart={handleToggleAds}
          onClick={handleToggleAds}
        >
          AIM
        </button>
      )}

      {jumpStyle && (
        <button
          type="button"
          className="mob-btn mob-btn-jump mob-pos"
          style={jumpStyle}
          onTouchStart={handleJumpStart}
          onTouchEnd={handleJumpEnd}
          onTouchCancel={handleJumpEnd}
        >
          JUMP
        </button>
      )}

      {slideStyle && (
        <button
          type="button"
          className="mob-btn mob-btn-slide mob-pos"
          style={slideStyle}
          onTouchStart={handleSlideStart}
          onTouchEnd={handleSlideEnd}
          onTouchCancel={handleSlideEnd}
        >
          SLIDE
        </button>
      )}

      {fireStyle && (
        <button
          type="button"
          className="mob-btn mob-btn-fire mob-pos"
          style={fireStyle}
          onTouchStart={onFireTouchStart}
          onTouchMove={onFireTouchMove}
          onTouchEnd={onFireTouchEnd}
          onTouchCancel={onFireTouchEnd}
          onMouseDown={() => {
            simRef.current.input.fireHeld = true;
          }}
          onMouseUp={() => {
            simRef.current.input.fireHeld = false;
          }}
        >
          FIRE
        </button>
      )}
    </div>
  );
}
