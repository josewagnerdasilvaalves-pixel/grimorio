import React, { useEffect, useRef, useState } from 'react';
import {
  ALIGNMENTS,
  ANCESTRIES,
  ATTRIBUTE_KEYS,
  buildCharacterFromPreset,
  CLASS_PRESETS,
  computePresetStats,
  findRaceDetails,
  RACE_OPTIONS,
} from '../data/classPresets';
import { AttributeSet, CharacterSheet } from '../types/vtt';
import { ATTRIBUTE_LABELS, calcModifier, formatSigned, parseAndRollFormula } from '../utils/dice';
import { processUploadedImage } from '../utils/imageUpload';
import {
  generateCharacterPortraitUrl,
  generateClassThumbnailUrl,
  generateRaceThumbnailUrl,
} from '../utils/portraitGenerator';
import { parseCharacterFromText } from '../utils/textParser';
import { Dices, FileText, Image as ImageIcon, Plus, RefreshCw, Sparkles, Upload, X } from 'lucide-react';

interface CreateCharacterModalProps {
  onCreate: (character: CharacterSheet, placeOnMap: boolean, downloadFile: boolean) => void;
  onClose: () => void;
  initialTextDraft?: string;
  callerContext?: 'player' | 'gm';
}

export const CreateCharacterModal: React.FC<CreateCharacterModalProps> = ({
  onCreate,
  onClose,
  initialTextDraft,
  callerContext = 'gm',
}) => {
  const [creationMode, setCreationMode] = useState<'guided' | 'text'>(
    initialTextDraft ? 'text' : 'guided'
  );
  const [rawTextInput, setRawTextInput] = useState(initialTextDraft ?? '');
  const [textParseMsg, setTextParseMsg] = useState<string | null>(null);

  const [nome, setNome] = useState('');
  const [nivel, setNivel] = useState(1);
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>('Guerreiro');
  const [subclasse, setSubclasse] = useState<string>('');
  const [classeCustom, setClasseCustom] = useState(CLASS_PRESETS.Guerreiro.nome);
  const [ancestralidade, setAncestralidade] = useState('Humano');
  const [subraca, setSubraca] = useState<string>('Humano Padrão');
  const [antecedente, setAntecedente] = useState('Aventureiro da Estrada');
  const [alinhamento, setAlinhamento] = useState('Neutro e Bom');
  const [divindade, setDivindade] = useState('Desconhecida');
  const [corToken, setCorToken] = useState('#10b981');
  const [retratoUrl, setRetratoUrl] = useState('');
  const [portraitVariant, setPortraitVariant] = useState(0);
  const [showRaceGallery, setShowRaceGallery] = useState(false);
  const [atributos, setAtributos] = useState<AttributeSet>(CLASS_PRESETS.Guerreiro.atributosBase);
  const [placeOnMap, setPlaceOnMap] = useState(callerContext === 'gm');
  const [downloadOnCreate, setDownloadOnCreate] = useState(callerContext === 'player');
  const [notas, setNotas] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [rollFeedback, setRollFeedback] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textFileInputRef = useRef<HTMLInputElement>(null);
  const { computedHp, computedCa, preset } = computePresetStats(
    selectedPresetKey,
    atributos,
    nivel
  );

  const [hpOverride, setHpOverride] = useState<number | null>(null);
  const [caOverride, setCaOverride] = useState<number | null>(null);

  const finalHp = hpOverride ?? computedHp;
  const finalCa = caOverride ?? computedCa;

  const selectedRaceObj = RACE_OPTIONS.find((r) => r.nome === ancestralidade);
  const effectivePortraitUrl =
    retratoUrl ||
    generateCharacterPortraitUrl({
      ancestralidade,
      subraca,
      classe: classeCustom || preset.nome,
      subclasse,
      corToken,
      variant: portraitVariant,
    });

  const handleSelectPreset = (key: string) => {
    const p = CLASS_PRESETS[key];
    if (!p) return;
    setSelectedPresetKey(key);
    setClasseCustom(p.nome);
    setSubclasse('');
    setAtributos({ ...p.atributosBase });
    setHpOverride(null);
    setCaOverride(null);
  };

  const handleSelectRace = (raceName: string) => {
    setAncestralidade(raceName);
    const race = RACE_OPTIONS.find((r) => r.nome === raceName);
    if (race && race.subracas.length > 0) {
      setSubraca(race.subracas[0].nome);
    } else {
      setSubraca('');
    }
  };

  const handleRollAttributes = () => {
    const rolled: AttributeSet = {
      forca: parseAndRollFormula('4d6kh3').total,
      destreza: parseAndRollFormula('4d6kh3').total,
      constituicao: parseAndRollFormula('4d6kh3').total,
      inteligencia: parseAndRollFormula('4d6kh3').total,
      sabedoria: parseAndRollFormula('4d6kh3').total,
      carisma: parseAndRollFormula('4d6kh3').total,
    };
    setAtributos(rolled);
    setHpOverride(null);
    setCaOverride(null);
    setRollFeedback(
      `Rolagem 4d6 (descarta menor): FOR ${rolled.forca}, DES ${rolled.destreza}, CON ${rolled.constituicao}, INT ${rolled.inteligencia}, SAB ${rolled.sabedoria}, CAR ${rolled.carisma}`
    );
  };

  const handleApplyStandardArray = () => {
    setAtributos({ ...preset.atributosBase });
    setHpOverride(null);
    setCaOverride(null);
    setRollFeedback('Conjunto padrão da classe aplicado.');
  };

  const handlePortraitUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const processed = await processUploadedImage(file, 512, 0.88);
      setRetratoUrl(processed.dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao carregar retrato.');
    } finally {
      e.target.value = '';
    }
  };

  const applyParsedCharacterText = (sourceText: string) => {
    if (!sourceText.trim()) {
      setTextParseMsg('Cole um texto ou carregue um arquivo .txt/.md antes de extrair.');
      return;
    }
    const parsed = parseCharacterFromText(sourceText);
    const matchedPreset = CLASS_PRESETS[parsed.presetKey] ?? CLASS_PRESETS.Guerreiro;

    if (parsed.nome) setNome(parsed.nome);
    setNivel(parsed.nivel);
    setSelectedPresetKey(parsed.presetKey);
    setClasseCustom(parsed.classe || matchedPreset.nome);
    setSubclasse('');
    const matchedRace = findRaceDetails(parsed.ancestralidade);
    if (matchedRace.race) {
      setAncestralidade(matchedRace.race.nome);
      setSubraca(matchedRace.subrace?.nome ?? matchedRace.race.subracas[0]?.nome ?? '');
    } else {
      setAncestralidade(parsed.ancestralidade);
      setSubraca('');
    }
    setAntecedente(parsed.antecedente);
    setAlinhamento(parsed.alinhamento);
    setDivindade(parsed.divindade);
    setNotas(parsed.notas);

    setAtributos({
      ...matchedPreset.atributosBase,
      ...parsed.atributos,
    });
    setHpOverride(parsed.hp);
    setCaOverride(parsed.ca);

    setTextParseMsg(
      'Texto interpretado! Revise ou ajuste apenas os atributos e a imagem abaixo e clique em Criar Personagem.'
    );
  };

  useEffect(() => {
    if (initialTextDraft && initialTextDraft.trim()) {
      applyParsedCharacterText(initialTextDraft);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setRawTextInput(content);
      applyParsedCharacterText(content);
    } catch {
      setTextParseMsg('Não foi possível ler o arquivo de texto selecionado.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const character = buildCharacterFromPreset({
      nome,
      nivel,
      presetKey: selectedPresetKey,
      classeCustom,
      subclasse,
      ancestralidade,
      subraca,
      antecedente,
      alinhamento,
      divindade,
      corToken,
      retratoUrl: effectivePortraitUrl,
      atributos,
      hpOverride,
      caOverride,
      notas,
    });
    onCreate(character, placeOnMap, downloadOnCreate);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#141A26] border border-[#2A3446] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#1B2332] border-b border-[#2A3446] shrink-0">
          <div>
            <h2 className="font-display text-base font-bold text-[#F3EFE6]">
              Criar Novo Personagem
            </h2>
            <p className="text-xs text-slate-400">
              Escolha um arquétipo, distribua atributos ou role 4d6 para gerar sua ficha completa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-3 bg-[#161D2B] border-b border-[#2A3446] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCreationMode('guided')}
            className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
              creationMode === 'guided'
                ? 'border-amber-500 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Criação Guiada
          </button>
          <button
            type="button"
            onClick={() => setCreationMode('text')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
              creationMode === 'text'
                ? 'border-amber-500 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Criar a partir de Texto Pronto
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto flex-1">
          {creationMode === 'text' && (
            <div className="p-3.5 bg-[#0E131D] border border-amber-500/40 rounded-md space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-amber-200">
                    Cole a história ou ficha em texto do personagem
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    O sistema preenche nome, classe, ancestralidade, nível e história — você só completa atributos e imagem.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={textFileInputRef}
                    type="file"
                    accept=".txt,.md,text/plain,text/markdown"
                    onChange={handleUploadTextFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => textFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded"
                  >
                    <Upload className="w-3 h-3 text-amber-400" />
                    Abrir .txt / .md
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const sample =
                        'Nome: Kaelen Escudo-de-Ferro\nAncestralidade: Anão\nClasse: Paladino\nNível: 3\nAntecedente: Ferreiro do Clã\nDivindade: Torag\nHistória: Sobrevivente do cerco à Fortaleza de Pedra Rubra, busca recuperar a bigorna ancestral perdida nas ruínas submersas.';
                      setRawTextInput(sample);
                      applyParsedCharacterText(sample);
                    }}
                    className="px-2.5 py-1 text-[11px] text-amber-300 hover:text-amber-200 bg-[#1B2332] border border-[#2A3446] rounded"
                  >
                    Usar Exemplo
                  </button>
                </div>
              </div>

              <textarea
                rows={4}
                value={rawTextInput}
                onChange={(e) => setRawTextInput(e.target.value)}
                placeholder="Ex: Nome: Lyra Vento-Prata | Raça: Elfa | Classe: Patrulheira | Nível: 4&#10;História: Antiga batedora das florestas do norte..."
                className="w-full p-2.5 text-xs bg-[#141B27] border border-[#2A3446] rounded text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-emerald-300">{textParseMsg}</span>
                <button
                  type="button"
                  onClick={() => applyParsedCharacterText(rawTextInput)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Extrair Dados do Texto
                </button>
              </div>
            </div>
          )}

          {/* Class Archetype & Subclass Selector (13 Classes with Mini-Images) */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-300">
              Classe (13 Classes Oficiais)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-1.5">
              {Object.keys(CLASS_PRESETS).map((key) => {
                const active = selectedPresetKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectPreset(key)}
                    className={`flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : 'bg-[#0E131D] border-[#2A3446] text-slate-300 hover:text-white hover:border-slate-500'
                    }`}
                  >
                    <img
                      src={generateClassThumbnailUrl(key)}
                      alt={key}
                      className="w-5 h-5 rounded object-cover shrink-0 border border-white/15"
                      referrerPolicy="no-referrer"
                    />
                    <span className="truncate">{key}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Subclasse / Especialização
                </label>
                <div className="flex items-center gap-2">
                  <img
                    src={generateClassThumbnailUrl(selectedPresetKey, subclasse)}
                    alt={subclasse || selectedPresetKey}
                    className="w-7 h-7 rounded border border-[#2A3446] shrink-0 object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <select
                    value={subclasse}
                    onChange={(e) => setSubclasse(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="">Sem subclasse (Nível inicial / Padrão)</option>
                    {preset.subclasses.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Título da Classe na Ficha
                </label>
                <input
                  type="text"
                  value={classeCustom}
                  onChange={(e) => setClasseCustom(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Portrait + Primary Identity */}
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <div className="flex items-center gap-3 shrink-0">
              <div className="relative group">
                <div
                  style={{ borderColor: corToken }}
                  className="w-24 h-24 rounded-md border-2 overflow-hidden bg-[#0B0F17] flex items-center justify-center"
                >
                  <img
                    src={effectivePortraitUrl}
                    alt="Retrato do personagem"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePortraitUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[11px] font-medium text-white rounded-md"
                >
                  <Upload className="w-4 h-4 mb-1 text-amber-400" />
                  Enviar Foto
                </button>
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRetratoUrl('');
                    setPortraitVariant((v) => (retratoUrl ? v : v + 1));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-amber-600/20 hover:bg-amber-600/35 text-amber-200 border border-amber-500/40 rounded transition-colors whitespace-nowrap"
                  title="Gerar retrato automático com base na raça, linhagem e classe"
                >
                  <RefreshCw className="w-3 h-3" />
                  {retratoUrl ? 'Voltar ao Automático' : 'Gerar Variação'}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="block px-2.5 py-1 text-[11px] bg-[#1B2332] hover:bg-slate-700 text-slate-300 border border-[#2A3446] rounded transition-colors whitespace-nowrap"
                >
                  Enviar Foto (opcional)
                </button>
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <span>Cor do Token</span>
                  <input
                    type="color"
                    value={corToken}
                    onChange={(e) => setCorToken(e.target.value)}
                    className="w-6 h-6 bg-transparent border border-slate-700 rounded cursor-pointer"
                  />
                </label>
              </div>
            </div>

            <div className="flex-1 w-full grid grid-cols-12 gap-2.5">
              <div className="col-span-9">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Nome do Personagem
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Kaelen Lâmina-Alva"
                  className="w-full px-3 py-1.5 text-sm bg-[#0E131D] border border-[#2A3446] rounded text-slate-100 focus:outline-none focus:border-amber-500"
                />
              </div>
              <div className="col-span-3">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Nível
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={nivel}
                  onChange={(e) => {
                    setNivel(Math.max(1, Math.min(20, Number(e.target.value) || 1)));
                    setHpOverride(null);
                    setCaOverride(null);
                  }}
                  className="w-full px-2.5 py-1.5 text-sm font-mono-tabular text-center bg-[#0E131D] border border-[#2A3446] rounded text-amber-300 font-bold"
                />
              </div>

              <div className="col-span-6">
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-medium text-slate-400">
                    Raça / Espécie
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowRaceGallery((v) => !v)}
                    className="inline-flex items-center gap-1 text-[10px] text-amber-300 hover:text-amber-200"
                  >
                    <ImageIcon className="w-3 h-3" />
                    {showRaceGallery ? 'Fechar Galeria' : 'Ver Mini-Imagens'}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <img
                    src={generateRaceThumbnailUrl(ancestralidade, subraca)}
                    alt={ancestralidade}
                    className="w-7 h-7 rounded border border-[#2A3446] shrink-0 object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <select
                    value={selectedRaceObj ? selectedRaceObj.nome : '__custom__'}
                    onChange={(e) => {
                      if (e.target.value !== '__custom__') {
                        handleSelectRace(e.target.value);
                      }
                    }}
                    className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <optgroup label="Raças Principais">
                      {RACE_OPTIONS.filter((r) => r.categoria === 'Principais').map((r) => (
                        <option key={r.nome} value={r.nome}>
                          {r.nome}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Espécies Expandidas e Multiverso">
                      {RACE_OPTIONS.filter((r) => r.categoria === 'Expandidas').map((r) => (
                        <option key={r.nome} value={r.nome}>
                          {r.nome}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Outras Espécies de Cenário">
                      {RACE_OPTIONS.filter((r) => r.categoria === 'Cenário').map((r) => (
                        <option key={r.nome} value={r.nome}>
                          {r.nome}
                        </option>
                      ))}
                    </optgroup>
                    {!selectedRaceObj && <option value="__custom__">{ancestralidade || 'Personalizada'}</option>}
                  </select>
                </div>
              </div>
              <div className="col-span-6">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Sub-raça / Linhagem
                </label>
                {selectedRaceObj && selectedRaceObj.subracas.length > 0 ? (
                  <select
                    value={subraca}
                    onChange={(e) => setSubraca(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {selectedRaceObj.subracas.map((sub) => (
                      <option key={sub.nome} value={sub.nome}>
                        {sub.nome}
                      </option>
                    ))}
                    <option value="">Sem sub-raça específica</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    list="ancestries-list"
                    value={subraca || ancestralidade}
                    onChange={(e) => {
                      if (selectedRaceObj) {
                        setSubraca(e.target.value);
                      } else {
                        setAncestralidade(e.target.value);
                      }
                    }}
                    placeholder={
                      selectedRaceObj
                        ? 'Espécie independente (ou digite linhagem)'
                        : 'Digite raça/sub-raça personalizada'
                    }
                    className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                  />
                )}
                <datalist id="ancestries-list">
                  {ANCESTRIES.map((anc) => (
                    <option key={anc} value={anc} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Visual Sub-race / Lineage Strip */}
          {selectedRaceObj && selectedRaceObj.subracas.length > 0 && (
            <div className="p-2.5 bg-[#0E131D] border border-[#2A3446] rounded-md space-y-1.5">
              <div className="text-[11px] font-medium text-slate-400">
                Sub-raças e Linhagens de {selectedRaceObj.nome}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedRaceObj.subracas.map((sub) => {
                  const active = subraca === sub.nome;
                  return (
                    <button
                      key={sub.nome}
                      type="button"
                      onClick={() => setSubraca(sub.nome)}
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] transition-colors ${
                        active
                          ? 'bg-amber-600/25 border-amber-500 text-amber-200 font-semibold'
                          : 'bg-[#141B27] border-[#2A3446] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <img
                        src={generateRaceThumbnailUrl(selectedRaceObj.nome, sub.nome)}
                        alt={sub.nome}
                        className="w-5 h-5 rounded object-cover border border-white/15 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                      <span>{sub.nome}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Expandable Visual Gallery of All 38 Races */}
          {showRaceGallery && (
            <div className="p-3 bg-[#0E131D] border border-amber-500/40 rounded-md space-y-2 max-h-56 overflow-y-auto">
              <div className="text-[11px] font-semibold text-amber-300">
                Selecione qualquer Raça / Espécie pela mini-imagem gerada
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {RACE_OPTIONS.map((r) => {
                  const active = r.nome === ancestralidade;
                  return (
                    <button
                      key={r.nome}
                      type="button"
                      onClick={() => {
                        handleSelectRace(r.nome);
                        setShowRaceGallery(false);
                      }}
                      className={`flex flex-col items-center gap-1 p-1.5 rounded border text-center transition-colors ${
                        active
                          ? 'bg-amber-600/25 border-amber-500 text-amber-200'
                          : 'bg-[#141B27] border-[#2A3446] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <img
                        src={generateRaceThumbnailUrl(r.nome, r.subracas[0]?.nome)}
                        alt={r.nome}
                        className="w-9 h-9 rounded object-cover border border-white/15"
                        referrerPolicy="no-referrer"
                      />
                      <span className="text-[10px] leading-tight line-clamp-2">{r.nome}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}

          {/* Background, Alignment, Deity, HP & CA */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Antecedente
              </label>
              <input
                type="text"
                value={antecedente}
                onChange={(e) => setAntecedente(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Alinhamento
              </label>
              <select
                value={alinhamento}
                onChange={(e) => setAlinhamento(e.target.value)}
                className="w-full px-2 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
              >
                {ALIGNMENTS.map((al) => (
                  <option key={al} value={al}>
                    {al}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                PV Máximo
              </label>
              <input
                type="number"
                min={1}
                value={finalHp}
                onChange={(e) => setHpOverride(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular font-bold bg-[#0E131D] border border-[#2A3446] rounded text-red-300 text-center"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                CA Inicial
              </label>
              <input
                type="number"
                min={5}
                value={finalCa}
                onChange={(e) => setCaOverride(Math.max(5, Number(e.target.value) || 10))}
                className="w-full px-2.5 py-1.5 text-xs font-mono-tabular font-bold bg-[#0E131D] border border-[#2A3446] rounded text-amber-300 text-center"
              />
            </div>
          </div>

          {/* Attributes Block */}
          <div className="p-3.5 bg-[#0E131D] border border-[#2A3446] rounded-md space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-200">
                Atributos Principais
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyStandardArray}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded transition-colors"
                >
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  Conjunto Padrão
                </button>
                <button
                  type="button"
                  onClick={handleRollAttributes}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-amber-600/90 hover:bg-amber-500 text-white rounded transition-colors"
                >
                  <Dices className="w-3 h-3" />
                  Rolar Atributos (4d6)
                </button>
              </div>
            </div>

            {rollFeedback && (
              <p className="text-[11px] font-mono-tabular text-amber-300">{rollFeedback}</p>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {ATTRIBUTE_KEYS.map((key) => {
                const val = atributos[key];
                const mod = calcModifier(val);
                const meta = ATTRIBUTE_LABELS[key];
                return (
                  <div
                    key={key}
                    className="p-2 bg-[#141B27] border border-[#2A3446] rounded text-center space-y-1"
                  >
                    <div className="text-[11px] font-semibold text-slate-400">{meta.sigla}</div>
                    <div className="font-mono-tabular text-lg font-bold text-amber-300">
                      {formatSigned(mod)}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={val}
                      onChange={(e) => {
                        setAtributos({
                          ...atributos,
                          [key]: Math.max(1, Math.min(30, Number(e.target.value) || 10)),
                        });
                        setHpOverride(null);
                        setCaOverride(null);
                      }}
                      className="w-12 text-center font-mono-tabular text-xs py-0.5 bg-[#0B0F17] border border-[#2A3446] rounded text-slate-100"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Divindade / Devoção
              </label>
              <input
                type="text"
                value={divindade}
                onChange={(e) => setDivindade(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Anotação Inicial / História
              </label>
              <input
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Breve motivação ou objetivo"
                className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#2A3446]">
            <div className="space-y-1.5">
              {callerContext === 'gm' && (
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={placeOnMap}
                    onChange={(e) => setPlaceOnMap(e.target.checked)}
                    className="accent-amber-500 w-4 h-4"
                  />
                  Posicionar token no mapa ativo
                </label>
              )}
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={downloadOnCreate}
                  onChange={(e) => setDownloadOnCreate(e.target.checked)}
                  className="accent-amber-500 w-4 h-4"
                />
                {callerContext === 'player'
                  ? 'Baixar arquivo do personagem (.json) ao criar para enviar ao Mestre'
                  : 'Baixar arquivo do personagem (.json) ao criar (opcional)'}
              </label>
              <p className="text-[11px] text-slate-500">
                Salvo automaticamente no cache do navegador para continuar depois.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-md transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Criar Personagem
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
