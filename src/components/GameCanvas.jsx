import React, { useEffect, useRef } from 'react';
import { WebGLRenderer } from '../engine/webgl.js';

export default function GameCanvas({
  simRef,
  phase,
  mobileControls,
  canvasRefExternal,
  onHudUpdate,
  onPause,
  onMatchEnd,
  onPointerLockChange,
  onScoreboardChange,
  onRequestFullscreen,
  onError,
}) {
  const localCanvasRef = useRef(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const mobileRef = useRef(mobileControls);
  mobileRef.current = mobileControls;

  useEffect(() => {
    const canvas = localCanvasRef.current;
    if (!canvas) return;
    if (canvasRefExternal) canvasRefExternal.current = canvas;

    let renderer;
    let registeredMap = null;
    try {
      renderer = new WebGLRenderer(canvas);
      registeredMap = simRef.current.map;
      renderer.registerMapRamps(registeredMap.ramps);
    } catch (err) {
      onError?.(err.message || 'WebGL2 initialization failed');
      return undefined;
    }

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      renderer.resize(Math.max(1, Math.floor(cw * dpr)), Math.max(1, Math.floor(ch * dpr)));
      simRef.current.viewportWidth = cw;
      simRef.current.viewportHeight = ch;
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    document.addEventListener('fullscreenchange', handleResize);
    document.addEventListener('webkitfullscreenchange', handleResize);

    const clearInputs = () => {
      const inp = simRef.current.input;
      inp.forward = false;
      inp.backward = false;
      inp.left = false;
      inp.right = false;
      inp.analogForward = 0;
      inp.analogRight = 0;
      inp.jumpHeld = false;
      inp.crouchHeld = false;
      inp.fireHeld = false;
      inp.adsHeld = false;
      onScoreboardChange?.(false);
    };

    const onKeyDown = (e) => {
      if (phaseRef.current !== 'playing') return;
      const sim = simRef.current;
      const inp = sim.input;

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          inp.forward = true;
          break;
        case 'KeyS':
        case 'ArrowDown':
          inp.backward = true;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          inp.left = true;
          break;
        case 'KeyD':
        case 'ArrowRight':
          inp.right = true;
          break;
        case 'Space':
          e.preventDefault();
          if (!inp.jumpHeld) inp.jumpBuffer = 0.13;
          inp.jumpHeld = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyC':
          if (!inp.crouchHeld) inp.slideRequested = true;
          inp.crouchHeld = true;
          break;
        case 'KeyR':
          sim.triggerReload();
          break;
        case 'Digit1':
          sim.switchSlot(0);
          break;
        case 'Digit2':
          sim.switchSlot(1);
          break;
        case 'KeyQ':
          sim.switchSlot(sim.player.activeSlot === 0 ? 1 : 0);
          break;
        case 'KeyE':
        case 'KeyV':
          inp.adsHeld = true;
          break;
        case 'Tab':
          e.preventDefault();
          onScoreboardChange?.(true);
          break;
        case 'Escape':
        case 'KeyP':
          e.preventDefault();
          clearInputs();
          onPause?.();
          break;
        default:
          break;
      }
    };

    const onKeyUp = (e) => {
      const inp = simRef.current.input;
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          inp.forward = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          inp.backward = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          inp.left = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          inp.right = false;
          break;
        case 'Space':
          inp.jumpHeld = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyC':
          inp.crouchHeld = false;
          break;
        case 'KeyE':
        case 'KeyV':
          inp.adsHeld = false;
          break;
        case 'Tab':
          onScoreboardChange?.(false);
          break;
        default:
          break;
      }
    };

    const onMouseDown = (e) => {
      if (phaseRef.current !== 'playing') return;
      const sim = simRef.current;
      sim.sound?.unlock();
      onRequestFullscreen?.();

      if (!mobileRef.current && document.pointerLockElement !== canvas) {
        try {
          const p = canvas.requestPointerLock();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch {
          // Ignore browsers throwing on transient lock denial
        }
      }

      if (e.button === 0) sim.input.fireHeld = true;
      if (e.button === 2) sim.input.adsHeld = true;
    };

    const onMouseUp = (e) => {
      const inp = simRef.current.input;
      if (e.button === 0) inp.fireHeld = false;
      if (e.button === 2) inp.adsHeld = false;
    };

    const onMouseMove = (e) => {
      if (phaseRef.current !== 'playing') return;
      if (document.pointerLockElement !== canvas) return;
      simRef.current.applyMouseDelta(e.movementX, e.movementY);
    };

    const onWheel = (e) => {
      if (phaseRef.current !== 'playing') return;
      if (Math.abs(e.deltaY) > 4) {
        const sim = simRef.current;
        sim.switchSlot(sim.player.activeSlot === 0 ? 1 : 0);
      }
    };

    const onContextMenu = (e) => {
      e.preventDefault();
    };

    const handlePointerLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      onPointerLockChange?.(locked);
      if (!locked && !mobileRef.current && phaseRef.current === 'playing') {
        clearInputs();
        onPause?.();
      }
    };

    const onWindowBlur = () => {
      clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onWindowBlur);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', handlePointerLockChange);

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;
    let endedNotified = false;

    const frame = (now) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const sim = simRef.current;
      if (registeredMap !== sim.map) {
        registeredMap = sim.map;
        renderer.registerMapRamps(registeredMap.ramps);
      }

      const isPlaying = phaseRef.current === 'playing';
      if (!isPlaying) {
        endedNotified = false;
        clearInputs();
      }

      sim.step(dt, isPlaying);

      const renderState = sim.getRenderState(phaseRef.current);
      sim.lastViewProj = renderer.renderScene(renderState);

      if (isPlaying) {
        if (sim.matchEnded && !endedNotified) {
          endedNotified = true;
          if (document.pointerLockElement === canvas) {
            document.exitPointerLock?.();
          }
          onHudUpdate(sim.getHudSnapshot());
          onMatchEnd?.();
        } else {
          hudAccum += dt;
          if (hudAccum >= 0.033) {
            hudAccum = 0;
            onHudUpdate(sim.getHudSnapshot());
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      document.removeEventListener('fullscreenchange', handleResize);
      document.removeEventListener('webkitfullscreenchange', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onWindowBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      renderer.dispose();
    };
  }, [simRef, canvasRefExternal, onHudUpdate, onPause, onMatchEnd, onPointerLockChange, onScoreboardChange, onRequestFullscreen, onError]);

  return <canvas ref={localCanvasRef} className="game-canvas" />;
}
