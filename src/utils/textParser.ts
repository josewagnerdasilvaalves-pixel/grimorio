import { CLASS_PRESETS } from '../data/classPresets';
import { MONSTER_PRESETS } from '../data/monsterPresets';
import {
  AttributeSet,
  CampaignGuide,
  CampaignStepPath,
  CreatureSheet,
  GridType,
  StoryEntry,
} from '../types/vtt';
import { generateCharacterPortraitUrl } from './portraitGenerator';

export interface ParsedCharacterDraft {
  matchedFieldsCount: number;
  presetKey: string;
  nome: string;
  nivel: number;
  ancestralidade: string;
  classe: string;
  antecedente: string;
  alinhamento: string;
  divindade: string;
  hp: number | null;
  ca: number | null;
  deslocamento: string;
  atributos: Partial<AttributeSet>;
  notas: string;
  descricaoVisual: string;
}

export interface ExtractedCampaignCharacter {
  tempId: string;
  include: boolean;
  nome: string;
  presetKey: string;
  classe: string;
  ancestralidade: string;
  nivel: number;
  antecedente: string;
  alinhamento: string;
  divindade: string;
  hp: number | null;
  ca: number | null;
  atributos: AttributeSet;
  corToken: string;
  retratoUrl: string;
  descricaoVisual: string;
  historia: string;
  geminiPrompt: string;
}

export interface ExtractedCampaignMap {
  tempId: string;
  include: boolean;
  nome: string;
  gridType: GridType;
  descricao: string;
  geminiPrompt: string;
  imagemUrl: string;
}

export interface ExtractedCampaignMonster {
  tempId: string;
  include: boolean;
  nome: string;
  nivel: string;
  tamanho: CreatureSheet['tamanho'];
  tipo: string;
  alinhamento: string;
  ca: number;
  hp: number;
  deslocamento: string;
  percepcaoBonus: number;
  atributos: AttributeSet;
  resistencias: { fortitude: number; reflexos: number; vontade: number };
  ataqueNome: string;
  bonusAtaque: number;
  formulaDano: string;
  tipoDano: string;
  habilidadeNome: string;
  habilidadeDesc: string;
  corToken: string;
  imagemUrl: string;
  notas: string;
}

export interface ExtractedCampaignData {
  campaignTitle: string;
  campaignSummary: string;
  characters: ExtractedCampaignCharacter[];
  maps: ExtractedCampaignMap[];
  monsters: ExtractedCampaignMonster[];
  stories: Omit<StoryEntry, 'id' | 'criadoEm'>[];
  guide: CampaignGuide;
}

const TOKEN_COLORS = ['#d97706', '#38bdf8', '#10b981', '#a855f7', '#f43f5e', '#eab308'];

const CLASS_KEYWORDS: { pattern: RegExp; presetKey: string; label: string }[] = [
  { pattern: /\b(art[ií]fice|alquimista|artilheiro|couraceiro)\b/i, presetKey: 'Artífice', label: 'Artífice' },
  { pattern: /\b(b[aá]rbar[oa]|berserker|tot[eê]mico|zealot|fan[aá]tico)\b/i, presetKey: 'Bárbaro', label: 'Bárbaro' },
  { pattern: /\b(bard[oa]|menestrel|trovador)\b/i, presetKey: 'Bardo', label: 'Bardo' },
  { pattern: /\b(brux[oa]|hexblade|arquifada|warlock)\b/i, presetKey: 'Bruxo', label: 'Bruxo' },
  { pattern: /\b(cl[eé]rig[oa]|sacerdote|sacerdotisa|curandeir[oa])\b/i, presetKey: 'Clérigo', label: 'Clérigo' },
  { pattern: /\b(druida|druidisa)\b/i, presetKey: 'Druida', label: 'Druida' },
  { pattern: /\b(feiticeir[oa]|sorcerer)\b/i, presetKey: 'Feiticeiro', label: 'Feiticeiro' },
  { pattern: /\b(paladin[oa]|campe[aã]o|juramento)\b/i, presetKey: 'Paladino', label: 'Paladino' },
  { pattern: /\b(mag[oa]|arcanista|necromante|abjura[cç][aã]o|evoca[cç][aã]o|ilusionista|cronurgia)\b/i, presetKey: 'Mago', label: 'Mago' },
  { pattern: /\b(ladin[oa]|furtivo|assassino|batedor[a]?|gatuno|espi[aã]o|espadachim|soulknife)\b/i, presetKey: 'Ladino', label: 'Ladino' },
  { pattern: /\b(monge|kensei|astral)\b/i, presetKey: 'Monge', label: 'Monge' },
  { pattern: /\b(patrulheir[oa]|ranger|ca[cç]ador[a]?|arqueir[oa]|gloom\s*stalker)\b/i, presetKey: 'Patrulheiro', label: 'Patrulheiro (Ranger)' },
  { pattern: /\b(guerreir[oa]|cavaleir[oa]|samurai|soldado|mercen[aá]ri[oa]|guardi[aã]o)\b/i, presetKey: 'Guerreiro', label: 'Guerreiro' },
];

