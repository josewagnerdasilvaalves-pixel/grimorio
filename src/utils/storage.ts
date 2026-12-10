import { CampaignState, CharacterSheet } from '../types/vtt';
import { generateCharacterPortraitUrl, isLegacyFlatPortrait } from './portraitGenerator';

const LOCAL_STORAGE_KEY = 'grimorio_vtt_campaign_draft_v1';
const VIEW_MODE_KEY = 'grimorio_vtt_view_mode_v1';

export function saveViewMode(mode: 'vtt' | 'player'): void {
  try {
    localStorage.setItem(VIEW_MODE_KEY, mode);
  } catch {
    // ignore
  }
}

export function loadViewMode(): 'vtt' | 'player' {
  try {
    const val = localStorage.getItem(VIEW_MODE_KEY);
    return val === 'player' ? 'player' : 'vtt';
  } catch {
    return 'vtt';
  }
}

export function saveCampaignDraft(state: CampaignState): { ok: boolean; warning?: string } {
  try {
    const payload: CampaignState = {
      ...state,
      salvoEm: new Date().toISOString(),
    };
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch {
    return {
      ok: false,
      warning:
        'O rascunho automático excedeu o limite do navegador. Use "Baixar Campanha" para salvar suas imagens com segurança.',
    };
  }
}

export function loadCampaignDraft(): CampaignState | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const validated = validateCampaignJson(parsed);
    if (
      validated.nomeCampanha === 'A Cripta da Vigília Rubra' &&
      validated.scenes.some((s) => s.id === 'scene-ruinas') &&
      validated.characters.some((c) => c.id === 'char-valen')
    ) {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      return null;
    }
    return validated;
  } catch {
    return null;
  }
}

