import React, { useRef, useState } from 'react';
import {
  ATTRIBUTE_KEYS,
} from '../data/classPresets';
import { buildCreatureSheetFromPreset, MONSTER_PRESETS } from '../data/monsterPresets';
import {
  AttributeKey,
  AttributeSet,
  CampaignGuide,
  CampaignState,
  CharacterSheet,
  CreatureSheet,
  GridType,
  MapToken,
  SceneMap,
  StoryEntry,
} from '../types/vtt';
import { ATTRIBUTE_LABELS } from '../utils/dice';
import { processUploadedImage } from '../utils/imageUpload';
import { extractTextFromPdfFile } from '../utils/pdfReader';
import { importCharacterFromFile } from '../utils/storage';
import {
  buildMapGeminiPrompt,
  ExtractedCampaignMap,
  ExtractedCampaignMonster,
  parseExternalCampaignFromText,
} from '../utils/textParser';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Map as MapIcon,
  Plus,
  Rocket,
  Shield,
  Skull,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserPlus,
} from 'lucide-react';

interface NewCampaignViewProps {
  onCancel: () => void;
  onLaunchCampaign: (newCampaign: CampaignState) => void;
}

interface StoryMapDraft {
  id: string;
  nome: string;
  gridType: GridType;
  descricao: string;
  imagemUrl: string;
}

const SAMPLE_DND_ADVENTURE = `# A Cidadela das Brasas Perdidas

## Prólogo
Níveis 1–4. Uma tempestade de cinzas desce dos picos do Norte há três dias. A prefeita Mara procura aventureiros na Estalagem do Pinheiro Quebrado para investigar a antiga cidadela anã antes que o selo vulcânico rompa.

## Mapas e Cenários

### 1. Estalagem do Pinheiro Quebrado
Tipo: Quadrado
Descrição: Salão acolhedor de tábuas de carvalho, grande lareira central, balcão de bebidas ao fundo e mapa antigo pregado na coluna principal.

### 2. Trilha da Garganta de Cinzas
Tipo: Hexagonal
Descrição: Desfiladeiro estreito entre rochas negras com ponte de cordas suspensa, árvores calcinadas e névoa quente subindo das fendas.

### 3. Salão da Forja Subterrânea
Tipo: Quadrado
Descrição: Câmara monumental de pedra basáltica com bigorna rúnica central, canal de lava contido ao leste e duas portas duplas de bronze.

## Monstros

### Goblin Batedor
ND 1/4 · CA 15 · PV 7 · Ataque +4 · Dano 1d6+2
Emboscadores rápidos que vigiam a entrada do desfiladeiro.

### Cultista Fanático
ND 1/2 · CA 13 · PV 22 · Ataque +4 · Dano 1d4+2
Seguidores do Fogo Cinzento que tentam quebrar o selo da forja.

### Esqueleto Guerreiro
ND 1/4 · CA 13 · PV 13 · Ataque +4 · Dano 1d6+2
Antigos guardiões reanimados pelas runas corrompidas do salão.

## Capítulos e Passo a Passo

# Capítulo 1: O Chamado na Estalagem
Leia aos jogadores: "A chuva de cinzas bate contra os vitrais enquanto Mara desliza uma chave de bronze marcada por runas sobre a mesa."
Objetivo: Convencer Mara a revelar a passagem secreta (Persuasão CD 12) ou comprar suprimentos antes da partida.
Se os jogadores aceitarem a missão, siga para a Trilha da Garganta de Cinzas.

# Área 1: Emboscada na Garganta de Cinzas
Leia aos jogadores: "Três vultos baixos se agacham atrás das pedras fumegantes ao lado da ponte de cordas."
Objetivo: Percepção CD 13 para notar os goblins antes da surpresa. Armadilha na ponte: Destreza CD 12 para atravessar sem cair.
Caso derrotem ou negociem com os goblins, eles revelam a senha das portas de bronze no Salão da Forja.

# Área 2: O Salão da Forja Subterrânea
Leia aos jogadores: "O calor faz o ar tremer ao redor da bigorna rúnica onde dois cultistas entoam cânticos diante de esqueletos imóveis."
Objetivo: Interromper o ritual em 3 rodadas ou desativar o altar (Arcanismo CD 14).
Conclusão: Selando a bigorna, a tempestade de cinzas cessa e o grupo recebe 150 po e a Adaga Brasa-Viva.`;

