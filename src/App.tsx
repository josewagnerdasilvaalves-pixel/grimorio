import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveDieVisual,
  CampaignGuide,
  CampaignState,
  CharacterSheet,
  CreatureSheet,
  MapToken,
  RollLogEntry,
  SceneMap,
  StoryEntry,
} from './types/vtt';
import { INITIAL_CAMPAIGN } from './data/initialCampaign';
import { buildCreatureSheetFromPreset, MONSTER_PRESETS } from './data/monsterPresets';
import {
  buildVisualDiceFromRoll,
  parseAndRollFormula,
  playDiceSound,
} from './utils/dice';
import { extractTextFromPdfFile } from './utils/pdfReader';
import {
  clearCampaignDraft,
  exportCampaignToFile,
  exportCharacterToFile,
  importCampaignFromFile,
  importCharacterFromFile,
  loadCampaignDraft,
  loadViewMode,
  saveCampaignDraft,
  saveViewMode,
} from './utils/storage';
import { parseExternalCampaignFromText } from './utils/textParser';
import { BattleMapCanvas } from './components/BattleMapCanvas';
import { CharacterSheetWindow } from './components/CharacterSheetWindow';
import { RightPanelWindow } from './components/RightPanelWindow';
import { SceneManagerModal } from './components/SceneManagerModal';
import { DiceOverlay3D } from './components/DiceOverlay3D';
import { CreateCharacterModal } from './components/CreateCharacterModal';
import { PlayerAreaView } from './components/PlayerAreaView';
import { StoryJournalModal } from './components/StoryJournalModal';
import { NewCampaignView } from './components/NewCampaignView';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FolderPlus,
  Map as MapIcon,
  Plus,
  RotateCcw,
  Settings2,
  Skull,
  Upload,
  User,
  UserPlus,
  X,
} from 'lucide-react';

interface BannerNotice {
  type: 'success' | 'error' | 'warning';
  message: string;
}

