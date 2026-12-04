// Modelo de dados do Crescer Bem (espelha data/model/Entities.kt e Enums.kt do app Android).
//
// Datas e horas são guardadas como texto ISO sem fuso:
//   LocalDate     "2026-11-19"
//   LocalTime     "14:30"
//   LocalDateTime "2026-11-19T14:30"
// O formato ordena corretamente como texto e não depende do fuso do aparelho.

export type LocalDate = string;
export type LocalTime = string;
export type LocalDateTime = string;

/** Tipos de registro do diário. Também identifica o "dono" de uma foto. A ordem importa (ordinal). */
export const RECORD_TYPES = [
  'BABY',
  'MOMENT',
  'VACCINE',
  'APPOINTMENT',
  'HEALTH_EVENT',
  'GROWTH',
  'FEEDING',
  'MEDICATION',
  'SLEEP',
  'DIAPER',
  'TEMPERATURE',
  'ACTIVITY',
  'EXAM',
  // Dono só de fotos do álbum da barriga (ownerId = gestação * 100 + semana, veja domain/bellyAlbum.ts); não é registro da linha do tempo.
  'BELLY',
] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

/** Um período de sono, da hora de dormir à de acordar. O sono em andamento mora no cronômetro (TimerSession). */
export interface Sleep {
  id?: number;
  babyId: number;
  start: LocalDateTime;
  end: LocalDateTime;
  notes?: string | null;
}

/**
 * Uma pergunta que a mãe anotou para fazer ao profissional na próxima consulta, do bebê ou dela. Fica "em aberto" até ela
 * anotar a resposta (na consulta ou na tela de perguntas). É texto livre dela; o app não responde nada.
 */
export interface Question {
  id?: number;
  babyId: number;
  text: string;
  createdAt: LocalDateTime;
  answer?: string | null;
  answeredAt?: LocalDateTime | null;
  /** A consulta em que foi respondida (se a resposta foi dada pelo formulário da consulta). */
  appointmentId?: number | null;
}

/**
 * Um nome que a mãe está pensando para o bebê (lista de nomes da gestação). Significado e origem são o que ela digitar:
 * o app não traz base de nomes. O dono é sempre o perfil da mãe. A nota do parceiro vem da votação por link.
 */
export interface BabyName {
  id?: number;
  babyId: number;
  name: string;
  meaning?: string | null;
  origin?: string | null;
  note?: string | null;
  favorite: boolean;
  /** Nota de 1 a 5 do parceiro, importada de um link de votação. */
  partnerScore?: number | null;
  partnerNote?: string | null;
}

/**
 * Um dia de humor e bem-estar da mãe: o humor (1 a 5), a energia (1 a 3, opcional), se precisou de ajuda e uma nota. Um por
 * dia, só do perfil da mãe, e só dela: fica fora do PDF, dos links e da Agenda. Não é questionário nem diagnóstico.
 */
export interface MoodEntry {
  id?: number;
  babyId: number;
  date: LocalDate;
  mood: number;
  energy?: number | null;
  needsHelp: boolean;
  notes?: string | null;
}

/**
 * Uma carta para o bebê abrir mais tarde. Fica "lacrada" até a data de abrir: a tela só mostra o título e a data. Não é
 * criptografia (o texto está guardado normalmente no aparelho); é só para não ler antes da hora.
 */
export interface Letter {
  id?: number;
  babyId: number;
  writtenAt: LocalDate;
  openOn: LocalDate;
  title: string;
  text: string;
  /** Dia em que a carta foi aberta (a mãe confirmou). */
  openedAt?: LocalDate | null;
}

/** Uma visita que a família recebeu, o presente e se já agradeceu. São nomes de terceiros: ficam só no aparelho. */
export interface Visit {
  id?: number;
  babyId: number;
  date: LocalDate;
  who: string;
  gift?: string | null;
  thanked: boolean;
  notes?: string | null;
}

/** Um dente de leite que já apareceu: o código FDI (51 a 85, veja domain/teeth.ts) e a data. Um registro por dente. */
export interface Tooth {
  id?: number;
  babyId: number;
  code: number;
  date: LocalDate;
}

export const MILK_SIDES = ['LEFT', 'RIGHT', 'BOTH'] as const;
export type MilkSide = (typeof MILK_SIDES)[number];

