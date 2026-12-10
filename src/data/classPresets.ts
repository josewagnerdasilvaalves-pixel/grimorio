import {
  ActionAttack,
  AttributeKey,
  AttributeSet,
  CharacterSheet,
  InventoryItem,
  SkillEntry,
  SpellEntry,
} from '../types/vtt';
import { calcModifier } from '../utils/dice';
import { generateCharacterPortraitUrl } from '../utils/portraitGenerator';

export interface SubraceOption {
  nome: string;
  tracos?: string[];
  deslocamento?: string;
}

export interface RaceOption {
  nome: string;
  categoria: 'Principais' | 'Expandidas' | 'Cenário';
  deslocamento: string;
  tracos: string[];
  subracas: SubraceOption[];
}

export const RACE_OPTIONS: RaceOption[] = [
  // --- Principais ---
  {
    nome: 'Anão',
    categoria: 'Principais',
    deslocamento: '7,5 m (25 pés)',
    tracos: ['Visão no Escuro', 'Resiliência Anã'],
    subracas: [
      { nome: 'Anão da Colina', tracos: ['Tenacidade Anã (+1 PV/nível)'] },
      { nome: 'Anão da Montanha', tracos: ['Treinamento com Armaduras Anãs'] },
      { nome: 'Duergar (Anão Cinzento)', tracos: ['Visão no Escuro Superior', 'Magia Duergar'] },
    ],
  },
  {
    nome: 'Elfo',
    categoria: 'Principais',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Ancestralidade Feérica', 'Transe'],
    subracas: [
      { nome: 'Alto Elfo', tracos: ['Truque Arcano', 'Idioma Adicional'] },
      { nome: 'Elfo da Floresta', tracos: ['Máscara da Natureza', 'Pés Ligeiros'], deslocamento: '10,5 m (35 pés)' },
      { nome: 'Elfo Negro (Drow)', tracos: ['Visão no Escuro Superior', 'Magia Drow'] },
      { nome: 'Eladrin', tracos: ['Passo Feérico', 'Estações Mutáveis'] },
      { nome: 'Elfo Astral', tracos: ['Fogo Estelar', 'Passo Astral'] },
    ],
  },
  {
    nome: 'Halfling (Pequenino)',
    categoria: 'Principais',
    deslocamento: '7,5 m (25 pés)',
    tracos: ['Sortudo', 'Bravura', 'Agilidade Halfling'],
    subracas: [
      { nome: 'Pés Leves', tracos: ['Furtividade Natural'] },
      { nome: 'Robusto', tracos: ['Resiliência Robusta'] },
      { nome: 'Fantasma das Colinas (Ghostwise)', tracos: ['Fala Silenciosa (Telepatia)'] },
    ],
  },
  {
    nome: 'Humano',
    categoria: 'Principais',
    deslocamento: '9 m (30 pés)',
    tracos: ['Versatilidade Humana'],
    subracas: [
      { nome: 'Humano Padrão', tracos: ['Versátil (+1 em todos os atributos)'] },
      { nome: 'Humano Variante', tracos: ['Talento Inicial', 'Perícia Adicional'] },
    ],
  },
  {
    nome: 'Draconato',
    categoria: 'Principais',
    deslocamento: '9 m (30 pés)',
    tracos: ['Arma de Sopro', 'Resistência Elemental'],
    subracas: [
      { nome: 'Ancestralidade Cromática', tracos: ['Sopro Cromático', 'Proteção Elemental'] },
      { nome: 'Ancestralidade Metálica', tracos: ['Sopro Metálico', 'Sopro Enervante'] },
      { nome: 'Ancestralidade Gema', tracos: ['Sopro Psíquico/Energia', 'Telepatia', 'Voo Espectral'] },
    ],
  },
  {
    nome: 'Gnomo',
    categoria: 'Principais',
    deslocamento: '7,5 m (25 pés)',
    tracos: ['Visão no Escuro', 'Esperteza Gnômica'],
    subracas: [
      { nome: 'Gnomo da Floresta', tracos: ['Ilusionista Natural', 'Falar com Bestas Pequenas'] },
      { nome: 'Gnomo das Rochas', tracos: ['Conhecimento de Artífice', 'Engenhoqueiro'] },
      { nome: 'Gnomo das Profundezas (Svirfneblin)', tracos: ['Visão no Escuro Superior', 'Camuflagem em Pedra'] },
    ],
  },
  {
    nome: 'Meio-Elfo',
    categoria: 'Principais',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Ancestralidade Feérica'],
    subracas: [
      { nome: 'Versatilidade em Perícias', tracos: ['Duas Perícias Adicionais'] },
      { nome: 'Descendência de Alto Elfo', tracos: ['Truque Arcano'] },
      { nome: 'Descendência de Elfo da Floresta', tracos: ['Pés Ligeiros ou Máscara da Natureza'] },
      { nome: 'Descendência Drow', tracos: ['Magia Drow'] },
    ],
  },
  {
    nome: 'Meio-Orc',
    categoria: 'Principais',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Resistência Implacável', 'Ataques Selvagens', 'Ameaçador'],
    subracas: [],
  },
  {
    nome: 'Tiefling',
    categoria: 'Principais',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Resistência Infernal'],
    subracas: [
      { nome: 'Linhagem Infernal (Asmodeus)', tracos: ['Legado Infernal (Taumaturgia / Repreensão)'] },
      { nome: 'Linhagem de Baalzebul', tracos: ['Legado de Maladomini'] },
      { nome: 'Linhagem de Dispater', tracos: ['Legado de Dis'] },
      { nome: 'Linhagem de Fierna', tracos: ['Legado de Phlegethos'] },
      { nome: 'Linhagem de Glasya', tracos: ['Legado de Malbolge'] },
      { nome: 'Linhagem de Levistus', tracos: ['Legado de Stygia'] },
      { nome: 'Linhagem de Mammon', tracos: ['Legado de Minauros'] },
      { nome: 'Linhagem de Mephistopheles', tracos: ['Legado de Cania'] },
      { nome: 'Linhagem de Zariel', tracos: ['Legado de Avernus'] },
    ],
  },

  // --- Expandidas & Multiverso ---
  {
    nome: 'Genasi',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Herança Elemental'],
    subracas: [
      { nome: 'Genasi do Ar', tracos: ['Fôlego Infinito', 'Resistência a Relâmpago', 'Levitação'], deslocamento: '10,5 m (35 pés)' },
      { nome: 'Genasi da Água', tracos: ['Anfíbio', 'Resistência a Ácido', 'Natação 9 m'] },
      { nome: 'Genasi da Terra', tracos: ['Caminhar na Terra', 'Pele de Pedra'] },
      { nome: 'Genasi do Fogo', tracos: ['Visão no Escuro', 'Resistência a Fogo', 'Chama Produzida'] },
    ],
  },
  {
    nome: 'Golias',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Constituição Poderosa', 'Resistência à Montanha'],
    subracas: [
      { nome: 'Linhagem da Pedra', tracos: ['Resistência da Pedra'] },
      { nome: 'Linhagem da Nuvem', tracos: ['Salto da Nuvem'] },
      { nome: 'Linhagem do Fogo', tracos: ['Queimadura do Fogo'] },
      { nome: 'Linhagem do Gelo', tracos: ['Frio do Gelo'] },
      { nome: 'Linhagem da Tempestade', tracos: ['Trovoada da Tempestade'] },
      { nome: 'Linhagem da Colina', tracos: ['Tombamento da Colina'] },
    ],
  },
  {
    nome: 'Aasimar',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Resistência Celestial', 'Mãos Curativas', 'Portador da Luz'],
    subracas: [
      { nome: 'Protetor (Alma Radiante)', tracos: ['Asas Luminosas (Revelação Celestial)'] },
      { nome: 'Flagelo (Consumo Radiante)', tracos: ['Aura Ardente (Revelação Celestial)'] },
      { nome: 'Redentor / Caído (Mortalha Necrótica)', tracos: ['Mortalha Sombria (Revelação Celestial)'] },
    ],
  },
  {
    nome: 'Shifter (Transmorfo)',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Instintos Bestiais', 'Transformação'],
    subracas: [
      { nome: 'Presa Longa (Longtooth)', tracos: ['Mordida Feroz'] },
      { nome: 'Caça Selvagem (Wildhunt)', tracos: ['Faro Aguçado', 'Marca da Presa'] },
      { nome: 'Passo Rápido (Swiftstride)', tracos: ['Salto Ágil'], deslocamento: '10,5 m (35 pés)' },
      { nome: 'Garras Longas (Beasthide)', tracos: ['Couro Resistente'] },
    ],
  },
  {
    nome: 'Aarakocra',
    categoria: 'Expandidas',
    deslocamento: '9 m + Voo 9 m',
    tracos: ['Voo', 'Garras', 'Chamado dos Ventos'],
    subracas: [],
  },
  {
    nome: 'Bugbear',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Braços Longos', 'Ataque Surpresa', 'Constituição Poderosa'],
    subracas: [],
  },
  {
    nome: 'Centauro',
    categoria: 'Expandidas',
    deslocamento: '12 m (40 pés)',
    tracos: ['Feérico', 'Investida', 'Cascos', 'Constituição Equina'],
    subracas: [],
  },
  {
    nome: 'Metamorfo (Changeling)',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Feérico', 'Metamorfose', 'Instintos de Metamorfo'],
    subracas: [],
  },
  {
    nome: 'Fada (Fairy)',
    categoria: 'Expandidas',
    deslocamento: '9 m + Voo 9 m',
    tracos: ['Feérico', 'Magia Feérica', 'Voo'],
    subracas: [],
  },
  {
    nome: 'Firbolg',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Magia de Firbolg', 'Passo Oculto', 'Constituição Poderosa', 'Fala das Bestas e Folhas'],
    subracas: [],
  },
  {
    nome: 'Goblin',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Fúria dos Pequenos', 'Escapada Ágil'],
    subracas: [],
  },
  {
    nome: 'Hobgoblin',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Presente Feérico', 'Fortuna dos Muitos'],
    subracas: [],
  },
  {
    nome: 'Kenku',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Mimetismo', 'Lembrança de Kenku', 'Treinamento Especializado'],
    subracas: [],
  },
  {
    nome: 'Kobold',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Grito Dracônico', 'Legado Kobold'],
    subracas: [],
  },
  {
    nome: 'Lagartoide (Lizardfolk)',
    categoria: 'Expandidas',
    deslocamento: '9 m + Natação 9 m',
    tracos: ['Mordida', 'Prender Fôlego', 'Armadura Natural', 'Mandíbulas Famintas'],
    subracas: [],
  },
  {
    nome: 'Minotauro',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Chifres', 'Investida de Chifres', 'Arremetida com Martelo', 'Presença Imponente'],
    subracas: [],
  },
  {
    nome: 'Orc',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Ímpeto de Adrenalina', 'Constituição Poderosa', 'Resistência Implacável'],
    subracas: [],
  },
  {
    nome: 'Tabaxi',
    categoria: 'Expandidas',
    deslocamento: '9 m + Escalada 9 m',
    tracos: ['Visão no Escuro', 'Agilidade Felina', 'Garras de Gato', 'Talento de Gato'],
    subracas: [],
  },
  {
    nome: 'Tortle',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Armadura Natural (Casco CA 17)', 'Prender Fôlego', 'Refúgio no Casco', 'Garras'],
    subracas: [],
  },
  {
    nome: 'Tritão',
    categoria: 'Expandidas',
    deslocamento: '9 m + Natação 9 m',
    tracos: ['Anfíbio', 'Controlar Ar e Água', 'Emissário do Mar', 'Guardião das Profundezas'],
    subracas: [],
  },
  {
    nome: 'Yuan-ti',
    categoria: 'Expandidas',
    deslocamento: '9 m (30 pés)',
    tracos: ['Visão no Escuro', 'Resistência à Magia', 'Resiliência Venenosa', 'Feitiço Ofídico'],
    subracas: [],
  },

  // --- Outras Espécies de Cenário ---
  {
    nome: 'Autognomo',
    categoria: 'Cenário',
    deslocamento: '9 m (30 pés)',
    tracos: ['Construto', 'Carapaça Blindada', 'Maquinário Reparador', 'Sucesso embutido'],
    subracas: [],
  },
  {
    nome: 'Giff',
    categoria: 'Cenário',
    deslocamento: '9 m + Natação 9 m',
    tracos: ['Especialista em Armas de Fogo', 'Constituição de Hipopótamo', 'Carga Astral'],
    subracas: [],
  },
  {
    nome: 'Hadozee',
    categoria: 'Cenário',
    deslocamento: '9 m + Escalada 9 m',
    tracos: ['Planar', 'Pés Ágeis', 'Esquiva Hadozee'],
    subracas: [],
  },
  {
    nome: 'Plasmoide',
    categoria: 'Cenário',
    deslocamento: '9 m (30 pés)',
    tracos: ['Gosma', 'Amorfo', 'Visão no Escuro', 'Mudar Forma', 'Resiliência Ácida/Venenosa'],
    subracas: [],
  },
  {
    nome: 'Thri-kreen',
    categoria: 'Cenário',
    deslocamento: '9 m (30 pés)',
    tracos: ['Monstruosidade', 'Carapaça Camaleônica', 'Braços Secundários', 'Telepatia Thri-kreen'],
    subracas: [],
  },
  {
    nome: 'Owlin',
    categoria: 'Cenário',
    deslocamento: '9 m + Voo 9 m',
    tracos: ['Visão no Escuro Superior', 'Voo Silencioso', 'Penas Furtivas'],
    subracas: [],
  },
  {
    nome: 'Satyr (Sátiro)',
    categoria: 'Cenário',
    deslocamento: '10,5 m (35 pés)',
    tracos: ['Feérico', 'Resistência à Magia', 'Salto Alegre', 'Arremetida'],
    subracas: [],
  },
  {
    nome: 'Leonin',
    categoria: 'Cenário',
    deslocamento: '10,5 m (35 pés)',
    tracos: ['Visão no Escuro', 'Rugido Ameaçador', 'Garras', 'Instintos de Caçador'],
    subracas: [],
  },
];

