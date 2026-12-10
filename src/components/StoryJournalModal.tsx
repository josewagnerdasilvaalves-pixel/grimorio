import React, { useRef, useState } from 'react';
import { CampaignGuide, CampaignStepPath, SceneMap, StoryEntry } from '../types/vtt';
import { processUploadedImage } from '../utils/imageUpload';
import { extractTextFromPdfFile } from '../utils/pdfReader';
import { parseExternalCampaignFromText, parseStoriesFromText } from '../utils/textParser';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Map as MapIcon,
  MessageSquare,
  Plus,
  Skull,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';

interface StoryJournalModalProps {
  stories: StoryEntry[];
  scenes: SceneMap[];
  guide?: CampaignGuide;
  onUpdateGuide: (guide: CampaignGuide) => void;
  onSelectSceneByNameOrCreate: (mapName: string, summary?: string) => void;
  onImportPdfAdventure: (file: File) => Promise<void>;
  onAddStories: (entries: StoryEntry[]) => void;
  onUpdateStory: (id: string, patch: Partial<StoryEntry>) => void;
  onDeleteStory: (id: string) => void;
  onNarrateToLog: (title: string, text: string) => void;
  onCreateSceneFromStory: (story: StoryEntry) => void;
  onCreateCharacterFromStoryText: (text: string) => void;
  onClose: () => void;
}

const CATEGORIES: StoryEntry['categoria'][] = [
  'Prólogo',
  'Capítulo',
  'Caminho',
  'Lore',
  'Encontro',
  'NPC / Pista',
];