const ANCESTRY_KEYWORDS: { pattern: RegExp; label: string }[] = [
  { pattern: /\b(meio[-\s]?elf[oa])\b/i, label: 'Meio-Elfo' },
  { pattern: /\b(meio[-\s]?orc)\b/i, label: 'Meio-Orc' },
  { pattern: /\b(duergar|an[aã]o\s+cinzento)\b/i, label: 'Anão (Duergar (Anão Cinzento))' },
  { pattern: /\b(an[aã]o\s+da\s+colina)\b/i, label: 'Anão (Anão da Colina)' },
  { pattern: /\b(an[aã]o\s+da\s+montanha)\b/i, label: 'Anão (Anão da Montanha)' },
  { pattern: /\b(an[aã][oa]?|an[aã])\b/i, label: 'Anão' },
  { pattern: /\b(alto\s+elf[oa])\b/i, label: 'Elfo (Alto Elfo)' },
  { pattern: /\b(elf[oa]\s+da\s+floresta)\b/i, label: 'Elfo (Elfo da Floresta)' },
  { pattern: /\b(drow|elf[oa]\s+negr[oa])\b/i, label: 'Elfo (Elfo Negro (Drow))' },
  { pattern: /\b(eladrin)\b/i, label: 'Elfo (Eladrin)' },
  { pattern: /\b(elf[oa]\s+astral)\b/i, label: 'Elfo (Elfo Astral)' },
  { pattern: /\b(elf[oa])\b/i, label: 'Elfo' },
  { pattern: /\b(halfling|pequenino)\b/i, label: 'Halfling (Pequenino)' },
  { pattern: /\b(svirfneblin|gnom[oa]\s+das\s+profundezas)\b/i, label: 'Gnomo (Gnomo das Profundezas (Svirfneblin))' },
  { pattern: /\b(gnom[oa])\b/i, label: 'Gnomo' },
  { pattern: /\b(draconat[oa])\b/i, label: 'Draconato' },
  { pattern: /\b(tiefling)\b/i, label: 'Tiefling' },
  { pattern: /\b(genasi)\b/i, label: 'Genasi' },
  { pattern: /\b(golias|goliath)\b/i, label: 'Golias' },
  { pattern: /\b(aarakocra)\b/i, label: 'Aarakocra' },
  { pattern: /\b(aasimar)\b/i, label: 'Aasimar' },
  { pattern: /\b(bugbear)\b/i, label: 'Bugbear' },
  { pattern: /\b(centaur[oa])\b/i, label: 'Centauro' },
  { pattern: /\b(metamorfo|changeling)\b/i, label: 'Metamorfo (Changeling)' },
  { pattern: /\b(fada|fairy)\b/i, label: 'Fada (Fairy)' },
  { pattern: /\b(firbolg)\b/i, label: 'Firbolg' },
  { pattern: /\b(hobgoblin)\b/i, label: 'Hobgoblin' },
  { pattern: /\b(goblin)\b/i, label: 'Goblin' },
  { pattern: /\b(kenku)\b/i, label: 'Kenku' },
  { pattern: /\b(kobold)\b/i, label: 'Kobold' },
  { pattern: /\b(lagartoide|lizardfolk)\b/i, label: 'Lagartoide (Lizardfolk)' },
  { pattern: /\b(minotaur[oa])\b/i, label: 'Minotauro' },
  { pattern: /\b(shifter|transmorfo)\b/i, label: 'Shifter (Transmorfo)' },
  { pattern: /\b(tabaxi)\b/i, label: 'Tabaxi' },
  { pattern: /\b(tortle)\b/i, label: 'Tortle' },
  { pattern: /\b(trit[aã]o)\b/i, label: 'Tritão' },
  { pattern: /\b(yuan-?ti)\b/i, label: 'Yuan-ti' },
  { pattern: /\b(autognomo)\b/i, label: 'Autognomo' },
  { pattern: /\b(giff)\b/i, label: 'Giff' },
  { pattern: /\b(hadozee)\b/i, label: 'Hadozee' },
  { pattern: /\b(plasmoide)\b/i, label: 'Plasmoide' },
  { pattern: /\b(thri-?kreen)\b/i, label: 'Thri-kreen' },
  { pattern: /\b(owlin)\b/i, label: 'Owlin' },
  { pattern: /\b(satyr|s[aá]tiro)\b/i, label: 'Satyr (Sátiro)' },
  { pattern: /\b(leonin)\b/i, label: 'Leonin' },
  { pattern: /\b(orc)\b/i, label: 'Orc' },
  { pattern: /\b(human[oa])\b/i, label: 'Humano' },
];

const LOCATION_KEYWORDS =
  /\b(taverna|estalagem|floresta|bosque|ru[ií]nas|masmorra|calabou[cç]o|castelo|fortaleza|caverna|gruta|templo|santu[aá]rio|cidade|vila|aldeia|ponte|torre|cripta|catacumba|porto|p[aâ]ntano|montanha|deserto|cidadela|sal[aã]o|acampamento|mercado|pra[cç]a|estrada|ilha)\b/i;

function extractLabeledValue(text: string, labels: string[]): string | null {
  for (const label of labels) {
    const regex = new RegExp(`^\\s*(?:[-*]\\s*)?(?:\\*\\*)?${label}(?:\\*\\*)?\\s*[:=-]\\s*(.+)$`, 'im');
    const m = text.match(regex);
    if (m && m[1]?.trim()) {
      return m[1].replace(/\*\*/g, '').trim();
    }
  }
  return null;
}

export function buildCharacterGeminiPrompt(params: {
  nome: string;
  ancestralidade: string;
  classe: string;
  descricaoVisual: string;
  historia?: string;
}): string {
  const visual =
    params.descricaoVisual.trim() ||
    `${params.ancestralidade} ${params.classe} de fantasia medieval, roupas e equipamentos típicos da classe`;
  return [
    `Retrato de personagem de RPG de fantasia medieval (${params.nome || 'Aventureiro'}, ${params.ancestralidade} ${params.classe}).`,
    `Aparência e detalhes visuais: ${visual}.`,
    'Enquadramento de busto/meio-corpo centralizado para ficha e token de mesa VTT, iluminação dramática cinematográfica, pintura digital altamente detalhada, fundo escuro atmosférico, sem texto na imagem.',
  ].join(' ');
}

export function buildMapGeminiPrompt(params: {
  nome: string;
  descricao: string;
  gridType: GridType;
}): string {
  const details =
    params.descricao.trim() ||
    `Cenário detalhado de ${params.nome} com obstáculos táticos, relevo e iluminação atmosférica`;
  return [
    `Mapa tático 2D de RPG visto estritamente de cima (top-down orthographic battlemap) representando: ${params.nome}.`,
    `Detalhes do ambiente: ${details}.`,
    `Proporção ampla para tabuleiro ${params.gridType === 'hex' ? 'hexagonal / exploração' : 'quadrado / combate tático'}, iluminação de atmosfera imersiva, texturas realistas de pedra, madeira e vegetação, SEM grade desenhada, SEM texto e SEM rótulos na imagem.`,
  ].join(' ');
}

