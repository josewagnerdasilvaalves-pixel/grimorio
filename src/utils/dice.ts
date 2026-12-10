import {
  ActiveDieVisual,
  AttributeKey,
  DiceTermBreakdown,
  DieSides,
  ProficiencyRank,
  RollLogEntry,
} from '../types/vtt';

export function calcModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatSigned(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

export function calcProficiencyBonus(rank: ProficiencyRank, level: number): number {
  switch (rank) {
    case 'untrained':
      return 0;
    case 'trained':
      return 2 + level;
    case 'expert':
      return 4 + level;
    case 'master':
      return 6 + level;
    case 'legendary':
      return 8 + level;
  }
}

export const PROFICIENCY_LABELS: Record<ProficiencyRank, string> = {
  untrained: 'Destreinado',
  trained: 'Treinado',
  expert: 'Especialista',
  master: 'Mestre',
  legendary: 'Lendário',
};

export const ATTRIBUTE_LABELS: Record<AttributeKey, { nome: string; sigla: string }> = {
  forca: { nome: 'Força', sigla: 'FOR' },
  destreza: { nome: 'Destreza', sigla: 'DES' },
  constituicao: { nome: 'Constituição', sigla: 'CON' },
  inteligencia: { nome: 'Inteligência', sigla: 'INT' },
  sabedoria: { nome: 'Sabedoria', sigla: 'SAB' },
  carisma: { nome: 'Carisma', sigla: 'CAR' },
};

export interface ParsedRollResult {
  formulaNormalizada: string;
  termos: DiceTermBreakdown[];
  modificadorFixo: number;
  total: number;
  isCritSuccess: boolean;
  isCritFail: boolean;
}

const VALID_STANDARD_DICE = new Set([4, 6, 8, 10, 12, 20, 100]);

export function parseAndRollFormula(rawFormula: string, extraModifier = 0): ParsedRollResult {
  const cleaned = rawFormula.replace(/\s+/g, '').toLowerCase();
  if (!cleaned) {
    throw new Error('Digite uma fórmula de dados, como 1d20+5 ou 2d6+3.');
  }

  // Normalize leading sign
  const normalizedInput =
    cleaned.startsWith('+') || cleaned.startsWith('-') ? cleaned : `+${cleaned}`;

  const tokenRegex = /([+-])((\d*)d(\d+)(?:(kh|kl|dh|dl)(\d+))?|\d+)/g;
  let match: RegExpExecArray | null;
  let consumedLength = 0;

  const termos: DiceTermBreakdown[] = [];
  let modificadorFixo = extraModifier;

  while ((match = tokenRegex.exec(normalizedInput)) !== null) {
    if (match.index !== consumedLength) {
      throw new Error(`Expressão inválida próxima a "${normalizedInput.slice(consumedLength)}".`);
    }
    consumedLength += match[0].length;

    const sign: 1 | -1 = match[1] === '-' ? -1 : 1;
    const rawTerm = match[2];

    if (rawTerm.includes('d')) {
      const count = match[3] ? parseInt(match[3], 10) : 1;
      const sides = parseInt(match[4], 10);
      const keepDropOp = match[5] as 'kh' | 'kl' | 'dh' | 'dl' | undefined;
      const keepDropNum = match[6] ? parseInt(match[6], 10) : undefined;

      if (!Number.isFinite(count) || count < 1 || count > 50) {
        throw new Error('A quantidade de dados deve ficar entre 1 e 50.');
      }
      if (!Number.isFinite(sides) || sides < 2 || sides > 1000) {
        throw new Error('O número de faces do dado deve ficar entre 2 e 1000.');
      }

      const rawRolls = Array.from({ length: count }, () => ({
        sides,
        value: Math.floor(Math.random() * sides) + 1,
        kept: true,
      }));

      let keepMode: 'kh' | 'kl' | undefined;
      let keepCount: number | undefined;

      if (keepDropOp && keepDropNum !== undefined) {
        const clamped = Math.max(0, Math.min(count, keepDropNum));
        const indexed = rawRolls.map((r, idx) => ({ idx, val: r.value }));
        if (keepDropOp === 'kh') {
          keepMode = 'kh';
          keepCount = clamped;
          indexed.sort((a, b) => b.val - a.val);
          const keepSet = new Set(indexed.slice(0, clamped).map((x) => x.idx));
          rawRolls.forEach((r, idx) => {
            r.kept = keepSet.has(idx);
          });
        } else if (keepDropOp === 'kl') {
          keepMode = 'kl';
          keepCount = clamped;
          indexed.sort((a, b) => a.val - b.val);
          const keepSet = new Set(indexed.slice(0, clamped).map((x) => x.idx));
          rawRolls.forEach((r, idx) => {
            r.kept = keepSet.has(idx);
          });
        } else if (keepDropOp === 'dl') {
          keepMode = 'kh';
          keepCount = Math.max(0, count - clamped);
          indexed.sort((a, b) => a.val - b.val);
          const dropSet = new Set(indexed.slice(0, clamped).map((x) => x.idx));
          rawRolls.forEach((r, idx) => {
            r.kept = !dropSet.has(idx);
          });
        } else if (keepDropOp === 'dh') {
          keepMode = 'kl';
          keepCount = Math.max(0, count - clamped);
          indexed.sort((a, b) => b.val - a.val);
          const dropSet = new Set(indexed.slice(0, clamped).map((x) => x.idx));
          rawRolls.forEach((r, idx) => {
            r.kept = !dropSet.has(idx);
          });
        }
      }

      termos.push({
        sides,
        count,
        keepMode,
        keepCount,
        sign,
        dice: rawRolls,
      });
    } else {
      const num = parseInt(rawTerm, 10);
      if (!Number.isFinite(num)) {
        throw new Error(`Número inválido: "${rawTerm}".`);
      }
      modificadorFixo += sign * num;
    }
  }

  if (consumedLength !== normalizedInput.length || termos.length === 0) {
    throw new Error('Fórmula não reconhecida. Use formatos como 1d20+5, 2d20kh1+7 ou 3d6.');
  }

  let total = modificadorFixo;
  let hasKeptD20 = false;
  let isCritSuccess = false;
  let isCritFail = false;

  for (const term of termos) {
    const keptSum = term.dice
      .filter((d) => d.kept)
      .reduce((acc, d) => acc + d.value, 0);
    total += term.sign * keptSum;

    if (term.sides === 20 && term.sign === 1) {
      const keptD20s = term.dice.filter((d) => d.kept);
      if (keptD20s.length === 1) {
        hasKeptD20 = true;
        if (keptD20s[0].value === 20) isCritSuccess = true;
        if (keptD20s[0].value === 1) isCritFail = true;
      }
    }
  }

  if (!hasKeptD20) {
    isCritSuccess = false;
    isCritFail = false;
  }

  const parts: string[] = termos.map((t, i) => {
    const prefix = t.sign === -1 ? '-' : i === 0 ? '' : '+';
    const keepStr = t.keepMode && t.keepCount !== undefined ? `${t.keepMode}${t.keepCount}` : '';
    return `${prefix}${t.count}d${t.sides}${keepStr}`;
  });
  if (modificadorFixo !== 0) {
    parts.push(modificadorFixo > 0 ? `+${modificadorFixo}` : `${modificadorFixo}`);
  }

  return {
    formulaNormalizada: parts.join(''),
    termos,
    modificadorFixo,
    total,
    isCritSuccess,
    isCritFail,
  };
}

const DIE_COLORS: Record<DieSides, string> = {
  4: '#059669',   // Esmeralda
  6: '#D97706',   // Âmbar
  8: '#2563EB',   // Safira
  10: '#7C3AED',  // Ametista
  12: '#DC2626',  // Rubi
  20: '#EA580C',  // Cobre Ardente
  100: '#475569', // Aço
};

export function normalizeVisualSides(sides: number): DieSides {
  if (VALID_STANDARD_DICE.has(sides)) return sides as DieSides;
  if (sides <= 4) return 4;
  if (sides <= 6) return 6;
  if (sides <= 8) return 8;
  if (sides <= 10) return 10;
  if (sides <= 12) return 12;
  if (sides <= 20) return 20;
  return 100;
}

export function buildVisualDiceFromRoll(entry: RollLogEntry): ActiveDieVisual[] {
  const visuals: ActiveDieVisual[] = [];
  let idx = 0;
  for (const term of entry.termos) {
    for (const die of term.dice) {
      const vSides = normalizeVisualSides(term.sides);
      const angle = (idx * 137.5 * Math.PI) / 180;
      const radius = idx === 0 ? 0 : 48 + (idx % 4) * 26;
      visuals.push({
        id: `${entry.id}-${idx}`,
        sides: vSides,
        value: die.value,
        kept: die.kept,
        color: DIE_COLORS[vSides],
        offsetX: Math.cos(angle) * radius + (Math.random() * 18 - 9),
        offsetY: Math.sin(angle) * radius * 0.65 + (Math.random() * 14 - 7),
        rotation: Math.round(Math.random() * 28 - 14),
      });
      idx += 1;
      if (visuals.length >= 12) break;
    }
    if (visuals.length >= 12) break;
  }
  return visuals;
}

let audioCtx: AudioContext | null = null;

export function playDiceSound(muted: boolean, isCrit = false): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioContextCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    // Tactile wooden table clatter taps
    const taps = [0, 0.055, 0.115, 0.19];
    taps.forEach((delay, i) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190 + i * 45 + Math.random() * 40, now + delay);
      osc.frequency.exponentialRampToValueAtTime(75, now + delay + 0.045);

      gain.gain.setValueAtTime(0.08, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.05);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.055);
    });

    if (isCrit) {
      const chime = audioCtx.createOscillator();
      const chimeGain = audioCtx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(587.33, now + 0.22);
      chime.frequency.exponentialRampToValueAtTime(880, now + 0.45);
      chimeGain.gain.setValueAtTime(0.07, now + 0.22);
      chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      chime.connect(chimeGain);
      chimeGain.connect(audioCtx.destination);
      chime.start(now + 0.22);
      chime.stop(now + 0.55);
    }
  } catch {
    // Ignore audio context restrictions gracefully
  }
}
