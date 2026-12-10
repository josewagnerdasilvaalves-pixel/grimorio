export type GridType = 'square' | 'hex';

export type AttributeKey = 'forca' | 'destreza' | 'constituicao' | 'inteligencia' | 'sabedoria' | 'carisma';

export type ProficiencyRank = 'untrained' | 'trained' | 'expert' | 'master' | 'legendary';

export type DieSides = 4 | 6 | 8 | 10 | 12 | 20 | 100;

export interface AttributeSet {
  forca: number;
  destreza: number;
  constituicao: number;
  inteligencia: number;
  sabedoria: number;
  carisma: number;
}

export interface SavingThrows {
  fortitudeBonus: number;
  reflexosBonus: number;
  vontadeBonus: number;
}

export interface ActionAttack {
  id: string;
  nome: string;
  tipo: 'Corpo a Corpo' | 'Distância' | 'Magia' | 'Habilidade';
  bonusAtaque: number;
  formulaDano: string;
  tipoDano: string;
  acoes?: string; // e.g., "1 Ação", "2 Ações", "Reação"
  notas?: string;
}

export interface SkillEntry {
  id: string;
  nome: string;
  atributo: AttributeKey;
  proficiencia: ProficiencyRank;
  bonusExtra: number;
}

export interface SpellEntry {
  id: string;
  nome: string;
  circulo: number; // 0 = Truque
  tradicao: string;
  alcance: string;
  formulaRolagem?: string;
  descricao: string;
  preparada: boolean;
}

export interface InventoryItem {
  id: string;
  nome: string;
  quantidade: number;
  peso: number;
  valor: string;
  equipado: boolean;
  categoria: 'Arma' | 'Armadura' | 'Poção' | 'Equipamento' | 'Tesouro';
  notas?: string;
}

export interface CharacterSheet {
  id: string;
  nome: string;
  nivel: number;
  ancestralidade: string;
  classe: string;
  antecedente: string;
  alinhamento: string;
  divindade: string;
  retratoUrl: string;
  corToken: string;
  hpAtual: number;
  hpMax: number;
  hpTemp: number;
  ca: number;
  percepcaoExtra: number;
  percepcaoProficiencia: ProficiencyRank;
  deslocamento: string;
  atributos: AttributeSet;
  resistencias: SavingThrows;
  tracos: string[];
  acoes: ActionAttack[];
  pericias: SkillEntry[];
  espacosMagia: Record<number, { atuais: number; maximos: number }>;
  magias: SpellEntry[];
  inventario: InventoryItem[];
  moedas: { ouro: number; prata: number; cobre: number };
  notas: string;
}

export interface CreatureAbility {
  id: string;
  nome: string;
  descricao: string;
}

export interface CreatureSheet {
  id: string;
  nome: string;
  nivel: string; // e.g., "ND 6" or "Nível 6"
  tamanho: 'Miúdo' | 'Pequeno' | 'Médio' | 'Grande' | 'Enorme' | 'Imenso';
  tipo: string;
  alinhamento: string;
  imagemUrl: string;
  corToken: string;
  tracos: string[];
  sentidos: string;
  idiomas: string;
  ca: number;
  hpAtual: number;
  hpMax: number;
  deslocamento: string;
  percepcaoBonus: number;
  atributos: AttributeSet;
  resistencias: {
    fortitude: number;
    reflexos: number;
    vontade: number;
  };
  acoes: ActionAttack[];
  habilidades: CreatureAbility[];
  notas: string;
}

export interface MapToken {
  id: string;
  entityType: 'character' | 'creature';
  entityId: string;
  x: number; // pixel coordinates on map canvas (unscaled map space)
  y: number;
  sizeCells: number; // 1 = 1x1, 2 = 2x2, 3 = 3x3
  rotulo?: string;
  visivel: boolean;
}

export interface SceneMap {
  id: string;
  nome: string;
  descricao: string;
  imagemUrl: string;
  larguraPx: number;
  alturaPx: number;
  gridType: GridType;
  gridVisible: boolean;
  gridSizePx: number;
  gridColor: string;
  gridOpacity: number;
  snapToGrid: boolean;
  tokens: MapToken[];
}

export interface DieResultItem {
  sides: number;
  value: number;
  kept: boolean;
}

export interface DiceTermBreakdown {
  sides: number;
  count: number;
  keepMode?: 'kh' | 'kl';
  keepCount?: number;
  sign: 1 | -1;
  dice: DieResultItem[];
}

export interface RollLogEntry {
  id: string;
  timestamp: string;
  autor: string;
  autorCor: string;
  titulo: string;
  formula: string;
  formulaNormalizada: string;
  termos: DiceTermBreakdown[];
  modificadorFixo: number;
  total: number;
  isCritSuccess: boolean;
  isCritFail: boolean;
  tipo: 'roll' | 'chat';
  mensagem?: string;
}

export interface ActiveDieVisual {
  id: string;
  sides: DieSides;
  value: number;
  kept: boolean;
  color: string;
  offsetX: number;
  offsetY: number;
  rotation: number;
}

export interface StoryEntry {
  id: string;
  titulo: string;
  categoria: 'Prólogo' | 'Capítulo' | 'Caminho' | 'Lore' | 'Encontro' | 'NPC / Pista';
  conteudo: string;
  imagemUrl: string;
  sceneId?: string;
  criadoEm: string;
}

export interface CampaignStepPath {
  id: string;
  ordem: number;
  tipo: 'Prólogo' | 'Caminho' | 'Mapa / Área' | 'Encontro' | 'Capítulo' | 'Conclusão';
  titulo: string;
  resumo: string;
  readAloud?: string;
  mapaRelacionado?: string;
  objetivos: string[];
  proximosCaminhos: string[];
  criaturasCitadas: string[];
  concluido?: boolean;
}

export interface CampaignGuide {
  tituloAventura: string;
  prologo: string;
  niveisRecomendados?: string;
  etapas: CampaignStepPath[];
  caminhosPrincipais: string[];
  fonteArquivo?: string;
}

export interface CampaignState {
  schemaVersion: number;
  nomeCampanha: string;
  sistema: string;
  salvoEm: string;
  activeSceneId: string;
  activeCharacterId: string;
  activeCreatureId: string;
  scenes: SceneMap[];
  characters: CharacterSheet[];
  creatures: CreatureSheet[];
  rollLog: RollLogEntry[];
  stories?: StoryEntry[];
  guide?: CampaignGuide;
}
