// Exercício do assoalho pélvico guiado: contrair e relaxar, em repetições e séries. Os tempos, as repetições e as séries são
// SEMPRE os que a mãe digitar (combinados com a equipe de saúde): o app não traz valores recomendados nem ensina a técnica
// (a Caderneta Brasileira da Gestante não trata disso). Ele só marca o tempo e conta.

export interface PelvicConfig {
  /** Segundos contraindo, em cada repetição. */
  contractSeconds: number;
  /** Segundos relaxando, depois de cada repetição. */
  relaxSeconds: number;
  /** Repetições em cada série. */
  reps: number;
  /** Séries. */
  sets: number;
  /** Segundos de descanso entre uma série e a próxima (0 = sem descanso). */
  restSeconds: number;
}

export const PELVIC_LIMITS = {
  contractSeconds: { min: 1, max: 60 },
  relaxSeconds: { min: 1, max: 60 },
  reps: { min: 1, max: 50 },
  sets: { min: 1, max: 20 },
  restSeconds: { min: 0, max: 300 },
} as const;

export type PelvicKey = keyof PelvicConfig;

export const PELVIC_KEYS: PelvicKey[] = ['contractSeconds', 'relaxSeconds', 'reps', 'sets', 'restSeconds'];

export const PELVIC_LABEL: Record<PelvicKey, string> = {
  contractSeconds: 'Contrair, em segundos',
  relaxSeconds: 'Relaxar, em segundos',
  reps: 'Repetições por série',
  sets: 'Séries',
  restSeconds: 'Descanso entre as séries, em segundos',
};

const inRange = (key: PelvicKey, value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= PELVIC_LIMITS[key].min && value <= PELVIC_LIMITS[key].max;

/** Lê o que foi digitado (texto por campo). Devolve a configuração ou o que está errado, campo a campo. */
export function parsePelvicConfig(texts: Record<PelvicKey, string>): { config: PelvicConfig } | { errors: Partial<Record<PelvicKey, string>> } {
  const errors: Partial<Record<PelvicKey, string>> = {};
  const values = {} as PelvicConfig;
  for (const key of PELVIC_KEYS) {
    const text = texts[key].trim();
    const value = /^\d{1,3}$/.test(text) ? Number(text) : null;
    if (value === null || !inRange(key, value)) errors[key] = `Use um número inteiro de ${PELVIC_LIMITS[key].min} a ${PELVIC_LIMITS[key].max}.`;
    else values[key] = value;
  }
  return Object.keys(errors).length > 0 ? { errors } : { config: values };
}

/** Configuração guardada no aparelho, conferida de novo ao ler (null se faltar algo ou estiver fora dos limites). */
export function cleanPelvicConfig(raw: unknown): PelvicConfig | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const out = {} as PelvicConfig;
  for (const key of PELVIC_KEYS) {
    if (!inRange(key, o[key])) return null;
    out[key] = o[key] as number;
  }
  return out;
}

export interface PelvicStep {
  kind: 'CONTRACT' | 'RELAX' | 'REST';
  seconds: number;
  /** Repetição (1 a reps) e série (1 a sets) a que o passo pertence. */
  rep: number;
  set: number;
}

/** Os passos da sessão, em ordem: (contrair, relaxar) × repetições, descanso, e de novo por série. Sem descanso depois da última série. */
export function buildSteps(c: PelvicConfig): PelvicStep[] {
  const steps: PelvicStep[] = [];
  for (let set = 1; set <= c.sets; set++) {
    for (let rep = 1; rep <= c.reps; rep++) {
      steps.push({ kind: 'CONTRACT', seconds: c.contractSeconds, rep, set });
      steps.push({ kind: 'RELAX', seconds: c.relaxSeconds, rep, set });
    }
    if (c.restSeconds > 0 && set < c.sets) steps.push({ kind: 'REST', seconds: c.restSeconds, rep: c.reps, set });
  }
  return steps;
}

/** Duração total da sessão, em segundos. */
export const totalSeconds = (steps: PelvicStep[]): number => steps.reduce((sum, s) => sum + s.seconds, 0);

export interface PelvicProgress {
  done: boolean;
  /** O passo atual (o último, se terminou). */
  step: PelvicStep;
  index: number;
  /** Segundos que faltam no passo atual (arredondados para cima). */
  remaining: number;
  /** Segundos que já passaram da sessão. */
  elapsed: number;
  total: number;
}

/** Em que passo a sessão está depois de [elapsed] segundos desde o começo. */
export function progressAt(steps: PelvicStep[], elapsed: number): PelvicProgress {
  const total = totalSeconds(steps);
  let acc = 0;
  for (let i = 0; i < steps.length; i++) {
    const end = acc + steps[i].seconds;
    if (elapsed < end) return { done: false, step: steps[i], index: i, remaining: Math.ceil(end - elapsed), elapsed, total };
    acc = end;
  }
  return { done: true, step: steps[steps.length - 1], index: steps.length - 1, remaining: 0, elapsed: total, total };
}

export const stepLabel: Record<PelvicStep['kind'], string> = { CONTRACT: 'Contraia', RELAX: 'Relaxe', REST: 'Descanse' };

/** "Série 2 de 3 · repetição 5 de 10". */
export const stepPosition = (s: PelvicStep, c: PelvicConfig): string => (s.kind === 'REST' ? `Descanso depois da série ${s.set} de ${c.sets}` : `Série ${s.set} de ${c.sets} · repetição ${s.rep} de ${c.reps}`);
