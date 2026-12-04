import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface HoverTipData {
  title: string;
  subtitle?: string;
  description: string;
  color: string;
  chips?: { label: string; color: string }[];
  footer?: string;
}

/**
 * Quick-peek card on hover: a chip, slot or weapon in the HUD explains itself
 * without leaving the fight. The card is portalled so no panel clips it.
 */
export const HoverTip: React.FC<{
  data: HoverTipData;
  children: React.ReactNode;
  className?: string;
}> = ({ data, children, className }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; top: number } | null>(null);

  const show = () => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const w = Math.min(340, window.innerWidth - 16);
    const x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8));
    setPos({ x, top: Math.max(8, r.top - 8) });
  };

  const width = typeof window === 'undefined' ? 340 : Math.min(340, window.innerWidth - 16);

  return (
    <>
      <div ref={ref} className={className} onMouseEnter={show} onMouseLeave={() => setPos(null)}>
        {children}
      </div>
      {pos &&
        createPortal(
          <div
            className="pointer-events-none fixed z-[70] ink-panel bg-[#101319]/97 px-3 py-2 border-2"
            style={{
              left: pos.x,
              top: pos.top,
              width,
              transform: 'translateY(-100%)',
              borderColor: data.color,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 shrink-0 border border-[#090A0D]"
                style={{ backgroundColor: data.color }}
              />
              <span className="font-display text-sm font-bold text-[#F6F3EB] truncate">
                {data.title}
              </span>
              {data.subtitle && (
                <span className="text-[11px] text-stone-400 truncate">{data.subtitle}</span>
              )}
            </div>
            {data.chips && data.chips.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {data.chips.map((chip) => (
                  <span
                    key={chip.label}
                    className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#0C0F14] border border-[#2B303B]"
                    style={{ color: chip.color }}
                  >
                    {chip.label}
                  </span>
                ))}
              </div>
            )}
            <p className="text-xs text-stone-200 mt-1 leading-snug">{data.description}</p>
            {data.footer && (
              <p className="text-[10px] text-stone-400 mt-1 leading-snug">{data.footer}</p>
            )}
          </div>,
          document.body
        )}
    </>
  );
};