export const StoryJournalModal: React.FC<StoryJournalModalProps> = ({
  stories,
  scenes,
  guide,
  onUpdateGuide,
  onSelectSceneByNameOrCreate,
  onImportPdfAdventure,
  onAddStories,
  onUpdateStory,
  onDeleteStory,
  onNarrateToLog,
  onCreateSceneFromStory,
  onCreateCharacterFromStoryText,
  onClose,
}) => {
  const hasGuide = Boolean(guide && guide.etapas.length > 0);
  const [modalView, setModalView] = useState<'guide' | 'stories'>(hasGuide ? 'guide' : 'stories');
  const [selectedId, setSelectedId] = useState<string>(stories[0]?.id ?? '');
  const [importPanelOpen, setImportPanelOpen] = useState(!hasGuide && stories.length === 0);
  const [rawStoryText, setRawStoryText] = useState('');
  const [pdfLoading, setPdfLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const textFileInputRef = useRef<HTMLInputElement>(null);
  const pdfGuideInputRef = useRef<HTMLInputElement>(null);

  const activeStory = stories.find((s) => s.id === selectedId) ?? stories[0] ?? null;

  const handleImportTextStories = (source: string) => {
    const drafts = parseStoriesFromText(source);
    if (drafts.length === 0) return;

    const nowDate = new Date().toISOString().slice(0, 10);
    const created: StoryEntry[] = drafts.map((d, idx) => ({
      ...d,
      id: `story-${Date.now()}-${idx}`,
      criadoEm: nowDate,
    }));

    onAddStories(created);
    setSelectedId(created[0].id);
    setRawStoryText('');
    setImportPanelOpen(false);
  };

  const handleTextFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
        setPdfLoading(true);
        const res = await extractTextFromPdfFile(file);
        setRawStoryText(res.text);
        const parsed = parseExternalCampaignFromText(res.text, file.name);
        onUpdateGuide(parsed.guide);
      } else {
        const content = await file.text();
        setRawStoryText(content);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Não foi possível ler o arquivo selecionado.'
      );
    } finally {
      setPdfLoading(false);
      e.target.value = '';
    }
  };

  const handlePdfGuideUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setPdfLoading(true);
    try {
      await onImportPdfAdventure(file);
      setModalView('guide');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao ler o PDF da aventura.');
    } finally {
      setPdfLoading(false);
      e.target.value = '';
    }
  };

  const handleStoryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeStory) return;
    setUploadError(null);
    try {
      const processed = await processUploadedImage(file, 1400, 0.85);
      onUpdateStory(activeStory.id, { imagemUrl: processed.dataUrl });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao carregar imagem.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateBlankStory = () => {
    const entry: StoryEntry = {
      id: `story-${Date.now()}`,
      titulo: `Nova História ${stories.length + 1}`,
      categoria: 'Capítulo',
      conteudo: '',
      imagemUrl: '',
      criadoEm: new Date().toISOString().slice(0, 10),
    };
    onAddStories([entry]);
    setSelectedId(entry.id);
    setImportPanelOpen(false);
  };

  const toggleStepDone = (stepId: string) => {
    if (!guide) return;
    onUpdateGuide({
      ...guide,
      etapas: guide.etapas.map((st) =>
        st.id === stepId ? { ...st, concluido: !st.concluido } : st
      ),
    });
  };

  const stepTypeBadge = (tipo: CampaignStepPath['tipo']) => {
    switch (tipo) {
      case 'Prólogo':
        return 'bg-amber-600/20 text-amber-300 border-amber-500/40';
      case 'Caminho':
        return 'bg-sky-600/20 text-sky-300 border-sky-500/40';
      case 'Mapa / Área':
        return 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40';
      case 'Encontro':
        return 'bg-red-600/20 text-red-300 border-red-500/40';
      case 'Conclusão':
        return 'bg-purple-600/20 text-purple-300 border-purple-500/40';
      default:
        return 'bg-slate-700/40 text-slate-200 border-slate-600';
    }
  };

  const completedStepsCount = guide?.etapas.filter((s) => s.concluido).length ?? 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-6xl h-[88vh] bg-[#141A26] border border-[#2A3446] rounded-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#1B2332] border-b border-[#2A3446] shrink-0">
          <div className="flex items-center gap-2.5">
            <Compass className="w-4 h-4 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold text-[#F3EFE6]">
                Guia do Mestre, PDF D&D & Histórias
              </h2>
              <p className="text-xs text-slate-400">
                Siga prólogo, caminhos, mapas e passo a passo da aventura ou importe um PDF de D&D.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-[#2A3446] rounded">
              <button
                type="button"
                onClick={() => setModalView('guide')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded transition-colors ${
                  modalView === 'guide'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Passo a Passo ({guide?.etapas.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setModalView('stories')}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded transition-colors ${
                  modalView === 'stories'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Capítulos ({stories.length})
              </button>
            </div>

            <input
              ref={pdfGuideInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handlePdfGuideUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={pdfLoading}
              onClick={() => pdfGuideInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#141A26] hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 rounded transition-colors"
            >
              {pdfLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileUp className="w-3.5 h-3.5" />
              )}
              Importar PDF D&D
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-700/60 transition-colors"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="px-5 py-2 bg-red-950/80 border-b border-red-500/40 text-xs text-red-200 flex items-center justify-between shrink-0">
            <span>{uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="underline text-red-300"
            >
              Fechar
            </button>
          </div>
        )}

        {/* VIEW 1: STEP-BY-STEP MASTER GUIDE */}
        {modalView === 'guide' ? (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
            {!guide || guide.etapas.length === 0 ? (
              <div className="max-w-xl mx-auto my-10 p-8 bg-[#0E131D] border border-dashed border-[#2A3446] rounded-lg text-center space-y-3">
                <Compass className="w-10 h-10 text-amber-400 mx-auto" />
                <h3 className="font-display text-base font-bold text-[#F3EFE6]">
                  Nenhum PDF ou Guia Passo a Passo Carregado
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Envie uma aventura externa de D&D em formato <strong className="text-amber-300">.pdf</strong> para que o sistema leia e organize automaticamente o Prólogo, os Caminhos, os Mapas, os Monstros e toda a sequência passo a passo para você mestrar sem se perder.
                </p>
                <button
                  type="button"
                  disabled={pdfLoading}
                  onClick={() => pdfGuideInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-md transition-colors"
                >
                  <FileUp className="w-4 h-4" />
                  Enviar PDF do D&D (.pdf)
                </button>
              </div>
            ) : (
              <>
                {/* Adventure Overview & Prologue */}
                <div className="bg-[#0E131D] border border-amber-500/40 rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        Prólogo & Roteiro da Aventura
                        {guide.fonteArquivo ? ` · ${guide.fonteArquivo}` : ''}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#F3EFE6]">
                        {guide.tituloAventura}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      {guide.niveisRecomendados && (
                        <span className="px-2.5 py-1 text-xs font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 rounded">
                          {guide.niveisRecomendados}
                        </span>
                      )}
                      <span className="px-2.5 py-1 text-xs font-mono-tabular bg-[#141A26] text-slate-200 border border-[#2A3446] rounded">
                        {completedStepsCount}/{guide.etapas.length} concluídas
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onNarrateToLog(`Prólogo: ${guide.tituloAventura}`, guide.prologo)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Narrar Prólogo
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                    {guide.prologo}
                  </p>
                </div>

                {/* Quick Jump Path Map */}
                <div className="bg-[#0E131D] border border-[#2A3446] rounded-lg p-3.5 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-300">
                    Fluxo de Caminhos da Aventura
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {guide.etapas.map((st) => (
                      <a
                        key={st.id}
                        href={`#guide-step-${st.id}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded border transition-colors ${
                          st.concluido
                            ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300 line-through'
                            : 'bg-[#141A26] border-[#2A3446] text-slate-200 hover:border-amber-500/50'
                        }`}
                      >
                        <span className="font-mono-tabular text-amber-400">{st.ordem}.</span>
                        <span className="truncate max-w-[180px]">{st.titulo}</span>
                      </a>
                    ))}
                  </div>
                </div>

                {/* Step-by-Step Cards */}
                <div className="space-y-3">
                  {guide.etapas.map((step) => (
                    <div
                      id={`guide-step-${step.id}`}
                      key={step.id}
                      className={`border rounded-lg p-4 space-y-3 transition-colors ${
                        step.concluido
                          ? 'bg-[#0C1318] border-emerald-600/40 opacity-80'
                          : 'bg-[#0E131D] border-[#2A3446]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => toggleStepDone(step.id)}
                            className="text-amber-400 hover:text-emerald-400 transition-colors shrink-0"
                            title={step.concluido ? 'Marcar como pendente' : 'Marcar etapa concluída'}
                          >
                            {step.concluido ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-500" />
                            )}
                          </button>
                          <span
                            className={`px-2 py-0.5 text-[11px] font-semibold border rounded shrink-0 ${stepTypeBadge(
                              step.tipo
                            )}`}
                          >
                            Passo {step.ordem} · {step.tipo}
                          </span>
                          <h4 className="font-display text-sm font-bold text-[#F3EFE6] truncate">
                            {step.titulo}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {step.mapaRelacionado && (
                            <button
                              type="button"
                              onClick={() =>
                                onSelectSceneByNameOrCreate(step.mapaRelacionado!, step.resumo)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#1B2332] hover:bg-sky-700 text-sky-300 hover:text-white border border-sky-500/40 rounded transition-colors"
                            >
                              <MapIcon className="w-3 h-3" />
                              Mapa: {step.mapaRelacionado}
                            </button>
                          )}
                          {step.readAloud && (
                            <button
                              type="button"
                              onClick={() => onNarrateToLog(step.titulo, step.readAloud!)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors"
                            >
                              <MessageSquare className="w-3 h-3" />
                              Narrar na Mesa
                            </button>
                          )}
                        </div>
                      </div>

                      {step.readAloud && (
                        <div className="p-3 bg-[#131C2D] border-l-2 border-amber-400 rounded text-xs italic text-amber-100 leading-relaxed">
                          <strong className="not-italic text-amber-300">Leia aos jogadores: </strong>
                          {step.readAloud}
                        </div>
                      )}

                      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                        {step.resumo}
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                        <div className="p-2.5 bg-[#131924] border border-[#242D3F] rounded space-y-1">
                          <div className="font-semibold text-emerald-300">
                            Objetivos, Testes & Pistas
                          </div>
                          <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                            {step.objetivos.map((ob, i) => (
                              <li key={i}>{ob}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="p-2.5 bg-[#131924] border border-[#242D3F] rounded space-y-1">
                          <div className="font-semibold text-sky-300">
                            Caminhos & Próximas Etapas
                          </div>
                          <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                            {step.proximosCaminhos.map((path, i) => (
                              <li key={i}>{path}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {step.criaturasCitadas.length > 0 && (
                        <div className="text-[11px] text-red-300 flex items-center gap-1.5">
                          <Skull className="w-3.5 h-3.5" />
                          Criaturas mencionadas: {step.criaturasCitadas.join(', ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          /* VIEW 2: STORIES JOURNAL & TEXT IMPORTER */
          <div className="flex-1 min-h-0 flex flex-col md:flex-row">
            {/* Left Sidebar */}
            <aside className="w-full md:w-72 border-b md:border-b-0 md:border-r border-[#2A3446] bg-[#111722] flex flex-col shrink-0">
              <div className="p-3 border-b border-[#232C3D] flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setImportPanelOpen(true)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Colar / PDF
                </button>
                <button
                  type="button"
                  onClick={handleCreateBlankStory}
                  className="p-1.5 bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded"
                  title="Criar nova história em branco"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1 max-h-44 md:max-h-none">
                {stories.map((st) => {
                  const active = !importPanelOpen && activeStory?.id === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(st.id);
                        setImportPanelOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-md border transition-colors ${
                        active
                          ? 'bg-[#1B2538] border-amber-500/60 text-white'
                          : 'bg-transparent border-transparent hover:bg-[#171F2E] text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold truncate">{st.titulo}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {st.categoria} · {st.criadoEm}
                      </div>
                    </button>
                  );
                })}
                {stories.length === 0 && (
                  <p className="p-4 text-xs text-slate-500 text-center">
                    Nenhuma história salva ainda. Cole um texto pronto ao lado ou envie um PDF.
                  </p>
                )}
              </div>
            </aside>

            {/* Right Main Area */}
            <div className="flex-1 min-h-0 overflow-y-auto p-5">
              {importPanelOpen ? (
                <div className="space-y-4 max-w-3xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#F3EFE6]">
                        Importar História a partir de PDF, Texto ou Markdown
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Envie um arquivo .pdf, .txt/.md ou cole o texto abaixo.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={textFileInputRef}
                        type="file"
                        accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                        onChange={handleTextFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => textFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded"
                      >
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
                        Carregar .pdf / .txt / .md
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={12}
                    value={rawStoryText}
                    onChange={(e) => setRawStoryText(e.target.value)}
                    placeholder={`Exemplo:\n# Capítulo 2: A Ponte das Sombras\nUma neblina espessa cobre o desfiladeiro antigo. Dois guardas espectrais vigiam o arco de pedra...`}
                    className="w-full p-3.5 text-xs leading-relaxed bg-[#0E131D] border border-[#2A3446] rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                  />

                  <div className="flex items-center justify-end gap-2">
                    {stories.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setImportPanelOpen(false)}
                        className="px-4 py-2 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-md"
                      >
                        Voltar
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!rawStoryText.trim()}
                      onClick={() => handleImportTextStories(rawStoryText)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-md transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Adicionar História(s) à Campanha
                    </button>
                  </div>
                </div>
              ) : activeStory ? (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <div className="w-full sm:w-56 shrink-0 space-y-2">
                      <div className="aspect-video w-full rounded-md border border-[#2A3446] bg-[#0B0F17] overflow-hidden flex items-center justify-center relative group">
                        {activeStory.imagemUrl ? (
                          <img
                            src={activeStory.imagemUrl}
                            alt={activeStory.titulo}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="flex flex-col items-center text-slate-600">
                            <ImageIcon className="w-7 h-7 mb-1" />
                            <span className="text-[11px]">Sem ilustração</span>
                          </div>
                        )}
                        <input
                          ref={imageInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleStoryImageUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => imageInputRef.current?.click()}
                          className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-xs font-medium text-white"
                        >
                          <Upload className="w-4 h-4 text-amber-400" />
                          Enviar Imagem
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded transition-colors"
                      >
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
                        {activeStory.imagemUrl ? 'Alterar Imagem' : 'Adicionar Imagem'}
                      </button>
                    </div>

                    <div className="flex-1 w-full space-y-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Título da História / Capítulo
                        </label>
                        <input
                          type="text"
                          value={activeStory.titulo}
                          onChange={(e) =>
                            onUpdateStory(activeStory.id, { titulo: e.target.value })
                          }
                          className="w-full px-3 py-1.5 font-display text-sm font-bold bg-[#0E131D] border border-[#2A3446] rounded text-[#F3EFE6] focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Categoria</label>
                          <select
                            value={activeStory.categoria}
                            onChange={(e) =>
                              onUpdateStory(activeStory.id, {
                                categoria: e.target.value as StoryEntry['categoria'],
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-200"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">
                            Mapa Vinculado
                          </label>
                          <select
                            value={activeStory.sceneId ?? ''}
                            onChange={(e) =>
                              onUpdateStory(activeStory.id, {
                                sceneId: e.target.value || undefined,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-200"
                          >
                            <option value="">Nenhum mapa vinculado</option>
                            {scenes.map((sc) => (
                              <option key={sc.id} value={sc.id}>
                                {sc.nome}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Texto da História / Narração
                    </label>
                    <textarea
                      rows={10}
                      value={activeStory.conteudo}
                      onChange={(e) =>
                        onUpdateStory(activeStory.id, { conteudo: e.target.value })
                      }
                      className="w-full p-3.5 text-xs leading-relaxed bg-[#0E131D] border border-[#2A3446] rounded-md text-slate-200 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#2A3446]">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteStory(activeStory.id);
                        setSelectedId('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-red-300 hover:bg-red-950/60 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Excluir
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onCreateCharacterFromStoryText(
                            `${activeStory.titulo}\n${activeStory.conteudo}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded transition-colors"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-amber-400" />
                        Extrair Personagem deste Texto
                      </button>
                      <button
                        type="button"
                        onClick={() => onCreateSceneFromStory(activeStory)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded transition-colors"
                      >
                        <MapIcon className="w-3.5 h-3.5 text-amber-400" />
                        Gerar Mapa desta História
                      </button>
                      <button
                        type="button"
                        onClick={() => onNarrateToLog(activeStory.titulo, activeStory.conteudo)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Narrar na Mesa
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
