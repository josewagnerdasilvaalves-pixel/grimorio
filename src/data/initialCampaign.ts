import { CampaignState } from '../types/vtt';

export const INITIAL_CAMPAIGN: CampaignState = {
  schemaVersion: 1,
  nomeCampanha: 'Nova Campanha',
  sistema: 'Fantasia Heroica D20',
  salvoEm: new Date().toISOString(),
  activeSceneId: 'scene-principal',
  activeCharacterId: '',
  activeCreatureId: '',
  scenes: [
    {
      id: 'scene-principal',
      nome: 'Mesa Principal',
      descricao: '',
      imagemUrl: '',
      larguraPx: 1408,
      alturaPx: 768,
      gridType: 'square',
      gridVisible: true,
      gridSizePx: 64,
      gridColor: '#e2e8f0',
      gridOpacity: 0.24,
      snapToGrid: true,
      tokens: [],
    },
  ],
  characters: [],
  creatures: [],
  rollLog: [],
  stories: [],
};