export const NewCampaignView: React.FC<NewCampaignViewProps> = ({
  onCancel,
  onLaunchCampaign,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'external' | 'players'>('create');
  const [campaignConcluded, setCampaignConcluded] = useState(false);
  const [campaignName, setCampaignName] = useState('Nova História');

  // --- TAB 1: Criar Nova História (APENAS Imagens do Mapa + Criação de Monstros) ---
  const [storyMaps, setStoryMaps] = useState<StoryMapDraft[]>([
    {
      id: `map-draft-${Date.now()}`,
      nome: 'Mapa Inicial da História',
      gridType: 'square',
      descricao: 'Cenário inicial para posicionar os jogadores e monstros da aventura.',
      imagemUrl: '',
    },
  ]);

  const [createdMonsters, setCreatedMonsters] = useState<CreatureSheet[]>([]);
  const [selectedMonsterPreset, setSelectedMonsterPreset] = useState<string>('custom');
  const [mNome, setMNome] = useState('');
  const [mNivel, setMNivel] = useState('ND 1');
  const [mTamanho, setMTamanho] = useState<CreatureSheet['tamanho']>('Médio');
  const [mTipo, setMTipo] = useState('Monstruosidade');
  const [mAlinhamento, setMAlinhamento] = useState('Neutro e Mau');
  const [mCa, setMCa] = useState(14);
  const [mHp, setMHp] = useState(26);
  const [mDeslocamento, setMDeslocamento] = useState('9 m');
  const [mPercepcao, setMPercepcao] = useState(3);
  const [mAtributos, setMAtributos] = useState<AttributeSet>({
    forca: 14,
    destreza: 12,
    constituicao: 14,
    inteligencia: 8,
    sabedoria: 11,
    carisma: 8,
  });
  const [mResistencias, setMResistencias] = useState({ fortitude: 3, reflexos: 2, vontade: 1 });
  const [mAtaqueNome, setMAtaqueNome] = useState('Garra / Lâmina');
  const [mBonusAtaque, setMBonusAtaque] = useState(5);
  const [mFormulaDano, setMFormulaDano] = useState('1d8+3');
  const [mTipoDano, setMTipoDano] = useState('Cortante');
  const [mHabilidadeNome, setMHabilidadeNome] = useState('');
  const [mHabilidadeDesc, setMHabilidadeDesc] = useState('');
  const [mNotas, setMNotas] = useState('');
  const [mCorToken, setMCorToken] = useState('#ef4444');
  const [mImagemUrl, setMImagemUrl] = useState('');

  // --- TAB 2: Carregar História Externa (PDF D&D ou Texto) ---
  const [externalRawText, setExternalRawText] = useState('');
  const [pdfReadingProgress, setPdfReadingProgress] = useState<string | null>(null);
  const [extractedFileName, setExtractedFileName] = useState<string | undefined>(undefined);
  const [extractedSummary, setExtractedSummary] = useState('');
  const [extractedGuide, setExtractedGuide] = useState<CampaignGuide | null>(null);
  const [extractedMaps, setExtractedMaps] = useState<ExtractedCampaignMap[]>([]);
  const [extractedMonsters, setExtractedMonsters] = useState<ExtractedCampaignMonster[]>([]);
  const [extractedStories, setExtractedStories] = useState<Omit<StoryEntry, 'id' | 'criadoEm'>[]>(
    []
  );
  const [extractSubTab, setExtractSubTab] = useState<'guide' | 'maps' | 'monsters' | 'stories'>(
    'guide'
  );
  const [hasExtracted, setHasExtracted] = useState(false);

  // --- TAB 3: Incluir Personagens (arquivos .json enviados pelos jogadores) ---
  const [includedPlayers, setIncludedPlayers] = useState<CharacterSheet[]>([]);
  const [playerImportNotice, setPlayerImportNotice] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const monsterImageInputRef = useRef<HTMLInputElement>(null);
  const externalPdfOrTextInputRef = useRef<HTMLInputElement>(null);
  const playerFilesInputRef = useRef<HTMLInputElement>(null);

  const copyToClipboard = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      // ignore
    }
  };

  // --- Handlers: Tab 1 (Mapas + Monstros) ---
  const handleAddStoryMap = () => {
    setStoryMaps((prev) => [
      ...prev,
      {
        id: `map-draft-${Date.now()}-${prev.length}`,
        nome: `Mapa ${prev.length + 1}`,
        gridType: 'square',
        descricao: '',
        imagemUrl: '',
      },
    ]);
  };

  const handleStoryMapImageUpload = async (mapId: string, file: File) => {
    setUploadError(null);
    try {
      const processed = await processUploadedImage(file, 1600, 0.86);
      setStoryMaps((prev) =>
        prev.map((m) => (m.id === mapId ? { ...m, imagemUrl: processed.dataUrl } : m))
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao carregar imagem do mapa.');
    }
  };

  const handleApplyMonsterPreset = (presetKey: string) => {
    setSelectedMonsterPreset(presetKey);
    if (presetKey === 'custom') return;
    const preset = MONSTER_PRESETS.find((p) => p.key === presetKey);
    if (!preset) return;
    setMNome(preset.nome);
    setMNivel(preset.nivel);
    setMTamanho(preset.tamanho);
    setMTipo(preset.tipo);
    setMAlinhamento(preset.alinhamento);
    setMCa(preset.ca);
    setMHp(preset.hp);
    setMDeslocamento(preset.deslocamento);
    setMPercepcao(preset.percepcaoBonus);
    setMAtributos({ ...preset.atributos });
    setMResistencias({ ...preset.resistencias });
    setMAtaqueNome(preset.ataqueNome);
    setMBonusAtaque(preset.bonusAtaque);
    setMFormulaDano(preset.formulaDano);
    setMTipoDano(preset.tipoDano);
    setMHabilidadeNome(preset.habilidadeNome);
    setMHabilidadeDesc(preset.habilidadeDesc);
    setMCorToken(preset.corToken);
  };

  const handleMonsterImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const processed = await processUploadedImage(file, 512, 0.88);
      setMImagemUrl(processed.dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao carregar imagem do monstro.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddMonster = (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    const creature: CreatureSheet = {
      id: `creature-${now}-${createdMonsters.length}`,
      nome: mNome.trim() || `Monstro ${createdMonsters.length + 1}`,
      nivel: mNivel.trim() || 'ND 1',
      tamanho: mTamanho,
      tipo: mTipo.trim() || 'Monstruosidade',
      alinhamento: mAlinhamento.trim() || 'Neutro',
      imagemUrl: mImagemUrl,
      corToken: mCorToken,
      tracos: [mTamanho, mTipo.trim() || 'Criatura'],
      sentidos: 'Visão no Escuro 18 m',
      idiomas: 'Comum',
      ca: mCa,
      hpAtual: mHp,
      hpMax: mHp,
      deslocamento: mDeslocamento || '9 m',
      percepcaoBonus: mPercepcao,
      atributos: { ...mAtributos },
      resistencias: { ...mResistencias },
      acoes: [
        {
          id: `ca-${now}`,
          nome: mAtaqueNome.trim() || 'Ataque Corpo a Corpo',
          tipo: 'Corpo a Corpo',
          bonusAtaque: mBonusAtaque,
          formulaDano: mFormulaDano.trim() || '1d8+3',
          tipoDano: mTipoDano.trim() || 'Cortante',
          acoes: '1 Ação',
        },
      ],
      habilidades: mHabilidadeNome.trim()
        ? [
            {
              id: `hab-${now}`,
              nome: mHabilidadeNome.trim(),
              descricao: mHabilidadeDesc.trim(),
            },
          ]
        : [],
      notas: mNotas.trim(),
    };

    setCreatedMonsters((prev) => [...prev, creature]);
    setMNome('');
    setMImagemUrl('');
    setMNotas('');
    setSelectedMonsterPreset('custom');
  };

  // --- Handlers: Tab 2 (PDF D&D / Texto Externo) ---
  const runExternalExtraction = (sourceText: string, fileName?: string) => {
    if (!sourceText.trim()) return;
    const result = parseExternalCampaignFromText(sourceText, fileName);
    if (result.campaignTitle) {
      setCampaignName(result.campaignTitle);
    }
    setExtractedFileName(fileName);
    setExtractedSummary(result.campaignSummary);
    setExtractedGuide(result.guide);
    setExtractedMaps(result.maps);
    setExtractedMonsters(result.monsters);
    setExtractedStories(result.stories);
    setHasExtracted(true);
    setExtractSubTab('guide');
  };

  const handleExternalPdfOrTextFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setPdfReadingProgress(null);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        setPdfReadingProgress('Abrindo PDF do D&D...');
        const pdfRes = await extractTextFromPdfFile(file, (cur, total) => {
          setPdfReadingProgress(`Lendo página ${cur} de ${total} do PDF...`);
        });
        setPdfReadingProgress(null);
        setExternalRawText(pdfRes.text);
        runExternalExtraction(pdfRes.text, file.name);
        if (pdfRes.title && pdfRes.title.length <= 64) {
          setCampaignName(pdfRes.title);
        }
      } else {
        const text = await file.text();
        setExternalRawText(text);
        runExternalExtraction(text, file.name);
      }
    } catch (err) {
      setPdfReadingProgress(null);
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Não foi possível ler o arquivo selecionado (.pdf, .txt ou .md).'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleExtractedMapImage = async (tempId: string, file: File) => {
    try {
      const processed = await processUploadedImage(file, 1600, 0.86);
      setExtractedMaps((prev) =>
        prev.map((m) => (m.tempId === tempId ? { ...m, imagemUrl: processed.dataUrl } : m))
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao carregar imagem do mapa.');
    }
  };

  const handleExtractedMonsterImage = async (tempId: string, file: File) => {
    try {
      const processed = await processUploadedImage(file, 512, 0.88);
      setExtractedMonsters((prev) =>
        prev.map((m) => (m.tempId === tempId ? { ...m, imagemUrl: processed.dataUrl } : m))
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao carregar imagem do monstro.');
    }
  };

  const handleAddBlankExtractedMap = () => {
    const idx = extractedMaps.length + 1;
    const nomeMapa = `Novo Cenário ${idx}`;
    const desc = 'Descreva aqui o ambiente para gerar a imagem ou enviar um arquivo.';
    setExtractedMaps((prev) => [
      ...prev,
      {
        tempId: `ext-map-${Date.now()}`,
        include: true,
        nome: nomeMapa,
        gridType: 'square',
        descricao: desc,
        geminiPrompt: buildMapGeminiPrompt({ nome: nomeMapa, descricao: desc, gridType: 'square' }),
        imagemUrl: '',
      },
    ]);
  };

  // --- Handlers: Tab 3 (Incluir Personagens .json dos jogadores) ---
  const handleUploadPlayerCharacterFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setUploadError(null);
    setPlayerImportNotice(null);

    const loadedChars: CharacterSheet[] = [];
    const errors: string[] = [];

    for (const file of files) {
      try {
        const ch = await importCharacterFromFile(file);
        loadedChars.push(ch);
      } catch (err) {
        errors.push(`${file.name}: ${err instanceof Error ? err.message : 'arquivo inválido'}`);
      }
    }

    if (loadedChars.length > 0) {
      setIncludedPlayers((prev) => {
        const next = [...prev];
        for (const ch of loadedChars) {
          const existingIdx = next.findIndex((item) => item.id === ch.id);
          if (existingIdx >= 0) next[existingIdx] = ch;
          else next.push(ch);
        }
        return next;
      });
      setPlayerImportNotice(
        loadedChars.length === 1
          ? `Personagem "${loadedChars[0].nome}" incluído na história!`
          : `${loadedChars.length} personagens incluídos na história!`
      );
    }

    if (errors.length > 0) {
      setUploadError(errors.join(' | '));
    }

    e.target.value = '';
  };

  const handleConcludeCreation = () => {
    setCampaignConcluded(true);
    setActiveTab('players');
  };

  // --- Final Launch to VTT ---
  const includedExtractedMaps = extractedMaps.filter((m) => m.include);
  const includedExtractedMonsters = extractedMonsters.filter((m) => m.include);

  const totalMapsCount =
    includedExtractedMaps.length > 0 ? includedExtractedMaps.length : storyMaps.length;
  const totalMonstersCount = createdMonsters.length + includedExtractedMonsters.length;

  const handleLaunch = () => {
    const now = Date.now();
    const today = new Date().toISOString().slice(0, 10);

    const finalScenes: SceneMap[] =
      includedExtractedMaps.length > 0
        ? includedExtractedMaps.map((em, idx) => ({
            id: `scene-${now}-${idx}`,
            nome: em.nome.trim() || `Mapa ${idx + 1}`,
            descricao: em.descricao.trim(),
            imagemUrl: em.imagemUrl,
            larguraPx: 1408,
            alturaPx: 768,
            gridType: em.gridType,
            gridSizePx: 64,
            gridVisible: true,
            gridOpacity: 0.28,
            gridColor: '#e2e8f0',
            snapToGrid: true,
            tokens: [],
          }))
        : storyMaps.map((sm, idx) => ({
            id: `scene-${now}-${idx}`,
            nome: sm.nome.trim() || `Mapa ${idx + 1}`,
            descricao: sm.descricao.trim(),
            imagemUrl: sm.imagemUrl,
            larguraPx: 1408,
            alturaPx: 768,
            gridType: sm.gridType,
            gridSizePx: 64,
            gridVisible: true,
            gridOpacity: 0.28,
            gridColor: '#e2e8f0',
            snapToGrid: true,
            tokens: [],
          }));

    // Place all included player characters as tokens on the first scene
    if (includedPlayers.length > 0 && finalScenes.length > 0) {
      const firstScene = finalScenes[0];
      const cell = firstScene.gridSizePx;
      const startX = Math.max(
        cell * 2,
        Math.round(firstScene.larguraPx / 2 / cell) * cell - cell * 2
      );
      const startY = Math.max(cell * 2, Math.round(firstScene.alturaPx / 2 / cell) * cell);
      const tokens: MapToken[] = includedPlayers.map((ch, idx) => ({
        id: `tok-${now}-${idx}`,
        entityType: 'character',
        entityId: ch.id,
        x: Math.min(firstScene.larguraPx - cell, startX + idx * cell),
        y: startY,
        sizeCells: 1,
        visivel: true,
      }));
      finalScenes[0] = { ...firstScene, tokens };
    }

    const convertedMonsters: CreatureSheet[] = includedExtractedMonsters.map((em, idx) => {
      const basePreset = MONSTER_PRESETS[0];
      return buildCreatureSheetFromPreset(basePreset, {
        id: `creature-ext-${now}-${idx}`,
        nome: em.nome,
        nivel: em.nivel,
        tamanho: em.tamanho,
        tipo: em.tipo,
        alinhamento: em.alinhamento,
        ca: em.ca,
        hpMax: em.hp,
        hpAtual: em.hp,
        deslocamento: em.deslocamento,
        percepcaoBonus: em.percepcaoBonus,
        atributos: em.atributos,
        resistencias: em.resistencias,
        ataqueNome: em.ataqueNome,
        bonusAtaque: em.bonusAtaque,
        formulaDano: em.formulaDano,
        tipoDano: em.tipoDano,
        habilidadeNome: em.habilidadeNome,
        habilidadeDesc: em.habilidadeDesc,
        corToken: em.corToken,
        imagemUrl: em.imagemUrl,
        notas: em.notas,
      });
    });

    const allMonsters = [...createdMonsters, ...convertedMonsters];

    const finalStories: StoryEntry[] = [
      ...(extractedGuide?.prologo
        ? [
            {
              id: `story-${now}-prologue`,
              titulo: `Prólogo: ${campaignName.trim() || 'Nova História'}`,
              categoria: 'Prólogo' as const,
              conteudo: extractedGuide.prologo,
              imagemUrl: '',
              criadoEm: today,
            },
          ]
        : extractedSummary
        ? [
            {
              id: `story-${now}-intro`,
              titulo: `Sinopse: ${campaignName.trim() || 'Nova História'}`,
              categoria: 'Lore' as const,
              conteudo: extractedSummary,
              imagemUrl: '',
              criadoEm: today,
            },
          ]
        : []),
      ...extractedStories.map((st, idx) => ({
        ...st,
        id: `story-${now}-${idx}`,
        criadoEm: today,
      })),
    ];

    const newCampaign: CampaignState = {
      schemaVersion: 1,
      nomeCampanha: campaignName.trim() || 'Nova História',
      sistema: 'D&D 5e / D20',
      salvoEm: new Date().toISOString(),
      activeSceneId: finalScenes[0].id,
      activeCharacterId: includedPlayers[0]?.id ?? '',
      activeCreatureId: allMonsters[0]?.id ?? '',
      scenes: finalScenes,
      characters: includedPlayers,
      creatures: allMonsters,
      stories: finalStories,
      guide: extractedGuide ?? undefined,
      rollLog: [
        {
          id: `log-start-${now}`,
          timestamp: new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          autor: 'Sistema',
          autorCor: '#d97706',
          titulo: 'Campanha Iniciada',
          formula: '',
          formulaNormalizada: '',
          termos: [],
          modificadorFixo: 0,
          total: 0,
          isCritSuccess: false,
          isCritFail: false,
          tipo: 'chat',
          mensagem: `Campanha "${campaignName.trim() || 'Nova História'}" iniciada com ${finalScenes.length} mapa(s), ${allMonsters.length} monstro(s) e ${includedPlayers.length} personagem(ns) de jogadores.`,
        },
      ],
    };

    onLaunchCampaign(newCampaign);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B0F17] text-[#E6E2D8]">
      {/* Top Bar */}
      <header className="h-14 px-4 bg-[#131924] border-b border-[#2A3446] flex items-center justify-between gap-4 shrink-0">
        {/* Zone 1: Back + Campaign Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B2332] hover:bg-[#242F42] text-slate-200 border border-[#2A3446] rounded transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar à Mesa
          </button>
          <span className="font-display text-base font-bold text-amber-400 whitespace-nowrap shrink-0">
            Criar Campanha
          </span>
          <input
            type="text"
            value={campaignName}
            onChange={(e) => setCampaignName(e.target.value)}
            placeholder="Nome da Campanha / História..."
            aria-label="Nome da Nova Campanha"
            className="hidden sm:block px-3 py-1.5 text-xs font-medium bg-[#0B0F17] border border-[#2A3446] focus:border-amber-500 rounded text-slate-100 w-52 focus:outline-none"
          />
        </div>

        {/* Zone 2: Workflow Tabs */}
        <nav
          aria-label="Etapas de criação da campanha"
          className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-[#2A3446] rounded-md shrink-0 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'create'
                ? 'bg-amber-600 text-white'
                : 'text-slate-300 hover:text-white hover:bg-[#1B2332]'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            1. Criar História (Mapas & Monstros)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('external')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'external'
                ? 'bg-amber-600 text-white'
                : 'text-slate-300 hover:text-white hover:bg-[#1B2332]'
            }`}
          >
            <FileUp className="w-3.5 h-3.5" />
            2. Carregar PDF / História D&D
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('players')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'players'
                ? 'bg-emerald-600 text-white'
                : campaignConcluded
                ? 'text-emerald-300 bg-emerald-950/40 border border-emerald-500/40 hover:bg-emerald-900/50'
                : 'text-slate-300 hover:text-white hover:bg-[#1B2332]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            3. Incluir Personagens ({includedPlayers.length})
          </button>
        </nav>

        {/* Zone 3: Conclude or Launch CTA */}
        <div className="flex items-center gap-2 shrink-0">
          {activeTab !== 'players' ? (
            <button
              type="button"
              onClick={handleConcludeCreation}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded transition-colors whitespace-nowrap shrink-0"
            >
              Concluir Criação
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLaunch}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors whitespace-nowrap shrink-0"
            >
              <Rocket className="w-3.5 h-3.5" />
              Iniciar Campanha na Mesa
            </button>
          )}
        </div>
      </header>

      {uploadError && (
        <div className="px-4 py-2 bg-red-950/90 border-b border-red-500/50 text-xs text-red-100 flex items-center justify-between shrink-0">
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-red-300 hover:text-white text-xs underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-h-0 overflow-y-auto p-5 md:p-6">
        {activeTab === 'create' && (
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Maps & Map Images */}
            <section className="lg:col-span-6 bg-[#141A26] border border-[#2A3446] rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#232C3D]">
                <div>
                  <h1 className="font-display text-lg font-bold text-[#F3EFE6]">
                    Imagens e Mapas da História
                  </h1>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Adicione os mapas e envie as imagens de cada cenário da campanha.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddStoryMap}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Mapa
                </button>
              </div>

              <div className="space-y-4">
                {storyMaps.map((sm, idx) => (
                  <div
                    key={sm.id}
                    className="p-4 bg-[#0E131D] border border-[#2A3446] rounded-lg space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="text-xs font-mono-tabular text-amber-400 font-bold">
                          #{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={sm.nome}
                          onChange={(e) =>
                            setStoryMaps((prev) =>
                              prev.map((item) =>
                                item.id === sm.id ? { ...item, nome: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Nome do mapa / cenário"
                          className="flex-1 px-2.5 py-1.5 text-xs font-semibold bg-[#141A26] border border-[#2A3446] rounded text-slate-100 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                      <select
                        value={sm.gridType}
                        onChange={(e) =>
                          setStoryMaps((prev) =>
                            prev.map((item) =>
                              item.id === sm.id
                                ? { ...item, gridType: e.target.value as GridType }
                                : item
                            )
                          )
                        }
                        className="px-2 py-1.5 text-xs bg-[#141A26] border border-[#2A3446] rounded text-slate-200"
                      >
                        <option value="square">Grade Quadrada</option>
                        <option value="hex">Grade Hexagonal</option>
                      </select>
                      {storyMaps.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setStoryMaps((prev) => prev.filter((item) => item.id !== sm.id))
                          }
                          className="p-1.5 text-slate-500 hover:text-red-400 rounded"
                          title="Remover mapa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Map Image Preview & Upload */}
                    <div className="aspect-video w-full rounded-md border border-[#2A3446] bg-[#0B0F17] overflow-hidden flex items-center justify-center relative group">
                      {sm.imagemUrl ? (
                        <img
                          src={sm.imagemUrl}
                          alt={sm.nome}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-slate-500 p-4 text-center">
                          <ImageIcon className="w-8 h-8 mb-1.5 text-slate-600" />
                          <span className="text-xs font-medium text-slate-400">
                            Nenhuma imagem enviada ainda
                          </span>
                          <span className="text-[11px] text-slate-500 mt-0.5">
                            Clique abaixo para enviar o arquivo de imagem do mapa
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#1B2332] hover:bg-amber-600 text-slate-100 border border-[#2A3446] rounded cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
                        {sm.imagemUrl ? 'Trocar Imagem do Mapa' : 'Colocar Imagem do Mapa'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleStoryMapImageUpload(sm.id, file);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            sm.id,
                            buildMapGeminiPrompt({
                              nome: sm.nome,
                              descricao: sm.descricao,
                              gridType: sm.gridType,
                            })
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs bg-[#1B2332] hover:bg-slate-700 text-amber-300 border border-[#2A3446] rounded"
                        title="Copiar descrição para gerar imagem no Gemini"
                      >
                        {copiedId === sm.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Prompt Gemini
                          </>
                        )}
                      </button>
                    </div>

                    <textarea
                      rows={2}
                      value={sm.descricao}
                      onChange={(e) =>
                        setStoryMaps((prev) =>
                          prev.map((item) =>
                            item.id === sm.id ? { ...item, descricao: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Notas do cenário, armadilhas ou iluminação..."
                      className="w-full p-2 text-xs bg-[#141A26] border border-[#2A3446] rounded text-slate-200 placeholder:text-slate-500"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* RIGHT: Monster Creation (Bestiário da História) */}
            <section className="lg:col-span-6 bg-[#141A26] border border-[#2A3446] rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#232C3D]">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#F3EFE6] flex items-center gap-2">
                    <Skull className="w-4 h-4 text-red-400" />
                    Criação de Monstros
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Crie os inimigos e chefes da história para posicionar na mesa VTT.
                  </p>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {createdMonsters.length} monstro(s) criado(s)
                </span>
              </div>

              <form onSubmit={handleAddMonster} className="space-y-3.5">
                {/* Quick Preset Picker */}
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Modelo Rápido de D&D (opcional)
                  </label>
                  <select
                    value={selectedMonsterPreset}
                    onChange={(e) => handleApplyMonsterPreset(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="custom">Monstro Personalizado (do zero)</option>
                    {MONSTER_PRESETS.map((mp) => (
                      <option key={mp.key} value={mp.key}>
                        {mp.nome} ({mp.nivel} · CA {mp.ca} · PV {mp.hp})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Monster Portrait + Identity */}
                <div className="flex flex-col sm:flex-row gap-3 items-start">
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div
                      style={{ borderColor: mCorToken }}
                      className="w-20 h-20 rounded-md border-2 overflow-hidden bg-[#0B0F17] flex items-center justify-center relative group"
                    >
                      {mImagemUrl ? (
                        <img
                          src={mImagemUrl}
                          alt="Monstro"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Skull className="w-7 h-7 text-red-400/70" />
                      )}
                      <input
                        ref={monsterImageInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleMonsterImageUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => monsterImageInputRef.current?.click()}
                        className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[10px] font-medium text-white"
                      >
                        <Upload className="w-3.5 h-3.5 mb-0.5 text-amber-400" />
                        Imagem
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => monsterImageInputRef.current?.click()}
                        className="block px-2.5 py-1 text-[11px] bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded"
                      >
                        Enviar Imagem
                      </button>
                      <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <span>Token</span>
                        <input
                          type="color"
                          value={mCorToken}
                          onChange={(e) => setMCorToken(e.target.value)}
                          className="w-5 h-5 bg-transparent border border-slate-700 rounded cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex-1 w-full grid grid-cols-12 gap-2">
                    <div className="col-span-8">
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Nome do Monstro
                      </label>
                      <input
                        type="text"
                        required
                        value={mNome}
                        onChange={(e) => setMNome(e.target.value)}
                        placeholder="Ex.: Rei Goblin Klarg"
                        className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="block text-[11px] text-slate-400 mb-1">ND / Nível</label>
                      <input
                        type="text"
                        value={mNivel}
                        onChange={(e) => setMNivel(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-amber-300 font-semibold text-center"
                      />
                    </div>
                    <div className="col-span-6">
                      <label className="block text-[11px] text-slate-400 mb-1">Tipo</label>
                      <input
                        type="text"
                        value={mTipo}
                        onChange={(e) => setMTipo(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                      />
                    </div>
                    <div className="col-span-6">
                      <label className="block text-[11px] text-slate-400 mb-1">Tamanho</label>
                      <select
                        value={mTamanho}
                        onChange={(e) => setMTamanho(e.target.value as CreatureSheet['tamanho'])}
                        className="w-full px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                      >
                        {(['Miúdo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Imenso'] as const).map(
                          (sz) => (
                            <option key={sz} value={sz}>
                              {sz}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Combat Stats */}
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">CA</label>
                    <input
                      type="number"
                      min={1}
                      value={mCa}
                      onChange={(e) => setMCa(Math.max(1, Number(e.target.value) || 10))}
                      className="w-full px-2 py-1.5 text-xs font-mono-tabular font-bold text-center bg-[#0E131D] border border-[#2A3446] rounded text-amber-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">PV Máx</label>
                    <input
                      type="number"
                      min={1}
                      value={mHp}
                      onChange={(e) => setMHp(Math.max(1, Number(e.target.value) || 10))}
                      className="w-full px-2 py-1.5 text-xs font-mono-tabular font-bold text-center bg-[#0E131D] border border-[#2A3446] rounded text-red-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Deslocamento</label>
                    <input
                      type="text"
                      value={mDeslocamento}
                      onChange={(e) => setMDeslocamento(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs text-center bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Percepção (+)</label>
                    <input
                      type="number"
                      value={mPercepcao}
                      onChange={(e) => setMPercepcao(Number(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 text-xs font-mono-tabular text-center bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                    />
                  </div>
                </div>

                {/* Attributes */}
                <div className="grid grid-cols-6 gap-1.5">
                  {ATTRIBUTE_KEYS.map((key: AttributeKey) => (
                    <div
                      key={key}
                      className="p-1.5 bg-[#0E131D] border border-[#2A3446] rounded text-center"
                    >
                      <div className="text-[10px] text-slate-400">
                        {ATTRIBUTE_LABELS[key].sigla}
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={mAtributos[key]}
                        onChange={(e) =>
                          setMAtributos({
                            ...mAtributos,
                            [key]: Math.max(1, Math.min(30, Number(e.target.value) || 10)),
                          })
                        }
                        className="w-10 text-center font-mono-tabular text-xs bg-transparent text-amber-300 font-bold focus:outline-none"
                      />
                    </div>
                  ))}
                </div>

                {/* Main Attack */}
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-5">
                    <label className="block text-[11px] text-slate-400 mb-1">Ataque Principal</label>
                    <input
                      type="text"
                      value={mAtaqueNome}
                      onChange={(e) => setMAtaqueNome(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">Bônus</label>
                    <input
                      type="number"
                      value={mBonusAtaque}
                      onChange={(e) => setMBonusAtaque(Number(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 text-xs font-mono-tabular text-center bg-[#0E131D] border border-[#2A3446] rounded text-amber-300"
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="block text-[11px] text-slate-400 mb-1">Dano</label>
                    <input
                      type="text"
                      value={mFormulaDano}
                      onChange={(e) => setMFormulaDano(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs font-mono-tabular text-center bg-[#0E131D] border border-[#2A3446] rounded text-red-300"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">Tipo</label>
                    <input
                      type="text"
                      value={mTipoDano}
                      onChange={(e) => setMTipoDano(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                    />
                  </div>
                </div>

                {/* Special Ability + Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={mHabilidadeNome}
                    onChange={(e) => setMHabilidadeNome(e.target.value)}
                    placeholder="Nome da habilidade especial (opcional)"
                    className="px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                  />
                  <input
                    type="text"
                    value={mHabilidadeDesc}
                    onChange={(e) => setMHabilidadeDesc(e.target.value)}
                    placeholder="Efeito da habilidade especial..."
                    className="px-2.5 py-1.5 text-xs bg-[#0E131D] border border-[#2A3446] rounded text-slate-100"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-red-700 hover:bg-red-600 text-white rounded transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar Monstro à História
                </button>
              </form>

              {/* Created Monsters Roster */}
              <div className="pt-3 border-t border-[#232C3D] space-y-2">
                <div className="text-xs font-semibold text-slate-300">
                  Monstros Adicionados ({createdMonsters.length})
                </div>
                {createdMonsters.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center border border-dashed border-[#2A3446] rounded">
                    Nenhum monstro adicionado ainda. Crie um acima ou carregue um PDF de D&D na aba 2.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {createdMonsters.map((cr) => (
                      <div
                        key={cr.id}
                        className="flex items-center gap-2.5 p-2 bg-[#0E131D] border border-[#2A3446] rounded-md"
                      >
                        <div
                          style={{ borderColor: cr.corToken }}
                          className="w-9 h-9 rounded border-2 overflow-hidden bg-[#131924] shrink-0 flex items-center justify-center"
                        >
                          {cr.imagemUrl ? (
                            <img
                              src={cr.imagemUrl}
                              alt={cr.nome}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <Skull className="w-4 h-4 text-red-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {cr.nome}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {cr.nivel} · CA {cr.ca} · PV {cr.hpMax} · {cr.tamanho}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCreatedMonsters((prev) => prev.filter((item) => item.id !== cr.id))
                          }
                          className="p-1.5 text-slate-500 hover:text-red-400 rounded"
                          title="Remover monstro"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'external' && (
          <div className="max-w-7xl mx-auto space-y-5">
            {/* PDF / Text Importer Card */}
            <section className="bg-[#141A26] border border-[#2A3446] rounded-lg p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-lg font-bold text-[#F3EFE6]">
                    Carregar História Externa em PDF do D&D ou Texto
                  </h1>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Envie o PDF da aventura de D&D (ou cole o roteiro). O sistema lê o documento e organiza automaticamente o Prólogo, os Caminhos, os Mapas, os Monstros e todo o passo a passo para o Mestre conduzir a mesa.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={externalPdfOrTextInputRef}
                    type="file"
                    accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                    onChange={handleExternalPdfOrTextFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => externalPdfOrTextInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    Enviar PDF do D&D (.pdf / .txt)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExternalRawText(SAMPLE_DND_ADVENTURE);
                      runExternalExtraction(SAMPLE_DND_ADVENTURE, 'aventura-exemplo-dnd.txt');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#1B2332] hover:bg-slate-700 text-amber-300 border border-[#2A3446] rounded"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Testar com Aventura D&D Exemplo
                  </button>
                </div>
              </div>

              {pdfReadingProgress && (
                <div className="flex items-center gap-2 px-3 py-2 bg-amber-950/50 border border-amber-500/40 rounded text-xs text-amber-200">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>{pdfReadingProgress}</span>
                </div>
              )}

              <textarea
                rows={6}
                value={externalRawText}
                onChange={(e) => setExternalRawText(e.target.value)}
                placeholder="Ou cole aqui o texto da aventura (ou envie o arquivo .pdf acima para extração automática de prólogo, caminhos, mapas e monstros)..."
                className="w-full p-3.5 text-xs leading-relaxed bg-[#0B0F17] border border-[#2A3446] rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  {hasExtracted && extractedGuide ? (
                    <span className="text-emerald-300 font-medium">
                      {extractedFileName ? `Arquivo "${extractedFileName}": ` : ''}
                      {extractedGuide.etapas.length} etapa(s) passo a passo · {extractedMaps.length}{' '}
                      mapa(s) · {extractedMonsters.length} monstro(s)
                    </span>
                  ) : (
                    <span>Envie um PDF de D&D ou cole o texto e clique em Ler História.</span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={!externalRawText.trim()}
                  onClick={() => runExternalExtraction(externalRawText, extractedFileName)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#1B2332] hover:bg-amber-600 disabled:opacity-50 text-amber-200 hover:text-white border border-amber-500/40 rounded transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Ler e Organizar Passo a Passo
                </button>
              </div>
            </section>

            {/* Extracted Guide, Maps, Monsters & Stories */}
            {hasExtracted && extractedGuide && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2A3446] pb-3">
                  <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#141A26] border border-[#2A3446] rounded-md">
                    <button
                      type="button"
                      onClick={() => setExtractSubTab('guide')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                        extractSubTab === 'guide'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5" />
                      Prólogo, Caminhos & Passo a Passo ({extractedGuide.etapas.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setExtractSubTab('maps')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                        extractSubTab === 'maps'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <MapIcon className="w-3.5 h-3.5" />
                      Mapas & Imagens ({extractedMaps.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setExtractSubTab('monsters')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                        extractSubTab === 'monsters'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Skull className="w-3.5 h-3.5" />
                      Monstros Detectados ({extractedMonsters.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setExtractSubTab('stories')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                        extractSubTab === 'stories'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Capítulos ({extractedStories.length})
                    </button>
                  </div>

                  {extractSubTab === 'maps' && (
                    <button
                      type="button"
                      onClick={handleAddBlankExtractedMap}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B2332] hover:bg-slate-700 text-amber-300 border border-[#2A3446] rounded"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Adicionar Mapa
                    </button>
                  )}
                </div>

                {/* SUB-TAB 1: STEP-BY-STEP GUIDE */}
                {extractSubTab === 'guide' && (
                  <div className="space-y-4">
                    {/* Prologue Card */}
                    <div className="bg-[#141A26] border border-amber-500/40 rounded-lg p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                          Prólogo & Gancho Inicial
                        </span>
                        {extractedGuide.niveisRecomendados && (
                          <span className="text-xs font-semibold text-emerald-300">
                            {extractedGuide.niveisRecomendados}
                          </span>
                        )}
                      </div>
                      <textarea
                        rows={3}
                        value={extractedGuide.prologo}
                        onChange={(e) =>
                          setExtractedGuide((prev) =>
                            prev ? { ...prev, prologo: e.target.value } : prev
                          )
                        }
                        className="w-full p-2.5 text-xs leading-relaxed bg-[#0B0F17] border border-[#2A3446] rounded text-slate-200"
                      />
                    </div>

                    {/* Step-by-Step Sequence */}
                    <div className="space-y-3">
                      {extractedGuide.etapas.map((step) => (
                        <div
                          key={step.id}
                          className="bg-[#141A26] border border-[#2A3446] rounded-lg p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 text-[11px] font-mono-tabular font-bold bg-amber-600/20 text-amber-300 border border-amber-500/40 rounded">
                                Passo {step.ordem} · {step.tipo}
                              </span>
                              <h3 className="font-display text-sm font-bold text-[#F3EFE6]">
                                {step.titulo}
                              </h3>
                            </div>
                            {step.mapaRelacionado && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-sky-300">
                                <MapIcon className="w-3 h-3" />
                                Mapa: {step.mapaRelacionado}
                              </span>
                            )}
                          </div>

                          {step.readAloud && (
                            <div className="p-2.5 bg-[#0E1524] border-l-2 border-amber-400 rounded text-xs italic text-amber-100/95">
                              <strong className="not-italic text-amber-300">
                                Leia aos jogadores:{' '}
                              </strong>
                              {step.readAloud}
                            </div>
                          )}

                          <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                            {step.resumo}
                          </p>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 text-[11px]">
                            <div className="p-2.5 bg-[#0B0F17] border border-[#242D3F] rounded space-y-1">
                              <div className="font-semibold text-emerald-300">
                                Objetivos, Testes & Pistas
                              </div>
                              <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                                {step.objetivos.map((ob, i) => (
                                  <li key={i}>{ob}</li>
                                ))}
                              </ul>
                            </div>
                            <div className="p-2.5 bg-[#0B0F17] border border-[#242D3F] rounded space-y-1">
                              <div className="font-semibold text-sky-300">
                                Próximos Caminhos / Decisões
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
                              Monstros citados: {step.criaturasCitadas.join(', ')}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* SUB-TAB 2: MAPS & GEMINI PROMPTS */}
                {extractSubTab === 'maps' && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {extractedMaps.length === 0 ? (
                      <div className="lg:col-span-2 p-8 bg-[#141A26] border border-dashed border-[#2A3446] rounded-lg text-center">
                        <p className="text-xs text-slate-400">
                          Nenhum mapa específico detectado. Clique em "Adicionar Mapa" acima para criar um cenário.
                        </p>
                      </div>
                    ) : (
                      extractedMaps.map((mp) => (
                        <div
                          key={mp.tempId}
                          className={`bg-[#141A26] border rounded-lg p-4 space-y-3 ${
                            mp.include ? 'border-[#2A3446]' : 'border-[#1E2634] opacity-60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label className="flex items-center gap-2 text-xs font-semibold text-[#F3EFE6] cursor-pointer flex-1 min-w-0">
                              <input
                                type="checkbox"
                                checked={mp.include}
                                onChange={(e) =>
                                  setExtractedMaps((prev) =>
                                    prev.map((item) =>
                                      item.tempId === mp.tempId
                                        ? { ...item, include: e.target.checked }
                                        : item
                                    )
                                  )
                                }
                                className="accent-amber-500 w-4 h-4 shrink-0"
                              />
                              <input
                                type="text"
                                value={mp.nome}
                                onChange={(e) =>
                                  setExtractedMaps((prev) =>
                                    prev.map((item) =>
                                      item.tempId === mp.tempId
                                        ? { ...item, nome: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                className="w-full px-2 py-1 text-sm font-display font-bold bg-[#0B0F17] border border-[#2A3446] rounded text-[#F3EFE6]"
                              />
                            </label>
                            <select
                              value={mp.gridType}
                              onChange={(e) =>
                                setExtractedMaps((prev) =>
                                  prev.map((item) =>
                                    item.tempId === mp.tempId
                                      ? { ...item, gridType: e.target.value as GridType }
                                      : item
                                  )
                                )
                              }
                              className="px-2 py-1 text-xs bg-[#0B0F17] border border-[#2A3446] rounded text-slate-200 shrink-0"
                            >
                              <option value="square">Quadrada</option>
                              <option value="hex">Hexagonal</option>
                            </select>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                            <div className="sm:col-span-5 space-y-2">
                              <div className="aspect-video w-full rounded border border-[#2A3446] bg-[#0B0F17] overflow-hidden flex items-center justify-center">
                                {mp.imagemUrl ? (
                                  <img
                                    src={mp.imagemUrl}
                                    alt={mp.nome}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="flex flex-col items-center text-slate-600 p-2 text-center">
                                    <ImageIcon className="w-6 h-6 mb-1" />
                                    <span className="text-[11px]">Enviar imagem do mapa</span>
                                  </div>
                                )}
                              </div>
                              <label className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded cursor-pointer">
                                <Upload className="w-3.5 h-3.5 text-amber-400" />
                                {mp.imagemUrl ? 'Trocar Imagem' : 'Colocar Imagem'}
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleExtractedMapImage(mp.tempId, file);
                                    e.target.value = '';
                                  }}
                                  className="hidden"
                                />
                              </label>
                            </div>

                            <div className="sm:col-span-7 space-y-2">
                              <textarea
                                rows={2}
                                value={mp.descricao}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setExtractedMaps((prev) =>
                                    prev.map((item) =>
                                      item.tempId === mp.tempId
                                        ? {
                                            ...item,
                                            descricao: val,
                                            geminiPrompt: buildMapGeminiPrompt({
                                              nome: item.nome,
                                              descricao: val,
                                              gridType: item.gridType,
                                            }),
                                          }
                                        : item
                                    )
                                  );
                                }}
                                className="w-full p-2 text-xs bg-[#0B0F17] border border-[#2A3446] rounded text-slate-200"
                              />
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-amber-300">
                                  Prompt para Gemini
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard(mp.tempId, mp.geminiPrompt)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-amber-600/90 hover:bg-amber-500 text-white rounded"
                                >
                                  {copiedId === mp.tempId ? (
                                    <>
                                      <Check className="w-3 h-3" /> Copiado!
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" /> Copiar Prompt
                                    </>
                                  )}
                                </button>
                              </div>
                              <textarea
                                rows={2}
                                value={mp.geminiPrompt}
                                onChange={(e) =>
                                  setExtractedMaps((prev) =>
                                    prev.map((item) =>
                                      item.tempId === mp.tempId
                                        ? { ...item, geminiPrompt: e.target.value }
                                        : item
                                    )
                                  )
                                }
                                className="w-full p-2 text-[11px] bg-[#0E1524] border border-amber-500/40 rounded text-amber-100"
                              />
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* SUB-TAB 3: EXTRACTED MONSTERS */}
                {extractSubTab === 'monsters' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {extractedMonsters.length === 0 ? (
                      <div className="md:col-span-2 p-8 bg-[#141A26] border border-dashed border-[#2A3446] rounded-lg text-center">
                        <p className="text-xs text-slate-400">
                          Nenhum monstro foi detectado automaticamente no documento. Você pode criá-los na aba 1 ("Criar História").
                        </p>
                      </div>
                    ) : (
                      extractedMonsters.map((mn) => (
                        <div
                          key={mn.tempId}
                          className={`bg-[#141A26] border rounded-lg p-4 space-y-3 ${
                            mn.include ? 'border-[#2A3446]' : 'border-[#1E2634] opacity-60'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              checked={mn.include}
                              onChange={(e) =>
                                setExtractedMonsters((prev) =>
                                  prev.map((item) =>
                                    item.tempId === mn.tempId
                                      ? { ...item, include: e.target.checked }
                                      : item
                                  )
                                )
                              }
                              className="accent-amber-500 w-4 h-4 mt-1 shrink-0"
                            />
                            <div className="space-y-1.5 shrink-0">
                              <div
                                style={{ borderColor: mn.corToken }}
                                className="w-16 h-16 rounded border-2 overflow-hidden bg-[#0B0F17] flex items-center justify-center"
                              >
                                {mn.imagemUrl ? (
                                  <img
                                    src={mn.imagemUrl}
                                    alt={mn.nome}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <Skull className="w-6 h-6 text-red-400" />
                                )}
                              </div>
                              <label className="w-16 inline-flex items-center justify-center gap-1 px-1.5 py-1 text-[10px] bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded cursor-pointer">
                                <Upload className="w-3 h-3 text-amber-400" />
                                Foto
                                <input
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleExtractedMonsterImage(mn.tempId, file);
                                    e.target.value = '';
                                  }}
                                  className="hidden"
                                />
                              </label>
                            </div>

                            <div className="flex-1 min-w-0 space-y-2">
                              <div className="grid grid-cols-3 gap-2">
                                <input
                                  type="text"
                                  value={mn.nome}
                                  onChange={(e) =>
                                    setExtractedMonsters((prev) =>
                                      prev.map((item) =>
                                        item.tempId === mn.tempId
                                          ? { ...item, nome: e.target.value }
                                          : item
                                      )
                                    )
                                  }
                                  className="col-span-2 px-2 py-1 text-xs font-semibold bg-[#0B0F17] border border-[#2A3446] rounded text-slate-100"
                                />
                                <input
                                  type="text"
                                  value={mn.nivel}
                                  onChange={(e) =>
                                    setExtractedMonsters((prev) =>
                                      prev.map((item) =>
                                        item.tempId === mn.tempId
                                          ? { ...item, nivel: e.target.value }
                                          : item
                                      )
                                    )
                                  }
                                  className="px-2 py-1 text-xs text-center bg-[#0B0F17] border border-[#2A3446] rounded text-amber-300"
                                />
                              </div>
                              <div className="grid grid-cols-4 gap-1.5 text-xs">
                                <div>
                                  <span className="block text-[10px] text-slate-400">CA</span>
                                  <input
                                    type="number"
                                    value={mn.ca}
                                    onChange={(e) =>
                                      setExtractedMonsters((prev) =>
                                        prev.map((item) =>
                                          item.tempId === mn.tempId
                                            ? { ...item, ca: Number(e.target.value) || 10 }
                                            : item
                                        )
                                      )
                                    }
                                    className="w-full px-1.5 py-1 text-xs font-mono-tabular text-center bg-[#0B0F17] border border-[#2A3446] rounded text-amber-300"
                                  />
                                </div>
                                <div>
                                  <span className="block text-[10px] text-slate-400">PV</span>
                                  <input
                                    type="number"
                                    value={mn.hp}
                                    onChange={(e) =>
                                      setExtractedMonsters((prev) =>
                                        prev.map((item) =>
                                          item.tempId === mn.tempId
                                            ? { ...item, hp: Number(e.target.value) || 10 }
                                            : item
                                        )
                                      )
                                    }
                                    className="w-full px-1.5 py-1 text-xs font-mono-tabular text-center bg-[#0B0F17] border border-[#2A3446] rounded text-red-300"
                                  />
                                </div>
                                <div>
                                  <span className="block text-[10px] text-slate-400">Atq</span>
                                  <input
                                    type="number"
                                    value={mn.bonusAtaque}
                                    onChange={(e) =>
                                      setExtractedMonsters((prev) =>
                                        prev.map((item) =>
                                          item.tempId === mn.tempId
                                            ? {
                                                ...item,
                                                bonusAtaque: Number(e.target.value) || 0,
                                              }
                                            : item
                                        )
                                      )
                                    }
                                    className="w-full px-1.5 py-1 text-xs font-mono-tabular text-center bg-[#0B0F17] border border-[#2A3446] rounded text-slate-100"
                                  />
                                </div>
                                <div>
                                  <span className="block text-[10px] text-slate-400">Dano</span>
                                  <input
                                    type="text"
                                    value={mn.formulaDano}
                                    onChange={(e) =>
                                      setExtractedMonsters((prev) =>
                                        prev.map((item) =>
                                          item.tempId === mn.tempId
                                            ? { ...item, formulaDano: e.target.value }
                                            : item
                                        )
                                      )
                                    }
                                    className="w-full px-1.5 py-1 text-xs font-mono-tabular text-center bg-[#0B0F17] border border-[#2A3446] rounded text-red-300"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* SUB-TAB 4: EXTRACTED STORIES */}
                {extractSubTab === 'stories' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {extractedStories.length === 0 ? (
                      <div className="md:col-span-2 p-8 bg-[#141A26] border border-dashed border-[#2A3446] rounded-lg text-center">
                        <p className="text-xs text-slate-400">
                          Nenhum capítulo narrativo separado do texto.
                        </p>
                      </div>
                    ) : (
                      extractedStories.map((st, idx) => (
                        <div
                          key={`${st.titulo}-${idx}`}
                          className="bg-[#141A26] border border-[#2A3446] rounded-lg p-4 space-y-2.5"
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={st.titulo}
                              onChange={(e) =>
                                setExtractedStories((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, titulo: e.target.value } : item
                                  )
                                )
                              }
                              className="flex-1 px-2.5 py-1 text-xs font-display font-bold bg-[#0B0F17] border border-[#2A3446] rounded text-[#F3EFE6]"
                            />
                            <span className="text-[11px] text-amber-300 shrink-0">
                              {st.categoria}
                            </span>
                          </div>
                          <textarea
                            rows={4}
                            value={st.conteudo}
                            onChange={(e) =>
                              setExtractedStories((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, conteudo: e.target.value } : item
                                )
                              )
                            }
                            className="w-full p-2.5 text-xs leading-relaxed bg-[#0B0F17] border border-[#2A3446] rounded text-slate-200"
                          />
                        </div>
                      ))
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* TAB 3: Final Step — Incluir Personagens (arquivos .json dos jogadores) */}
        {activeTab === 'players' && (
          <div className="max-w-4xl mx-auto space-y-5">
            {/* Completion Summary Banner */}
            <section className="bg-[#141A26] border border-emerald-500/40 rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <h1 className="font-display text-lg font-bold text-[#F3EFE6]">
                      Campanha "{campaignName.trim() || 'Nova História'}" Concluída — Incluir Personagens
                    </h1>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      Cada jogador cria sua ficha na <strong className="text-amber-300">Área do Jogador</strong>, baixa o arquivo <strong className="text-amber-300">.json</strong> e envia para você. Suba os arquivos abaixo para incluir os personagens diretamente nesta história.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-300 tabular-nums">
                  <span>{totalMapsCount} mapa(s)</span>
                  <span className="text-slate-600">·</span>
                  <span>{totalMonstersCount} monstro(s)</span>
                  {extractedGuide && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span>{extractedGuide.etapas.length} etapa(s)</span>
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* Upload Player .json Files Card */}
            <section className="bg-[#141A26] border border-[#2A3446] rounded-lg p-6 space-y-4">
              <input
                ref={playerFilesInputRef}
                type="file"
                multiple
                accept=".json,application/json"
                onChange={handleUploadPlayerCharacterFiles}
                className="hidden"
              />

              <div className="border-2 border-dashed border-amber-500/40 bg-[#0E131D] rounded-lg p-7 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-amber-600/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
                  <UserPlus className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-base font-bold text-[#F3EFE6]">
                    Subir Arquivo(s) dos Jogadores (.json)
                  </h2>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Selecione um ou vários arquivos <code className="text-amber-300">.json</code> baixados pelos jogadores. Todos serão posicionados automaticamente no mapa inicial da campanha.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => playerFilesInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-md transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Incluir Personagem (.json)
                </button>
              </div>

              {playerImportNotice && (
                <div className="px-3.5 py-2 bg-emerald-950/70 border border-emerald-500/40 rounded text-xs text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{playerImportNotice}</span>
                </div>
              )}

              {/* Included Player Characters List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Personagens Incluídos na História ({includedPlayers.length})
                  </h3>
                </div>

                {includedPlayers.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center border border-[#232C3D] rounded bg-[#0E131D]">
                    Nenhum arquivo de jogador enviado ainda. Você pode subir os arquivos agora ou iniciar a mesa e incluir os personagens depois.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {includedPlayers.map((ch) => (
                      <div
                        key={ch.id}
                        className="flex items-center gap-3 p-3 bg-[#0E131D] border border-[#2A3446] rounded-lg"
                      >
                        <div
                          style={{ borderColor: ch.corToken }}
                          className="w-12 h-12 rounded-md border-2 overflow-hidden bg-[#131924] shrink-0 flex items-center justify-center"
                        >
                          {ch.retratoUrl ? (
                            <img
                              src={ch.retratoUrl}
                              alt={ch.nome}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <User className="w-5 h-5 text-slate-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-display font-bold text-[#F3EFE6] truncate">
                            {ch.nome}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {ch.ancestralidade} · {ch.classe} · Nível {ch.nivel}
                          </div>
                          <div className="text-[11px] text-amber-300/90 mt-0.5 flex items-center gap-2 font-mono-tabular">
                            <span>PV {ch.hpMax}</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Shield className="w-3 h-3" /> CA {ch.ca}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setIncludedPlayers((prev) => prev.filter((item) => item.id !== ch.id))
                          }
                          className="p-1.5 text-slate-500 hover:text-red-400 rounded"
                          title="Remover personagem desta história"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-[#232C3D] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1B2332] hover:bg-slate-700 text-slate-200 border border-[#2A3446] rounded"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Voltar aos Mapas & Monstros
                </button>
                <button
                  type="button"
                  onClick={handleLaunch}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors"
                >
                  <Rocket className="w-4 h-4" />
                  Iniciar Campanha na Mesa VTT
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