/** Onde o leite ordenhado foi guardado: geladeira, congelador (ou freezer) ou uso imediato. */
export const MILK_STORAGES = ['FRIDGE', 'FREEZER', 'NOW'] as const;
export type MilkStorage = (typeof MILK_STORAGES)[number];

/** Uma ordenha de leite materno da mãe, com onde foi guardada e, depois, se foi usada ou descartada. */
export interface MilkExpression {
  id?: number;
  /** Dono: o perfil da mãe. */
  babyId: number;
  dateTime: LocalDateTime;
  side: MilkSide;
  ml: number;
  storage: MilkStorage;
  usedAt?: LocalDateTime | null;
  discardedAt?: LocalDateTime | null;
  notes?: string | null;
}

export const EXAM_PERIODS = ['T1', 'T2', 'T3', 'BIRTH', 'OTHER'] as const;
export type ExamPeriodKey = (typeof EXAM_PERIODS)[number];

/**
 * Um exame do pré-natal da mãe: pedido, feito e o resultado como o laboratório entregou (texto livre dela). O app não
 * guarda valores de referência nem interpreta nada. `key` liga ao exame sugerido do catálogo da caderneta, quando veio dele.
 */
export interface Exam {
  id?: number;
  /** Dono: o perfil da mãe. */
  babyId: number;
  key?: string | null;
  name: string;
  period: ExamPeriodKey;
  requestedDate?: LocalDate | null;
  doneDate?: LocalDate | null;
  result?: string | null;
  notes?: string | null;
}

/**
 * O plano de parto da mãe: o que ela marcou do modelo da Caderneta Brasileira da Gestante e o que escreveu. Um por perfil
 * (dono = perfil da mãe). `wishes` são as chaves das opções marcadas (content/birthPlan.ts).
 */
export interface BirthPlan {
  id?: number;
  babyId: number;
  companion?: string | null;
  /** Doula, parteira, enfermeira obstétrica ou obstetriz que ela quer ao lado. */
  support?: string | null;
  preferredName?: string | null;
  wishes: string[];
  other?: string | null;
}

export const GLUCOSE_MOMENTS = ['FASTING', 'BEFORE_MEAL', 'AFTER_1H', 'AFTER_2H', 'OTHER'] as const;
export type GlucoseMoment = (typeof GLUCOSE_MOMENTS)[number];

/** Uma glicemia medida em casa (da gestante que acompanha a glicemia). Valor em mg/dL. */
export interface GlucoseReading {
  id?: number;
  babyId: number;
  dateTime: LocalDateTime;
  mgdl: number;
  moment: GlucoseMoment;
  notes?: string | null;
}

/** A meta máxima (mg/dL) que a equipe passou para um momento, digitada pela mãe. */
export interface GlucoseTarget {
  moment: GlucoseMoment;
  maxMgdl: number;
}

export const CONTACT_KINDS = ['PEDIATRICIAN', 'OBSTETRICIAN', 'MATERNITY', 'MILK_BANK', 'HEALTH_PLAN', 'OTHER'] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

/**
 * Um contato de saúde que a mãe anotou (pediatra, obstetra, maternidade, banco de leite, plano de saúde...). A lista é da
 * família toda (não de um perfil). São dados de terceiros: só o necessário (nome, telefone, endereço, observação).
 * `chosen` marca a maternidade escolhida para o parto (só uma).
 */
export interface Contact {
  id?: number;
  kind: ContactKind;
  name: string;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
  chosen?: boolean;
}

export const ALLERGY_KINDS = ['MEDICATION', 'FOOD', 'OTHER'] as const;
export type AllergyKind = (typeof ALLERGY_KINDS)[number];

/**
 * Uma alergia (ou intolerância) que a mãe anotou, do bebê ou dela: o que causa e, se quiser, a reação. É uma lista do
 * perfil, sem data. O app não conclui nada: só repete o que foi anotado e avisa ao registrar algo de mesmo nome.
 */
export interface Allergy {
  id?: number;
  babyId: number;
  kind: AllergyKind;
  name: string;
  reaction?: string | null;
}

/** Um hábito da rotina diária (banho, passeio, leitura...), do bebê ou da mãe. Escrito por ela; o app não sugere nada clínico. */
export interface RoutineItem {
  id?: number;
  babyId: number;
  text: string;
  /** Posição na lista (menor primeiro). */
  order: number;
  /** Itens escondidos não aparecem em Hoje, mas guardam o histórico. */
  active: boolean;
}