export function parseCharacterFromText(rawText: string): ParsedCharacterDraft {
  const text = rawText.trim();
  let matchedFieldsCount = 0;

  let nome = extractLabeledValue(text, ['nome', 'personagem', 'npc', 'her[oó]i']);
  if (!nome) {
    const firstLine = text.split(/\r?\n/)[0]?.replace(/^#+\s*/, '').replace(/^[-*]\s*/, '').replace(/\*\*/g, '').trim() ?? '';
    if (firstLine && firstLine.length <= 50 && !/[.!?]$/.test(firstLine)) {
      nome = firstLine;
    } else {
      const proseName = text.match(/^([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+(?:\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç-]+){0,2})\s+(?:[ée]|foi|era|nasceu|vive|carrega|usa|veste)\b/);
      if (proseName) nome = proseName[1];
    }
  }
  if (nome) matchedFieldsCount += 1;

  let nivel = 1;
  const labeledLevel = extractLabeledValue(text, ['n[ií]vel', 'nv', 'level']);
  const levelMatch =
    (labeledLevel ?? text).match(/\b(?:n[ií]vel|nv\.?|level)\s*[:=-]?\s*(\d{1,2})\b/i) ??
    (labeledLevel ? labeledLevel.match(/\b(\d{1,2})\b/) : null);
  if (levelMatch) {
    nivel = Math.max(1, Math.min(20, parseInt(levelMatch[1], 10)));
    matchedFieldsCount += 1;
  }

  let classe = extractLabeledValue(text, ['classe', 'profiss[aã]o', 'arqu[eé]tipo', 'papel']) ?? '';
  let presetKey = 'Guerreiro';
  const classSource = classe || text;
  for (const ck of CLASS_KEYWORDS) {
    if (ck.pattern.test(classSource)) {
      presetKey = ck.presetKey;
      if (!classe) classe = ck.label;
      matchedFieldsCount += 1;
      break;
    }
  }
  if (!classe) classe = presetKey;

  let ancestralidade = extractLabeledValue(text, ['ancestralidade', 'ra[cç]a', 'esp[eé]cie']) ?? '';
  const ancSource = ancestralidade || text;
  for (const ak of ANCESTRY_KEYWORDS) {
    if (ak.pattern.test(ancSource)) {
      if (!ancestralidade) ancestralidade = ak.label;
      matchedFieldsCount += 1;
      break;
    }
  }
  if (!ancestralidade) ancestralidade = 'Humano';

  const antecedente =
    extractLabeledValue(text, ['antecedente', 'origem', 'passado']) ?? 'História Importada';
  const alinhamento =
    extractLabeledValue(text, ['alinhamento', 'tend[eê]ncia', 'indole']) ?? 'Neutro e Bom';
  const divindade =
    extractLabeledValue(text, ['divindade', 'deus', 'devo[cç][aã]o', 'patron[oa]']) ?? 'Desconhecida';
  const deslocamento =
    extractLabeledValue(text, ['deslocamento', 'velocidade', 'movimento']) ?? '';

  let hp: number | null = null;
  const hpLabeled = extractLabeledValue(text, ['pv', 'hp', 'vida', 'pontos de vida']);
  const hpMatch =
    (hpLabeled ?? text).match(/\b(?:pv|hp|pontos de vida)\s*[:=]?\s*(\d{1,4})\b/i) ??
    (hpLabeled ? hpLabeled.match(/(\d{1,4})/) : null);
  if (hpMatch) {
    hp = Math.max(1, parseInt(hpMatch[1], 10));
    matchedFieldsCount += 1;
  }

  let ca: number | null = null;
  const caLabeled = extractLabeledValue(text, ['ca', 'ac', 'classe de armadura']);
  const caMatch =
    (caLabeled ?? text).match(/\b(?:ca|ac|classe de armadura)\s*[:=]?\s*(\d{1,2})\b/i) ??
    (caLabeled ? caLabeled.match(/(\d{1,2})/) : null);
  if (caMatch) {
    ca = Math.max(5, parseInt(caMatch[1], 10));
    matchedFieldsCount += 1;
  }

  const atributos: Partial<AttributeSet> = {};
  const attrPatterns: { key: keyof AttributeSet; regex: RegExp }[] = [
    { key: 'forca', regex: /\b(?:for[cç]a|for)\s*[:=]?\s*(\d{1,2})\b/i },
    { key: 'destreza', regex: /\b(?:destreza|des|dex)\s*[:=]?\s*(\d{1,2})\b/i },
    { key: 'constituicao', regex: /\b(?:constitui[cç][aã]o|con)\s*[:=]?\s*(\d{1,2})\b/i },
    { key: 'inteligencia', regex: /\b(?:intelig[eê]ncia|int)\s*[:=]?\s*(\d{1,2})\b/i },
    { key: 'sabedoria', regex: /\b(?:sabedoria|sab|wis)\s*[:=]?\s*(\d{1,2})\b/i },
    { key: 'carisma', regex: /\b(?:carisma|car|cha)\s*[:=]?\s*(\d{1,2})\b/i },
  ];
  for (const ap of attrPatterns) {
    const m = text.match(ap.regex);
    if (m) {
      atributos[ap.key] = Math.max(1, Math.min(30, parseInt(m[1], 10)));
      matchedFieldsCount += 1;
    }
  }

  const descricaoVisual =
    extractLabeledValue(text, [
      'descri[cç][aã]o\\s+f[ií]sica',
      'descri[cç][aã]o\\s+visual',
      'apar[eê]ncia',
      'visual',
      'retrato',
      'aspecto',
      'descri[cç][aã]o',
    ]) ?? '';

  const histMatch = text.match(/(?:hist[oó]ria|biografia|lore|passado|notas)\s*[:=-]\s*([\s\S]+)$/i);
  const notas = histMatch ? histMatch[1].trim() : text;

  return {
    matchedFieldsCount,
    presetKey,
    nome: nome ?? '',
    nivel,
    ancestralidade,
    classe,
    antecedente,
    alinhamento,
    divindade,
    hp,
    ca,
    deslocamento,
    atributos,
    notas,
    descricaoVisual: descricaoVisual || notas.slice(0, 260),
  };
}

export function parseStoriesFromText(rawText: string): Omit<StoryEntry, 'id' | 'criadoEm'>[] {
  const cleaned = rawText.trim();
  if (!cleaned) return [];

  const sectionRegex = /^(?:#{1,3}\s+|(?:cap[ií]tulo|ato|cena|encontro|lore)\s+\d*[:.-]?\s*)/im;
  if (!sectionRegex.test(cleaned)) {
    const lines = cleaned.split(/\r?\n/);
    const firstLine = lines[0]?.trim() ?? '';
    const hasShortTitle =
      lines.length > 1 && firstLine.length > 0 && firstLine.length <= 70 && !/[.!?]$/.test(firstLine);
    const titulo = hasShortTitle ? firstLine : 'Nova Crônica da Campanha';
    const conteudo = hasShortTitle ? lines.slice(1).join('\n').trim() : cleaned;
    return [
      {
        titulo,
        categoria: 'Capítulo',
        conteudo: conteudo || cleaned,
        imagemUrl: '',
      },
    ];
  }

  const lines = cleaned.split(/\r?\n/);
  const results: Omit<StoryEntry, 'id' | 'criadoEm'>[] = [];
  let currentTitle = '';
  let currentCategory: StoryEntry['categoria'] = 'Capítulo';
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join('\n').trim();
    if (!currentTitle && !body) return;
    results.push({
      titulo: currentTitle || `Capítulo ${results.length + 1}`,
      categoria: currentCategory,
      conteudo: body || currentTitle,
      imagemUrl: '',
    });
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const mdHeading = trimmed.match(/^#{1,3}\s+(.+)$/);
    const labelHeading = trimmed.match(/^(cap[ií]tulo|ato|cena|encontro|lore|npc)\s*([^:]*):\s*(.*)$/i);

    if (mdHeading) {
      flush();
      currentTitle = mdHeading[1].trim();
      if (/encontro|batalha|combate/i.test(currentTitle)) currentCategory = 'Encontro';
      else if (/lore|lenda|mundo/i.test(currentTitle)) currentCategory = 'Lore';
      else if (/npc|pista|personagem/i.test(currentTitle)) currentCategory = 'NPC / Pista';
      else currentCategory = 'Capítulo';
    } else if (labelHeading) {
      flush();
      const kind = labelHeading[1].toLowerCase();
      currentCategory =
        kind === 'encontro'
          ? 'Encontro'
          : kind === 'lore'
          ? 'Lore'
          : kind === 'npc'
          ? 'NPC / Pista'
          : 'Capítulo';
      currentTitle = `${labelHeading[1]} ${labelHeading[2]}`.trim() + (labelHeading[3] ? `: ${labelHeading[3]}` : '');
    } else {
      buffer.push(line);
    }
  }
  flush();

  return results;
}

function splitEntryBlocks(sectionBody: string): { title: string; body: string }[] {
  const lines = sectionBody.split(/\r?\n/);
  const blocks: { title: string; body: string }[] = [];
  let currentTitle = '';
  let buffer: string[] = [];

  const flush = () => {
    const text = buffer.join('\n').trim();
    if (!currentTitle && !text) return;
    blocks.push({ title: currentTitle, body: text });
    currentTitle = '';
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const h3Match = line.match(/^#{2,4}\s+(.+)$/);
    const bulletMatch = line.match(/^[-*]\s+\*\*(.+?)\*\*\s*[:—-]?\s*(.*)$/);
    const prefixMatch = line.match(/^(?:personagem|her[oó]i|npc|mapa|cen[aá]rio|local|regi[aã]o|masmorra)\s*[:=-]\s*(.+)$/i);

    if (h3Match) {
      flush();
      currentTitle = h3Match[1].replace(/\*\*/g, '').trim();
    } else if (bulletMatch) {
      flush();
      currentTitle = bulletMatch[1].trim();
      if (bulletMatch[2]) buffer.push(bulletMatch[2].trim());
    } else if (prefixMatch && buffer.length > 0) {
      flush();
      currentTitle = prefixMatch[1].trim();
      buffer.push(rawLine);
    } else if (!line && buffer.length > 0 && (currentTitle || buffer.some((l) => /:|classe|ra[cç]a|mapa|descri/i.test(l)))) {
      flush();
    } else {
      if (line) buffer.push(rawLine);
    }
  }
  flush();
  return blocks;
}

function extractReadAloudAndObjectives(body: string): {
  readAloud?: string;
  objetivos: string[];
  proximosCaminhos: string[];
  criaturasCitadas: string[];
} {
  const clean = body.trim();
  let readAloud: string | undefined;

  const explicitNarration = clean.match(
    /(?:leia\s+(?:aos|para\s+os)\s+jogadores|narra[cç][aã]o|read[-\s]?aloud|texto\s+em\s+caixa)\s*[:=-]\s*([^\n]+(?:\n(?!\s*(?:objetivo|caminho|se\s+os|testes?|criaturas?|monstros?|#))[^\n]+)*)/i
  );
  if (explicitNarration) {
    readAloud = explicitNarration[1].replace(/^[">]+|[">]+$/g, '').trim();
  } else {
    const quoted = clean.match(/[«"“]([^"”»]{35,420})["”»]/);
    if (quoted) {
      readAloud = quoted[1].trim();
    } else {
      const firstPara = clean.split(/\n{2,}/)[0]?.trim() ?? '';
      if (firstPara.length >= 40 && firstPara.length <= 360) {
        readAloud = firstPara;
      }
    }
  }

  const objetivos: string[] = [];
  const proximosCaminhos: string[] = [];
  const lines = clean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  for (const l of lines) {
    if (
      /\b(?:cd|dc)\s*\d{1,2}\b/i.test(l) ||
      /^(?:[-*•]\s*)?(?:objetivo|pista|armadilha|tesouro|recompensa|segredo|goal|clue|trap|treasure)\b/i.test(l)
    ) {
      const cleanedLine = l.replace(/^[-*•]\s*/, '').slice(0, 160);
      if (!objetivos.includes(cleanedLine) && objetivos.length < 4) {
        objetivos.push(cleanedLine);
      }
    }
    if (
      /\b(?:se\s+os\s+(?:jogadores|personagens|her[oó]is|aventureiros)|caso\s+(?:escolham|sigam|derrotem|falhem)|caminho\s+[ab12]|rota\s+|leva\s+(?:para|a|ao)|pr[oó]ximo\s+passo|if\s+the\s+(?:characters|party|players)|leads?\s+to|area\s+\d+|[áa]rea\s+\d+)\b/i.test(
        l
      )
    ) {
      const cleanedPath = l.replace(/^[-*•]\s*/, '').slice(0, 160);
      if (!proximosCaminhos.includes(cleanedPath) && proximosCaminhos.length < 4) {
        proximosCaminhos.push(cleanedPath);
      }
    }
  }

  const criaturasCitadas: string[] = [];
  for (const mp of MONSTER_PRESETS) {
    if (mp.keywords.test(clean) && !criaturasCitadas.includes(mp.nome)) {
      criaturasCitadas.push(mp.nome);
    }
  }

  return { readAloud, objetivos, proximosCaminhos, criaturasCitadas };
}

function buildDndStepByStepGuide(params: {
  campaignTitle: string;
  summaryText: string;
  rawText: string;
  stories: Omit<StoryEntry, 'id' | 'criadoEm'>[];
  maps: ExtractedCampaignMap[];
  fonteArquivo?: string;
}): CampaignGuide {
  const { campaignTitle, summaryText, rawText, stories, maps, fonteArquivo } = params;

  const levelMatch = rawText.match(
    /(?:n[ií]veis?|levels?)\s*(?:recomendados?|sugeridos?)?\s*[:=]?\s*(\d{1,2}\s*(?:[-–a]|to)\s*\d{1,2}|\d{1,2})/i
  );
  const niveisRecomendados = levelMatch ? `Níveis ${levelMatch[1]}` : undefined;

  // Detect Prologue specifically
  const prologueMatch = rawText.match(
    /(?:^|\n)(?:#{1,3}\s*)?(?:pr[oó]logo|prologue|introdu[cç][aã]o|introduction|gancho\s+da\s+aventura|adventure\s+hook|sinopse|background|contexto)\s*:?\s*\n+([\s\S]{30,900}?)(?=\n#{1,3}\s|\n(?:cap[ií]tulo|parte|ato|[áa]rea|chapter|part|area)\s+\d|$)/i
  );
  const prologo =
    prologueMatch?.[1]?.trim() ||
    summaryText.trim() ||
    stories[0]?.conteudo.slice(0, 500) ||
    `Abertura de ${campaignTitle}: apresente o gancho inicial, os objetivos do grupo e o ponto de partida no primeiro mapa.`;

  // Parse structured adventure steps from headings & numbered areas (Área 1, Parte 1, Capítulo 1, etc.)
  const lines = rawText.split(/\r?\n/);
  const rawSteps: { titulo: string; tipo: CampaignStepPath['tipo']; body: string }[] = [];
  let curTitle = '';
  let curTipo: CampaignStepPath['tipo'] = 'Capítulo';
  let curBuf: string[] = [];

  const classifyStep = (title: string): CampaignStepPath['tipo'] => {
    const low = title.toLowerCase();
    if (/pr[oó]logo|prologue|introdu[cç][aã]o|gancho|hook|sinopse|background/.test(low)) return 'Prólogo';
    if (/conclus[aã]o|ep[ií]logo|conclusion|epilogue|desfecho|final/.test(low)) return 'Conclusão';
    if (/encontro|combate|emboscada|batalha|chefe|boss|encounter/.test(low)) return 'Encontro';
    if (/caminho|rota|bifurca|estrada|trilha|path|route|escolha/.test(low)) return 'Caminho';
    if (/^[aá]rea\s*\d|^[a-z]?\d+[\s.:—-]|sala|c[aâ]mara|p[aá]tio|taverna|masmorra|caverna|mapa|area\s+\d|room\s+\d/.test(low)) {
      return 'Mapa / Área';
    }
    return 'Capítulo';
  };

  const flushStep = () => {
    const body = curBuf.join('\n').trim();
    if (!curTitle && !body) return;
    if (/^(personagens|her[oó]is|npcs|monstros|criaturas|besti[aá]rio|mapas e cen[aá]rios)$/i.test(curTitle)) {
      curTitle = '';
      curBuf = [];
      return;
    }
    rawSteps.push({
      titulo: curTitle || `Etapa ${rawSteps.length + 1}`,
      tipo: curTipo,
      body: body || curTitle,
    });
    curTitle = '';
    curBuf = [];
  };

  for (const rawLine of lines) {
    const t = rawLine.trim();
    const mdHeading = t.match(/^#{1,3}\s+(.+)$/);
    const dndHeading = t.match(
      /^(?:(pr[oó]logo|prologue|introdu[cç][aã]o|gancho|cap[ií]tulo|chapter|parte|part|ato|act|cena|scene|encontro|encounter|caminho|rota|ep[ií]logo|conclus[aã]o|conclusion|[áa]rea|area)\s*([0-9a-zA-Z.-]*)\s*[:—-]?\s*(.*)|([A-Z]?\d{1,2})\.\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ].{3,65}))$/i
    );

    if (mdHeading) {
      const titleText = mdHeading[1].replace(/\*\*/g, '').trim();
      if (titleText.toLowerCase() !== campaignTitle.toLowerCase()) {
        flushStep();
        curTitle = titleText;
        curTipo = classifyStep(titleText);
      }
    } else if (dndHeading && t.length <= 85 && !/[.,;]$/.test(t)) {
      flushStep();
      const titleText = t.replace(/\*\*/g, '').trim();
      curTitle = titleText;
      curTipo = classifyStep(titleText);
    } else {
      curBuf.push(rawLine);
    }
  }
  flushStep();

  // Fallback to stories if headings weren't granular
  const sourceBlocks =
    rawSteps.length >= 2
      ? rawSteps
      : stories.map((st) => ({
          titulo: st.titulo,
          tipo: classifyStep(st.titulo),
          body: st.conteudo,
        }));

  const etapas: CampaignStepPath[] = [];

  // Ensure Prologue is always Step 1
  const hasPrologueStep = sourceBlocks.some((b) => b.tipo === 'Prólogo');
  if (!hasPrologueStep) {
    const details = extractReadAloudAndObjectives(prologo);
    etapas.push({
      id: `step-prologue-${Date.now()}`,
      ordem: 1,
      tipo: 'Prólogo',
      titulo: 'Prólogo & Gancho Inicial',
      resumo: prologo.slice(0, 460),
      readAloud: details.readAloud ?? prologo.slice(0, 320),
      mapaRelacionado: maps[0]?.nome,
      objetivos:
        details.objetivos.length > 0
          ? details.objetivos
          : ['Apresentar o gancho da aventura e reunir o grupo no local inicial.'],
      proximosCaminhos:
        details.proximosCaminhos.length > 0
          ? details.proximosCaminhos
          : sourceBlocks[0]
          ? [`Seguir para: ${sourceBlocks[0].titulo}`]
          : ['Explorar o mapa inicial'],
      criaturasCitadas: details.criaturasCitadas,
      concluido: false,
    });
  }

  for (let i = 0; i < sourceBlocks.length && etapas.length < 36; i++) {
    const blk = sourceBlocks[i];
    const details = extractReadAloudAndObjectives(blk.body);
    const nextBlk = sourceBlocks[i + 1];

    // Find matching map for this step
    const matchedMap = maps.find(
      (m) =>
        blk.titulo.toLowerCase().includes(m.nome.toLowerCase()) ||
        m.nome.toLowerCase().includes(blk.titulo.toLowerCase()) ||
        blk.body.toLowerCase().includes(m.nome.toLowerCase())
    );

    const nextPaths =
      details.proximosCaminhos.length > 0
        ? details.proximosCaminhos
        : nextBlk
        ? [`Avançar para: ${nextBlk.titulo}`]
        : ['Encerrar capítulo / Conceder recompensas'];

    etapas.push({
      id: `step-${Date.now()}-${etapas.length}`,
      ordem: etapas.length + 1,
      tipo: blk.tipo,
      titulo: blk.titulo,
      resumo: blk.body.slice(0, 620),
      readAloud: details.readAloud,
      mapaRelacionado: matchedMap?.nome ?? (blk.tipo === 'Mapa / Área' ? blk.titulo : maps[0]?.nome),
      objetivos:
        details.objetivos.length > 0
          ? details.objetivos
          : [`Conduzir os acontecimentos de "${blk.titulo}" e registrar testes relevantes.`],
      proximosCaminhos: nextPaths,
      criaturasCitadas: details.criaturasCitadas,
      concluido: false,
    });
  }

  const caminhosPrincipais = etapas.map(
    (st) => `${st.ordem}. [${st.tipo}] ${st.titulo}${st.mapaRelacionado ? ` (${st.mapaRelacionado})` : ''}`
  );

  return {
    tituloAventura: campaignTitle,
    prologo,
    niveisRecomendados,
    etapas,
    caminhosPrincipais,
    fonteArquivo,
  };
}

export function parseExternalCampaignFromText(
  rawText: string,
  fonteArquivo?: string
): ExtractedCampaignData {
  const cleaned = rawText.trim();
  const emptyResult: ExtractedCampaignData = {
    campaignTitle: 'Nova Campanha Importada',
    campaignSummary: '',
    characters: [],
    maps: [],
    monsters: [],
    stories: [],
    guide: {
      tituloAventura: 'Nova Campanha Importada',
      prologo: '',
      etapas: [],
      caminhosPrincipais: [],
      fonteArquivo,
    },
  };
  if (!cleaned) return emptyResult;

  const lines = cleaned.split(/\r?\n/);
  let campaignTitle = '';
  const summaryLines: string[] = [];

  type SectionKind = 'intro' | 'characters' | 'maps' | 'monsters' | 'story';
  let currentKind: SectionKind = 'intro';
  const charLines: string[] = [];
  const mapLines: string[] = [];
  const monsterLines: string[] = [];
  const storyLines: string[] = [];

  const explicitCampaignTitle = extractLabeledValue(cleaned, [
    'campanha',
    't[ií]tulo da campanha',
    'aventura',
  ]);
  if (explicitCampaignTitle) campaignTitle = explicitCampaignTitle;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    const h1 = trimmed.match(/^#\s+(.+)$/);
    const h2 = trimmed.match(/^##\s+(.+)$/);
    const sectionHeader = trimmed.match(
      /^(?:#{1,2}\s*)?(personagens|her[oó]is|grupo|npcs|elenco|monstros|criaturas|inimigos|besti[aá]rio|encontros\s+de\s+combate|mapas(?:\s+e\s+cen[aá]rios)?|cen[aá]rios|locais|ambientes|hist[oó]ria|enredo|cr[oô]nica|cap[ií]tulos|sinopse|resumo|pr[oó]logo|introdu[cç][aã]o)\s*:?\s*$/i
    );

    if (h1 && !campaignTitle && !/^(personagens|mapas|monstros|criaturas|hist[oó]ria|cen[aá]rios)/i.test(h1[1])) {
      campaignTitle = h1[1].trim();
      continue;
    }

    if (sectionHeader) {
      const label = sectionHeader[1].toLowerCase();
      if (/personagens|her[oó]is|grupo|npcs|elenco/.test(label)) {
        currentKind = 'characters';
      } else if (/monstros|criaturas|inimigos|besti[aá]rio/.test(label)) {
        currentKind = 'monsters';
      } else if (/mapas|cen[aá]rios|locais|ambientes/.test(label)) {
        currentKind = 'maps';
      } else if (/sinopse|resumo|pr[oó]logo|introdu[cç][aã]o/.test(label)) {
        currentKind = 'intro';
      } else {
        currentKind = 'story';
      }
      continue;
    }

    if (h2 && /^(personagens|her[oó]is|npcs)/i.test(h2[1])) {
      currentKind = 'characters';
      continue;
    }
    if (h2 && /^(monstros|criaturas|inimigos|besti[aá]rio)/i.test(h2[1])) {
      currentKind = 'monsters';
      continue;
    }
    if (h2 && /^(mapas|cen[aá]rios|locais)/i.test(h2[1])) {
      currentKind = 'maps';
      continue;
    }
    if (h2 && /^(hist[oó]ria|enredo|cap[ií]tulo|ato|cena|lore|[áa]rea|parte|caminho|pr[oó]logo|conclus[aã]o)/i.test(h2[1])) {
      currentKind = 'story';
      storyLines.push(line);
      continue;
    }

    if (currentKind === 'characters') {
      charLines.push(line);
    } else if (currentKind === 'monsters') {
      monsterLines.push(line);
    } else if (currentKind === 'maps') {
      mapLines.push(line);
    } else if (currentKind === 'story') {
      storyLines.push(line);
    } else {
      summaryLines.push(line);
    }
  }

  if (!campaignTitle) {
    const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.replace(/^#+\s*/, '').trim() ?? '';
    campaignTitle =
      firstNonEmpty && firstNonEmpty.length <= 64 ? firstNonEmpty : 'Nova Campanha Importada';
  }

  const characters: ExtractedCampaignCharacter[] = [];
  const maps: ExtractedCampaignMap[] = [];
  const monsters: ExtractedCampaignMonster[] = [];

  const pushCharacterBlock = (titleHint: string, blockText: string) => {
    const combined =
      titleHint && !blockText.toLowerCase().includes(titleHint.toLowerCase())
        ? `Nome: ${titleHint}\n${blockText}`
        : blockText;
    const parsed = parseCharacterFromText(combined);
    const finalName = parsed.nome || titleHint || `Personagem ${characters.length + 1}`;
    const preset = CLASS_PRESETS[parsed.presetKey] ?? CLASS_PRESETS.Guerreiro;
    const fullAttrs: AttributeSet = {
      ...preset.atributosBase,
      ...parsed.atributos,
    };
    const visual = parsed.descricaoVisual || parsed.notas;
    const tokenColor = TOKEN_COLORS[characters.length % TOKEN_COLORS.length];
    characters.push({
      tempId: `ext-char-${Date.now()}-${characters.length}`,
      include: true,
      nome: finalName,
      presetKey: parsed.presetKey,
      classe: parsed.classe,
      ancestralidade: parsed.ancestralidade,
      nivel: parsed.nivel,
      antecedente: parsed.antecedente,
      alinhamento: parsed.alinhamento,
      divindade: parsed.divindade,
      hp: parsed.hp,
      ca: parsed.ca,
      atributos: fullAttrs,
      corToken: tokenColor,
      retratoUrl: generateCharacterPortraitUrl({
        ancestralidade: parsed.ancestralidade,
        classe: parsed.classe,
        corToken: tokenColor,
      }),
      descricaoVisual: visual,
      historia: parsed.notas,
      geminiPrompt: buildCharacterGeminiPrompt({
        nome: finalName,
        ancestralidade: parsed.ancestralidade,
        classe: parsed.classe,
        descricaoVisual: visual,
        historia: parsed.notas,
      }),
    });
  };

  const pushMapBlock = (titleHint: string, blockText: string) => {
    const cleanText = blockText.trim();
    const labeledName = extractLabeledValue(cleanText, ['mapa', 'cen[aá]rio', 'local', 'regi[aã]o', 'nome']);
    const rawName = labeledName || titleHint || '';
    const firstSentenceName =
      rawName || cleanText.split(/[.:—\-\n]/)[0]?.trim().slice(0, 48) || `Mapa ${maps.length + 1}`;
    const descLabeled = extractLabeledValue(cleanText, ['descri[cç][aã]o', 'visual', 'ambiente', 'detalhes']);
    const descricao =
      descLabeled ||
      cleanText.replace(/^(?:mapa|cen[aá]rio|local|regi[aã]o)\s*[:=-]\s*[^\n]+\n?/i, '').trim() ||
      firstSentenceName;
    const isHex = /\b(hex|hexagonal|regi[aã]o|continente|viagem|explora[cç][aã]o|mundo)\b/i.test(
      `${firstSentenceName} ${descricao}`
    );
    const gridType: GridType = isHex ? 'hex' : 'square';

    const cleanName = firstSentenceName.replace(/^[-*#\s]+/, '').trim();
    if (maps.some((m) => m.nome.toLowerCase() === cleanName.toLowerCase())) return;

    maps.push({
      tempId: `ext-map-${Date.now()}-${maps.length}`,
      include: true,
      nome: cleanName,
      gridType,
      descricao,
      geminiPrompt: buildMapGeminiPrompt({
        nome: cleanName,
        descricao,
        gridType,
      }),
      imagemUrl: '',
    });
  };

  const pushMonsterBlock = (titleHint: string, blockText: string) => {
    const cleanText = blockText.trim();
    const matchedPreset =
      MONSTER_PRESETS.find((mp) => mp.keywords.test(`${titleHint} ${cleanText}`)) ?? MONSTER_PRESETS[0];

    const nome =
      (extractLabeledValue(cleanText, ['monstro', 'criatura', 'inimigo', 'nome']) ||
        titleHint ||
        matchedPreset.nome)
        .replace(/^[-*#\s]+/, '')
        .trim();

    if (monsters.some((m) => m.nome.toLowerCase() === nome.toLowerCase())) return;

    const caMatch = cleanText.match(/\b(?:ca|ac|classe de armadura)\s*[:=]?\s*(\d{1,2})\b/i);
    const hpMatch = cleanText.match(/\b(?:pv|hp|pontos de vida|hit points)\s*[:=]?\s*(\d{1,4})\b/i);
    const ndMatch = cleanText.match(/\b(?:nd|cr|challenge|desafio)\s*[:=]?\s*(\d+(?:\/\d+)?)\b/i);
    const dmgMatch = cleanText.match(/(\d+d\d+(?:\s*[+-]\s*\d+)?)/i);
    const atkMatch = cleanText.match(/\b(?:ataque|b[oô]nus|hit)\s*[:=]?\s*\+?(\d{1,2})\b/i);

    monsters.push({
      tempId: `ext-mon-${Date.now()}-${monsters.length}`,
      include: true,
      nome,
      nivel: ndMatch ? `ND ${ndMatch[1]}` : matchedPreset.nivel,
      tamanho: matchedPreset.tamanho,
      tipo: extractLabeledValue(cleanText, ['tipo', 'type']) ?? matchedPreset.tipo,
      alinhamento: extractLabeledValue(cleanText, ['alinhamento']) ?? matchedPreset.alinhamento,
      ca: caMatch ? parseInt(caMatch[1], 10) : matchedPreset.ca,
      hp: hpMatch ? parseInt(hpMatch[1], 10) : matchedPreset.hp,
      deslocamento: matchedPreset.deslocamento,
      percepcaoBonus: matchedPreset.percepcaoBonus,
      atributos: { ...matchedPreset.atributos },
      resistencias: { ...matchedPreset.resistencias },
      ataqueNome: matchedPreset.ataqueNome,
      bonusAtaque: atkMatch ? parseInt(atkMatch[1], 10) : matchedPreset.bonusAtaque,
      formulaDano: dmgMatch ? dmgMatch[1].replace(/\s+/g, '') : matchedPreset.formulaDano,
      tipoDano: matchedPreset.tipoDano,
      habilidadeNome: matchedPreset.habilidadeNome,
      habilidadeDesc: matchedPreset.habilidadeDesc,
      corToken: matchedPreset.corToken,
      imagemUrl: '',
      notas: cleanText.slice(0, 320),
    });
  };

  if (charLines.length > 0) {
    const charBlocks = splitEntryBlocks(charLines.join('\n'));
    for (const blk of charBlocks) {
      pushCharacterBlock(blk.title, `${blk.title ? `${blk.title}\n` : ''}${blk.body}`);
    }
  }

  if (mapLines.length > 0) {
    const mapBlocks = splitEntryBlocks(mapLines.join('\n'));
    for (const blk of mapBlocks) {
      pushMapBlock(blk.title, blk.body || blk.title);
    }
  }

  if (monsterLines.length > 0) {
    const monsterBlocks = splitEntryBlocks(monsterLines.join('\n'));
    for (const blk of monsterBlocks) {
      pushMonsterBlock(blk.title, `${blk.title ? `${blk.title}\n` : ''}${blk.body}`);
    }
  }

  // Scan the rest of the text for maps, areas, and D&D monsters
  const remainingText = [...summaryLines, ...storyLines].join('\n');
  const paragraphs = remainingText.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

  for (const para of paragraphs) {
    const hasExplicitMapCue = /^(?:[-*#]*\s*)?(?:mapa|cen[aá]rio|local|masmorra|[áa]rea\s+\d+|area\s+\d+)\s*[:=-]/im.test(para);

    if (hasExplicitMapCue) {
      pushMapBlock('', para);
    } else if (maps.length < 8 && LOCATION_KEYWORDS.test(para) && para.length >= 28) {
      const locMatch = para.match(
        /(?:na|no|em|pel[oa]|at[eé]|in\s+the)\s+((?:taverna|estalagem|floresta|bosque|ru[ií]nas|masmorra|castelo|fortaleza|caverna|gruta|templo|santu[aá]rio|cidade|vila|ponte|torre|cripta|porto|p[aâ]ntano|cidadela|sal[aã]o|acampamento|tavern|forest|cave|dungeon|temple|castle)[^.,;\n]{0,42})/i
      );
      const headingLine = para.match(/^#{1,3}\s+(.+)$/m);
      const mapTitle = headingLine?.[1] ?? locMatch?.[1] ?? '';
      if (mapTitle) {
        const cleanTitle = mapTitle.charAt(0).toUpperCase() + mapTitle.slice(1);
        pushMapBlock(cleanTitle, para.replace(/^#{1,3}\s+[^\n]+\n?/, ''));
      }
    }

    // Detect monster statblocks or D&D enemy mentions in paragraphs
    if (monsters.length < 16) {
      for (const mp of MONSTER_PRESETS) {
        if (mp.keywords.test(para) && !monsters.some((m) => m.nome.toLowerCase().includes(mp.key.toLowerCase()))) {
          pushMonsterBlock(mp.nome, para);
        }
      }
    }
  }

  const storySource =
    storyLines.length > 0 ? storyLines.join('\n') : summaryLines.join('\n') || cleaned;
  const stories = parseStoriesFromText(storySource);

  const summaryText = summaryLines.join('\n').trim().slice(0, 650);
  const guide = buildDndStepByStepGuide({
    campaignTitle,
    summaryText,
    rawText: cleaned,
    stories,
    maps,
    fonteArquivo,
  });

  return {
    campaignTitle,
    campaignSummary: summaryText,
    characters,
    maps,
    monsters,
    stories,
    guide,
  };
}
