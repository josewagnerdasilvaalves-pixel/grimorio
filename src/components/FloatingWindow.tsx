import React, { useEffect, useRef, useState } from 'react';
import { Minus, Maximize2, X, GripHorizontal } from 'lucide-react';

interface FloatingWindowProps {
  title: string;
  subtitle?: string;
  isOpen: boolean;
  onClose: () => void;
  initialX: number;
  initialY: number;
  width: number;
  maxHeight?: number;
  zIndex: number;
  onFocus: () => void;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export const FloatingWindow: React.FC<FloatingWindowProps> = ({
  title,
  subtitle,
  isOpen,
  onClose,
  initialX,
  initialY,
  width,
  maxHeight = 760,
  zIndex,
  onFocus,
  headerActions,
  children,
}) => {
  const [pos, setPos] = useState({ x: initialX, y: initialY });
  const [minimized, setMinimized] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null
  );

  // Keep window within viewport on resize
  useEffect(() => {
    const clampPosition = () => {
      setPos((prev) => {
        const maxX = Math.max(12, window.innerWidth - Math.min(width, window.innerWidth - 24));
        const maxY = Math.max(56, window.innerHeight - 60);
        return {
          x: Math.min(Math.max(8, prev.x), maxX),
          y: Math.min(Math.max(54, prev.y), maxY),
        };
      });
    };
    clampPosition();
    window.addEventListener('resize', clampPosition);
    return () => window.removeEventListener('resize', clampPosition);
  }, [width]);

  if (!isOpen) return null;

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input, select')) return;
    onFocus();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
    };
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const maxX = Math.max(8, window.innerWidth - 160);
    const maxY = Math.max(54, window.innerHeight - 52);
    setPos({
      x: Math.min(Math.max(8, dragRef.current.originX + dx), maxX),
      y: Math.min(Math.max(52, dragRef.current.originY + dy), maxY),
    });
  };

  const handleHeaderPointerUp = () => {
    dragRef.current = null;
  };

  const effectiveWidth = Math.min(width, typeof window !== 'undefined' ? window.innerWidth - 24 : width);

  return (
    <section
      onMouseDown={onFocus}
      style={{
        left: pos.x,
        top: pos.y,
        width: effectiveWidth,
        zIndex,
        maxHeight: minimized ? 'auto' : `min(${maxHeight}px, calc(100vh - 116px))`,
      }}
      className="fixed flex flex-col rounded-lg bg-[#131924]/95 backdrop-blur-md border border-[#2A3446] shadow-2xl shadow-black/70 overflow-hidden"
      aria-label={title}
    >
      {/* Window Drag Bar */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        className="flex items-center justify-between gap-2 px-3 py-2 bg-[#1B2332] border-b border-[#2A3446] cursor-grab active:cursor-grabbing select-none shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-[#F3EFE6] tracking-wide truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-slate-400 truncate leading-tight">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {headerActions}
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-700/60 transition-colors"
            title={minimized ? 'Expandir janela' : 'Minimizar janela'}
            aria-label={minimized ? 'Expandir janela' : 'Minimizar janela'}
          >
            {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-red-300 hover:bg-red-950/50 transition-colors"
            title="Fechar janela"
            aria-label="Fechar janela"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!minimized && <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>}
    </section>
  );
};
