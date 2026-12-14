import React, { useRef, useState } from 'react';
import { MOBILE_BUTTON_DEFS, getDefaultMobileLayout } from '../game/mobileLayout.js';

export default function HudLayoutEditor({ initialLayout, btnScale = 1.0, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => {
    const base = getDefaultMobileLayout();
    const copy = {};
    for (const def of MOBILE_BUTTON_DEFS) {
      copy[def.id] = { ...(initialLayout?.[def.id] || base[def.id]) };
    }
    return copy;
  });

  const [selectedId, setSelectedId] = useState('fire');
  const dragRef = useRef(null);

  const clampPct = (v, min, max) => (v < min ? min : v > max ? max : v);

  const handlePointerDown = (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(id);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: draft[id].x,
      origY: draft[id].y,
    };
  };

  const handlePointerMove = (e) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const vw = window.innerWidth || 844;
    const vh = window.innerHeight || 390;
    const nx = clampPct(d.origX + (e.clientX - d.startX) / vw, 0.05, 0.95);
    const ny = clampPct(d.origY + (e.clientY - d.startY) / vh, 0.07, 0.93);
    setDraft((prev) => ({
      ...prev,
      [d.id]: { ...prev[d.id], x: nx, y: ny },
    }));
  };

  const handlePointerUp = (e) => {
    if (dragRef.current && dragRef.current.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const toggleVisible = (id) => {
    setDraft((prev) => ({
      ...prev,
      [id]: { ...prev[id], visible: !prev[id].visible },
    }));
  };

  const handleReset = () => {
    setDraft(getDefaultMobileLayout());
  };

  const hiddenDefs = MOBILE_BUTTON_DEFS.filter((def) => !draft[def.id].visible);
  const selectedDef = MOBILE_BUTTON_DEFS.find((d) => d.id === selectedId);
  const selectedItem = draft[selectedId];

  return (
    <div
      className="layout-editor-overlay"
      style={{ '--btn-scale': btnScale }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Top-Right Hold-to-Aim zone guide */}
      <div className="editor-aim-zone-guide">
        TOP-RIGHT HOLD TO AIM ZONE (FIXED)
      </div>

      {/* Floating Toolbar */}
      <div className="editor-toolbar" onPointerDown={(e) => e.stopPropagation()}>
        <div style={{ fontSize: 12, fontWeight: 900, letterSpacing: '0.06em', color: '#ffffff' }}>
          DRAG BUTTONS TO MOVE
        </div>

        {selectedDef && selectedItem && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 11, color: '#ff8552', fontWeight: 800 }}>
              [{selectedDef.label}]
            </span>
            <button
              type="button"
              className="ghost-btn"
              style={{ padding: '4px 10px', fontSize: 11 }}
              onClick={() => toggleVisible(selectedId)}
            >
              {selectedItem.visible ? 'REMOVE BUTTON' : 'RESTORE BUTTON'}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="ghost-btn" style={{ padding: '5px 10px', fontSize: 11 }} onClick={handleReset}>
            RESET
          </button>
          <button type="button" className="ghost-btn" style={{ padding: '5px 10px', fontSize: 11 }} onClick={onCancel}>
            CANCEL
          </button>
          <button
            type="button"
            className="action-btn"
            style={{ width: 'auto', padding: '5px 14px', fontSize: 11 }}
            onClick={() => onSave(draft)}
          >
            SAVE LAYOUT
          </button>
        </div>

        {/* Removed Buttons Restore Bar nested cleanly inside toolbar */}
        {hiddenDefs.length > 0 && (
          <div className="editor-removed-bar">
            <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700 }}>REMOVED (TAP TO RESTORE):</span>
            {hiddenDefs.map((def) => (
              <button
                key={def.id}
                type="button"
                className="mob-mini-btn"
                onClick={() => {
                  toggleVisible(def.id);
                  setSelectedId(def.id);
                }}
              >
                + {def.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Draggable Button Proxies */}
      {MOBILE_BUTTON_DEFS.map((def) => {
        const item = draft[def.id];
        if (!item.visible) return null;
        const isSel = selectedId === def.id;

        let cls = 'mob-btn mob-pos editor-handle ';
        if (def.id === 'joy') cls = 'mob-joy-base mob-pos editor-handle ';
        else if (def.kind === 'mini') cls = 'mob-mini-btn mob-pos editor-handle ';
        else cls += `mob-btn-${def.id} `;

        if (isSel) cls += 'selected ';

        return (
          <div
            key={def.id}
            role="button"
            tabIndex={0}
            className={cls}
            style={{
              left: `${item.x * 100}%`,
              top: `${item.y * 100}%`,
              transform: 'translate(-50%, -50%)',
            }}
            onPointerDown={(e) => handlePointerDown(def.id, e)}
          >
            {def.id === 'joy' ? (
              <>
                <div className="mob-joy-knob" style={{ transform: 'translate(-50%, -50%)' }} />
                <span className="editor-joy-label">JOYSTICK</span>
              </>
            ) : (
              def.label
            )}
          </div>
        );
      })}
    </div>
  );
}