export const ANCESTRIES = RACE_OPTIONS.flatMap((race) =>
  race.subracas.length > 0
    ? [race.nome, ...race.subracas.map((sub) => `${race.nome} (${sub.nome})`)]
    : [race.nome]
);

export interface ClassPreset {
  nome: string;
  hpPorNivel: number;
  caBase: number;
  deslocamento: string;
  atributosBase: AttributeSet;
  percepcaoProf: CharacterSheet['percepcaoProficiencia'];
  fortProf: number;
  refProf: number;
  vonProf: number;
  subclasses: string[];
  acoes: Omit<ActionAttack, 'id'>[];
  pericias: Omit<SkillEntry, 'id'>[];
  magias: Omit<SpellEntry, 'id'>[];
  espacosMagia: Record<number, { atuais: number; maximos: number }>;
  inventario: Omit<InventoryItem, 'id'>[];
  tracos: string[];
}

export const CLASS_PRESETS: Record<string, ClassPreset> = {
  Artífice: {
    nome: 'Artífice',
    hpPorNivel: 8,
    caBase: 16,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 10, destreza: 14, constituicao: 14, inteligencia: 18, sabedoria: 12, carisma: 10 },
    percepcaoProf: 'trained',
    fortProf: 4,
    refProf: 2,
    vonProf: 4,
    subclasses: [
      'Alquimista',
      'Artilheiro',
      'Ferreiro de Batalha (Battle Smith)',
      'Couraceiro (Armorer)',
    ],
    tracos: ['Funilaria Mágica', 'Infusões Arcanas', 'Conjuração de Artífice'],
    acoes: [
      {
        nome: 'Besta de Repetição Infundida',
        tipo: 'Distância',
        bonusAtaque: 7,
        formulaDano: '1d8+4',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
      },
      {
        nome: 'Raio de Fogo Alquímico',
        tipo: 'Magia',
        bonusAtaque: 8,
        formulaDano: '1d10+4',
        tipoDano: 'Fogo',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Arcanismo', atributo: 'inteligencia', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Investigação', atributo: 'inteligencia', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Prestidigitação / Ferramentas', atributo: 'destreza', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [
      {
        nome: 'Curar Ferimentos (Elixir)',
        circulo: 1,
        tradicao: 'Arcana / Artífice',
        alcance: 'Toque',
        formulaRolagem: '1d8+4',
        descricao: 'Restaura pontos de vida com preparação alquímica ou infusão.',
        preparada: true,
      },
    ],
    espacosMagia: { 1: { atuais: 2, maximos: 2 }, 2: { atuais: 0, maximos: 0 } },
    inventario: [
      { nome: 'Armadura de Couro Batido Infundida', quantidade: 1, peso: 1, valor: '15 po', equipado: true, categoria: 'Armadura' },
      { nome: 'Ferramentas de Artífice', quantidade: 1, peso: 1, valor: '10 po', equipado: true, categoria: 'Equipamento' },
    ],
  },
  Bárbaro: {
    nome: 'Bárbaro',
    hpPorNivel: 12,
    caBase: 16,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 18, destreza: 14, constituicao: 16, inteligencia: 8, sabedoria: 12, carisma: 10 },
    percepcaoProf: 'trained',
    fortProf: 5,
    refProf: 2,
    vonProf: 2,
    subclasses: [
      'Caminho do Berserker',
      'Caminho do Guerreiro Totêmico',
      'Caminho do Battlerager',
      'Caminho do Guardião Ancestral',
      'Caminho do Arauto da Tempestade',
      'Caminho do Fanático (Zealot)',
      'Caminho da Fera',
      'Caminho da Magia Selvagem',
      'Caminho do Gigante',
    ],
    tracos: ['Fúria', 'Defesa Sem Armadura', 'Ataque Descuidado'],
    acoes: [
      {
        nome: 'Machado Grande',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 8,
        formulaDano: '1d12+4',
        tipoDano: 'Cortante',
        acoes: '1 Ação',
        notas: 'Em Fúria adiciona +2 ao dano corpo a corpo.',
      },
      {
        nome: 'Azagaia Arremessada',
        tipo: 'Distância',
        bonusAtaque: 7,
        formulaDano: '1d6+4',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Atletismo', atributo: 'forca', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Intimidação', atributo: 'carisma', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Sobrevivência', atributo: 'sabedoria', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [],
    espacosMagia: { 1: { atuais: 0, maximos: 0 }, 2: { atuais: 0, maximos: 0 } },
    inventario: [
      { nome: 'Machado Grande de Guerra', quantidade: 1, peso: 2, valor: '12 po', equipado: true, categoria: 'Arma' },
      { nome: 'Aljava com 4 Azagaias', quantidade: 1, peso: 1, valor: '2 po', equipado: true, categoria: 'Arma' },
    ],
  },
  Bardo: {
    nome: 'Bardo',
    hpPorNivel: 8,
    caBase: 15,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 10, destreza: 16, constituicao: 12, inteligencia: 12, sabedoria: 10, carisma: 18 },
    percepcaoProf: 'expert',
    fortProf: 2,
    refProf: 4,
    vonProf: 4,
    subclasses: [
      'Colégio do Conhecimento (Lore)',
      'Colégio do Valor',
      'Colégio do Encanto (Glamour)',
      'Colégio das Espadas',
      'Colégio dos Sussurros',
      'Colégio da Eloquência',
      'Colégio da Criação',
      'Colégio dos Espíritos',
    ],
    tracos: ['Inspiração Bárdica', 'Versatilidade', 'Conjuração'],
    acoes: [
      {
        nome: 'Rapieira Elegante',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 7,
        formulaDano: '1d8+3',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
      },
      {
        nome: 'Zombaria Viciosa',
        tipo: 'Magia',
        bonusAtaque: 8,
        formulaDano: '1d4+4',
        tipoDano: 'Psíquico',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Atuação', atributo: 'carisma', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Persuasão', atributo: 'carisma', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Enganação', atributo: 'carisma', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Acrobacia', atributo: 'destreza', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [
      {
        nome: 'Palavra Curativa',
        circulo: 1,
        tradicao: 'Arcana / Bárdica',
        alcance: '18 m',
        formulaRolagem: '1d4+4',
        descricao: 'Cura rápida em ação bônus através de melodia inspiradora.',
        preparada: true,
      },
    ],
    espacosMagia: { 1: { atuais: 3, maximos: 3 }, 2: { atuais: 1, maximos: 1 } },
    inventario: [
      { nome: 'Alaúde Ornamentado', quantidade: 1, peso: 1, valor: '15 po', equipado: true, categoria: 'Equipamento' },
      { nome: 'Armadura de Couro', quantidade: 1, peso: 1, valor: '10 po', equipado: true, categoria: 'Armadura' },
    ],
  },
  Bruxo: {
    nome: 'Bruxo',
    hpPorNivel: 8,
    caBase: 15,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 10, destreza: 14, constituicao: 14, inteligencia: 12, sabedoria: 10, carisma: 18 },
    percepcaoProf: 'trained',
    fortProf: 2,
    refProf: 2,
    vonProf: 4,
    subclasses: [
      'O Arquifada (Archfey)',
      'O Corruptor / Infernal (Fiend)',
      'O Grande Antigo (Great Old One)',
      'O Imortal / Morto-Vivo (Undying / Undead)',
      'O Celestial',
      'O Hexblade',
      'O Abissal (Fathomless)',
      'O Gênio',
    ],
    tracos: ['Patrono Transcendental', 'Magia de Pacto', 'Invocações Místicas'],
    acoes: [
      {
        nome: 'Rajada Mística (Eldritch Blast)',
        tipo: 'Magia',
        bonusAtaque: 8,
        formulaDano: '1d10+4',
        tipoDano: 'Energia',
        acoes: '1 Ação',
      },
      {
        nome: 'Adaga do Pacto',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 6,
        formulaDano: '1d4+2',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Arcanismo', atributo: 'inteligencia', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Enganação', atributo: 'carisma', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Intimidação', atributo: 'carisma', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [
      {
        nome: 'Bruxaria (Hex)',
        circulo: 1,
        tradicao: 'Pacto / Oculta',
        alcance: '27 m',
        formulaRolagem: '1d6',
        descricao: 'Amaldiçoa o alvo causando dano necrótico extra nos ataques.',
        preparada: true,
      },
    ],
    espacosMagia: { 1: { atuais: 2, maximos: 2 }, 2: { atuais: 0, maximos: 0 } },
    inventario: [
      { nome: 'Foco Arcano do Patrono', quantidade: 1, peso: 0.5, valor: '10 po', equipado: true, categoria: 'Equipamento' },
      { nome: 'Corselete de Couro', quantidade: 1, peso: 1, valor: '10 po', equipado: true, categoria: 'Armadura' },
    ],
  },
  Clérigo: {
    nome: 'Clérigo',
    hpPorNivel: 8,
    caBase: 17,
    deslocamento: '7,5 m (25 pés)',
    atributosBase: { forca: 14, destreza: 10, constituicao: 14, inteligencia: 10, sabedoria: 18, carisma: 14 },
    percepcaoProf: 'trained',
    fortProf: 4,
    refProf: 2,
    vonProf: 4,
    subclasses: [
      'Domínio do Conhecimento',
      'Domínio da Vida',
      'Domínio da Luz',
      'Domínio da Natureza',
      'Domínio da Tempestade',
      'Domínio da Trapaça',
      'Domínio da Guerra',
      'Domínio da Morte',
      'Domínio Arcano',
      'Domínio da Forja',
      'Domínio da Sepultura (Grave)',
      'Domínio da Ordem',
      'Domínio da Paz',
      'Domínio do Crepúsculo',
    ],
    tracos: ['Conjurador Divino', 'Canalizar Divindade'],
    acoes: [
      {
        nome: 'Maça Consagrada',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 6,
        formulaDano: '1d6+2',
        tipoDano: 'Concussão',
        acoes: '1 Ação',
      },
      {
        nome: 'Chama Sagrada / Raio Guiador',
        tipo: 'Magia',
        bonusAtaque: 8,
        formulaDano: '2d6+4',
        tipoDano: 'Radiante',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Religião', atributo: 'sabedoria', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Medicina', atributo: 'sabedoria', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Persuasão', atributo: 'carisma', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [
      {
        nome: 'Curar Ferimentos',
        circulo: 1,
        tradicao: 'Divina',
        alcance: 'Toque',
        formulaRolagem: '1d8+4',
        descricao: 'Restaura pontos de vida de um aliado por poder divino.',
        preparada: true,
      },
    ],
    espacosMagia: { 1: { atuais: 3, maximos: 3 }, 2: { atuais: 1, maximos: 1 } },
    inventario: [
      { nome: 'Símbolo Sagrado de Prata', quantidade: 1, peso: 0.2, valor: '5 po', equipado: true, categoria: 'Equipamento' },
      { nome: 'Brunea / Cota de Escamas', quantidade: 1, peso: 2, valor: '12 po', equipado: true, categoria: 'Armadura' },
    ],
  },
  Druida: {
    nome: 'Druida',
    hpPorNivel: 8,
    caBase: 16,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 10, destreza: 14, constituicao: 14, inteligencia: 12, sabedoria: 18, carisma: 10 },
    percepcaoProf: 'expert',
    fortProf: 2,
    refProf: 2,
    vonProf: 4,
    subclasses: [
      'Círculo da Terra',
      'Círculo da Lua',
      'Círculo dos Sonhos',
      'Círculo do Pastor',
      'Círculo dos Esporos',
      'Círculo das Estrelas',
      'Círculo do Fogo Silvestre (Wildfire)',
    ],
    tracos: ['Druídico', 'Forma Selvagem', 'Conjuração Primordial'],
    acoes: [
      {
        nome: 'Cimitarra / Cajado com Bordão Místico',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 7,
        formulaDano: '1d8+4',
        tipoDano: 'Concussão',
        acoes: '1 Ação',
      },
      {
        nome: 'Chama Produzida',
        tipo: 'Magia',
        bonusAtaque: 8,
        formulaDano: '1d8+4',
        tipoDano: 'Fogo',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Natureza', atributo: 'inteligencia', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Sobrevivência', atributo: 'sabedoria', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Lidar com Animais', atributo: 'sabedoria', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [
      {
        nome: 'Palavra Curativa',
        circulo: 1,
        tradicao: 'Primordial',
        alcance: '18 m',
        formulaRolagem: '1d4+4',
        descricao: 'Energia natural restaura um aliado ferido à distância.',
        preparada: true,
      },
    ],
    espacosMagia: { 1: { atuais: 3, maximos: 3 }, 2: { atuais: 1, maximos: 1 } },
    inventario: [
      { nome: 'Cajado Druídico', quantidade: 1, peso: 1, valor: '5 po', equipado: true, categoria: 'Arma' },
      { nome: 'Armadura de Couro Natural', quantidade: 1, peso: 1, valor: '10 po', equipado: true, categoria: 'Armadura' },
    ],
  },
  Feiticeiro: {
    nome: 'Feiticeiro',
    hpPorNivel: 6,
    caBase: 14,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 8, destreza: 14, constituicao: 14, inteligencia: 10, sabedoria: 12, carisma: 18 },
    percepcaoProf: 'trained',
    fortProf: 4,
    refProf: 2,
    vonProf: 2,
    subclasses: [
      'Linhagem Dracônica',
      'Magia Selvagem',
      'Feitiçaria da Tempestade',
      'Alma Divina',
      'Magia das Sombras',
      'Mente Aberrante',
      'Alma Mecânica (Clockwork)',
      'Feitiçaria Lunar',
    ],
    tracos: ['Fonte de Magia', 'Metamagia', 'Origem Feiticeira'],
    acoes: [
      {
        nome: 'Raio de Fogo',
        tipo: 'Magia',
        bonusAtaque: 8,
        formulaDano: '1d10+4',
        tipoDano: 'Fogo',
        acoes: '1 Ação',
      },
      {
        nome: 'Orbe Cromático',
        tipo: 'Magia',
        bonusAtaque: 8,
        formulaDano: '3d8',
        tipoDano: 'Elemental',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Arcanismo', atributo: 'inteligencia', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Persuasão', atributo: 'carisma', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Intimidação', atributo: 'carisma', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [
      {
        nome: 'Mãos Flamejantes',
        circulo: 1,
        tradicao: 'Arcana / Inata',
        alcance: 'Cone 4,5 m',
        formulaRolagem: '3d6',
        descricao: 'Leque de chamas irrompe das mãos do feiticeiro.',
        preparada: true,
      },
    ],
    espacosMagia: { 1: { atuais: 3, maximos: 3 }, 2: { atuais: 1, maximos: 1 } },
    inventario: [
      { nome: 'Foco Cristalino Inato', quantidade: 1, peso: 0.5, valor: '10 po', equipado: true, categoria: 'Equipamento' },
      { nome: 'Adaga Cerimonial', quantidade: 1, peso: 0.5, valor: '2 po', equipado: true, categoria: 'Arma' },
    ],
  },
  Guerreiro: {
    nome: 'Guerreiro',
    hpPorNivel: 10,
    caBase: 18,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 18, destreza: 14, constituicao: 14, inteligencia: 10, sabedoria: 12, carisma: 10 },
    percepcaoProf: 'expert',
    fortProf: 4,
    refProf: 4,
    vonProf: 2,
    subclasses: [
      'Campeão',
      'Mestre de Batalha (Battle Master)',
      'Cavaleiro Arcano (Eldritch Knight)',
      'Cavaleiro do Dragão Púrpura',
      'Arqueiro Arcano',
      'Cavaleiro (Cavalier)',
      'Samurai',
      'Cavaleiro do Eco (Echo Knight)',
      'Guerreiro Psiônico',
      'Cavaleiro das Runas',
    ],
    tracos: ['Estilo de Luta', 'Retomar Fôlego', 'Surto de Ação'],
    acoes: [
      {
        nome: 'Espada Longa / Montante',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 9,
        formulaDano: '1d10+4',
        tipoDano: 'Cortante',
        acoes: '1 Ação',
        notas: 'Versátil em duas mãos.',
      },
      {
        nome: 'Arco Longo Composto',
        tipo: 'Distância',
        bonusAtaque: 7,
        formulaDano: '1d8+2',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Atletismo', atributo: 'forca', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Intimidação', atributo: 'carisma', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Sobrevivência', atributo: 'sabedoria', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Acrobacia', atributo: 'destreza', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [],
    espacosMagia: { 1: { atuais: 0, maximos: 0 }, 2: { atuais: 0, maximos: 0 } },
    inventario: [
      { nome: 'Cota de Malha Reforçada', quantidade: 1, peso: 2, valor: '15 po', equipado: true, categoria: 'Armadura' },
      { nome: 'Espada Longa', quantidade: 1, peso: 1, valor: '4 po', equipado: true, categoria: 'Arma' },
    ],
  },
  Ladino: {
    nome: 'Ladino',
    hpPorNivel: 8,
    caBase: 17,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 10, destreza: 18, constituicao: 12, inteligencia: 14, sabedoria: 12, carisma: 14 },
    percepcaoProf: 'expert',
    fortProf: 2,
    refProf: 4,
    vonProf: 4,
    subclasses: [
      'Ladrão',
      'Assassino',
      'Trapaceiro Arcano (Arcane Trickster)',
      'Mentor (Mastermind)',
      'Espadachim (Swashbuckler)',
      'Inquisidor',
      'Batedor (Scout)',
      'Fantasma (Phantom)',
      'Lâmina Psíquica (Soulknife)',
    ],
    tracos: ['Ataque Furtivo', 'Ação Ardilosa', 'Especialização'],
    acoes: [
      {
        nome: 'Florete de Aço',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 9,
        formulaDano: '1d8+4',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
        notas: 'Adiciona +1d6 de Ataque Furtivo com vantagem ou aliado adjacente.',
      },
      {
        nome: 'Adaga Arremessada',
        tipo: 'Distância',
        bonusAtaque: 8,
        formulaDano: '1d4+4',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Furtividade', atributo: 'destreza', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Prestidigitação / Ladinagem', atributo: 'destreza', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Acrobacia', atributo: 'destreza', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Enganação', atributo: 'carisma', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [],
    espacosMagia: { 1: { atuais: 0, maximos: 0 }, 2: { atuais: 0, maximos: 0 } },
    inventario: [
      { nome: 'Corselete de Couro Batido', quantidade: 1, peso: 1, valor: '10 po', equipado: true, categoria: 'Armadura' },
      { nome: 'Ferramentas de Ladrão', quantidade: 1, peso: 0.5, valor: '3 po', equipado: true, categoria: 'Equipamento' },
    ],
  },
  Mago: {
    nome: 'Mago',
    hpPorNivel: 6,
    caBase: 14,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 8, destreza: 14, constituicao: 12, inteligencia: 18, sabedoria: 14, carisma: 10 },
    percepcaoProf: 'trained',
    fortProf: 2,
    refProf: 2,
    vonProf: 4,
    subclasses: [
      'Escola de Abjuração',
      'Escola de Conjuração',
      'Escola de Adivinhação',
      'Escola de Encantamento',
      'Escola de Evocação',
      'Escola de Ilusão',
      'Escola de Necromancia',
      'Escola de Transmutação',
      'Canto da Lâmina (Bladesinging)',
      'Magia de Guerra',
      'Cronurgia',
      'Graviturgia',
      'Ordem dos Escribas',
    ],
    tracos: ['Recuperação Arcana', 'Grimório', 'Tradição Arcana'],
    acoes: [
      {
        nome: 'Seta de Fogo',
        tipo: 'Magia',
        bonusAtaque: 8,
        formulaDano: '1d10+4',
        tipoDano: 'Fogo',
        acoes: '1 Ação',
      },
      {
        nome: 'Adaga de Prata',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 5,
        formulaDano: '1d4-1',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Arcanismo', atributo: 'inteligencia', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'História', atributo: 'inteligencia', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Investigação', atributo: 'inteligencia', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [
      {
        nome: 'Mísseis Mágicos',
        circulo: 1,
        tradicao: 'Arcana',
        alcance: '36 m',
        formulaRolagem: '3d4+3',
        descricao: 'Três dardos de energia arcana que acertam automaticamente.',
        preparada: true,
      },
    ],
    espacosMagia: { 1: { atuais: 3, maximos: 3 }, 2: { atuais: 1, maximos: 1 } },
    inventario: [
      { nome: 'Grimório de Couro', quantidade: 1, peso: 1, valor: '10 po', equipado: true, categoria: 'Equipamento' },
      { nome: 'Cajado de Viajante', quantidade: 1, peso: 1, valor: '1 po', equipado: true, categoria: 'Arma' },
    ],
  },
  Monge: {
    nome: 'Monge',
    hpPorNivel: 8,
    caBase: 17,
    deslocamento: '10,5 m (35 pés)',
    atributosBase: { forca: 10, destreza: 18, constituicao: 14, inteligencia: 10, sabedoria: 16, carisma: 10 },
    percepcaoProf: 'expert',
    fortProf: 4,
    refProf: 4,
    vonProf: 2,
    subclasses: [
      'Caminho das Mãos Abertas',
      'Caminho das Sombras',
      'Caminho dos Quatro Elementos',
      'Caminho da Longa Morte',
      'Caminho da Alma Solar',
      'Mestre Bêbado',
      'Kensei',
      'Auto-Astral',
      'Misericórdia',
      'Dragão Ascendente',
    ],
    tracos: ['Defesa Sem Armadura', 'Artes Marciais', 'Chi / Disciplina Monástica'],
    acoes: [
      {
        nome: 'Golpe Desarmado (Rajada)',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 8,
        formulaDano: '1d6+4',
        tipoDano: 'Concussão',
        acoes: '1 Ação',
      },
      {
        nome: 'Bastão de Monge',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 8,
        formulaDano: '1d8+4',
        tipoDano: 'Concussão',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Acrobacia', atributo: 'destreza', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Furtividade', atributo: 'destreza', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Intuição', atributo: 'sabedoria', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [],
    espacosMagia: { 1: { atuais: 0, maximos: 0 }, 2: { atuais: 0, maximos: 0 } },
    inventario: [
      { nome: 'Bastão de Madeira Polida', quantidade: 1, peso: 1, valor: '2 po', equipado: true, categoria: 'Arma' },
      { nome: '10 Dardos', quantidade: 10, peso: 0.5, valor: '1 po', equipado: true, categoria: 'Arma' },
    ],
  },
  Paladino: {
    nome: 'Paladino',
    hpPorNivel: 10,
    caBase: 19,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 16, destreza: 12, constituicao: 14, inteligencia: 10, sabedoria: 12, carisma: 16 },
    percepcaoProf: 'trained',
    fortProf: 4,
    refProf: 2,
    vonProf: 4,
    subclasses: [
      'Juramento de Devoção',
      'Juramento dos Anciões',
      'Juramento de Vingança',
      'Quebrador de Juramento (Oathbreaker)',
      'Juramento da Coroa',
      'Juramento da Conquista',
      'Juramento da Redenção',
      'Juramento da Glória',
      'Juramento dos Vigilantes',
    ],
    tracos: ['Sentido Divino', 'Cura pelas Mãos', 'Destruição Divina'],
    acoes: [
      {
        nome: 'Martelo de Guerra',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 8,
        formulaDano: '1d8+3',
        tipoDano: 'Concussão',
        acoes: '1 Ação',
      },
      {
        nome: 'Destruição Divina (Smite)',
        tipo: 'Magia',
        bonusAtaque: 7,
        formulaDano: '2d8',
        tipoDano: 'Radiante',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Atletismo', atributo: 'forca', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Persuasão', atributo: 'carisma', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Religião', atributo: 'sabedoria', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [
      {
        nome: 'Bênção',
        circulo: 1,
        tradicao: 'Divina',
        alcance: '9 m',
        formulaRolagem: '1d4',
        descricao: 'Concede +1d4 em ataques e salvaguardas para aliados.',
        preparada: true,
      },
    ],
    espacosMagia: { 1: { atuais: 2, maximos: 2 }, 2: { atuais: 0, maximos: 0 } },
    inventario: [
      { nome: 'Cota de Malha', quantidade: 1, peso: 2, valor: '15 po', equipado: true, categoria: 'Armadura' },
      { nome: 'Escudo Consagrado', quantidade: 1, peso: 1, valor: '5 po', equipado: true, categoria: 'Armadura' },
    ],
  },
  Patrulheiro: {
    nome: 'Patrulheiro (Ranger)',
    hpPorNivel: 10,
    caBase: 17,
    deslocamento: '9 m (30 pés)',
    atributosBase: { forca: 14, destreza: 18, constituicao: 14, inteligencia: 10, sabedoria: 14, carisma: 10 },
    percepcaoProf: 'expert',
    fortProf: 4,
    refProf: 4,
    vonProf: 2,
    subclasses: [
      'Mestre das Bestas',
      'Caçador',
      'Espreitador das Sombras (Gloom Stalker)',
      'Andarilho do Horizonte',
      'Caçador de Monstros',
      'Peregrino Feérico (Fey Wanderer)',
      'Guardião do Enxame',
      'Guardião Dracônico',
    ],
    tracos: ['Inimigo Favorito', 'Explorador Natural', 'Conjuração'],
    acoes: [
      {
        nome: 'Arco Longo de Caça',
        tipo: 'Distância',
        bonusAtaque: 9,
        formulaDano: '1d8+4',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
      },
      {
        nome: 'Espada Curta Gêmea',
        tipo: 'Corpo a Corpo',
        bonusAtaque: 7,
        formulaDano: '1d6+4',
        tipoDano: 'Perfurante',
        acoes: '1 Ação',
      },
    ],
    pericias: [
      { nome: 'Sobrevivência', atributo: 'sabedoria', proficiencia: 'expert', bonusExtra: 0 },
      { nome: 'Natureza', atributo: 'sabedoria', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Furtividade', atributo: 'destreza', proficiencia: 'trained', bonusExtra: 0 },
      { nome: 'Atletismo', atributo: 'forca', proficiencia: 'trained', bonusExtra: 0 },
    ],
    magias: [
      {
        nome: 'Marca do Caçador',
        circulo: 1,
        tradicao: 'Primordial',
        alcance: '27 m',
        formulaRolagem: '1d6',
        descricao: 'Aumenta o dano contra a presa marcada e facilita rastreá-la.',
        preparada: true,
      },
    ],
    espacosMagia: { 1: { atuais: 2, maximos: 2 }, 2: { atuais: 0, maximos: 0 } },
    inventario: [
      { nome: 'Armadura de Couro Batido', quantidade: 1, peso: 1, valor: '10 po', equipado: true, categoria: 'Armadura' },
      { nome: 'Aljava com 20 Flechas', quantidade: 1, peso: 0.5, valor: '2 po', equipado: true, categoria: 'Equipamento' },
    ],
  },
};

export const CLASS_LIST: string[] = Object.keys(CLASS_PRESETS);

export const ALL_CLASS_OPTIONS: string[] = Object.entries(CLASS_PRESETS).flatMap(([key, preset]) => [
  preset.nome,
  ...preset.subclasses.map((sub) => `${key} — ${sub}`),
]);

export const ALIGNMENTS = [
  'Ordeiro e Bom',
  'Neutro e Bom',
  'Caótico e Bom',
  'Ordeiro e Neutro',
  'Neutro',
  'Caótico e Neutro',
  'Ordeiro e Mau',
  'Neutro e Mau',
  'Caótico e Mau',
];

export const ATTRIBUTE_KEYS: AttributeKey[] = [
  'forca',
  'destreza',
  'constituicao',
  'inteligencia',
  'sabedoria',
  'carisma',
];

export function findRaceDetails(ancestralidadeLabel: string): {
  race?: RaceOption;
  subrace?: SubraceOption;
} {
  const clean = ancestralidadeLabel.trim().toLowerCase();
  if (!clean) return {};
  for (const r of RACE_OPTIONS) {
    for (const sub of r.subracas) {
      if (clean.includes(sub.nome.toLowerCase())) {
        return { race: r, subrace: sub };
      }
    }
    if (clean === r.nome.toLowerCase() || clean.startsWith(r.nome.toLowerCase())) {
      return { race: r };
    }
  }
  return {};
}

export interface BuildCharacterInput {
  id?: string;
  nome: string;
  nivel: number;
  presetKey: string;
  classeCustom?: string;
  subclasse?: string;
  ancestralidade: string;
  subraca?: string;
  antecedente: string;
  alinhamento: string;
  divindade: string;
  corToken: string;
  retratoUrl: string;
  atributos: AttributeSet;
  hpOverride?: number | null;
  caOverride?: number | null;
  notas?: string;
}

export function computePresetStats(presetKey: string, atributos: AttributeSet, nivel: number) {
  const preset = CLASS_PRESETS[presetKey] ?? CLASS_PRESETS.Guerreiro;
  const conMod = calcModifier(atributos.constituicao);
  const dexMod = calcModifier(atributos.destreza);
  const computedHp = Math.max(8, (preset.hpPorNivel + conMod) * nivel + 8);
  const computedCa = preset.caBase + Math.min(2, Math.max(-1, dexMod - 1)) + Math.floor((nivel - 1) / 2);
  return { computedHp, computedCa, preset };
}

export function buildCharacterFromPreset(input: BuildCharacterInput): CharacterSheet {
  const { computedHp, computedCa, preset } = computePresetStats(
    input.presetKey,
    input.atributos,
    input.nivel
  );
  const finalHp = input.hpOverride ?? computedHp;
  const finalCa = input.caOverride ?? computedCa;
  const nowId = Date.now() + Math.floor(Math.random() * 1000);
  const levelScaling = input.nivel - 1;

  const baseRace = input.ancestralidade.trim() || 'Humano';
  const cleanSubrace = input.subraca?.trim() ?? '';
  const finalAncestry =
    cleanSubrace && !baseRace.toLowerCase().includes(cleanSubrace.toLowerCase())
      ? `${baseRace} (${cleanSubrace})`
      : baseRace;

  const baseClass = (input.classeCustom || preset.nome).trim();
  const cleanSubclass = input.subclasse?.trim() ?? '';
  const finalClass =
    cleanSubclass && !baseClass.toLowerCase().includes(cleanSubclass.toLowerCase())
      ? `${baseClass} — ${cleanSubclass}`
      : baseClass;

  const { race, subrace } = findRaceDetails(finalAncestry);
  const racialSpeed = subrace?.deslocamento || race?.deslocamento || preset.deslocamento;
  const racialTraits = [
    ...(race?.tracos ?? []),
    ...(subrace?.tracos ?? []),
  ];

  const mergedTraits = Array.from(
    new Set([finalAncestry, ...(cleanSubclass ? [cleanSubclass] : []), ...racialTraits, ...preset.tracos])
  );

  const finalName = input.nome.trim() || `${finalAncestry} ${finalClass}`;
  const finalPortrait =
    input.retratoUrl && input.retratoUrl.trim()
      ? input.retratoUrl
      : generateCharacterPortraitUrl({
          ancestralidade: baseRace,
          subraca: cleanSubrace,
          classe: baseClass,
          subclasse: cleanSubclass,
          corToken: input.corToken,
        });

  return {
    id: input.id || `char-${nowId}`,
    nome: finalName,
    nivel: input.nivel,
    ancestralidade: finalAncestry,
    classe: finalClass,
    antecedente: input.antecedente.trim() || 'Viajante',
    alinhamento: input.alinhamento || 'Neutro e Bom',
    divindade: input.divindade.trim() || 'Desconhecida',
    retratoUrl: finalPortrait,
    corToken: input.corToken,
    hpAtual: finalHp,
    hpMax: finalHp,
    hpTemp: 0,
    ca: finalCa,
    percepcaoExtra: 0,
    percepcaoProficiencia: preset.percepcaoProf,
    deslocamento: racialSpeed,
    atributos: { ...input.atributos },
    resistencias: {
      fortitudeBonus: calcModifier(input.atributos.constituicao) + preset.fortProf + input.nivel,
      reflexosBonus: calcModifier(input.atributos.destreza) + preset.refProf + input.nivel,
      vontadeBonus: calcModifier(input.atributos.sabedoria) + preset.vonProf + input.nivel,
    },
    tracos: mergedTraits,
    acoes: preset.acoes.map((a, idx) => ({
      ...a,
      id: `act-${nowId}-${idx}`,
      bonusAtaque: a.bonusAtaque + levelScaling,
    })),
    pericias: preset.pericias.map((sk, idx) => ({
      ...sk,
      id: `sk-${nowId}-${idx}`,
    })),
    espacosMagia: { ...preset.espacosMagia },
    magias: preset.magias.map((sp, idx) => ({
      ...sp,
      id: `sp-${nowId}-${idx}`,
    })),
    inventario: preset.inventario.map((it, idx) => ({
      ...it,
      id: `inv-${nowId}-${idx}`,
    })),
    moedas: { ouro: 15 * input.nivel, prata: 0, cobre: 0 },
    notas: (input.notas ?? '').trim(),
  };
}
