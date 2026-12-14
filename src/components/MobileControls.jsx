import React, { useRef, useState } from 'react';

export default function MobileControls({
  simRef,
  hud,
  btnScale = 1.0,
  onPause,
  onToggleScoreboard,
  onRequestFullscreen,
}) {
  const joyBaseRef = useRef(null);
  const joyTouchId = useRef(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const fireTouchId = useRef(null);
  const fireLast = useRef({ x: 0, y: 0 });

  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [adsActive, setAdsActive] = useState(false);

  const maxJoyRadius = 46 * btnScale;

  const updateJoystick = (clientX, clientY) => {
    const dx = clientX - joyCenter.current.x;
    const dy = clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxJoyRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.01 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.01 ? Math.sin(angle) * clamped : 0;
    setKnobOffset({ x: kx, y: ky });

    const normX = kx / maxJoyRadius;
    const normY = ky / maxJoyRadius;
    simRef.current.input.analogRight = Math.abs(normX) < 0.08 ? 0 : normX;
    simRef.current.input.analogForward = Math.abs(normY) < 0.08 ? 0 : -normY;
  };

  const resetJoystick = () => {
    joyTouchId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    simRef.current.input.analogRight = 0;
    simRef.current.input.analogForward = 0;
  };

  const onJoyTouchStart = (e) => {
    e.preventDefault();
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
    e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoystick(t.clientX, t.clientY);
      }
    }
  };

  const onJoyTouchEnd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        resetJoystick();
      }
    }
  };

  // Right-side open aim pad
  const onLookTouchStart = (e) => {
    e.preventDefault();
    simRef.current.sound?.unlock();
    onRequestFullscreen?.();
    if (lookTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    lookTouchId.current = touch.identifier;
    lookLast.current = { x: touch.clientX, y: touch.clientY };
  };

  const onLookTouchMove = (e) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lookLast.current.x;
        const dy = t.clientY - lookLast.current.y;
        lookLast.current = { x: t.clientX, y: t.clientY };
        simRef.current.applyTouchLook(dx, dy);
      }
    }
  };

  const onLookTouchEnd = (e) => {
    e.preventDefault();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
      }
    }
  };

  // Fire button (also tracks thumb drag to aim while shooting!)
  const onFireTouchStart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    simRef.current.sound?.unlock();
    const touch = e.changedTouches[0];
    if (!touch) return;
    fireTouchId.current = touch.identifier;
    fireLast.current = { x: touch.clientX, y: touch.clientY };
    simRef.current.input.fireHeld = true;
  };

  const onFireTouchMove = (e) => {
    e.preventDefault();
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
    e.preventDefault();
    e.stopPropagation();
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === fireTouchId.current) {
        fireTouchId.current = null;
        simRef.current.input.fireHeld = false;
      }
    }
  };

  const handleToggleAds = (e) => {
    e.preventDefault();
    e.stopPropagation();
    simRef.current.sound?.unlock();
    const next = !adsActive;
    setAdsActive(next);
    simRef.current.input.adsHeld = next;
  };

  const handleJumpStart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    simRef.current.sound?.unlock();
    simRef.current.input.jumpBuffer = 0.14;
    simRef.current.input.jumpHeld = true;
  };

  const handleJumpEnd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    simRef.current.input.jumpHeld = false;
  };

  const handleSlideStart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    simRef.current.sound?.unlock();
    simRef.current.input.slideRequested = true;
    simRef.current.input.crouchHeld = true;
  };

  const handleSlideEnd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    simRef.current.input.crouchHeld = false;
  };

  const handleReload = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setAdsActive(false);
    simRef.current.input.adsHeld = false;
    simRef.current.triggerReload();
  };

  const handleSwap = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setAdsActive(false);
    simRef.current.input.adsHeld = false;
    simRef.current.switchSlot(simRef.current.player.activeSlot === 0 ? 1 : 0);
  };

  const scaleStyle = { '--btn-scale': btnScale };

  return (
    <div className="mobile-controls" style={scaleStyle}>
      {/* Open Look Touch Zone on Right Half */}
      <div
        className="mobile-look-zone"
        onTouchStart={onLookTouchStart}
        onTouchMove={onLookTouchMove}
        onTouchEnd={onLookTouchEnd}
        onTouchCancel={onLookTouchEnd}
      />

      {/* Top Quick Controls (Pause & Scoreboard) */}
      <div className="mobile-top-actions">
        <button
          type="button"
          className="mob-mini-btn"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleScoreboard?.();
          }}
          onClick={() => onToggleScoreboard?.()}
        >
          SCORE
        </button>
        <button
          type="button"
          className="mob-mini-btn"
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onPause?.();
          }}
          onClick={() => onPause?.()}
        >
          PAUSE
        </button>
      </div>

      {/* Left Virtual Analog Movement Joystick */}
      <div
        ref={joyBaseRef}
        className="mob-joy-base"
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

      {/* Right Side Action Cluster */}
      <div className="mob-action-cluster">
        <button
          type="button"
          className="mob-btn mob-btn-swap"
          onTouchStart={handleSwap}
          onClick={handleSwap}
        >
          SWAP
        </button>
        <button
          type="button"
          className="mob-btn mob-btn-reload"
          onTouchStart={handleReload}
          onClick={handleReload}
        >
          REL
        </button>
        <button
          type="button"
          className={`mob-btn mob-btn-ads ${adsActive || hud?.ads > 0.5 ? 'active' : ''}`}
          onTouchStart={handleToggleAds}
          onClick={handleToggleAds}
        >
          AIM
        </button>
        <button
          type="button"
          className="mob-btn mob-btn-jump"
          onTouchStart={handleJumpStart}
          onTouchEnd={handleJumpEnd}
          onTouchCancel={handleJumpEnd}
        >
          JUMP
        </button>
        <button
          type="button"
          className="mob-btn mob-btn-slide"
          onTouchStart={handleSlideStart}
          onTouchEnd={handleSlideEnd}
          onTouchCancel={handleSlideEnd}
        >
          SLIDE
        </button>
        <button
          type="button"
          className="mob-btn mob-btn-fire"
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
      </div>
    </div>
  );
}
