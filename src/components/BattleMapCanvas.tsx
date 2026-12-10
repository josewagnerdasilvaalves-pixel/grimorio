import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CharacterSheet,
  CreatureSheet,
  DieSides,
  MapToken,
  SceneMap,
} from '../types/vtt';
import { generateCharacterPortraitUrl } from '../utils/portraitGenerator';
import {
  Grid,
  Hexagon,
  Magnet,
  Maximize,
  Minus,
  Plus,
  Send,
  Trash2,
  UserPlus,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  FileText,
} from 'lucide-react';

interface BattleMapCanvasProps {
  scene: SceneMap;
  characters: CharacterSheet[];
  creatures: CreatureSheet[];
  selectedTokenId: string | null;
  onSelectToken: (tokenId: string | null) => void;
  onMoveToken: (tokenId: string, x: number, y: number) => void;
  onResizeToken: (tokenId: string, sizeCells: number) => void;
  onRemoveToken: (tokenId: string) => void;
  onOpenTokenSheet: (token: MapToken) => void;
  onAdjustEntityHp: (entityType: 'character' | 'creature', entityId: string, delta: number) => void;
  onUpdateSceneGrid: (patch: Partial<SceneMap>) => void;
  onAddTokenToScene: (entityType: 'character' | 'creature', entityId: string) => void;
  onRollFormula: (formula: string, titulo: string, extraMod?: number) => void;
  soundMuted: boolean;
  onToggleSound: () => void;
}

const DICE_TYPES: DieSides[] = [4, 6, 8, 10, 12, 20, 100];

