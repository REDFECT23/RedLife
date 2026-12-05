import React, { useCallback, useEffect, useRef, useState } from 'react';

interface CyberJoystickProps {
  onMove: (x: number, y: number) => void;
}

/**
 * Finger-driven analog stick. The knob follows the thumb inside the ring and
 * reports a normalised -1..1 vector. Sized from CSS so it scales with the screen.
 */
export const CyberJoystick: React.FC<CyberJoystickProps> = ({ onMove }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  // A second finger may land on the stick mid-fight; only its owner moves it.
  const activePointerRef = useRef<number | null>(null);

  // Keep the latest callback without re-binding pointer handlers mid-drag.
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  // Never leave the engine walking after the stick unmounts (pause, run end).
  useEffect(() => {
    return () => onMoveRef.current(0, 0);
  }, []);

  const applyPointer = useCallback((clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const radius = Math.max(1, rect.width / 2);
    const maxRadius = radius * 0.6;
    const dx = clientX - (rect.left + radius);
    const dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    const clamp = dist > maxRadius ? maxRadius / dist : 1;
    const kx = dx * clamp;
    const ky = dy * clamp;
    setKnobPos({ x: kx, y: ky });
    onMoveRef.current(kx / maxRadius, ky / maxRadius);
  }, []);

  const release = useCallback(() => {
    activePointerRef.current = null;
    setActive(false);
    setKnobPos({ x: 0, y: 0 });
    onMoveRef.current(0, 0);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (activePointerRef.current !== null) return;
    activePointerRef.current = e.pointerId;
    setActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is best-effort (older WebViews).
    }
    applyPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    applyPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.preventDefault();
    release();
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    release();
  };

  return (
    <div
      ref={containerRef}
      data-active={active}
      role="group"
      aria-label="Джойстик движения"
      className="touch-stick select-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onLostPointerCapture={() => release()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="touch-stick-ring" aria-hidden="true" />
      <span className="touch-stick-cross" aria-hidden="true" />
      <span className="touch-stick-tick top" aria-hidden="true">▲</span>
      <span className="touch-stick-tick bottom" aria-hidden="true">▼</span>
      <span className="touch-stick-tick left" aria-hidden="true">◀</span>
      <span className="touch-stick-tick right" aria-hidden="true">▶</span>

      <div
        className="touch-stick-knob"
        style={{
          transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          transition: active ? 'none' : 'transform 160ms cubic-bezier(0.18, 0.89, 0.32, 1.28)',
        }}
      />
    </div>
  );
};