/** "Este hábito foi feito neste dia." Sem a linha, não foi marcado. */
export interface RoutineCheck {
  id?: number;
  babyId: number;
  itemId: number;
  date: LocalDate;
}

/** Atividades cronometradas que viram registro: barriga para baixo (bebê) e exercício do assoalho pélvico (mãe). */
export const ACTIVITY_KINDS = ['TUMMY_TIME', 'PELVIC_FLOOR'] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/** Uma sessão de atividade, do começo ao fim. A que está em andamento mora no cronômetro (TimerSession). */
export interface Activity {
  id?: number;
  babyId: number;
  kind: ActivityKind;
  start: LocalDateTime;
  end: LocalDateTime;
  notes?: string | null;
}

/** Uma medida de temperatura (°C, na axila), do bebê ou da mãe. A curva do dia junta estas com as dos sintomas. */
export interface Temperature {
  id?: number;
  babyId: number;
  dateTime: LocalDateTime;
  celsius: number;
  notes?: string | null;
}

/**
 * Cor das fezes, em palavras (a escala de cores da Caderneta da Criança é uma imagem; o app não a reproduz).
 * Só `PALE` tem aviso: a Caderneta manda procurar com urgência o serviço de saúde se a cor for suspeita.
 */
export const STOOL_COLORS = ['DARK', 'YELLOW', 'GREEN', 'BROWN', 'PALE'] as const;
export type StoolColor = (typeof STOOL_COLORS)[number];

export const STOOL_CONSISTENCIES = ['LIQUID', 'PASTY', 'FIRM', 'HARD'] as const;
export type StoolConsistency = (typeof STOOL_CONSISTENCIES)[number];

/** Uma troca de fralda: xixi, cocô ou os dois. A cor e a consistência só fazem sentido com cocô. */
export interface Diaper {
  id?: number;
  babyId: number;
  dateTime: LocalDateTime;
  pee: boolean;
  poop: boolean;
  stoolColor?: StoolColor | null;
  stoolConsistency?: StoolConsistency | null;
  notes?: string | null;
}

export const MEDICATION_STATUSES = ['SCHEDULED', 'GIVEN', 'SKIPPED'] as const;
export type MedicationStatus = (typeof MEDICATION_STATUSES)[number];

export const SEXES = ['FEMALE', 'MALE'] as const;
export type Sex = (typeof SEXES)[number];

/** Medidas do corpo: peso, altura e perímetro cefálico (a curva da OMS vale para as três, no bebê). */
export const MEASUREMENT_TYPES = ['WEIGHT', 'HEIGHT', 'HEAD_CIRCUMFERENCE'] as const;
export type BodyMeasurementType = (typeof MEASUREMENT_TYPES)[number];

/** Medidas da consulta de pré-natal: pressão (máxima em `value`, mínima em `value2`), altura uterina e batimentos do bebê. */
export const PRENATAL_MEASUREMENT_TYPES = ['BLOOD_PRESSURE', 'UTERINE_HEIGHT', 'FETAL_HEART_RATE'] as const;
export type PrenatalMeasurementType = (typeof PRENATAL_MEASUREMENT_TYPES)[number];

export const ALL_MEASUREMENT_TYPES = [...MEASUREMENT_TYPES, ...PRENATAL_MEASUREMENT_TYPES] as const;
export type MeasurementType = (typeof ALL_MEASUREMENT_TYPES)[number];

/** Status gravado. "Pendente" e "atrasada" são derivados da data (ver vaccineRules). */
export const VACCINE_STATUSES = ['SCHEDULED', 'APPLIED', 'NOT_APPLICABLE'] as const;
export type VaccineStatus = (typeof VACCINE_STATUSES)[number];

