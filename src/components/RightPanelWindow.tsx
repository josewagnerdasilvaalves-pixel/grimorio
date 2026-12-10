import React, { useRef, useState } from 'react';
import {
  ActionAttack,
  AttributeKey,
  CreatureSheet,
  RollLogEntry,
} from '../types/vtt';
import { ATTRIBUTE_LABELS, calcModifier, formatSigned } from '../utils/dice';
import { processUploadedImage } from '../utils/imageUpload';
import { FloatingWindow } from './FloatingWindow';
import {
  AlertTriangle,
  Dices,
  Eye,
  Heart,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  Shield,
  Skull,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';

interface RightPanelWindowProps {
  isOpen: boolean;
  onClose: () => void;
  zIndex: number;
  onFocus: () => void;
  creatures: CreatureSheet[];
  activeCreatureId: string;
  onSelectCreature: (id: string) => void;
  onUpdateCreature: (id: string, patch: Partial<CreatureSheet>) => void;
  onCreateCreature: () => void;
  onDeleteCreature: (id: string) => void;
  onPlaceCreatureOnMap: (creatureId: string) => void;
  rollLog: RollLogEntry[];
  onRoll: (formula: string, titulo: string, autor: string, autorCor: string) => void;
  onPostChat: (mensagem: string) => void;
  onClearLog: () => void;
}

type PanelViewMode = 'split' | 'creature' | 'log';

const ATTRIBUTE_KEYS: AttributeKey[] = [
  'forca',
  'destreza',
  'constituicao',
  'inteligencia',
  'sabedoria',
  'carisma',
];

export const RightPanelWindow: React.FC<RightPanelWindowProps> = ({
  isOpen,
  onClose,
  zIndex,
  onFocus,
  creatures,
  activeCreatureId,
  onSelectCreature,
  onUpdateCreature,
  onCreateCreature,
  onDeleteCreature,
  onPlaceCreatureOnMap,
  rollLog,
  onRoll,
  onPostChat,
  onClearLog,
}) => {
  const [viewMode, setViewMode] = useState<PanelViewMode>('split');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [chatMessage, setChatMessage] = useState('');
  const [showAddAction, setShowAddAction] = useState(false);
  const [newAction, setNewAction] = useState<Omit<ActionAttack, 'id'>>({
    nome: '',
    tipo: 'Corpo a Corpo',
    bonusAtaque: 12,
    formulaDano: '2d8+5',
    tipoDano: 'Cortante',
    acoes: '1 Ação',
    notas: '',
  });
  const [newAbilityName, setNewAbilityName] = useState('');
  const [newAbilityDesc, setNewAbilityDesc] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const creature = creatures.find((c) => c.id === activeCreatureId) ?? creatures[0];

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !creature) return;
    setUploadError(null);
    try {
      const processed = await processUploadedImage(file, 512, 0.88);
      onUpdateCreature(creature.id, { imagemUrl: processed.dataUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao carregar imagem da criatura.');
    } finally {
      e.target.value = '';
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;
    onPostChat(chatMessage.trim());
    setChatMessage('');
  };

  const defaultX = typeof window !== 'undefined' ? Math.max(20, window.innerWidth - 455) : 980;

  return (
    <FloatingWindow
      title="Bestiário & Registro de Mesa"
      subtitle={creature ? `${creature.nome} · ${creature.nivel}` : 'Criaturas e Rolagens'}
      isOpen={isOpen}
      onClose={onClose}
      initialX={defaultX}
      initialY={62}
      width={440}
      maxHeight={780}
      zIndex={zIndex}
      onFocus={onFocus}
      headerActions={
        <div className="flex items-center gap-0.5 bg-[#0E131D] p-0.5 rounded border border-[#2A3446]">
          {(
            [
              { id: 'split', label: 'Dividido' },
              { id: 'creature', label: 'Criatura' },
              { id: 'log', label: 'Log' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setViewMode(m.id)}
              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                viewMode === m.id
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex-1 min-h-0 flex flex-col divide-y divide-[#2A3446]">
        {/* TOP SECTION: Creature Statblock */}
        {(viewMode === 'split' || viewMode === 'creature') && (
          <div
            className={`${
              viewMode === 'split' ? 'h-[52%]' : 'flex-1'
            } min-h-0 overflow-y-auto p-3 space-y-3 bg-[#131924]`}
          >
            {/* Creature Selector Toolbar */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <select
                  value={creature?.id ?? ''}
                  onChange={(e) => onSelectCreature(e.target.value)}
                  aria-label="Selecionar criatura"
                  className="flex-1 min-w-0 px-2 py-1 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-200 focus:outline-none focus:border-amber-500"
                >
                  {creatures.map((cr) => (
                    <option key={cr.id} value={cr.id}>
                      {cr.nome} ({cr.nivel})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onCreateCreature}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-amber-300 rounded whitespace-nowrap"
                  title="Criar nova criatura"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nova
                </button>
              </div>
              {creature && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPlaceCreatureOnMap(creature.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-[#1F293D] hover:bg-amber-600 text-slate-200 hover:text-white rounded transition-colors whitespace-nowrap"
                  >
                    <MapPin className="w-3 h-3" />
                    No Mapa
                  </button>
                  {creatures.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteCreature(creature.id)}
                      className="p-1 text-slate-500 hover:text-red-400"
                      title="Excluir criatura"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {creature ? (
              <>
                {/* Header & Artwork */}
                <div className="flex gap-3 items-start">
                  <div className="relative group shrink-0">
                    <div
                      style={{ borderColor: creature.corToken }}
                      className="w-18 h-18 rounded-md border-2 overflow-hidden bg-[#0B0F17] flex items-center justify-center"
                    >
                      {creature.imagemUrl ? (
                        <img
                          src={creature.imagemUrl}
                          alt={creature.nome}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Skull className="w-7 h-7 text-slate-600" />
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[10px] font-medium text-white rounded-md"
                    >
                      <Upload className="w-3.5 h-3.5 mb-0.5 text-amber-400" />
                      Imagem
                    </button>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={creature.nome}
                        onChange={(e) => onUpdateCreature(creature.id, { nome: e.target.value })}
                        className="flex-1 min-w-0 font-display text-sm font-bold text-[#F3EFE6] bg-transparent border-b border-transparent hover:border-slate-700 focus:border-amber-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={creature.nivel}
                        onChange={(e) => onUpdateCreature(creature.id, { nivel: e.target.value })}
                        className="w-16 px-1.5 py-0.5 text-xs font-mono-tabular text-center bg-[#0E131D] border border-[#2A3446] rounded text-red-300 font-semibold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      <select
                        value={creature.tamanho}
                        onChange={(e) =>
                          onUpdateCreature(creature.id, {
                            tamanho: e.target.value as CreatureSheet['tamanho'],
                          })
                        }
                        className="px-2 py-1 bg-[#0E131D] border border-[#253042] rounded text-slate-200"
                      >
                        {['Miúdo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Imenso'].map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={creature.tipo}
                        onChange={(e) => onUpdateCreature(creature.id, { tipo: e.target.value })}
                        placeholder="Tipo"
                        className="px-2 py-1 bg-[#0E131D] border border-[#253042] rounded text-slate-200"
                      />
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Sentidos: {creature.sentidos} · Desl.: {creature.deslocamento}
                    </div>
                  </div>
                </div>

                {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}

                {/* Vitals Row */}
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-6 bg-[#0E131D] border border-[#2A3446] rounded p-2 flex items-center justify-between">
                    <div className="flex items-center gap-1 font-mono-tabular text-xs">
                      <Heart className="w-3.5 h-3.5 text-red-400 shrink-0" />
                      <input
                        type="number"
                        value={creature.hpAtual}
                        onChange={(e) =>
                          onUpdateCreature(creature.id, {
                            hpAtual: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-10 text-center font-bold text-white bg-transparent border-b border-slate-700"
                      />
                      <span className="text-slate-500">/</span>
                      <input
                        type="number"
                        min={1}
                        value={creature.hpMax}
                        onChange={(e) =>
                          onUpdateCreature(creature.id, {
                            hpMax: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-10 text-center text-slate-300 bg-transparent border-b border-slate-700"
                      />
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCreature(creature.id, {
                            hpAtual: Math.max(0, creature.hpAtual - 10),
                          })
                        }
                        className="px-1.5 py-0.5 text-[10px] font-mono-tabular rounded bg-red-950/60 hover:bg-red-900 text-red-200"
                      >
                        -10
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateCreature(creature.id, {
                            hpAtual: Math.min(creature.hpMax, creature.hpAtual + 5),
                          })
                        }
                        className="px-1.5 py-0.5 text-[10px] font-mono-tabular rounded bg-emerald-950/60 hover:bg-emerald-900 text-emerald-200"
                      >
                        +5
                      </button>
                    </div>
                  </div>

                  <div className="col-span-3 bg-[#0E131D] border border-[#2A3446] rounded p-2 flex items-center justify-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-amber-400" />
                    <input
                      type="number"
                      value={creature.ca}
                      onChange={(e) =>
                        onUpdateCreature(creature.id, { ca: Number(e.target.value) || 10 })
                      }
                      className="w-9 text-center font-mono-tabular text-sm font-bold text-white bg-transparent"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onRoll(
                        `1d20${formatSigned(creature.percepcaoBonus)}`,
                        'Percepção / Iniciativa',
                        creature.nome,
                        creature.corToken
                      )
                    }
                    className="col-span-3 bg-[#0E131D] hover:bg-[#192234] border border-[#2A3446] hover:border-amber-500/60 rounded p-2 flex items-center justify-center gap-1 font-mono-tabular text-xs font-bold text-amber-300"
                    title="Rolar Percepção da criatura"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {formatSigned(creature.percepcaoBonus)}
                  </button>
                </div>

                {/* Resistências + Atributos compactos */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { key: 'fortitude', label: 'Fort' },
                      { key: 'reflexos', label: 'Ref' },
                      { key: 'vontade', label: 'Von' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() =>
                        onRoll(
                          `1d20${formatSigned(creature.resistencias[s.key])}`,
                          `Salvaguarda (${s.label})`,
                          creature.nome,
                          creature.corToken
                        )
                      }
                      className="flex items-center justify-between px-2 py-1 rounded bg-[#0E131D] hover:bg-[#182132] border border-[#2A3446] text-xs"
                    >
                      <span className="text-slate-400">{s.label}</span>
                      <span className="font-mono-tabular font-bold text-amber-300">
                        {formatSigned(creature.resistencias[s.key])}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-6 gap-1">
                  {ATTRIBUTE_KEYS.map((key) => {
                    const mod = calcModifier(creature.atributos[key]);
                    const meta = ATTRIBUTE_LABELS[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          onRoll(
                            `1d20${formatSigned(mod)}`,
                            `Teste de ${meta.nome}`,
                            creature.nome,
                            creature.corToken
                          )
                        }
                        className="py-1 rounded bg-[#0E131D] hover:bg-[#182132] border border-[#2A3446] flex flex-col items-center"
                      >
                        <span className="text-[10px] text-slate-400">{meta.sigla}</span>
                        <span className="font-mono-tabular text-xs font-bold text-slate-100">
                          {formatSigned(mod)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Creature Actions */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-300">Ataques e Ações</h4>
                    <button
                      type="button"
                      onClick={() => setShowAddAction((v) => !v)}
                      className="text-[11px] text-amber-400 hover:text-amber-300 inline-flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" />
                      Adicionar
                    </button>
                  </div>

                  {showAddAction && (
                    <div className="p-2 bg-[#0E131D] border border-amber-500/40 rounded space-y-1.5">
                      <input
                        type="text"
                        placeholder="Nome do ataque"
                        value={newAction.nome}
                        onChange={(e) => setNewAction({ ...newAction, nome: e.target.value })}
                        className="w-full px-2 py-1 text-xs bg-[#141B27] border border-[#2A3446] rounded text-slate-100"
                      />
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="number"
                          placeholder="Atq"
                          value={newAction.bonusAtaque}
                          onChange={(e) =>
                            setNewAction({ ...newAction, bonusAtaque: Number(e.target.value) || 0 })
                          }
                          className="px-2 py-1 text-xs font-mono-tabular bg-[#141B27] border border-[#2A3446] rounded text-slate-100"
                        />
                        <input
                          type="text"
                          placeholder="Dano (2d8+4)"
                          value={newAction.formulaDano}
                          onChange={(e) =>
                            setNewAction({ ...newAction, formulaDano: e.target.value })
                          }
                          className="px-2 py-1 text-xs font-mono-tabular bg-[#141B27] border border-[#2A3446] rounded text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newAction.nome.trim()) return;
                            onUpdateCreature(creature.id, {
                              acoes: [...creature.acoes, { ...newAction, id: `ca-${Date.now()}` }],
                            });
                            setNewAction({
                              nome: '',
                              tipo: 'Corpo a Corpo',
                              bonusAtaque: 12,
                              formulaDano: '2d8+5',
                              tipoDano: 'Cortante',
                              acoes: '1 Ação',
                              notas: '',
                            });
                            setShowAddAction(false);
                          }}
                          className="px-2 py-1 text-xs font-semibold bg-amber-600 text-white rounded"
                        >
                          Salvar
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {creature.acoes.map((act) => (
                      <div
                        key={act.id}
                        className="p-2 rounded bg-[#0E131D] border border-[#253042] space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100 truncate">
                            {act.nome}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onRoll(
                                  `1d20${formatSigned(act.bonusAtaque)}`,
                                  `Ataque: ${act.nome}`,
                                  creature.nome,
                                  creature.corToken
                                )
                              }
                              className="px-2 py-0.5 text-[11px] font-mono-tabular font-semibold bg-[#1B2436] hover:bg-amber-600 text-amber-300 hover:text-white rounded transition-colors"
                            >
                              {formatSigned(act.bonusAtaque)}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onRoll(
                                  act.formulaDano,
                                  `Dano (${act.tipoDano}): ${act.nome}`,
                                  creature.nome,
                                  creature.corToken
                                )
                              }
                              className="px-2 py-0.5 text-[11px] font-mono-tabular font-semibold bg-[#241619] hover:bg-red-700 text-red-300 hover:text-white rounded transition-colors"
                            >
                              {act.formulaDano}
                            </button>
                          </div>
                        </div>
                        {act.notas && <p className="text-[11px] text-slate-400">{act.notas}</p>}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Special Abilities */}
                <div className="space-y-1.5 pt-1">
                  <h4 className="text-xs font-semibold text-slate-300">Habilidades Especiais</h4>
                  {creature.habilidades.map((hab) => (
                    <div
                      key={hab.id}
                      className="p-2 rounded bg-[#0E131D] border border-[#253042] text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-amber-200">{hab.nome}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateCreature(creature.id, {
                              habilidades: creature.habilidades.filter((h) => h.id !== hab.id),
                            })
                          }
                          className="text-slate-500 hover:text-red-400"
                        >
                          ×
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">{hab.descricao}</p>
                    </div>
                  ))}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Habilidade"
                      value={newAbilityName}
                      onChange={(e) => setNewAbilityName(e.target.value)}
                      className="w-1/3 px-2 py-1 text-[11px] bg-[#0E131D] border border-[#2A3446] rounded text-slate-200"
                    />
                    <input
                      type="text"
                      placeholder="Descrição"
                      value={newAbilityDesc}
                      onChange={(e) => setNewAbilityDesc(e.target.value)}
                      className="flex-1 px-2 py-1 text-[11px] bg-[#0E131D] border border-[#2A3446] rounded text-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newAbilityName.trim()) return;
                        onUpdateCreature(creature.id, {
                          habilidades: [
                            ...creature.habilidades,
                            {
                              id: `hab-${Date.now()}`,
                              nome: newAbilityName.trim(),
                              descricao: newAbilityDesc.trim(),
                            },
                          ],
                        });
                        setNewAbilityName('');
                        setNewAbilityDesc('');
                      }}
                      className="px-2 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-200 rounded"
                    >
                      +
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-400 py-4 text-center">Nenhuma criatura criada.</p>
            )}
          </div>
        )}

        {/* BOTTOM SECTION: Roll Log & Chat Feed */}
        {(viewMode === 'split' || viewMode === 'log') && (
          <div
            className={`${
              viewMode === 'split' ? 'h-[48%]' : 'flex-1'
            } min-h-0 flex flex-col bg-[#0F141E]`}
          >
            <div className="flex items-center justify-between px-3 py-2 bg-[#161D2B] border-b border-[#232C3D] shrink-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Dices className="w-3.5 h-3.5 text-amber-400" />
                Log de Rolagens e Chat
              </div>
              {rollLog.length > 0 && (
                <button
                  type="button"
                  onClick={onClearLog}
                  className="text-[11px] text-slate-400 hover:text-red-300 transition-colors"
                >
                  Limpar Log
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {rollLog.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-500 text-xs">
                  <MessageSquare className="w-5 h-5 mb-1.5 opacity-60" />
                  Nenhuma rolagem registrada ainda. Clique em um dado ou atributo para rolar.
                </div>
              ) : (
                rollLog.map((entry) => (
                  <div
                    key={entry.id}
                    className={`p-2.5 rounded-md border text-xs ${
                      entry.isCritSuccess
                        ? 'bg-emerald-950/35 border-emerald-500/50'
                        : entry.isCritFail
                        ? 'bg-red-950/35 border-red-500/50'
                        : 'bg-[#141B27] border-[#253042]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-slate-100 truncate">{entry.autor}</span>
                        <span className="text-slate-500" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-400 truncate">{entry.titulo}</span>
                      </div>
                      <span className="font-mono-tabular text-[10px] text-slate-500 shrink-0">
                        {entry.timestamp}
                      </span>
                    </div>

                    {entry.tipo === 'chat' ? (
                      <p className="text-slate-200 leading-relaxed">{entry.mensagem}</p>
                    ) : (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex flex-wrap items-center gap-1 font-mono-tabular text-[11px]">
                          <span className="text-slate-400 mr-1">{entry.formulaNormalizada}:</span>
                          {entry.termos.map((term, tIdx) =>
                            term.dice.map((d, dIdx) => (
                              <span
                                key={`${tIdx}-${dIdx}`}
                                className={`px-1.5 py-0.5 rounded border text-[11px] font-semibold ${
                                  !d.kept
                                    ? 'border-slate-700 text-slate-500 line-through bg-slate-900/60'
                                    : d.sides === 20 && d.value === 20
                                    ? 'border-emerald-500/70 bg-emerald-900/50 text-emerald-200'
                                    : d.sides === 20 && d.value === 1
                                    ? 'border-red-500/70 bg-red-900/50 text-red-200'
                                    : 'border-[#2E3A50] bg-[#0B0F17] text-slate-200'
                                }`}
                              >
                                {d.value}
                              </span>
                            ))
                          )}
                          {entry.modificadorFixo !== 0 && (
                            <span className="text-slate-300">
                              {formatSigned(entry.modificadorFixo)}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {entry.isCritSuccess && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-300">
                              <Sparkles className="w-3 h-3" />
                              Crítico
                            </span>
                          )}
                          {entry.isCritFail && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-red-300">
                              <AlertTriangle className="w-3 h-3" />
                              Falha
                            </span>
                          )}
                          <span className="font-mono-tabular text-base font-bold text-amber-300">
                            {entry.total}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Chat / Narration Input */}
            <form
              onSubmit={handleChatSubmit}
              className="p-2 border-t border-[#232C3D] bg-[#141B27] flex items-center gap-1.5 shrink-0"
            >
              <input
                type="text"
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                placeholder="Enviar mensagem ou descrição para a mesa..."
                className="flex-1 px-2.5 py-1.5 text-xs bg-[#0B0F17] border border-[#2A3446] rounded text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                className="p-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors"
                title="Enviar mensagem"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </FloatingWindow>
  );
};
