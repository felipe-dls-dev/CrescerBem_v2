// Plano de parto: as escolhas da mãe, o texto livre dela e o documento (para a tela e o PDF). O app só junta o que ela
// marcou e escreveu, com as frases do modelo da caderneta: não sugere o que escolher e não diz o que é "melhor".

import { BIRTH_PLAN_GROUPS, BIRTH_PLAN_KEYS, BIRTH_PLAN_NOTE } from '../content/birthPlan';
import { dateOf } from './dates';
import { Formats } from './formats';
import type { ReportDocument, ReportSection } from './report';
import type { BirthPlan, LocalDate, LocalDateTime } from './types';

export const BIRTH_PLAN_LIMITS = { person: 120, other: 600 } as const;

const clean = (text: string | null | undefined, max: number): string | null => {
  const value = (text ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max).trim();
  return value === '' ? null : value;
};

export const cleanPerson = (text: string | null | undefined): string | null => clean(text, BIRTH_PLAN_LIMITS.person);
export const cleanOther = (text: string | null | undefined): string | null => clean(text, BIRTH_PLAN_LIMITS.other);

/** Só as opções que existem no modelo, sem repetir, na ordem do modelo. */
export function cleanWishes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const set = new Set(raw.filter((k): k is string => typeof k === 'string'));
  return BIRTH_PLAN_KEYS.filter((k) => set.has(k));
}

export const emptyBirthPlan = (ownerId: number): BirthPlan => ({ babyId: ownerId, wishes: [] });

/** O plano não tem nada marcado nem escrito? */
export const isBirthPlanEmpty = (p: Pick<BirthPlan, 'companion' | 'support' | 'preferredName' | 'wishes' | 'other'>): boolean =>
  !p.companion && !p.support && !p.preferredName && p.wishes.length === 0 && !p.other;

export interface BirthPlanContext {
  motherName: string | null;
  dueDate: LocalDate | null;
  now: LocalDateTime;
}

/** O plano como documento: um parágrafo por escolha marcada, nos grupos do modelo, mais o que ela escreveu. */
export function buildBirthPlanDocument(plan: BirthPlan, ctx: BirthPlanContext): ReportDocument {
  const sections: ReportSection[] = [];
  const people: string[] = [];
  if (plan.preferredName) people.push(`Como prefere ser chamada: ${plan.preferredName}`);
  if (plan.companion) people.push(`Acompanhante durante o trabalho de parto, parto e pós-parto: ${plan.companion}`);
  if (plan.support) people.push(`Doula, parteira tradicional, parteira indígena ou quilombola, enfermeira obstétrica ou obstetriz: ${plan.support}`);
  if (people.length > 0) sections.push({ title: 'Quem me acompanha', blocks: people.map((text) => ({ kind: 'paragraph' as const, text: `- ${text}` })) });
  const chosen = new Set(plan.wishes);
  for (const group of BIRTH_PLAN_GROUPS) {
    const lines = group.options.filter((x) => chosen.has(x.key));
    if (lines.length > 0) sections.push({ title: group.title, blocks: lines.map((x) => ({ kind: 'paragraph' as const, text: `- ${x.text}` })) });
  }
  if (plan.other) sections.push({ title: 'Outras considerações', blocks: [{ kind: 'paragraph', text: plan.other }] });
  if (sections.length === 0) sections.push({ title: 'Plano de parto', blocks: [{ kind: 'paragraph', text: 'Nada foi marcado ou escrito ainda.' }] });
  return {
    title: 'Plano de parto',
    headerLines: [ctx.motherName ? `Gestante: ${ctx.motherName}` : 'Gestante', ...(ctx.dueDate ? [`Data provável do parto: ${Formats.date(ctx.dueDate)}`] : []), `Atualizado em: ${Formats.date(dateOf(ctx.now))}`],
    sections,
    footer: BIRTH_PLAN_NOTE,
  };
}

/** Nome do arquivo: "plano-de-parto-ana-2026-11-19.pdf" (sem acento, em minúsculas). */
export function birthPlanFileName(name: string | null, day: LocalDate): string {
  const slug = (name ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `plano-de-parto-${slug || 'gestante'}-${dateOf(day)}.pdf`;
}