export const BattleMapCanvas: React.FC<BattleMapCanvasProps> = ({
  scene,
  characters,
  creatures,
  selectedTokenId,
  onSelectToken,
  onMoveToken,
  onResizeToken,
  onRemoveToken,
  onOpenTokenSheet,
  onAdjustEntityHp,
  onUpdateSceneGrid,
  onAddTokenToScene,
  onRollFormula,
  soundMuted,
  onToggleSound,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.85);
  const [pan, setPan] = useState({ x: 80, y: 48 });
  const [showGridPopover, setShowGridPopover] = useState(false);
  const [showTokenPicker, setShowTokenPicker] = useState(false);

  // Dice bar state
  const [customFormula, setCustomFormula] = useState('1d20');
  const [quickMod, setQuickMod] = useState(0);
  const [formulaError, setFormulaError] = useState<string | null>(null);

  // Panning & token dragging refs
  const panDragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null
  );
  const tokenDragRef = useRef<{
    tokenId: string;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    sizeCells: number;
  } | null>(null);

  const fitMapToViewport = () => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const padX = 80;
    const padY = 120;
    const scaleX = (rect.width - padX) / scene.larguraPx;
    const scaleY = (rect.height - padY) / scene.alturaPx;
    const nextZoom = Math.min(1.2, Math.max(0.35, Math.min(scaleX, scaleY)));
    setZoom(Number(nextZoom.toFixed(2)));
    setPan({
      x: Math.round((rect.width - scene.larguraPx * nextZoom) / 2),
      y: Math.round((rect.height - scene.alturaPx * nextZoom) / 2 - 12),
    });
  };

  useEffect(() => {
    fitMapToViewport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.id]);

  const snapCoordinates = (rawX: number, rawY: number, sizeCells: number): { x: number; y: number } => {
    const cell = scene.gridSizePx;
    const clampedX = Math.max(0, Math.min(scene.larguraPx - cell * sizeCells, rawX));
    const clampedY = Math.max(0, Math.min(scene.alturaPx - cell * sizeCells, rawY));

    if (!scene.snapToGrid) {
      return { x: Math.round(clampedX), y: Math.round(clampedY) };
    }

    if (scene.gridType === 'square') {
      return {
        x: Math.round(clampedX / cell) * cell,
        y: Math.round(clampedY / cell) * cell,
      };
    }

    // Hex grid snapping (flat-top hex geometry)
    const hexW = cell * 1.15;
    const colStep = hexW * 0.75;
    const rowStep = cell;
    const col = Math.round(clampedX / colStep);
    const yOffset = col % 2 !== 0 ? rowStep / 2 : 0;
    const row = Math.round((clampedY - yOffset) / rowStep);
    return {
      x: Math.max(0, Math.round(col * colStep)),
      y: Math.max(0, Math.round(row * rowStep + yOffset)),
    };
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const nextZoom = Math.min(2.4, Math.max(0.25, Number((zoom * factor).toFixed(3))));
    const scaleRatio = nextZoom / zoom;

    setPan({
      x: mouseX - (mouseX - pan.x) * scaleRatio,
      y: mouseY - (mouseY - pan.y) * scaleRatio,
    });
    setZoom(nextZoom);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-token-item], [data-map-ui]')) return;
    onSelectToken(null);
    setShowGridPopover(false);
    setShowTokenPicker(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (tokenDragRef.current) {
      const drag = tokenDragRef.current;
      const dx = (e.clientX - drag.startClientX) / zoom;
      const dy = (e.clientY - drag.startClientY) / zoom;
      const snapped = snapCoordinates(drag.originX + dx, drag.originY + dy, drag.sizeCells);
      onMoveToken(drag.tokenId, snapped.x, snapped.y);
      return;
    }

    if (panDragRef.current) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      setPan({
        x: panDragRef.current.originX + dx,
        y: panDragRef.current.originY + dy,
      });
    }
  };

  const handleCanvasPointerUp = () => {
    panDragRef.current = null;
    tokenDragRef.current = null;
  };

  const handleTokenPointerDown = (e: React.PointerEvent<HTMLDivElement>, token: MapToken) => {
    e.stopPropagation();
    onSelectToken(token.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    tokenDragRef.current = {
      tokenId: token.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: token.x,
      originY: token.y,
      sizeCells: token.sizeCells,
    };
  };

  // Build SVG hex grid pattern path
  const hexPattern = useMemo(() => {
    const h = scene.gridSizePx;
    const r = h / Math.sqrt(3);
    const w = 3 * r;
    const halfH = h / 2;
    // Two interlocking flat-top hexes tiled seamlessly
    const pathD = [
      `M ${r * 0.5} 0`,
      `L ${r * 1.5} 0`,
      `L ${2 * r} ${halfH}`,
      `L ${r * 1.5} ${h}`,
      `L ${r * 0.5} ${h}`,
      `L 0 ${halfH} Z`,
      `M ${2 * r} ${halfH}`,
      `L ${3 * r} ${halfH}`,
    ].join(' ');
    return { width: w, height: h, pathD };
  }, [scene.gridSizePx]);

  const resolveEntity = (token: MapToken) => {
    if (token.entityType === 'character') {
      const char = characters.find((c) => c.id === token.entityId);
      if (!char) return null;
      return {
        nome: token.rotulo || char.nome,
        imagemUrl:
          char.retratoUrl ||
          generateCharacterPortraitUrl({
            ancestralidade: char.ancestralidade,
            classe: char.classe,
            corToken: char.corToken,
          }),
        cor: char.corToken,
        hpAtual: char.hpAtual,
        hpMax: char.hpMax,
        ca: char.ca,
        subtitulo: `Nível ${char.nivel} · ${char.classe}`,
      };
    }
    const creature = creatures.find((c) => c.id === token.entityId);
    if (!creature) return null;
    return {
      nome: token.rotulo || creature.nome,
      imagemUrl: creature.imagemUrl,
      cor: creature.corToken,
      hpAtual: creature.hpAtual,
      hpMax: creature.hpMax,
      ca: creature.ca,
      subtitulo: `${creature.nivel} · ${creature.tamanho}`,
    };
  };

  const selectedToken = scene.tokens.find((t) => t.id === selectedTokenId) ?? null;
  const selectedEntity = selectedToken ? resolveEntity(selectedToken) : null;

  const handleQuickDie = (sides: DieSides) => {
    setFormulaError(null);
    const formula = quickMod === 0 ? `1d${sides}` : quickMod > 0 ? `1d${sides}+${quickMod}` : `1d${sides}${quickMod}`;
    onRollFormula(formula, `Rolagem Rápida (d${sides})`);
  };

  const handleSubmitCustomFormula = (e: React.FormEvent) => {
    e.preventDefault();
    setFormulaError(null);
    try {
      onRollFormula(customFormula, `Fórmula (${customFormula.trim()})`, quickMod);
    } catch (err) {
      setFormulaError(err instanceof Error ? err.message : 'Fórmula inválida.');
    }
  };

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
      className="relative flex-1 w-full h-full overflow-hidden bg-[#080B11] select-none cursor-grab active:cursor-grabbing"
    >
      {/* Ambient subtle tabletop radial backdrop */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(30, 41, 59, 0.25) 0%, rgba(8, 11, 17, 0.95) 75%)',
        }}
      />

      {/* Transformed Map Surface */}
      <div
        style={{
          transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          transformOrigin: '0 0',
          width: scene.larguraPx,
          height: scene.alturaPx,
        }}
        className="absolute top-0 left-0 shadow-[0_25px_70px_rgba(0,0,0,0.85)] ring-1 ring-white/10 bg-[#121824]"
      >
        {/* Map Background Image */}
        {scene.imagemUrl ? (
          <img
            src={scene.imagemUrl}
            alt={scene.nome}
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover pointer-events-none select-none"
          />
        ) : (
          <div className="w-full h-full bg-[#131924] flex items-center justify-center">
            <span className="text-sm text-slate-500 font-display">
              Tabuleiro sem imagem de fundo — use a grade para posicionar tokens
            </span>
          </div>
        )}

        {/* Configurable Grid Overlay (Square or Hex) */}
        {scene.gridVisible && (
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            width={scene.larguraPx}
            height={scene.alturaPx}
          >
            <defs>
              {scene.gridType === 'square' ? (
                <pattern
                  id={`sq-grid-${scene.id}`}
                  width={scene.gridSizePx}
                  height={scene.gridSizePx}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={`M ${scene.gridSizePx} 0 L 0 0 0 ${scene.gridSizePx}`}
                    fill="none"
                    stroke={scene.gridColor}
                    strokeWidth="1"
                    strokeOpacity={scene.gridOpacity}
                  />
                </pattern>
              ) : (
                <pattern
                  id={`hex-grid-${scene.id}`}
                  width={hexPattern.width}
                  height={hexPattern.height}
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d={hexPattern.pathD}
                    fill="none"
                    stroke={scene.gridColor}
                    strokeWidth="1"
                    strokeOpacity={scene.gridOpacity}
                  />
                </pattern>
              )}
            </defs>
            <rect
              width="100%"
              height="100%"
              fill={
                scene.gridType === 'square'
                  ? `url(#sq-grid-${scene.id})`
                  : `url(#hex-grid-${scene.id})`
              }
            />
          </svg>
        )}

        {/* Map Tokens Layer */}
        {scene.tokens.map((token) => {
          const info = resolveEntity(token);
          if (!info) return null;
          const pixelSize = scene.gridSizePx * token.sizeCells;
          const isSelected = token.id === selectedTokenId;
          const hpPercent = info.hpMax > 0 ? Math.max(0, Math.min(100, (info.hpAtual / info.hpMax) * 100)) : 0;
          const hpBarColor =
            hpPercent > 50 ? 'bg-emerald-500' : hpPercent > 25 ? 'bg-amber-500' : 'bg-red-500';

          return (
            <div
              key={token.id}
              data-token-item
              onPointerDown={(e) => handleTokenPointerDown(e, token)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onOpenTokenSheet(token);
              }}
              style={{
                left: token.x,
                top: token.y,
                width: pixelSize,
                height: pixelSize,
              }}
              className={`group absolute cursor-grab active:cursor-grabbing transition-shadow ${
                isSelected ? 'z-20' : 'z-10 hover:z-20'
              }`}
              title={`${info.nome} (Clique duplo para abrir ficha)`}
            >
              {/* Circular Token Frame */}
              <div
                style={{ borderColor: isSelected ? '#F59E0B' : info.cor }}
                className={`w-full h-full rounded-full overflow-hidden border-[3px] bg-[#0F172A] shadow-[0_6px_16px_rgba(0,0,0,0.75)] relative ${
                  isSelected ? 'ring-4 ring-amber-400/35' : ''
                }`}
              >
                {info.imagemUrl ? (
                  <img
                    src={info.imagemUrl}
                    alt={info.nome}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-display text-lg font-bold text-slate-200">
                    {info.nome.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>

              {/* Compact HP bar beneath token */}
              <div className="absolute -bottom-2.5 left-1 right-1 h-2 bg-black/85 rounded-sm border border-white/20 overflow-hidden">
                <div
                  style={{ width: `${hpPercent}%` }}
                  className={`h-full transition-all duration-150 ${hpBarColor}`}
                />
              </div>

              {/* Nameplate & HP readout on hover or selection */}
              <div
                className={`absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-[#0F172A]/95 border border-slate-700 text-[11px] font-medium text-slate-100 whitespace-nowrap pointer-events-none shadow-lg transition-opacity ${
                  isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                }`}
              >
                <span>{info.nome}</span>
                <span className="text-slate-400 mx-1">·</span>
                <span className="font-mono-tabular text-amber-300">
                  PV {info.hpAtual}/{info.hpMax}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Left-Center Compact Tabletop Toolbar */}
      <div
        data-map-ui
        className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#131924]/92 backdrop-blur-md border border-[#2A3446] shadow-xl"
      >
        {/* Add Token dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowTokenPicker((v) => !v);
              setShowGridPopover(false);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:text-white hover:bg-slate-800 rounded transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5 text-amber-400" />
            Adicionar Token
          </button>

          {showTokenPicker && (
            <div className="absolute top-full left-0 mt-2 w-64 bg-[#141B27] border border-[#2A3446] rounded-lg shadow-2xl p-2 z-40">
              <div className="text-[11px] font-semibold text-slate-400 px-2 py-1">Personagens</div>
              {characters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onAddTokenToScene('character', c.id);
                    setShowTokenPicker(false);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800 rounded transition-colors"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: c.corToken }}
                  />
                  <span className="truncate">{c.nome}</span>
                </button>
              ))}
              <div className="text-[11px] font-semibold text-slate-400 px-2 pt-2 pb-1 border-t border-slate-800 mt-1">
                Criaturas & NPCs
              </div>
              {creatures.map((cr) => (
                <button
                  key={cr.id}
                  type="button"
                  onClick={() => {
                    onAddTokenToScene('creature', cr.id);
                    setShowTokenPicker(false);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 text-left text-xs text-slate-200 hover:bg-slate-800 rounded transition-colors"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: cr.corToken }}
                  />
                  <span className="truncate">{cr.nome}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="w-px h-4 bg-slate-700" />

        {/* Grid quick toggle & popover */}
        <button
          type="button"
          onClick={() => onUpdateSceneGrid({ gridVisible: !scene.gridVisible })}
          className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors whitespace-nowrap ${
            scene.gridVisible
              ? 'bg-amber-600/20 text-amber-300'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
          title="Mostrar ou ocultar grade"
        >
          {scene.gridVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          Grade
        </button>

        <button
          type="button"
          onClick={() =>
            onUpdateSceneGrid({
              gridType: scene.gridType === 'square' ? 'hex' : 'square',
            })
          }
          className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800 rounded transition-colors whitespace-nowrap"
          title="Alternar entre grade quadrada e hexagonal"
        >
          {scene.gridType === 'square' ? (
            <Grid className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <Hexagon className="w-3.5 h-3.5 text-amber-400" />
          )}
          {scene.gridType === 'square' ? 'Quadrada' : 'Hexagonal'}
        </button>

        <button
          type="button"
          onClick={() => onUpdateSceneGrid({ snapToGrid: !scene.snapToGrid })}
          className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors whitespace-nowrap ${
            scene.snapToGrid
              ? 'bg-amber-600/20 text-amber-300'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
          }`}
          title="Alinhar tokens automaticamente à grade"
        >
          <Magnet className="w-3.5 h-3.5" />
          Alinhar
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowGridPopover((v) => !v);
              setShowTokenPicker(false);
            }}
            className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="Ajustar tamanho e opacidade da grade"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          {showGridPopover && (
            <div className="absolute top-full right-0 mt-2 w-60 bg-[#141B27] border border-[#2A3446] rounded-lg shadow-2xl p-3 space-y-3 z-40">
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Tamanho da Célula</span>
                  <span className="font-mono-tabular text-amber-400">{scene.gridSizePx}px</span>
                </div>
                <input
                  type="range"
                  min={32}
                  max={128}
                  step={4}
                  value={scene.gridSizePx}
                  onChange={(e) => onUpdateSceneGrid({ gridSizePx: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <span>Opacidade da Grade</span>
                  <span className="font-mono-tabular text-amber-400">
                    {Math.round(scene.gridOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.75}
                  step={0.05}
                  value={scene.gridOpacity}
                  onChange={(e) => onUpdateSceneGrid({ gridOpacity: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-300">Cor da Linha</span>
                <input
                  type="color"
                  value={scene.gridColor}
                  onChange={(e) => onUpdateSceneGrid({ gridColor: e.target.value })}
                  className="w-10 h-6 bg-transparent border border-slate-700 rounded cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        <div className="w-px h-4 bg-slate-700" />

        {/* Zoom Controls */}
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.1).toFixed(2))))}
          className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
          title="Reduzir zoom"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="font-mono-tabular text-xs text-slate-300 w-10 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.1).toFixed(2))))}
          className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
          title="Ampliar zoom"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={fitMapToViewport}
          className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
          title="Ajustar mapa à tela"
        >
          <Maximize className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Selected Token Quick Action Bar */}
      {selectedToken && selectedEntity && (
        <div
          data-map-ui
          className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#161E2D]/95 backdrop-blur-md border border-amber-500/40 shadow-2xl text-xs"
        >
          <span className="font-semibold text-amber-200 max-w-[150px] truncate">
            {selectedEntity.nome}
          </span>
          <span className="text-slate-500">·</span>
          <span className="font-mono-tabular text-slate-200">
            CA {selectedEntity.ca}
          </span>
          <span className="text-slate-500">·</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onAdjustEntityHp(selectedToken.entityType, selectedToken.entityId, -5)
              }
              className="px-1.5 py-0.5 rounded bg-red-950/70 hover:bg-red-900 text-red-200 font-mono-tabular"
              title="Aplicar 5 de dano"
            >
              -5
            </button>
            <button
              type="button"
              onClick={() =>
                onAdjustEntityHp(selectedToken.entityType, selectedToken.entityId, -1)
              }
              className="px-1.5 py-0.5 rounded bg-red-950/70 hover:bg-red-900 text-red-200 font-mono-tabular"
            >
              -1
            </button>
            <span className="font-mono-tabular font-semibold text-white px-1">
              PV {selectedEntity.hpAtual}/{selectedEntity.hpMax}
            </span>
            <button
              type="button"
              onClick={() =>
                onAdjustEntityHp(selectedToken.entityType, selectedToken.entityId, 1)
              }
              className="px-1.5 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900 text-emerald-200 font-mono-tabular"
            >
              +1
            </button>
            <button
              type="button"
              onClick={() =>
                onAdjustEntityHp(selectedToken.entityType, selectedToken.entityId, 5)
              }
              className="px-1.5 py-0.5 rounded bg-emerald-950/70 hover:bg-emerald-900 text-emerald-200 font-mono-tabular"
              title="Curar 5 PV"
            >
              +5
            </button>
          </div>

          <div className="w-px h-4 bg-slate-700" />

          {/* Token grid size */}
          <div className="flex items-center gap-1">
            {[1, 2, 3].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onResizeToken(selectedToken.id, sz)}
                className={`px-1.5 py-0.5 rounded font-mono-tabular transition-colors ${
                  selectedToken.sizeCells === sz
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
                title={`Tamanho ${sz}x${sz} células`}
              >
                {sz}x{sz}
              </button>
            ))}
          </div>

          <div className="w-px h-4 bg-slate-700" />

          <button
            type="button"
            onClick={() => onOpenTokenSheet(selectedToken)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors whitespace-nowrap"
          >
            <FileText className="w-3 h-3 text-amber-400" />
            Abrir Ficha
          </button>

          <button
            type="button"
            onClick={() => onRemoveToken(selectedToken.id)}
            className="p-1 rounded text-slate-400 hover:text-red-300 hover:bg-red-950/50 transition-colors"
            title="Remover token do mapa"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Floating Dice Roller Bar */}
      <div
        data-map-ui
        className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[96vw]"
      >
        {formulaError && (
          <div className="px-3 py-1 rounded bg-red-950/95 border border-red-500/60 text-xs text-red-200 shadow-lg">
            {formulaError}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#131924]/94 backdrop-blur-md border border-[#2A3446] shadow-2xl">
          {/* Quick Die Buttons */}
          <div className="flex items-center gap-1">
            {DICE_TYPES.map((sides) => (
              <button
                key={sides}
                type="button"
                onClick={() => handleQuickDie(sides)}
                className="px-2.5 py-1.5 text-xs font-mono-tabular font-semibold rounded bg-[#1B2332] hover:bg-amber-600 text-slate-200 hover:text-white border border-[#2D384D] hover:border-amber-500 transition-colors whitespace-nowrap"
                title={`Rolar 1d${sides}${quickMod !== 0 ? (quickMod > 0 ? `+${quickMod}` : quickMod) : ''}`}
              >
                d{sides}
              </button>
            ))}
          </div>

          <div className="w-px h-5 bg-slate-700 mx-0.5 hidden sm:block" />

          {/* Quick Modifier Stepper */}
          <div className="flex items-center gap-1 bg-[#0E131D] border border-[#2A3446] rounded px-1.5 py-1">
            <span className="text-[11px] text-slate-400 mr-0.5">Mod</span>
            <button
              type="button"
              onClick={() => setQuickMod((m) => m - 1)}
              className="w-5 h-5 flex items-center justify-center rounded text-slate-300 hover:bg-slate-800 font-mono-tabular text-xs"
            >
              -
            </button>
            <span className="font-mono-tabular text-xs font-semibold text-amber-300 w-7 text-center">
              {quickMod >= 0 ? `+${quickMod}` : quickMod}
            </span>
            <button
              type="button"
              onClick={() => setQuickMod((m) => m + 1)}
              className="w-5 h-5 flex items-center justify-center rounded text-slate-300 hover:bg-slate-800 font-mono-tabular text-xs"
            >
              +
            </button>
          </div>

          {/* Free Expression Input */}
          <form onSubmit={handleSubmitCustomFormula} className="flex items-center gap-1">
            <input
              type="text"
              value={customFormula}
              onChange={(e) => setCustomFormula(e.target.value)}
              placeholder="Ex: 2d20kh1+7"
              aria-label="Expressão de dados"
              className="w-32 sm:w-36 px-2.5 py-1.5 text-xs font-mono-tabular bg-[#0E131D] border border-[#2A3446] rounded text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Rolar
            </button>
          </form>

          <button
            type="button"
            onClick={onToggleSound}
            className="p-1.5 rounded text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
            title={soundMuted ? 'Ativar som dos dados' : 'Silenciar dados'}
            aria-label={soundMuted ? 'Ativar som dos dados' : 'Silenciar dados'}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