export default function App() {
  const [campaign, setCampaign] = useState<CampaignState>(() => {
    const draft = loadCampaignDraft();
    return draft ?? INITIAL_CAMPAIGN;
  });

  const [viewMode, setViewMode] = useState<'vtt' | 'player' | 'new-campaign'>(() => loadViewMode());
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [leftWindowOpen, setLeftWindowOpen] = useState(true);
  const [rightWindowOpen, setRightWindowOpen] = useState(true);
  const [focusedWindow, setFocusedWindow] = useState<'left' | 'right'>('left');

  const [sceneModal, setSceneModal] = useState<{ mode: 'create' | 'edit' } | null>(null);
  const [createCharOpen, setCreateCharOpen] = useState(false);
  const [charTextDraft, setCharTextDraft] = useState<string | undefined>(undefined);
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [notice, setNotice] = useState<BannerNotice | null>(null);
  const [editingCampaignName, setEditingCampaignName] = useState(false);

  // Dice visual overlay & audio state
  const [activeRoll, setActiveRoll] = useState<RollLogEntry | null>(null);
  const [visualDice, setVisualDice] = useState<ActiveDieVisual[]>([]);
  const [soundMuted, setSoundMuted] = useState(false);
  const diceTimerRef = useRef<number | null>(null);
  const campaignFileInputRef = useRef<HTMLInputElement>(null);
  const includePlayerFileInputRef = useRef<HTMLInputElement>(null);

  // Auto-save draft and view mode to localStorage
  useEffect(() => {
    const res = saveCampaignDraft(campaign);
    if (!res.ok && res.warning) {
      setNotice({ type: 'warning', message: res.warning });
    }
  }, [campaign]);

  useEffect(() => {
    if (viewMode === 'vtt' || viewMode === 'player') {
      saveViewMode(viewMode);
    }
  }, [viewMode]);

  // Auto-dismiss transient notices
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const activeScene =
    campaign.scenes.find((s) => s.id === campaign.activeSceneId) ?? campaign.scenes[0];

  const activeCharacter =
    campaign.characters.find((c) => c.id === campaign.activeCharacterId) ??
    campaign.characters[0];

  const triggerDiceRoll = (
    formula: string,
    titulo: string,
    autor?: string,
    autorCor?: string,
    extraMod = 0
  ) => {
    const parsed = parseAndRollFormula(formula, extraMod);
    const now = new Date();
    const timestamp = now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const entry: RollLogEntry = {
      id: `roll-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp,
      autor: autor || activeCharacter?.nome || 'Mestre',
      autorCor: autorCor || activeCharacter?.corToken || '#d97706',
      titulo,
      formula,
      formulaNormalizada: parsed.formulaNormalizada,
      termos: parsed.termos,
      modificadorFixo: parsed.modificadorFixo,
      total: parsed.total,
      isCritSuccess: parsed.isCritSuccess,
      isCritFail: parsed.isCritFail,
      tipo: 'roll',
    };

    const visuals = buildVisualDiceFromRoll(entry);
    setActiveRoll(entry);
    setVisualDice(visuals);
    playDiceSound(soundMuted, entry.isCritSuccess);

    if (diceTimerRef.current) {
      window.clearTimeout(diceTimerRef.current);
    }
    diceTimerRef.current = window.setTimeout(() => {
      setActiveRoll(null);
      setVisualDice([]);
    }, 5600);

    setCampaign((prev) => ({
      ...prev,
      rollLog: [entry, ...prev.rollLog].slice(0, 100),
    }));
  };

  const handlePostChat = (mensagem: string) => {
    const now = new Date();
    const timestamp = now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const entry: RollLogEntry = {
      id: `chat-${Date.now()}`,
      timestamp,
      autor: activeCharacter?.nome || 'Mestre',
      autorCor: activeCharacter?.corToken || '#d97706',
      titulo: 'Mensagem na Mesa',
      formula: '',
      formulaNormalizada: '',
      termos: [],
      modificadorFixo: 0,
      total: 0,
      isCritSuccess: false,
      isCritFail: false,
      tipo: 'chat',
      mensagem,
    };
    setCampaign((prev) => ({
      ...prev,
      rollLog: [entry, ...prev.rollLog].slice(0, 100),
    }));
  };

  // Scene & Token mutations
  const updateActiveScene = (patch: Partial<SceneMap>) => {
    setCampaign((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => (s.id === activeScene.id ? { ...s, ...patch } : s)),
    }));
  };

  const handleMoveToken = (tokenId: string, x: number, y: number) => {
    setCampaign((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) =>
        s.id === activeScene.id
          ? {
              ...s,
              tokens: s.tokens.map((t) => (t.id === tokenId ? { ...t, x, y } : t)),
            }
          : s
      ),
    }));
  };

  const handleResizeToken = (tokenId: string, sizeCells: number) => {
    setCampaign((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) =>
        s.id === activeScene.id
          ? {
              ...s,
              tokens: s.tokens.map((t) => (t.id === tokenId ? { ...t, sizeCells } : t)),
            }
          : s
      ),
    }));
  };

  const handleRemoveToken = (tokenId: string) => {
    setCampaign((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) =>
        s.id === activeScene.id
          ? { ...s, tokens: s.tokens.filter((t) => t.id !== tokenId) }
          : s
      ),
    }));
    if (selectedTokenId === tokenId) setSelectedTokenId(null);
  };

  const handleAddTokenToScene = (entityType: 'character' | 'creature', entityId: string) => {
    const cell = activeScene.gridSizePx;
    const defaultSize =
      entityType === 'creature' &&
      campaign.creatures.find((c) => c.id === entityId)?.tamanho === 'Grande'
        ? 2
        : 1;
    const centerX = Math.max(0, Math.round(activeScene.larguraPx / 2 / cell) * cell);
    const centerY = Math.max(0, Math.round(activeScene.alturaPx / 2 / cell) * cell);
    const offset = (activeScene.tokens.length % 5) * Math.round(cell * 0.5);

    const newToken: MapToken = {
      id: `tok-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      entityType,
      entityId,
      x: Math.min(activeScene.larguraPx - cell * defaultSize, centerX + offset),
      y: Math.min(activeScene.alturaPx - cell * defaultSize, centerY + offset),
      sizeCells: defaultSize,
      visivel: true,
    };

    updateActiveScene({ tokens: [...activeScene.tokens, newToken] });
    setSelectedTokenId(newToken.id);
    setNotice({ type: 'success', message: 'Token posicionado no mapa ativo.' });
  };

  const handleOpenTokenSheet = (token: MapToken) => {
    if (token.entityType === 'character') {
      setCampaign((prev) => ({ ...prev, activeCharacterId: token.entityId }));
      setLeftWindowOpen(true);
      setFocusedWindow('left');
    } else {
      setCampaign((prev) => ({ ...prev, activeCreatureId: token.entityId }));
      setRightWindowOpen(true);
      setFocusedWindow('right');
    }
  };

  const handleAdjustEntityHp = (
    entityType: 'character' | 'creature',
    entityId: string,
    delta: number
  ) => {
    if (entityType === 'character') {
      setCampaign((prev) => ({
        ...prev,
        characters: prev.characters.map((c) =>
          c.id === entityId
            ? { ...c, hpAtual: Math.max(0, Math.min(c.hpMax, c.hpAtual + delta)) }
            : c
        ),
      }));
    } else {
      setCampaign((prev) => ({
        ...prev,
        creatures: prev.creatures.map((cr) =>
          cr.id === entityId
            ? { ...cr, hpAtual: Math.max(0, Math.min(cr.hpMax, cr.hpAtual + delta)) }
            : cr
        ),
      }));
    }
  };

  // Character CRUD
  const handleFinishCreateCharacter = (
    newChar: CharacterSheet,
    placeOnMap: boolean,
    downloadFile: boolean
  ) => {
    const cell = activeScene.gridSizePx;
    const centerX = Math.max(0, Math.round(activeScene.larguraPx / 2 / cell) * cell);
    const centerY = Math.max(0, Math.round(activeScene.alturaPx / 2 / cell) * cell);
    const offset = (activeScene.tokens.length % 5) * Math.round(cell * 0.5);

    const newToken: MapToken | null = placeOnMap
      ? {
          id: `tok-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          entityType: 'character',
          entityId: newChar.id,
          x: Math.min(activeScene.larguraPx - cell, centerX + offset),
          y: Math.min(activeScene.alturaPx - cell, centerY + offset),
          sizeCells: 1,
          visivel: true,
        }
      : null;

    setCampaign((prev) => ({
      ...prev,
      characters: [...prev.characters, newChar],
      activeCharacterId: newChar.id,
      scenes: newToken
        ? prev.scenes.map((s) =>
            s.id === activeScene.id ? { ...s, tokens: [...s.tokens, newToken] } : s
          )
        : prev.scenes,
    }));

    if (newToken) {
      setSelectedTokenId(newToken.id);
    }
    if (downloadFile) {
      exportCharacterToFile(newChar);
    }
    setLeftWindowOpen(true);
    setFocusedWindow('left');
    setCreateCharOpen(false);
    setCharTextDraft(undefined);
    setNotice({
      type: 'success',
      message: downloadFile
        ? `Personagem "${newChar.nome}" criado, salvo no navegador e baixado em .json.`
        : `Personagem "${newChar.nome}" criado e salvo no navegador.`,
    });
  };

  const handleDownloadCharacter = (character: CharacterSheet) => {
    try {
      exportCharacterToFile(character);
      setNotice({
        type: 'success',
        message: `Ficha de "${character.nome}" baixada em .json.`,
      });
    } catch {
      setNotice({
        type: 'error',
        message: 'Não foi possível exportar o arquivo do personagem.',
      });
    }
  };

  const handleImportCharacterFile = async (file: File) => {
    try {
      const imported = await importCharacterFromFile(file);
      setCampaign((prev) => {
        const exists = prev.characters.some((c) => c.id === imported.id);
        const nextChars = exists
          ? prev.characters.map((c) => (c.id === imported.id ? imported : c))
          : [...prev.characters, imported];
        return {
          ...prev,
          characters: nextChars,
          activeCharacterId: imported.id,
        };
      });
      setNotice({
        type: 'success',
        message: `Personagem "${imported.nome}" carregado e salvo no navegador.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Erro ao importar arquivo do personagem.',
      });
    }
  };

  const handleImportCharacterFilesToTable = async (files: FileList) => {
    const fileList = Array.from(files);
    if (fileList.length === 0) return;

    const importedChars: CharacterSheet[] = [];
    const errors: string[] = [];

    for (const f of fileList) {
      try {
        const ch = await importCharacterFromFile(f);
        importedChars.push(ch);
      } catch (err) {
        errors.push(`${f.name}: ${err instanceof Error ? err.message : 'arquivo inválido'}`);
      }
    }

    if (importedChars.length > 0) {
      setCampaign((prev) => {
        const nextChars = [...prev.characters];
        for (const ch of importedChars) {
          const idx = nextChars.findIndex((c) => c.id === ch.id);
          if (idx >= 0) nextChars[idx] = ch;
          else nextChars.push(ch);
        }

        const currentScene =
          prev.scenes.find((s) => s.id === prev.activeSceneId) ?? prev.scenes[0];
        const cell = currentScene.gridSizePx;
        const centerX = Math.max(0, Math.round(currentScene.larguraPx / 2 / cell) * cell);
        const centerY = Math.max(0, Math.round(currentScene.alturaPx / 2 / cell) * cell);

        const newTokens: MapToken[] = [];
        importedChars.forEach((ch, idx) => {
          const alreadyOnScene = currentScene.tokens.some(
            (t) => t.entityType === 'character' && t.entityId === ch.id
          );
          if (!alreadyOnScene) {
            const offset = ((currentScene.tokens.length + idx) % 6) * cell;
            newTokens.push({
              id: `tok-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
              entityType: 'character',
              entityId: ch.id,
              x: Math.min(currentScene.larguraPx - cell, centerX + offset),
              y: centerY,
              sizeCells: 1,
              visivel: true,
            });
          }
        });

        return {
          ...prev,
          characters: nextChars,
          activeCharacterId: importedChars[0].id,
          scenes: prev.scenes.map((s) =>
            s.id === currentScene.id ? { ...s, tokens: [...s.tokens, ...newTokens] } : s
          ),
        };
      });

      setLeftWindowOpen(true);
      setFocusedWindow('left');
      setNotice({
        type: 'success',
        message:
          importedChars.length === 1
            ? `Personagem "${importedChars[0].nome}" incluído na história e posicionado no mapa.`
            : `${importedChars.length} personagens incluídos na história e posicionados no mapa.`,
      });
    }

    if (errors.length > 0) {
      setNotice({
        type: 'error',
        message: errors.join(' | '),
      });
    }
  };

  const handleDeleteCharacter = (id: string) => {
    setCampaign((prev) => {
      const remaining = prev.characters.filter((c) => c.id !== id);
      return {
        ...prev,
        characters: remaining,
        activeCharacterId: remaining[0]?.id ?? '',
        scenes: prev.scenes.map((s) => ({
          ...s,
          tokens: s.tokens.filter((t) => !(t.entityType === 'character' && t.entityId === id)),
        })),
      };
    });
  };

  // Creature CRUD
  const handleCreateCreature = () => {
    const newCreature: CreatureSheet = {
      id: `creature-${Date.now()}`,
      nome: `Nova Criatura ${campaign.creatures.length + 1}`,
      nivel: 'ND 2',
      tamanho: 'Médio',
      tipo: 'Fera / Monstruosidade',
      alinhamento: 'Neutro',
      imagemUrl: '',
      corToken: '#ef4444',
      tracos: ['Médio'],
      sentidos: 'Visão no Escuro 18 m',
      idiomas: 'Nenhum',
      ca: 17,
      hpAtual: 35,
      hpMax: 35,
      deslocamento: '9 m',
      percepcaoBonus: 7,
      atributos: {
        forca: 16,
        destreza: 14,
        constituicao: 14,
        inteligencia: 6,
        sabedoria: 12,
        carisma: 8,
      },
      resistencias: { fortitude: 8, reflexos: 7, vontade: 5 },
      acoes: [
        {
          id: `ca-${Date.now()}`,
          nome: 'Investida / Mordida',
          tipo: 'Corpo a Corpo',
          bonusAtaque: 9,
          formulaDano: '1d10+4',
          tipoDano: 'Perfurante',
          acoes: '1 Ação',
        },
      ],
      habilidades: [],
      notas: '',
    };
    setCampaign((prev) => ({
      ...prev,
      creatures: [...prev.creatures, newCreature],
      activeCreatureId: newCreature.id,
    }));
    setRightWindowOpen(true);
    setFocusedWindow('right');
  };

  const handleDeleteCreature = (id: string) => {
    setCampaign((prev) => {
      const remaining = prev.creatures.filter((c) => c.id !== id);
      return {
        ...prev,
        creatures: remaining,
        activeCreatureId: remaining[0]?.id ?? '',
        scenes: prev.scenes.map((s) => ({
          ...s,
          tokens: s.tokens.filter((t) => !(t.entityType === 'creature' && t.entityId === id)),
        })),
      };
    });
  };

  // Scene Save/Delete
  const handleSaveScene = (sceneData: Omit<SceneMap, 'tokens' | 'id'> & { id?: string }) => {
    if (sceneModal?.mode === 'edit' && sceneData.id) {
      setCampaign((prev) => ({
        ...prev,
        scenes: prev.scenes.map((s) =>
          s.id === sceneData.id ? { ...s, ...sceneData, id: s.id } : s
        ),
      }));
      setNotice({ type: 'success', message: `Mapa "${sceneData.nome}" atualizado.` });
    } else {
      const newScene: SceneMap = {
        ...sceneData,
        id: `scene-${Date.now()}`,
        tokens: [],
      };
      setCampaign((prev) => ({
        ...prev,
        scenes: [...prev.scenes, newScene],
        activeSceneId: newScene.id,
      }));
      setNotice({ type: 'success', message: `Novo mapa "${newScene.nome}" criado.` });
    }
    setSceneModal(null);
  };

  const handleDeleteScene = (sceneId: string) => {
    setCampaign((prev) => {
      const remaining = prev.scenes.filter((s) => s.id !== sceneId);
      if (remaining.length === 0) return prev;
      return {
        ...prev,
        scenes: remaining,
        activeSceneId: remaining[0].id,
      };
    });
    setSceneModal(null);
    setSelectedTokenId(null);
  };

  // Story Journal CRUD & Conversions
  const handleAddStories = (entries: StoryEntry[]) => {
    setCampaign((prev) => ({
      ...prev,
      stories: [...entries, ...(prev.stories ?? [])],
    }));
    setNotice({
      type: 'success',
      message:
        entries.length === 1
          ? `História "${entries[0].titulo}" adicionada à campanha.`
          : `${entries.length} histórias adicionadas à campanha.`,
    });
  };

  const handleUpdateStory = (id: string, patch: Partial<StoryEntry>) => {
    setCampaign((prev) => ({
      ...prev,
      stories: (prev.stories ?? []).map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const handleDeleteStory = (id: string) => {
    setCampaign((prev) => ({
      ...prev,
      stories: (prev.stories ?? []).filter((s) => s.id !== id),
    }));
  };

  const handleNarrateToLog = (title: string, text: string) => {
    const now = new Date();
    const timestamp = now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const entry: RollLogEntry = {
      id: `chat-${Date.now()}`,
      timestamp,
      autor: 'Mestre',
      autorCor: '#d97706',
      titulo: title || 'Narração da Campanha',
      formula: '',
      formulaNormalizada: '',
      termos: [],
      modificadorFixo: 0,
      total: 0,
      isCritSuccess: false,
      isCritFail: false,
      tipo: 'chat',
      mensagem: text.trim() || title,
    };
    setCampaign((prev) => ({
      ...prev,
      rollLog: [entry, ...prev.rollLog].slice(0, 100),
    }));
    setRightWindowOpen(true);
    setFocusedWindow('right');
    setNotice({
      type: 'success',
      message: `Texto "${title}" narrado no registro da mesa.`,
    });
  };

  const handleCreateSceneFromStory = (story: StoryEntry) => {
    const newScene: SceneMap = {
      id: `scene-${Date.now()}`,
      nome: story.titulo || 'Nova Cena da História',
      descricao: story.conteudo.slice(0, 240),
      imagemUrl: story.imagemUrl || '',
      larguraPx: 1408,
      alturaPx: 768,
      gridType: 'square',
      gridSizePx: 64,
      gridVisible: true,
      gridOpacity: 0.28,
      gridColor: '#e2e8f0',
      snapToGrid: true,
      tokens: [],
    };
    setCampaign((prev) => ({
      ...prev,
      scenes: [...prev.scenes, newScene],
      activeSceneId: newScene.id,
      stories: (prev.stories ?? []).map((s) =>
        s.id === story.id ? { ...s, sceneId: newScene.id } : s
      ),
    }));
    setSelectedTokenId(null);
    setStoryModalOpen(false);
    setNotice({
      type: 'success',
      message: `Mapa "${newScene.nome}" criado a partir da história.`,
    });
  };

  const handleCreateCharacterFromStoryText = (text: string) => {
    setCharTextDraft(text);
    setStoryModalOpen(false);
    setCreateCharOpen(true);
  };

  const handleUpdateGuide = (guide: CampaignGuide) => {
    setCampaign((prev) => ({ ...prev, guide }));
  };

  const handleSelectSceneByNameOrCreate = (mapName: string, summary?: string) => {
    const existing = campaign.scenes.find(
      (s) =>
        s.nome.toLowerCase() === mapName.toLowerCase() ||
        s.nome.toLowerCase().includes(mapName.toLowerCase()) ||
        mapName.toLowerCase().includes(s.nome.toLowerCase())
    );
    if (existing) {
      setCampaign((prev) => ({ ...prev, activeSceneId: existing.id }));
      setSelectedTokenId(null);
      setStoryModalOpen(false);
      setNotice({ type: 'success', message: `Mapa "${existing.nome}" ativado na mesa.` });
      return;
    }

    const created: SceneMap = {
      id: `scene-${Date.now()}`,
      nome: mapName,
      descricao: (summary ?? '').slice(0, 240),
      imagemUrl: '',
      larguraPx: 1408,
      alturaPx: 768,
      gridType: 'square',
      gridSizePx: 64,
      gridVisible: true,
      gridOpacity: 0.28,
      gridColor: '#e2e8f0',
      snapToGrid: true,
      tokens: [],
    };
    setCampaign((prev) => ({
      ...prev,
      scenes: [...prev.scenes, created],
      activeSceneId: created.id,
    }));
    setSelectedTokenId(null);
    setStoryModalOpen(false);
    setNotice({
      type: 'success',
      message: `Mapa "${created.nome}" criado a partir do passo a passo.`,
    });
  };

  const handleImportPdfAdventure = async (file: File) => {
    const pdfRes = await extractTextFromPdfFile(file);
    const parsed = parseExternalCampaignFromText(pdfRes.text, file.name);
    const now = Date.now();
    const today = new Date().toISOString().slice(0, 10);

    const newStories: StoryEntry[] = parsed.stories.map((st, idx) => ({
      ...st,
      id: `story-pdf-${now}-${idx}`,
      criadoEm: today,
    }));

    const newMonsters: CreatureSheet[] = parsed.monsters.map((em, idx) =>
      buildCreatureSheetFromPreset(MONSTER_PRESETS[0], {
        id: `creature-pdf-${now}-${idx}`,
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
        notas: em.notas,
      })
    );

    const newScenes: SceneMap[] = parsed.maps
      .filter(
        (mp) =>
          !campaign.scenes.some((sc) => sc.nome.toLowerCase() === mp.nome.toLowerCase())
      )
      .map((mp, idx) => ({
        id: `scene-pdf-${now}-${idx}`,
        nome: mp.nome,
        descricao: mp.descricao,
        imagemUrl: '',
        larguraPx: 1408,
        alturaPx: 768,
        gridType: mp.gridType,
        gridSizePx: 64,
        gridVisible: true,
        gridOpacity: 0.28,
        gridColor: '#e2e8f0',
        snapToGrid: true,
        tokens: [],
      }));

    setCampaign((prev) => ({
      ...prev,
      nomeCampanha:
        prev.nomeCampanha === 'Campanha sem Título' && parsed.campaignTitle
          ? parsed.campaignTitle
          : prev.nomeCampanha,
      guide: parsed.guide,
      stories: [...newStories, ...(prev.stories ?? [])],
      creatures: [...prev.creatures, ...newMonsters],
      scenes: [...prev.scenes, ...newScenes],
    }));

    setNotice({
      type: 'success',
      message: `PDF "${file.name}" lido: ${parsed.guide.etapas.length} etapas passo a passo, ${newScenes.length} mapa(s) e ${newMonsters.length} monstro(s).`,
    });
  };

  // Export & Import Campaign JSON
  const handleExportCampaign = () => {
    try {
      exportCampaignToFile(campaign);
      setNotice({
        type: 'success',
        message: `Campanha "${campaign.nomeCampanha}" exportada em JSON com sucesso.`,
      });
    } catch {
      setNotice({
        type: 'error',
        message: 'Falha ao gerar o arquivo JSON da campanha.',
      });
    }
  };

  const handleImportCampaign = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const loaded = await importCampaignFromFile(file);
      setCampaign(loaded);
      setSelectedTokenId(null);
      setNotice({
        type: 'success',
        message: `Campanha "${loaded.nomeCampanha}" carregada (${loaded.scenes.length} mapa(s), ${loaded.characters.length} ficha(s)).`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Erro desconhecido ao importar o arquivo de campanha.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleResetToExample = () => {
    clearCampaignDraft();
    setCampaign(INITIAL_CAMPAIGN);
    setSelectedTokenId(null);
    setConfirmResetOpen(false);
    setNotice({
      type: 'success',
      message: 'Mesa limpa e pronta para uma nova campanha em branco.',
    });
  };

  const handleLaunchNewCampaign = (newCampaign: CampaignState) => {
    setCampaign(newCampaign);
    setSelectedTokenId(null);
    setLeftWindowOpen(true);
    setRightWindowOpen(true);
    setFocusedWindow('left');
    setViewMode('vtt');
    if (newCampaign.guide && newCampaign.guide.etapas.length > 0) {
      setStoryModalOpen(true);
    }
    setNotice({
      type: 'success',
      message: `Nova campanha "${newCampaign.nomeCampanha}" criada (${newCampaign.characters.length} personagem(ns), ${newCampaign.scenes.length} mapa(s), ${newCampaign.creatures.length} monstro(s)).`,
    });
  };

  if (viewMode === 'new-campaign') {
    return (
      <NewCampaignView
        onCancel={() => setViewMode('vtt')}
        onLaunchCampaign={handleLaunchNewCampaign}
      />
    );
  }

  if (viewMode === 'player') {
    return (
      <>
        <PlayerAreaView
          characters={campaign.characters}
          activeCharacterId={campaign.activeCharacterId}
          onSelectCharacter={(id) =>
            setCampaign((prev) => ({ ...prev, activeCharacterId: id }))
          }
          onUpdateCharacter={(id, patch) =>
            setCampaign((prev) => ({
              ...prev,
              characters: prev.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
            }))
          }
          onOpenCreateCharacter={() => {
            setCharTextDraft(undefined);
            setCreateCharOpen(true);
          }}
          onDownloadCharacter={handleDownloadCharacter}
          onImportCharacterFile={handleImportCharacterFile}
          onSwitchToVtt={() => setViewMode('vtt')}
          onRoll={(formula, titulo, autor, autorCor) =>
            triggerDiceRoll(formula, titulo, autor, autorCor)
          }
        />

        {notice && (
          <div
            role="status"
            className={`fixed top-14 right-4 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-lg border shadow-2xl text-xs font-medium max-w-md ${
              notice.type === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
                : notice.type === 'warning'
                ? 'bg-amber-950/95 border-amber-500/60 text-amber-100'
                : 'bg-red-950/95 border-red-500/60 text-red-100'
            }`}
          >
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span className="flex-1">{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-0.5 text-white/70 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {createCharOpen && (
          <CreateCharacterModal
            initialTextDraft={charTextDraft}
            callerContext="player"
            onCreate={handleFinishCreateCharacter}
            onClose={() => {
              setCreateCharOpen(false);
              setCharTextDraft(undefined);
            }}
          />
        )}

        <DiceOverlay3D
          activeRoll={activeRoll}
          visualDice={visualDice}
          onDismiss={() => {
            setActiveRoll(null);
            setVisualDice([]);
          }}
        />
      </>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0B0F17] text-[#E6E2D8]">
      {/* Top Scene & Campaign Bar */}
      <header className="h-12 px-3 bg-[#131924] border-b border-[#2A3446] flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Zone 1: Brand + Campaign Title */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <span className="font-display text-base font-bold tracking-wide text-amber-400 whitespace-nowrap shrink-0">
            Grimório VTT
          </span>
          <span className="text-slate-600 hidden md:inline" aria-hidden="true">
            ·
          </span>
          {editingCampaignName ? (
            <input
              type="text"
              autoFocus
              value={campaign.nomeCampanha}
              onChange={(e) => setCampaign((p) => ({ ...p, nomeCampanha: e.target.value }))}
              onBlur={() => setEditingCampaignName(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setEditingCampaignName(false);
              }}
              className="px-2 py-0.5 text-xs bg-[#0B0F17] border border-amber-500 rounded text-slate-100 w-44 focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingCampaignName(true)}
              title="Clique para renomear a campanha"
              className="hidden md:block text-xs font-medium text-slate-300 hover:text-white truncate max-w-[180px]"
            >
              {campaign.nomeCampanha}
            </button>
          )}
        </div>

        {/* Zone 2: Scene Switcher */}
        <nav
          aria-label="Navegação de cenas e mapas"
          className="flex items-center gap-1 overflow-x-auto max-w-[42vw] py-1"
        >
          {campaign.scenes.map((scene) => {
            const isActive = scene.id === activeScene.id;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => {
                  setCampaign((prev) => ({ ...prev, activeSceneId: scene.id }));
                  setSelectedTokenId(null);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-amber-600 text-white'
                    : 'bg-[#1B2332] text-slate-300 hover:text-white hover:bg-[#242F42]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                {scene.nome}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSceneModal({ mode: 'create' })}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-300 hover:text-amber-200 hover:bg-[#1B2332] rounded transition-colors whitespace-nowrap shrink-0"
            title="Criar novo mapa / cenário"
          >
            <Plus className="w-3.5 h-3.5" />
            Mapa
          </button>
          <button
            type="button"
            onClick={() => setSceneModal({ mode: 'edit' })}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-[#1B2332] rounded transition-colors shrink-0"
            title="Configurar mapa ativo / enviar imagem de fundo"
            aria-label="Configurar mapa ativo"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
        </nav>

        {/* Zone 3: Window Toggles + JSON Campaign Save/Load */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('new-campaign')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-[#182132] hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 rounded transition-colors whitespace-nowrap shrink-0"
            title="Abrir aba para criar uma nova campanha do zero ou carregar história externa"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Nova Campanha</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('player')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-[#182132] hover:bg-amber-600 text-amber-200 hover:text-white border border-amber-500/40 rounded transition-colors whitespace-nowrap shrink-0"
            title="Abrir tela exclusiva do jogador (imagem e ficha)"
          >
            <User className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Área do Jogador</span>
          </button>

          <button
            type="button"
            onClick={() => setStoryModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#1B2332] hover:bg-amber-600 text-amber-200 hover:text-white border border-[#2A3446] rounded transition-colors whitespace-nowrap shrink-0"
            title="Abrir Guia Passo a Passo (PDF D&D), Prólogo, Caminhos e Histórias"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">
              {campaign.guide?.etapas.length ? 'Guia Passo a Passo' : 'Guia & Histórias'}
            </span>
          </button>

          <input
            ref={includePlayerFileInputRef}
            type="file"
            multiple
            accept=".json,application/json"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                handleImportCharacterFilesToTable(e.target.files);
              }
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => includePlayerFileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#1B2332] hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 rounded transition-colors whitespace-nowrap shrink-0"
            title="Incluir personagem (.json) enviado pelo jogador nesta história"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Incluir Personagem (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLeftWindowOpen((v) => !v);
              setFocusedWindow('left');
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
              leftWindowOpen
                ? 'bg-[#1E293B] border-amber-500/60 text-amber-200'
                : 'bg-[#141B27] border-[#2A3446] text-slate-300 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Ficha</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRightWindowOpen((v) => !v);
              setFocusedWindow('right');
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
              rightWindowOpen
                ? 'bg-[#1E293B] border-amber-500/60 text-amber-200'
                : 'bg-[#141B27] border-[#2A3446] text-slate-300 hover:text-white'
            }`}
          >
            <Skull className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Bestiário & Log</span>
          </button>

          <div className="w-px h-5 bg-slate-700 mx-0.5" />

          <button
            type="button"
            onClick={handleExportCampaign}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded transition-colors whitespace-nowrap shrink-0"
            title="Baixar arquivo completo da campanha (.json)"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Baixar Campanha</span>
          </button>

          <input
            ref={campaignFileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportCampaign}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => campaignFileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#1B2332] hover:bg-[#242F42] text-slate-200 border border-[#2A3446] rounded transition-colors whitespace-nowrap shrink-0"
            title="Carregar arquivo de campanha salvo (.json)"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Carregar</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmResetOpen((v) => !v)}
            className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-[#1B2332] rounded transition-colors shrink-0"
            title="Limpar campanha atual"
            aria-label="Limpar campanha atual"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Non-blocking Alert / Feedback Banner */}
      {notice && (
        <div
          role="status"
          className={`fixed top-14 right-4 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-lg border shadow-2xl text-xs font-medium max-w-md ${
            notice.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-100'
              : notice.type === 'warning'
              ? 'bg-amber-950/95 border-amber-500/60 text-amber-100'
              : 'bg-red-950/95 border-red-500/60 text-red-100'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span className="flex-1">{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-0.5 text-white/70 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Confirmation Dialog for Reset */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#141A26] border border-[#2A3446] rounded-lg p-5 space-y-4 shadow-2xl">
            <h2 className="font-display text-base font-bold text-[#F3EFE6]">
              Limpar Campanha Atual?
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Isso limpará todos os mapas, personagens, criaturas, histórias e registros atuais para começar com a mesa vazia. Caso queira guardar o progresso, baixe o arquivo .json antes.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-3 py-1.5 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleResetToExample}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-600 rounded"
              >
                Limpar Tudo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Tabletop Workspace */}
      <main className="relative flex-1 min-h-0 flex overflow-hidden">
        <BattleMapCanvas
          scene={activeScene}
          characters={campaign.characters}
          creatures={campaign.creatures}
          selectedTokenId={selectedTokenId}
          onSelectToken={setSelectedTokenId}
          onMoveToken={handleMoveToken}
          onResizeToken={handleResizeToken}
          onRemoveToken={handleRemoveToken}
          onOpenTokenSheet={handleOpenTokenSheet}
          onAdjustEntityHp={handleAdjustEntityHp}
          onUpdateSceneGrid={updateActiveScene}
          onAddTokenToScene={handleAddTokenToScene}
          onRollFormula={(formula, titulo, extraMod) =>
            triggerDiceRoll(formula, titulo, undefined, undefined, extraMod)
          }
          soundMuted={soundMuted}
          onToggleSound={() => setSoundMuted((m) => !m)}
        />

        {/* Left Floating Window: Character Sheet */}
        <CharacterSheetWindow
          isOpen={leftWindowOpen}
          onClose={() => setLeftWindowOpen(false)}
          zIndex={focusedWindow === 'left' ? 35 : 28}
          onFocus={() => setFocusedWindow('left')}
          characters={campaign.characters}
          activeCharacterId={campaign.activeCharacterId}
          onSelectCharacter={(id) =>
            setCampaign((prev) => ({ ...prev, activeCharacterId: id }))
          }
          onUpdateCharacter={(id, patch) =>
            setCampaign((prev) => ({
              ...prev,
              characters: prev.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
            }))
          }
          onCreateCharacter={() => {
            setCharTextDraft(undefined);
            setCreateCharOpen(true);
          }}
          onImportCharacterFiles={handleImportCharacterFilesToTable}
          onDeleteCharacter={handleDeleteCharacter}
          onPlaceTokenOnMap={(charId) => handleAddTokenToScene('character', charId)}
          onDownloadCharacter={handleDownloadCharacter}
          onRoll={(formula, titulo, autor, autorCor) =>
            triggerDiceRoll(formula, titulo, autor, autorCor)
          }
        />

        {/* Right Floating Window: Creature Statblock & Roll Log */}
        <RightPanelWindow
          isOpen={rightWindowOpen}
          onClose={() => setRightWindowOpen(false)}
          zIndex={focusedWindow === 'right' ? 35 : 28}
          onFocus={() => setFocusedWindow('right')}
          creatures={campaign.creatures}
          activeCreatureId={campaign.activeCreatureId}
          onSelectCreature={(id) =>
            setCampaign((prev) => ({ ...prev, activeCreatureId: id }))
          }
          onUpdateCreature={(id, patch) =>
            setCampaign((prev) => ({
              ...prev,
              creatures: prev.creatures.map((cr) => (cr.id === id ? { ...cr, ...patch } : cr)),
            }))
          }
          onCreateCreature={handleCreateCreature}
          onDeleteCreature={handleDeleteCreature}
          onPlaceCreatureOnMap={(creatureId) => handleAddTokenToScene('creature', creatureId)}
          rollLog={campaign.rollLog}
          onRoll={(formula, titulo, autor, autorCor) =>
            triggerDiceRoll(formula, titulo, autor, autorCor)
          }
          onPostChat={handlePostChat}
          onClearLog={() => setCampaign((prev) => ({ ...prev, rollLog: [] }))}
        />
      </main>

      {/* Scene Create / Edit Modal */}
      {sceneModal && (
        <SceneManagerModal
          mode={sceneModal.mode}
          initialScene={sceneModal.mode === 'edit' ? activeScene : undefined}
          canDelete={campaign.scenes.length > 1}
          onSave={handleSaveScene}
          onDelete={handleDeleteScene}
          onClose={() => setSceneModal(null)}
        />
      )}

      {/* Story Journal, PDF D&D & Step-by-Step Guide Modal */}
      {storyModalOpen && (
        <StoryJournalModal
          stories={campaign.stories ?? []}
          scenes={campaign.scenes}
          guide={campaign.guide}
          onUpdateGuide={handleUpdateGuide}
          onSelectSceneByNameOrCreate={handleSelectSceneByNameOrCreate}
          onImportPdfAdventure={handleImportPdfAdventure}
          onAddStories={handleAddStories}
          onUpdateStory={handleUpdateStory}
          onDeleteStory={handleDeleteStory}
          onNarrateToLog={handleNarrateToLog}
          onCreateSceneFromStory={handleCreateSceneFromStory}
          onCreateCharacterFromStoryText={handleCreateCharacterFromStoryText}
          onClose={() => setStoryModalOpen(false)}
        />
      )}

      {/* Character Builder Modal */}
      {createCharOpen && (
        <CreateCharacterModal
          initialTextDraft={charTextDraft}
          callerContext="gm"
          onCreate={handleFinishCreateCharacter}
          onClose={() => {
            setCreateCharOpen(false);
            setCharTextDraft(undefined);
          }}
        />
      )}

      {/* Full-Screen 3D Dice Bounce & Center Settle Overlay */}
      <DiceOverlay3D
        activeRoll={activeRoll}
        visualDice={visualDice}
        onDismiss={() => {
          setActiveRoll(null);
          setVisualDice([]);
        }}
      />
    </div>
  );
}
