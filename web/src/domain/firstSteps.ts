// "Primeiros passos": lista que ajuda nos primeiros cadastros e se marca sozinha.
// Lógica pura: recebe contagens do banco e preferências e diz o que já foi feito.

export type FirstStepId = 'bebe' | 'tour' | 'medidas' | 'vacinas' | 'consulta' | 'registro' | 'agenda' | 'copia';

export interface FirstStepsInput {
  /** Medidas de crescimento do bebê ativo. */
  growth: number;
  vaccines: number;
  vaccinesApplied: number;
  appointments: number;
  /** Mamadas, momentos e sintomas registrados. */
  dailyRecords: number;
  tourDone: boolean;
  /** O Google Agenda está disponível nesta versão (há ID do cliente configurado). */
  agendaAvailable: boolean;
  agendaOn: boolean;
  lastBackup: string | null;
}

export interface FirstStep {
  id: FirstStepId;
  label: string;
  hint: string;
  done: boolean;
}

export function firstSteps(input: FirstStepsInput): FirstStep[] {
  const steps: FirstStep[] = [
    { id: 'bebe', label: 'Cadastrar o bebê', hint: 'Feito.', done: true },
    { id: 'tour', label: 'Conhecer as telas', hint: 'Um tour rápido, de 1 minuto.', done: input.tourDone },
    {
      id: 'medidas',
      label: 'Registrar peso e altura',
      hint: 'As medidas do nascimento já valem. Elas aparecem no gráfico, em Bebê.',
      done: input.growth > 0,
    },
    input.vaccines > 0
      ? {
          id: 'vacinas',
          label: 'Marcar as vacinas já tomadas',
          hint: 'Confira a caderneta. Ao nascer, costumam ser a BCG e a Hepatite B.',
          done: input.vaccinesApplied > 0,
        }
      : {
          id: 'vacinas',
          label: 'Adicionar as vacinas',
          hint: 'Em Saúde, você pode usar o calendário sugerido ou cadastrar uma por uma.',
          done: false,
        },
    { id: 'consulta', label: 'Agendar a próxima consulta', hint: 'Com o pediatra ou na unidade de saúde.', done: input.appointments > 0 },
    {
      id: 'registro',
      label: 'Fazer o primeiro registro do dia',
      hint: 'Uma mamada, um momento especial ou um sintoma.',
      done: input.dailyRecords > 0,
    },
  ];
  if (input.agendaAvailable) {
    steps.push({
      id: 'agenda',
      label: 'Ligar lembretes no Google Agenda',
      hint: 'Opcional. Avisos de consultas, vacinas e remédios.',
      done: input.agendaOn,
    });
  }
  steps.push({
    id: 'copia',
    label: 'Fazer uma cópia de segurança',
    hint: 'Os dados ficam só neste aparelho. A cópia evita perder tudo.',
    done: input.lastBackup !== null,
  });
  return steps;
}

export function firstStepsProgress(steps: FirstStep[]): { done: number; total: number } {
  return { done: steps.filter((s) => s.done).length, total: steps.length };
}
