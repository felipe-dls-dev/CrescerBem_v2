// Gestação: datas e semanas. Lógica pura, sem fuso (mesmas funções de data do resto do app).
//
// Regra usada em pré-natal: a gestação dura 280 dias (40 semanas) contados da data da última
// menstruação (DUM). A data provável do parto (DPP) é a DUM + 280 dias. Pelo ultrassom, a DPP sai
// da idade gestacional medida no exame. Isto é só uma conta de calendário: quem define a DPP
// oficial é a equipe do pré-natal, e a mãe pode digitá-la diretamente.

import { daysBetween, plusDays } from './dates';
import { plural } from './formats';
import type { LocalDate } from './types';

export const FULL_TERM_DAYS = 280;
/** 43 semanas: além disso a data informada quase certamente tem erro. */
export const MAX_GESTATION_DAYS = 301;

export type DatingMethod = 'LMP' | 'ULTRASOUND' | 'DUE_DATE';

export const datingMethodLabel: Record<DatingMethod, string> = {
  LMP: 'Última menstruação',
  ULTRASOUND: 'Ultrassom',
  DUE_DATE: 'Data provável do parto',
};

/** Campos digitados no formulário (texto), de acordo com o método escolhido. */
export interface DatingInput {
  method: DatingMethod;
  lmp: string;
  ultrasoundDate: string;
  ultrasoundWeeks: string;
  ultrasoundDays: string;
  dueDate: string;
}

const intOrNull = (text: string): number | null => (/^\d{1,2}$/.test(text.trim()) ? Number(text.trim()) : null);
const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

export const Gestation = {
  dueFromLmp: (lmp: LocalDate): LocalDate => plusDays(lmp, FULL_TERM_DAYS),

  dueFromUltrasound: (examDate: LocalDate, weeks: number, days: number): LocalDate =>
    plusDays(examDate, FULL_TERM_DAYS - (weeks * 7 + days)),

  /** DPP calculada a partir do que foi digitado; null se faltar ou estiver inválido. */
  resolveDue(input: DatingInput): LocalDate | null {
    switch (input.method) {
      case 'LMP':
        return validDate(input.lmp) ? Gestation.dueFromLmp(input.lmp) : null;
      case 'DUE_DATE':
        return validDate(input.dueDate) ? input.dueDate : null;
      case 'ULTRASOUND': {
        const weeks = intOrNull(input.ultrasoundWeeks);
        const days = input.ultrasoundDays.trim() === '' ? 0 : intOrNull(input.ultrasoundDays);
        if (!validDate(input.ultrasoundDate) || weeks === null || days === null || weeks < 4 || weeks > 42 || days > 6) return null;
        return Gestation.dueFromUltrasound(input.ultrasoundDate, weeks, days);
      }
    }
  },

  /** Dias de gestação em [on] (negativo = a gestação ainda não tinha começado). */
  ageDays: (due: LocalDate, on: LocalDate): number => FULL_TERM_DAYS - daysBetween(on, due),

  /** "24 semanas e 3 dias", "1 semana", "5 dias". */
  describe(due: LocalDate, on: LocalDate): string {
    const total = Math.max(0, Gestation.ageDays(due, on));
    const weeks = Math.floor(total / 7);
    const days = total % 7;
    if (weeks === 0) return plural(days, 'dia', 'dias');
    return days === 0 ? plural(weeks, 'semana', 'semanas') : `${plural(weeks, 'semana', 'semanas')} e ${plural(days, 'dia', 'dias')}`;
  },

  /** 1º trimestre até 13 semanas e 6 dias; 2º até 27 e 6; depois, 3º. */
  trimester(ageDays: number): 1 | 2 | 3 {
    const weeks = Math.floor(Math.max(0, ageDays) / 7);
    return weeks < 14 ? 1 : weeks < 28 ? 2 : 3;
  },

  /** Dias até a DPP (negativo = a DPP já passou). */
  daysToDue: (due: LocalDate, on: LocalDate): number => daysBetween(on, due),

  /** Semanas completas de gestação na data do nascimento (para a idade corrigida de prematuros no futuro). */
  weeksAtBirth: (due: LocalDate, birth: LocalDate): number => Math.min(45, Math.max(0, Math.floor(Gestation.ageDays(due, birth) / 7))),

  /** Mensagem de erro para o formulário, ou null se a data resultante serve. */
  datingError(input: DatingInput, today: LocalDate): string | null {
    const due = Gestation.resolveDue(input);
    if (input.method === 'LMP' && validDate(input.lmp) && input.lmp > today) return 'A data da última menstruação não pode estar no futuro.';
    if (input.method === 'ULTRASOUND' && validDate(input.ultrasoundDate) && input.ultrasoundDate > today) return 'A data do ultrassom não pode estar no futuro.';
    if (due === null) {
      switch (input.method) {
        case 'LMP':
          return 'Informe a data da última menstruação.';
        case 'DUE_DATE':
          return 'Informe a data provável do parto.';
        case 'ULTRASOUND':
          return 'Informe a data do ultrassom e a idade gestacional dele (semanas de 4 a 42 e dias de 0 a 6).';
      }
    }
    const age = Gestation.ageDays(due, today);
    if (age < 0) return 'Essa data deixaria a gestação começando no futuro. Confira a data.';
    if (age > MAX_GESTATION_DAYS) return 'Com essa data, a gestação teria mais de 43 semanas. Confira a data.';
    return null;
  },
};