export const APPOINTMENT_STATUSES = ['SCHEDULED', 'DONE', 'CANCELED'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const INTENSITIES = ['MILD', 'MODERATE', 'STRONG'] as const;
export type Intensity = (typeof INTENSITIES)[number];

export const SYMPTOMS = [
  'FEVER',
  'COUGH',
  'RUNNY_NOSE',
  'VOMITING',
  'DIARRHEA',
  'COLIC',
  'IRRITABILITY',
  'SLEEP_CHANGES',
  'SKIN_RASH',
  'FEEDING_REFUSAL',
  'BREATHING_DIFFICULTY',
  'OTHER',
] as const;
export type Symptom = (typeof SYMPTOMS)[number];

export const FEEDING_TYPES = ['BREAST_MILK', 'FORMULA', 'FRUIT', 'SOLID_MEAL', 'WATER', 'OTHER'] as const;
export type FeedingType = (typeof FEEDING_TYPES)[number];

export const BREAST_SIDES = ['LEFT', 'RIGHT', 'BOTH'] as const;
export type BreastSide = (typeof BREAST_SIDES)[number];

export const FOOD_TEXTURES = ['PUREE', 'MASHED', 'PIECES'] as const;
export type FoodTexture = (typeof FOOD_TEXTURES)[number];

export const ACCEPTANCES = ['GOOD', 'LITTLE', 'REFUSED'] as const;
export type Acceptance = (typeof ACCEPTANCES)[number];

/** Posição do tipo na lista (equivale ao ordinal do enum no Kotlin). */
export const recordTypeOrdinal = (type: RecordType): number => RECORD_TYPES.indexOf(type);

// Todas as tabelas de registro apontam para o bebê; apagar o bebê apaga tudo que pertence a ele.
// `id` ausente = registro novo (o IndexedDB atribui o número ao salvar).

export interface Baby {
  id?: number;
  name: string;
  birthDate: LocalDate;
  birthTime?: LocalTime | null;
  sex?: Sex | null;
  bloodType?: string | null;
  notes?: string | null;
  /** Índice na paleta BabyPalette (0 = verde-menta padrão). */
  colorIndex: number;
  /** Semanas completas de gestação ao nascer (vem da gestação cadastrada; opcional). */
  gestationalWeeksAtBirth?: number | null;
  /** Texto livre do cartão de emergência: condições e informações importantes para quem for atender (opcional). */
  emergencyNote?: string | null;
  /** Só em memória: o "bebê" é o perfil da mãe (veja domain/owner.ts). Nunca é gravado em `babies`. */
  isMother?: boolean;
}

/** Dono dos registros da mãe: no lugar do id de um bebê, as tabelas guardam este valor. */
export const MOTHER_OWNER = -1;

/** Perfil da mãe (um por navegador). Só o necessário; nenhum documento ou contato. */
export interface Mother {
  id?: number;
  /** Como ela quer ser chamada (pode ser apelido). Opcional. */
  name?: string | null;
  bloodType?: string | null;
  notes?: string | null;
  /** Texto livre do cartão de emergência (opcional). */
  emergencyNote?: string | null;
  /** Altura em cm (opcional): com o peso de antes da gestação dá o IMC. */
  heightCm?: number | null;
  /** Ela acompanha a glicemia em casa (recurso opcional, ligado por ela). */
  tracksGlucose?: boolean;
  /** Metas máximas por momento, como a equipe passou (o app não traz metas padrão). */
  glucoseTargets?: GlucoseTarget[];
  /** Data em que ela volta ao trabalho (opcional). */
  returnToWorkDate?: LocalDate | null;
  /** Meta de estoque de leite até a volta, em ml, digitada por ela (opcional). */
  milkGoalMl?: number | null;
}

export const PREGNANCY_STATUSES = ['ACTIVE', 'BORN', 'ENDED'] as const;
/** Em curso, terminou com o nascimento (bebê já cadastrado) ou o acompanhamento foi encerrado. */
export type PregnancyStatus = (typeof PREGNANCY_STATUSES)[number];

export const DATING_METHODS = ['LMP', 'ULTRASOUND', 'DUE_DATE'] as const;

/** Gestação: o bebê (ou bebês) que ainda não nasceu. A idade gestacional sai de [dueDate]. */
export interface Pregnancy {
  id?: number;
  status: PregnancyStatus;
  /** Apelido do bebê enquanto não nasceu (opcional). */
  babyName?: string | null;
  /** 1 = um bebê; 2 = gêmeos... */
  babiesCount: number;
  /** Como a data foi calculada, para reabrir o formulário do mesmo jeito. */
  method: (typeof DATING_METHODS)[number];
  lmp?: LocalDate | null;
  ultrasoundDate?: LocalDate | null;
  ultrasoundWeeks?: number | null;
  ultrasoundDays?: number | null;
  /** Data provável do parto (sempre preenchida). */
  dueDate: LocalDate;
  notes?: string | null;
  /** Peso em kg de antes da gestação (opcional): com a altura dá o IMC e a faixa de ganho de peso. */
  preWeightKg?: number | null;
  /** Bebês cadastrados a partir desta gestação (status BORN). */
  babyIds?: number[];
  endedAt?: LocalDate | null;
}

export interface GrowthMeasurement {
  id?: number;
  babyId: number;
  date: LocalDate;
  type: MeasurementType;
  /** Peso em kg; altura, perímetro cefálico e altura uterina em cm; pressão máxima em mmHg; batimentos em bpm. */
  value: number;
  /** Só na pressão arterial: a mínima (diastólica), em mmHg. */
  value2?: number | null;
  place?: string | null;
  notes?: string | null;
}

export interface Vaccine {
  id?: number;
  babyId: number;
  name: string;
  dose?: string | null;
  /** Idade recomendada em meses, usada para agrupar. Nulo para vacinas avulsas. */
  recommendedAgeMonths?: number | null;
  scheduledDate?: LocalDate | null;
  appliedDate?: LocalDate | null;
  status: VaccineStatus;
  lot?: string | null;
  place?: string | null;
  reaction?: string | null;
  notes?: string | null;
}

export interface Appointment {
  id?: number;
  babyId: number;
  title: string;
  dateTime: LocalDateTime;
  status: AppointmentStatus;
  professional?: string | null;
  place?: string | null;
  reason?: string | null;
  guidance?: string | null;
  notes?: string | null;
}

export interface HealthEvent {
  id?: number;
  babyId: number;
  dateTime: LocalDateTime;
  symptoms: Symptom[];
  otherSymptom?: string | null;
  intensity: Intensity;
  temperatureCelsius?: number | null;
  duration?: string | null;
  actionsTaken?: string | null;
  soughtCare: boolean;
  notes?: string | null;
}

export interface Feeding {
  id?: number;
  babyId: number;
  dateTime: LocalDateTime;
  type: FeedingType;
  breastSide?: BreastSide | null;
  durationMinutes?: number | null;
  /** Minutos em cada peito, quando a mamada foi cronometrada (a soma é `durationMinutes`). */
  leftMinutes?: number | null;
  rightMinutes?: number | null;
  amountMl?: number | null;
  food?: string | null;
  texture?: FoodTexture | null;
  acceptance?: Acceptance | null;
  /** Primeira vez que o bebê experimenta este alimento. */
  firstTime: boolean;
  reaction?: string | null;
  notes?: string | null;
}

/** Uma dose de medicamento (cada horário agendado ou administrado é uma linha). */
export interface MedicationDose {
  id?: number;
  babyId: number;
  name: string;
  /** Quantidade em texto livre, como na receita (ex.: "5 ml", "10 gotas"). */
  dosage?: string | null;
  scheduledAt: LocalDateTime;
  status: MedicationStatus;
  /** Hora em que foi realmente administrada; só faz sentido com status GIVEN. */
  givenAt?: LocalDateTime | null;
  notes?: string | null;
  /** Doses criadas juntas por uma repetição compartilham este valor. */
  seriesId?: number | null;
}

/** As respostas do relato de parto (todas opcionais). */
export interface BirthStory {
  started?: string;
  who?: string;
  meeting?: string;
  remember?: string;
}

export interface Moment {
  id?: number;
  babyId: number;
  dateTime: LocalDateTime;
  title: string;
  description?: string | null;
  /** Momento especial: o relato de parto (um por bebê) ou a foto do mês (um por mês de vida). */
  kind?: 'BIRTH_STORY' | 'MONTHLY' | null;
  /** Mês de vida (1 a 12) da foto do mês, quando `kind` é MONTHLY. */
  month?: number | null;
  /** As respostas do relato, quando `kind` é BIRTH_STORY. */
  story?: BirthStory | null;
}

/**
 * Foto anexada a qualquer registro. No navegador a imagem fica guardada na própria linha (Blob),
 * dentro do IndexedDB do aparelho. O vínculo é polimórfico (ownerType + ownerId).
 */
export interface Photo {
  id?: number;
  babyId: number;
  ownerType: RecordType;
  ownerId: number;
  blob: Blob;
  addedAt: LocalDateTime;
  caption?: string | null;
}

// ---------------------------------------------------------------------------
// Marcos do desenvolvimento, checklist da maternidade e contadores
// ---------------------------------------------------------------------------

/** Marco do desenvolvimento que a mãe marcou como "já aconteceu" (a lista fica em content/milestones.ts). */
export interface MilestoneRecord {
  id?: number;
  babyId: number;
  /** Identificador do marco no catálogo. */
  key: string;
  achievedDate: LocalDate;
}

export const CHECKLIST_LISTS = ['DOCUMENTS', 'MOTHER_BAG', 'BABY_BAG', 'HOME', 'WORK'] as const;
export type ChecklistList = (typeof CHECKLIST_LISTS)[number];

/**
 * Item de checklist. Sugestões do catálogo só guardam o estado (`key` + `done`); itens da própria mãe
 * guardam o texto. Da mãe, não de um bebê.
 */
export interface ChecklistItem {
  id?: number;
  list: ChecklistList;
  key?: string | null;
  text?: string | null;
  done: boolean;
  /** Sugestão do catálogo que a mãe tirou da lista. */
  hidden?: boolean;
}

export const TRACKER_KINDS = ['CONTRACTIONS', 'MOVEMENTS'] as const;
export type TrackerKind = (typeof TRACKER_KINDS)[number];

/** Uma contração (início e fim) ou um movimento do bebê (só `start`), em milissegundos desde 1970. */
export interface TrackerItem {
  start: number;
  end?: number | null;
}

/** Uma sessão de contagem. Sem `endedAt` ela está em andamento (e sobrevive a recarregar a página). */
export interface TrackerSession {
  id?: number;
  kind: TrackerKind;
  startedAt: number;
  endedAt?: number | null;
  items: TrackerItem[];
}

// ---------------------------------------------------------------------------
// Cronômetros (mamada, sono, barriga para baixo, exercícios)
// ---------------------------------------------------------------------------

export const TIMER_KINDS = ['BREASTFEEDING', 'SLEEP', 'TUMMY_TIME', 'PELVIC_FLOOR'] as const;
export type TimerKind = (typeof TIMER_KINDS)[number];

/** Peito usado num trecho da mamada. */
export type TimerSide = 'LEFT' | 'RIGHT';

/**
 * Um trecho contado: de quando o cronômetro começou (ou voltou da pausa) até a pausa, a troca de lado ou o fim.
 * Sem `end`, o trecho está correndo. `side` só existe na mamada.
 */
export interface TimerSegment {
  start: number;
  end?: number | null;
  side?: TimerSide;
}

/**
 * Um cronômetro em andamento, de um bebê ou da mãe (`babyId`). Só existe enquanto não termina: ao terminar, ele
 * vira o registro de verdade (a mamada, o sono...) e some. Por guardar só horários (milissegundos desde 1970),
 * continua certo se o app for fechado e aberto de novo.
 */
export interface TimerSession {
  id?: number;
  kind: TimerKind;
  babyId: number;
  startedAt: number;
  segments: TimerSegment[];
}

// ---------------------------------------------------------------------------
// Marcas de gravação e lixeira
// ---------------------------------------------------------------------------

/**
 * Marcas que o banco (data/db.ts) põe sozinho em todo registro gravado: um identificador que não se repete
 * entre aparelhos (o `id` numérico se repete) e o momento da última gravação, em milissegundos. Nenhuma
 * tela precisa preenchê-las; elas existem para a sincronização e para trazer registros de outro aparelho.
 */
export interface Stamped {
  uid?: string;
  updatedAt?: number;
}

/** Dias que um registro apagado fica na lixeira antes de sumir de vez. */
export const TRASH_DAYS = 30;

/** Tipos de registro que vão para a lixeira (o bebê não: excluir o bebê é definitivo, com dupla confirmação). */
export type TrashableType = Exclude<RecordType, 'BABY' | 'BELLY'>;

/**
 * Registro apagado, guardado inteiro (a linha e as fotos) por [TRASH_DAYS] dias. Ele sai de verdade da tabela
 * de origem, então nenhuma consulta do app o enxerga; restaurar devolve a linha com o mesmo `id`.
 */
export interface TrashItem {
  id?: number;
  type: TrashableType;
  recordId: number;
  /** Dono do registro: um bebê ou a mãe. Serve para apagar o que sobrou dele quando o perfil é excluído. */
  babyId: number;
  /** Texto curto que identifica o registro na lista da lixeira. */
  label: string;
  deletedAt: number;
  row: Record<string, unknown>;
  photos: Photo[];
}