export function clearCampaignDraft(): void {
  try {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function slugifyName(input: string, fallback: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || fallback
  );
}

export function exportCampaignToFile(state: CampaignState): void {
  const payload: CampaignState = {
    ...state,
    salvoEm: new Date().toISOString(),
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const slug = slugifyName(state.nomeCampanha, 'campanha');
  const datePart = new Date().toISOString().slice(0, 10);

  const link = document.createElement('a');
  link.href = url;
  link.download = `${slug}-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportCharacterToFile(character: CharacterSheet): void {
  const payload = {
    schemaVersion: 1,
    tipo: 'grimorio-personagem',
    salvoEm: new Date().toISOString(),
    character,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const slug = slugifyName(character.nome, 'personagem');
  const datePart = new Date().toISOString().slice(0, 10);

  const link = document.createElement('a');
  link.href = url;
  link.download = `personagem-${slug}-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function validateCharacterJson(data: unknown): CharacterSheet {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('O arquivo não contém uma ficha de personagem válida.');
  }

  const root = data as Record<string, unknown>;
  const candidate =
    root.character && typeof root.character === 'object' && !Array.isArray(root.character)
      ? (root.character as Record<string, unknown>)
      : root;

  if (typeof candidate.nome !== 'string' || !candidate.nome.trim()) {
    throw new Error('Arquivo de personagem inválido: campo "nome" ausente.');
  }
  if (!candidate.atributos || typeof candidate.atributos !== 'object') {
    throw new Error('Arquivo de personagem inválido: atributos ausentes.');
  }

  const typed = candidate as unknown as CharacterSheet;
  const ancestralidade = typed.ancestralidade || 'Humano';
  const classe = typed.classe || 'Aventureiro';
  const corToken = typeof typed.corToken === 'string' ? typed.corToken : '#d97706';
  const rawRetrato = typeof typed.retratoUrl === 'string' ? typed.retratoUrl : '';
  const retratoUrl =
    !rawRetrato || isLegacyFlatPortrait(rawRetrato)
      ? generateCharacterPortraitUrl({ ancestralidade, classe, corToken })
      : rawRetrato;

  return {
    ...typed,
    id: typeof typed.id === 'string' && typed.id ? typed.id : `char-${Date.now()}`,
    nivel: typeof typed.nivel === 'number' ? typed.nivel : 1,
    ancestralidade,
    classe,
    antecedente: typed.antecedente || '',
    alinhamento: typed.alinhamento || 'Neutro',
    divindade: typed.divindade || '',
    retratoUrl,
    corToken,
    hpAtual: typeof typed.hpAtual === 'number' ? typed.hpAtual : 20,
    hpMax: typeof typed.hpMax === 'number' ? typed.hpMax : 20,
    hpTemp: typeof typed.hpTemp === 'number' ? typed.hpTemp : 0,
    ca: typeof typed.ca === 'number' ? typed.ca : 15,
    percepcaoExtra: typeof typed.percepcaoExtra === 'number' ? typed.percepcaoExtra : 0,
    percepcaoProficiencia: typed.percepcaoProficiencia || 'trained',
    deslocamento: typed.deslocamento || '7,5 m',
    resistencias: typed.resistencias || { fortitudeBonus: 0, reflexosBonus: 0, vontadeBonus: 0 },
    tracos: Array.isArray(typed.tracos) ? typed.tracos : [],
    acoes: Array.isArray(typed.acoes) ? typed.acoes : [],
    pericias: Array.isArray(typed.pericias) ? typed.pericias : [],
    espacosMagia: typed.espacosMagia || { 1: { atuais: 0, maximos: 0 } },
    magias: Array.isArray(typed.magias) ? typed.magias : [],
    inventario: Array.isArray(typed.inventario) ? typed.inventario : [],
    moedas: typed.moedas || { ouro: 0, prata: 0, cobre: 0 },
    notas: typeof typed.notas === 'string' ? typed.notas : '',
  };
}

export async function importCharacterFromFile(file: File): Promise<CharacterSheet> {
  if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
    throw new Error('Selecione um arquivo de personagem no formato .json.');
  }

  let text = '';
  try {
    text = await file.text();
  } catch {
    throw new Error('Não foi possível ler o arquivo selecionado.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('O arquivo .json do personagem está corrompido ou inválido.');
  }

  return validateCharacterJson(parsed);
}

export function validateCampaignJson(data: unknown): CampaignState {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('O arquivo não contém um objeto de campanha válido.');
  }

  const obj = data as Record<string, unknown>;

  if (typeof obj.nomeCampanha !== 'string' || !obj.nomeCampanha.trim()) {
    throw new Error('Arquivo inválido: campo "nomeCampanha" ausente ou vazio.');
  }
  if (!Array.isArray(obj.scenes) || obj.scenes.length === 0) {
    throw new Error('Arquivo inválido: é necessário ao menos um mapa em "scenes".');
  }
  if (!Array.isArray(obj.characters)) {
    throw new Error('Arquivo inválido: lista de personagens ("characters") ausente.');
  }
  if (!Array.isArray(obj.creatures)) {
    throw new Error('Arquivo inválido: lista de criaturas ("creatures") ausente.');
  }

  for (const scene of obj.scenes) {
    if (!scene || typeof scene !== 'object') {
      throw new Error('Arquivo inválido: cena malformada encontrada.');
    }
    const s = scene as Record<string, unknown>;
    if (typeof s.id !== 'string' || typeof s.nome !== 'string' || !Array.isArray(s.tokens)) {
      throw new Error('Arquivo inválido: uma das cenas não possui id, nome ou tokens.');
    }
  }

  for (const char of obj.characters) {
    if (!char || typeof char !== 'object') {
      throw new Error('Arquivo inválido: ficha de personagem malformada.');
    }
    const c = char as Record<string, unknown>;
    if (typeof c.id !== 'string' || typeof c.nome !== 'string' || !c.atributos) {
      throw new Error('Arquivo inválido: personagem sem identificador, nome ou atributos.');
    }
  }

  for (const creature of obj.creatures) {
    if (!creature || typeof creature !== 'object') {
      throw new Error('Arquivo inválido: ficha de criatura malformada.');
    }
    const cr = creature as Record<string, unknown>;
    if (typeof cr.id !== 'string' || typeof cr.nome !== 'string' || !cr.atributos) {
      throw new Error('Arquivo inválido: criatura sem identificador, nome ou atributos.');
    }
  }

  const typed = obj as unknown as CampaignState;
  const activeSceneExists = typed.scenes.some((s) => s.id === typed.activeSceneId);
  const activeCharExists = typed.characters.some((c) => c.id === typed.activeCharacterId);
  const activeCreatureExists = typed.creatures.some((c) => c.id === typed.activeCreatureId);

  return {
    schemaVersion: typeof typed.schemaVersion === 'number' ? typed.schemaVersion : 1,
    nomeCampanha: typed.nomeCampanha,
    sistema: typeof typed.sistema === 'string' ? typed.sistema : 'Pathfinder / D20',
    salvoEm: typeof typed.salvoEm === 'string' ? typed.salvoEm : new Date().toISOString(),
    activeSceneId: activeSceneExists ? typed.activeSceneId : typed.scenes[0].id,
    activeCharacterId: activeCharExists ? typed.activeCharacterId : typed.characters[0]?.id ?? '',
    activeCreatureId: activeCreatureExists ? typed.activeCreatureId : typed.creatures[0]?.id ?? '',
    scenes: typed.scenes,
    characters: typed.characters.map((ch) =>
      !ch.retratoUrl || isLegacyFlatPortrait(ch.retratoUrl)
        ? {
            ...ch,
            retratoUrl: generateCharacterPortraitUrl({
              ancestralidade: ch.ancestralidade,
              classe: ch.classe,
              corToken: ch.corToken,
            }),
          }
        : ch
    ),
    creatures: typed.creatures,
    rollLog: Array.isArray(typed.rollLog) ? typed.rollLog : [],
    stories: Array.isArray(typed.stories) ? typed.stories : [],
    guide: typed.guide && typeof typed.guide === 'object' ? typed.guide : undefined,
  };
}

export async function importCampaignFromFile(file: File): Promise<CampaignState> {
  if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
    throw new Error('Selecione um arquivo de campanha no formato .json.');
  }

  let text = '';
  try {
    text = await file.text();
  } catch {
    throw new Error('Não foi possível ler o arquivo selecionado.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('O arquivo .json está corrompido ou possui sintaxe JSON inválida.');
  }

  return validateCampaignJson(parsed);
}
