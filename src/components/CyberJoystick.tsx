import React, { useRef, useState, useCallback } from 'react';

interface CyberJoystickProps {
  onMove: (x: number, y: number) => void;
}

export const CyberJoystick: React.FC<CyberJoystickProps> = ({ onMove }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const maxRadius = 46;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setActive(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateKnob(e.clientX, e.clientY);
  };

  const updateKnob = useCallback(
    (clientX: number, clientY: number) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const rawDx = clientX - centerX;
      const rawDy = clientY - centerY;
      const dist = Math.hypot(rawDx, rawDy);

      let clampedX = rawDx;
      let clampedY = rawDy;
      if (dist > maxRadius) {
        clampedX = (rawDx / dist) * maxRadius;
        clampedY = (rawDy / dist) * maxRadius;
      }

      setKnobPos({ x: clampedX, y: clampedY });
      const normX = clampedX / maxRadius;
      const normY = clampedY / maxRadius;
      onMove(normX, normY);
    },
    [onMove, maxRadius]
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active) return;
    e.preventDefault();
    e.stopPropagation();
    updateKnob(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setActive(false);
    setKnobPos({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-36 h-36 rounded-full touch-none select-none flex items-center justify-center transition-all ${
        active
          ? 'bg-[#0E131F]/90 border-2 border-cyan-400 shadow-[0_0_25px_rgba(34,211,238,0.4)]'
          : 'bg-[#0B0E16]/80 border-2 border-[#1E293B] shadow-lg'
      }`}
    >
      {/* Outer Cyber Markings & Cardinal Reticles */}
      <div className="absolute inset-2 rounded-full border border-cyan-500/20 pointer-events-none" />
      <div className="absolute inset-6 rounded-full border border-dashed border-cyan-500/15 pointer-events-none" />

      {/* Crosshair Lines */}
      <div className="absolute w-full h-[1px] bg-cyan-500/20 pointer-events-none" />
      <div className="absolute h-full w-[1px] bg-cyan-500/20 pointer-events-none" />

      {/* Directional Chevron Labels */}
      <span className="absolute top-1 text-[9px] font-mono text-cyan-400/80 font-bold pointer-events-none">▲</span>
      <span className="absolute bottom-1 text-[9px] font-mono text-cyan-400/80 font-bold pointer-events-none">▼</span>
      <span className="absolute left-1.5 text-[9px] font-mono text-cyan-400/80 font-bold pointer-events-none">◀</span>
      <span className="absolute right-1.5 text-[9px] font-mono text-cyan-400/80 font-bold pointer-events-none">▶</span>

      {/* Subtitle Cyber Badge */}
      <div className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 bg-[#090C12]/90 border border-cyan-500/30 text-[9px] font-mono font-bold text-cyan-300 rounded pointer-events-none">
        ДЖОЙСТИК // ПРИВОД
      </div>

      {/* Thumb Stick (Knob) */}
      <div
        style={{
          transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          transition: active ? 'none' : 'transform 0.15s cubic-bezier(0.18, 0.89, 0.32, 1.28)',
        }}
        className={`w-14 h-14 rounded-full flex items-center justify-center pointer-events-none shadow-xl border-2 transition-colors ${
          active
            ? 'bg-gradient-to-br from-cyan-600 to-[#0F172A] border-cyan-300 ring-2 ring-cyan-400/50 shadow-[0_0_15px_rgba(34,211,238,0.6)]'
            : 'bg-gradient-to-br from-[#1E293B] to-[#0A0F1D] border-[#334155]'
        }`}
      >
        {/* Knob Core Illuminated Diamond */}
        <div
          className={`w-4 h-4 rounded-sm rotate-45 transition-colors ${
            active ? 'bg-cyan-300 shadow-[0_0_8px_#22D3EE]' : 'bg-[#475569]'
          }`}
        />
      </div>
    </div>
  );
};
