// Repositórios: criar, ler, editar e excluir registros. Mesmas regras do app Android
// (data/repo/*.kt): excluir um registro exclui as fotos dele; excluir o bebê exclui tudo dele.

import type { Table } from 'dexie';
import { minutesBetween, now, plusDays, plusMinutes, startOfDay, today } from '../domain/dates';
import { Gestation } from '../domain/gestation';
import { motherOwner } from '../domain/owner';
import { emptyReportData, recordKey, type ReportData } from '../domain/report';
import { diaperToTimelineItem } from '../domain/diaper';
import { activityToTimelineItem } from '../domain/activity';
import { cleanAllergy, hasAllergy, sortedAllergies, type AllergyInput } from '../domain/allergy';
import { CONTACTS_MAX, checkContact, sortedContacts, type ContactInput } from '../domain/contacts';
import { QUESTIONS_MAX, cleanAnswer, cleanQuestionText } from '../domain/questions';
import { BIRTH_STORY_TITLE, birthStoryOf, cleanStory, composeStory, isStoryEmpty, storyDateTime, type StoryKey } from '../domain/birthStory';
import { cleanLetterText, cleanLetterTitle } from '../domain/letters';
import { cleanGift, cleanVisitNotes, cleanWho } from '../domain/visits';
import { isToothCode, validTeeth } from '../domain/teeth';
import { bellyPregnancyOf } from '../domain/bellyAlbum';
import { monthTitle } from '../domain/monthiversary';
import { isPlayable } from '../domain/media';
import { MILK_ML_RANGE } from '../domain/milk';
import { cleanMoodNote, isEnergy, isMood } from '../domain/mood';
import { examDate, examToTimelineItem, sortedExams } from '../domain/exams';
import { cleanOther, cleanPerson, cleanWishes, emptyBirthPlan } from '../domain/birthPlan';
import { cleanTargets, GLUCOSE_NOTE_MAX } from '../domain/glucose';
import { NAME_LIMITS, cleanMeaning, cleanNameText, cleanNote, cleanOrigin, matchVotes, sameName, type Vote } from '../domain/names';
import type { SearchData } from '../domain/search';
import { ROUTINE_ITEMS_MAX, cleanRoutineText, hasRoutineItem, sortedItems } from '../domain/routine';
import { sleepMinutes, sleepToTimelineItem } from '../domain/sleep';
import { temperatureToTimelineItem } from '../domain/temperature';
import { breastfeedingResult, finish, localDateTimeOf, startedAtLocal, startSession } from '../domain/timers';
import { isTrashExpired, trashLabel } from '../domain/trash';
import {
  appointmentToTimelineItem,
  feedingToTimelineItem,
  growthToTimelineItem,
  healthToTimelineItem,
  medicationReferenceTime,
  medicationToTimelineItem,
  momentToTimelineItem,
  sortedChronologically,
  vaccineToTimelineItem,
  type TimelineItem,
} from '../domain/timeline';
import { PregnancyVaccines, VaccineSchedule, vaccineReferenceDate } from '../domain/vaccineRules';
import type {
  Activity,
  Allergy,
  Appointment,
  Baby,
  ChecklistItem,
  ChecklistList,
  Contact,
  Diaper,
  Feeding,
  GrowthMeasurement,
  HealthEvent,
  LocalDate,
  LocalDateTime,
  MedicationDose,
  Moment,
  MilestoneRecord,
  Mother,
  Photo,
  Pregnancy,
  Question,
  BabyName,
  BirthPlan,
  Exam,
  Letter,
  MilkExpression,
  Visit,
  Tooth,
  MoodEntry,
  GlucoseReading,
  GlucoseTarget,
  RecordType,
  RoutineCheck,
  RoutineItem,
  Sleep,
  Temperature,
  TimerKind,
  TimerSession,
  TimerSide,
  TrackerItem,
  TrackerKind,
  TrackerSession,
  TrashItem,
  TrashableType,
  Vaccine,
} from '../domain/types';
import { MOTHER_OWNER } from '../domain/types';
import { db as defaultDb, type CrescerBemDB } from './db';
import { Prefs } from './prefs';

const cmp = (a: string | number, b: string | number): number => (a < b ? -1 : a > b ? 1 : 0);
const save = async <T extends { id?: number }>(table: { add(i: T): Promise<number>; put(i: T): Promise<number> }, item: T) =>
  item.id === undefined ? table.add(item) : table.put(item);
const byDateDescIdDesc = <T extends { id?: number }>(key: (item: T) => string) => (a: T, b: T) =>
  cmp(key(b), key(a)) || (b.id ?? 0) - (a.id ?? 0);
const byDateAscIdAsc = <T extends { id?: number }>(key: (item: T) => string) => (a: T, b: T) =>
  cmp(key(a), key(b)) || (a.id ?? 0) - (b.id ?? 0);

export interface FoodTried {
  food: string;
  firstDateTime: LocalDateTime;
}

export function createRepos(db: CrescerBemDB = defaultDb) {
  // --- Bebês ---

  const babies = {
    /** Mais novo primeiro (nascimento decrescente), depois por id. */
    async list(): Promise<Baby[]> {
      const all = await db.babies.toArray();
      return all.sort((a, b) => cmp(b.birthDate, a.birthDate) || (a.id ?? 0) - (b.id ?? 0));
    },

    get: (id: number): Promise<Baby | undefined> => db.babies.get(id),

    /**
     * Perfil selecionado: um bebê ou, se a mãe escolheu "Você" (ou ainda não há bebês), o perfil da mãe.
     * Se o escolhido não existe mais, usa o primeiro bebê.
     */
    resolveActive(list: Baby[], activeId: number | null, mother?: Mother | null): Baby | null {
      if (mother && (activeId === MOTHER_OWNER || list.length === 0)) return motherOwner(mother);
      return list.find((b) => b.id === activeId) ?? list[0] ?? null;
    },

    /** Primeira cor da paleta ainda não usada por outro bebê; se todas estiverem em uso, recomeça pela ordem. */
    async nextColorIndex(paletteSize: number): Promise<number> {
      const all = await db.babies.toArray();
      const used = new Set(all.map((b) => b.colorIndex));
      for (let i = 0; i < paletteSize; i++) if (!used.has(i)) return i;
      return all.length % paletteSize;
    },

    /** Salva e, se for um bebê novo, já o deixa ativo. Retorna o id. */
    async save(baby: Baby): Promise<number> {
      if (baby.id !== undefined) {
        await db.babies.put(baby);
        return baby.id;
      }
      const id = await db.babies.add(baby);
      Prefs.setActiveBabyId(id);
      return id;
    },

    /** Exclui o bebê e tudo que pertence a ele (registros e fotos), numa única transação. */
    async delete(baby: Baby): Promise<void> {
      if (baby.id === undefined) return;
      const id = baby.id;
      await db.transaction('rw', db.allTables, async () => {
        for (const table of db.recordTables) await table.where('babyId').equals(id).delete();
        // Excluir o bebê é definitivo: o que dele estava na lixeira vai junto.
        await db.trash.where('babyId').equals(id).delete();
        await db.babies.delete(id);
      });
      if (Prefs.getActiveBabyId() === id) Prefs.setActiveBabyId(null);
    },
  };

  // --- Mãe e gestação ---

  const mother = {
    get: (): Promise<Mother | undefined> => db.mother.toCollection().first(),

    /** Um perfil só: salva sempre sobre o mesmo registro. */
    async save(value: Mother): Promise<void> {
      const existing = await db.mother.toCollection().first();
      await db.mother.put({ ...value, id: existing?.id ?? 1 });
    },
  };

  const pregnancies = {
    /** Gestação em curso (a mais recente, se por algum motivo houver mais de uma). */
    async active(): Promise<Pregnancy | undefined> {
      const list = await db.pregnancies.where('status').equals('ACTIVE').toArray();
      return list.sort((a, b) => (b.id ?? 0) - (a.id ?? 0))[0];
    },

    get: (id: number): Promise<Pregnancy | undefined> => db.pregnancies.get(id),

    /** A gestação mais recente (em curso, que virou nascimento ou encerrada), para os relatórios. */
    async latest(): Promise<Pregnancy | undefined> {
      return (await db.pregnancies.toArray()).sort((a, b) => (b.id ?? 0) - (a.id ?? 0))[0];
    },

    /** A gestação de onde o bebê nasceu, se ela foi cadastrada no app (para a jornada). */
    async forBaby(babyId: number): Promise<Pregnancy | undefined> {
      return (await db.pregnancies.toArray()).find((p) => p.babyIds?.includes(babyId));
    },

    /** Salva a gestação; uma nova encerra qualquer outra que estivesse em curso. */
    async save(value: Pregnancy): Promise<number> {
      return db.transaction('rw', db.pregnancies, async () => {
        if (value.id === undefined && value.status === 'ACTIVE') {
          const open = await db.pregnancies.where('status').equals('ACTIVE').toArray();
          for (const p of open) await db.pregnancies.put({ ...p, status: 'ENDED', endedAt: today() });
        }
        return save(db.pregnancies, value);
      });
    },

    /** Encerra o acompanhamento sem apagar nada. */
    async end(value: Pregnancy): Promise<void> {
      await db.pregnancies.put({ ...value, status: 'ENDED', endedAt: today() });
    },

    /** Apaga a gestação, o perfil da mãe e os registros e fotos dela (os bebês já cadastrados continuam). */
    async deleteAll(): Promise<void> {
      await db.transaction('rw', db.allTables, async () => {
        for (const table of db.recordTables) await table.where('babyId').equals(MOTHER_OWNER).delete();
        await db.trash.where('babyId').equals(MOTHER_OWNER).delete();
        await db.pregnancies.clear();
        await db.mother.clear();
        await db.checklist.clear();
        await db.trackers.clear();
      });
      if (Prefs.getActiveBabyId() === MOTHER_OWNER) Prefs.setActiveBabyId(null);
    },

    /**
     * "O bebê nasceu": cadastra um bebê para cada criança da gestação (com a idade gestacional ao nascer),
     * encerra a gestação e, se pedido, já adiciona o calendário de vacinas. Retorna os ids dos bebês.
     */
    async giveBirth(
      pregnancy: Pregnancy,
      births: { name: string; birthDate: string; birthTime?: string | null }[],
      addVaccines: boolean,
    ): Promise<number[]> {
      const ids: number[] = [];
      await db.transaction('rw', db.babies, db.vaccines, db.pregnancies, async () => {
        const used = new Set((await db.babies.toArray()).map((b) => b.colorIndex));
        for (const birth of births) {
          let colorIndex = 0;
          while (used.has(colorIndex) && colorIndex < 7) colorIndex++;
          used.add(colorIndex);
          const baby: Baby = {
            name: birth.name,
            birthDate: birth.birthDate,
            birthTime: birth.birthTime || null,
            colorIndex,
            gestationalWeeksAtBirth: Gestation.weeksAtBirth(pregnancy.dueDate, birth.birthDate),
          };
          const id = await db.babies.add(baby);
          ids.push(id);
          if (addVaccines) await records.addSuggestedVaccines({ ...baby, id });
        }
        await db.pregnancies.put({ ...pregnancy, status: 'BORN', babyIds: ids, endedAt: births[0].birthDate });
      });
      Prefs.setActiveBabyId(ids[0]);
      return ids;
    },
  };

  // --- Marcos do desenvolvimento (do bebê) ---

  const milestones = {
    list: (babyId: number): Promise<MilestoneRecord[]> => db.milestones.where('babyId').equals(babyId).toArray(),

    /** Marca o marco como acontecido em [achievedDate]; marcar de novo só troca a data. */
    async set(babyId: number, key: string, achievedDate: LocalDate): Promise<void> {
      const same = (await db.milestones.where('babyId').equals(babyId).toArray()).filter((m) => m.key === key);
      if (same.length > 0) await db.milestones.put({ ...same[0], achievedDate });
      else await db.milestones.add({ babyId, key, achievedDate });
    },

    async clear(babyId: number, key: string): Promise<void> {
      await db.milestones.where('babyId').equals(babyId).filter((m) => m.key === key).delete();
    },
  };

  // --- Checklist da maternidade e do enxoval (da mãe) ---

  const checklist = {
    list: (): Promise<ChecklistItem[]> => db.checklist.toArray(),

    /** Marca ou desmarca uma sugestão do catálogo (a linha só passa a existir quando ela é tocada). */
    async setCatalogDone(list: ChecklistList, key: string, done: boolean): Promise<void> {
      const row = (await db.checklist.where('list').equals(list).toArray()).find((r) => r.key === key);
      if (row) await db.checklist.put({ ...row, done, hidden: false });
      else await db.checklist.add({ list, key, done });
    },

    /** Tira uma sugestão da lista (dá para trazer de volta com restoreHidden). */
    async hideCatalog(list: ChecklistList, key: string): Promise<void> {
      const row = (await db.checklist.where('list').equals(list).toArray()).find((r) => r.key === key);
      if (row) await db.checklist.put({ ...row, done: false, hidden: true });
      else await db.checklist.add({ list, key, done: false, hidden: true });
    },

    /** Traz de volta as sugestões tiradas, desmarcadas. */
    async restoreHidden(): Promise<void> {
      await db.checklist.filter((r) => !!r.key && !!r.hidden).delete();
    },

    /** Item próprio da mãe. Texto vazio não entra. Retorna o id, ou null. */
    async addCustom(list: ChecklistList, text: string): Promise<number | null> {
      const clean = text.trim().slice(0, 160);
      if (clean === '') return null;
      return db.checklist.add({ list, text: clean, done: false });
    },

    async setDone(id: number, done: boolean): Promise<void> {
      await db.checklist.update(id, { done });
    },

    remove: (id: number) => db.checklist.delete(id),
  };

  // --- Contadores (contrações e movimentos do bebê) ---

  const trackers = {
    /** A contagem em andamento deste tipo (a mais recente, se por algum motivo houver mais de uma). */
    async active(kind: TrackerKind): Promise<TrackerSession | undefined> {
      const rows = await db.trackers.where('kind').equals(kind).toArray();
      return rows.filter((r) => r.endedAt == null).sort((a, b) => b.startedAt - a.startedAt)[0];
    },

    /** Contagens já encerradas, a mais recente primeiro. */
    async history(kind: TrackerKind, limit = 20): Promise<TrackerSession[]> {
      const rows = await db.trackers.where('kind').equals(kind).toArray();
      return rows
        .filter((r) => r.endedAt != null)
        .sort((a, b) => b.startedAt - a.startedAt)
        .slice(0, limit);
    },

    /** Devolve a contagem em andamento ou começa uma nova em [at] (milissegundos). */
    async start(kind: TrackerKind, at: number): Promise<TrackerSession> {
      const open = await trackers.active(kind);
      if (open) return open;
      const session: TrackerSession = { kind, startedAt: at, items: [] };
      const id = await db.trackers.add(session);
      return { ...session, id };
    },

    save: (session: TrackerSession) => save(db.trackers, session),

    /** Troca os itens da contagem (nova contração, fim da contração, novo movimento, desfazer). */
    async setItems(session: TrackerSession, items: TrackerItem[]): Promise<TrackerSession> {
      const next = { ...session, items };
      await db.trackers.put(next);
      return next;
    },

    /** Encerra a contagem em [at]. Sem nenhum item, ela não vale a pena guardar e é apagada. */
    async finish(session: TrackerSession, at: number): Promise<void> {
      if (session.items.length === 0) {
        if (session.id !== undefined) await db.trackers.delete(session.id);
        return;
      }
      // Uma contração ainda aberta termina junto com a contagem.
      const items = session.items.map((i, index) => (index === session.items.length - 1 && i.end == null && session.kind === 'CONTRACTIONS' ? { ...i, end: at } : i));
      await db.trackers.put({ ...session, items, endedAt: at });
    },

    delete: (id: number) => db.trackers.delete(id),
  };

  // --- Fotos ---

  const photos = {
    forOwner: async (type: RecordType, ownerId: number): Promise<Photo[]> =>
      (await db.photos.where('[ownerType+ownerId]').equals([type, ownerId]).toArray()).sort(
        byDateAscIdAsc((p) => p.addedAt),
      ),

    /** Deixa o registro com exatamente as fotos [keepIds] mais as [added]: apaga as removidas e grava as novas. */
    async sync(
      babyId: number,
      type: RecordType,
      ownerId: number,
      keepIds: number[],
      added: Blob[],
    ): Promise<void> {
      const existing = await photos.forOwner(type, ownerId);
      const toDelete = existing.filter((p) => !keepIds.includes(p.id!)).map((p) => p.id!);
      if (toDelete.length > 0) await db.photos.bulkDelete(toDelete);
      // Na listagem, fotos do mesmo minuto ficam na ordem de inclusão (desempate pelo id).
      const addedAt = now();
      for (const blob of added) await db.photos.add({ babyId, ownerType: type, ownerId, blob, addedAt });
    },

    deleteFor: async (type: RecordType, ownerId: number): Promise<void> => {
      await db.photos.where('[ownerType+ownerId]').equals([type, ownerId]).delete();
    },

    /** Fotos agrupadas por registro (chave "TIPO:id"); o tipo BABY não entra. */
    async idsByOwner(babyId: number): Promise<Record<string, number[]>> {
      const all = (await db.photos.where('babyId').equals(babyId).toArray()).sort(byDateAscIdAsc((p) => p.addedAt));
      const result: Record<string, number[]> = {};
      for (const p of all) {
        if (p.ownerType === 'BABY' || p.ownerType === 'BELLY') continue; // as fotos do álbum da barriga não são de um registro
        if (isPlayable(p.blob.type)) continue; // áudio e vídeo não vão para o PDF nem para o livro
        (result[recordKey(p.ownerType, p.ownerId)] ??= []).push(p.id!);
      }
      return result;
    },

    get: (id: number): Promise<Photo | undefined> => db.photos.get(id),

    /** As fotos de um tipo de dono do perfil, da mais antiga para a mais nova. No álbum da barriga, só as da gestação pedida. */
    async forType(babyId: number, type: RecordType, pregnancyId?: number): Promise<Photo[]> {
      const all = (await db.photos.where('babyId').equals(babyId).toArray()).filter((p) => p.ownerType === type);
      const scoped = pregnancyId === undefined ? all : all.filter((p) => bellyPregnancyOf(p.ownerId) === pregnancyId);
      return scoped.sort(byDateAscIdAsc((p) => p.addedAt));
    },
  };

  // --- Cronômetros (mamada, sono, barriga para baixo, exercícios) ---

  const timers = {
    /** O cronômetro em andamento deste tipo para este perfil (o mais recente, se por algum motivo houver mais de um). */
    async active(kind: TimerKind, babyId: number): Promise<TimerSession | undefined> {
      const rows = await db.timers.where('babyId').equals(babyId).filter((t) => t.kind === kind).toArray();
      return rows.sort((a, b) => b.startedAt - a.startedAt)[0];
    },

    /** Devolve o cronômetro em andamento ou começa um novo em [at] (milissegundos). Só há um por tipo e perfil. */
    async start(kind: TimerKind, babyId: number, at: number, side?: TimerSide): Promise<TimerSession> {
      const open = await timers.active(kind, babyId);
      if (open) return open;
      const session = startSession(kind, babyId, at, side);
      return { ...session, id: await db.timers.add(session) };
    },

    /** Grava a sessão depois de pausar, continuar ou trocar de lado. */
    save: (session: TimerSession): Promise<number> => save(db.timers, session),

    /** Descarta o cronômetro sem registrar nada. */
    discard: (id: number): Promise<void> => db.timers.delete(id),

    /**
     * Termina a mamada: grava o registro (começou na hora em que o cronômetro foi ligado, com o lado e os minutos
     * de cada peito) e apaga o cronômetro, numa transação só. Retorna o id da mamada.
     */
    async finishBreastfeeding(session: TimerSession, at: number): Promise<{ feedingId: number; result: ReturnType<typeof breastfeedingResult> }> {
      const done = finish(session, at);
      const result = breastfeedingResult(done, at);
      const feedingId = await db.transaction('rw', db.feedings, db.timers, async () => {
        const id = await db.feedings.add({
          babyId: session.babyId,
          dateTime: startedAtLocal(session),
          type: 'BREAST_MILK',
          firstTime: false,
          ...result,
        });
        if (session.id !== undefined) await db.timers.delete(session.id);
        return id;
      });
      return { feedingId, result };
    },

    /**
     * Termina uma atividade (barriga para baixo, assoalho pélvico): grava a sessão (do começo do cronômetro até agora)
     * e apaga o cronômetro, numa transação só.
     */
    async finishActivity(session: TimerSession, at: number): Promise<{ activityId: number; minutes: number }> {
      const kind = session.kind as Activity['kind'];
      const start = startedAtLocal(session);
      let end = localDateTimeOf(at);
      if (end <= start) end = plusMinutes(start, 1);
      const activity: Activity = { babyId: session.babyId, kind, start, end };
      const activityId = await db.transaction('rw', db.activities, db.timers, async () => {
        const id = await db.activities.add(activity);
        if (session.id !== undefined) await db.timers.delete(session.id);
        return id;
      });
      return { activityId, minutes: Math.max(0, minutesBetween(start, end)) };
    },

    /**
     * Termina o sono ("acordou"): grava o período (da hora em que o cronômetro foi ligado até agora) e apaga o
     * cronômetro, numa transação só. Sono de menos de 1 minuto conta 1 minuto, para o registro valer.
     */
    async finishSleep(session: TimerSession, at: number): Promise<{ sleepId: number; minutes: number }> {
      const start = startedAtLocal(session);
      let end = localDateTimeOf(at);
      if (end <= start) end = plusMinutes(start, 1);
      const sleep: Sleep = { babyId: session.babyId, start, end };
      const sleepId = await db.transaction('rw', db.sleeps, db.timers, async () => {
        const id = await db.sleeps.add(sleep);
        if (session.id !== undefined) await db.timers.delete(session.id);
        return id;
      });
      return { sleepId, minutes: sleepMinutes(sleep) };
    },
  };

  // --- Perguntas para a consulta (por perfil) ---

  const questions = {
    list: async (babyId: number): Promise<Question[]> => db.questions.where('babyId').equals(babyId).toArray(),

    /** Anota uma pergunta. Retorna o id, ou null se o texto ficou vazio ou a lista está cheia. */
    async add(babyId: number, text: string, at: LocalDateTime = now()): Promise<number | null> {
      const clean = cleanQuestionText(text);
      if (!clean) return null;
      if ((await db.questions.where('babyId').equals(babyId).count()) >= QUESTIONS_MAX) return null;
      return db.questions.add({ babyId, text: clean, createdAt: at });
    },

    /** Troca o texto de uma pergunta. Retorna false se ficou vazio ou ela não existe. */
    async rename(id: number, text: string): Promise<boolean> {
      const clean = cleanQuestionText(text);
      if (!clean || !(await db.questions.get(id))) return false;
      await db.questions.update(id, { text: clean });
      return true;
    },

    /** Anota a resposta (opcionalmente ligada à consulta em que foi dada). Resposta vazia não faz nada. */
    async answer(id: number, answer: string, appointmentId: number | null = null, at: LocalDateTime = now()): Promise<boolean> {
      const clean = cleanAnswer(answer);
      if (!clean || !(await db.questions.get(id))) return false;
      await db.questions.update(id, { answer: clean, answeredAt: at, appointmentId });
      return true;
    },

    /** Volta a pergunta para "em aberto" (apaga a resposta). */
    reopen: (id: number) => db.questions.update(id, { answer: null, answeredAt: null, appointmentId: null }),

    remove: (id: number): Promise<void> => db.questions.delete(id),
  };

  // --- Lista de nomes do bebê (do perfil da mãe) ---

  const names = {
    list: async (ownerId: number): Promise<BabyName[]> => db.babyNames.where('babyId').equals(ownerId).toArray(),

    /** Anota um nome. Não repete nome já existente (sem diferença de acento ou maiúsculas) e respeita o limite da lista. */
    async add(ownerId: number, input: { name: string; meaning?: string | null; origin?: string | null; note?: string | null; favorite?: boolean }): Promise<{ ok: true; id: number } | { ok: false; reason: 'EMPTY' | 'FULL' | 'DUPLICATE' }> {
      const name = cleanNameText(input.name);
      if (!name) return { ok: false, reason: 'EMPTY' };
      const all = await db.babyNames.where('babyId').equals(ownerId).toArray();
      if (all.length >= NAME_LIMITS.names) return { ok: false, reason: 'FULL' };
      if (all.some((n) => sameName(n.name, name))) return { ok: false, reason: 'DUPLICATE' };
      const id = await db.babyNames.add({ babyId: ownerId, name, meaning: cleanMeaning(input.meaning), origin: cleanOrigin(input.origin), note: cleanNote(input.note), favorite: input.favorite === true });
      return { ok: true, id };
    },

    /** Edita um nome (a nota do parceiro continua). Recusa nome vazio ou igual a outro da lista. */
    async update(id: number, input: { name: string; meaning?: string | null; origin?: string | null; note?: string | null }): Promise<'OK' | 'EMPTY' | 'DUPLICATE' | 'MISSING'> {
      const current = await db.babyNames.get(id);
      if (!current) return 'MISSING';
      const name = cleanNameText(input.name);
      if (!name) return 'EMPTY';
      const all = await db.babyNames.where('babyId').equals(current.babyId).toArray();
      if (all.some((n) => n.id !== id && sameName(n.name, name))) return 'DUPLICATE';
      await db.babyNames.update(id, { name, meaning: cleanMeaning(input.meaning), origin: cleanOrigin(input.origin), note: cleanNote(input.note) });
      return 'OK';
    },

    setFavorite: (id: number, favorite: boolean) => db.babyNames.update(id, { favorite }),

    remove: (id: number): Promise<void> => db.babyNames.delete(id),

    /** Guarda as notas do parceiro nos nomes que ele votou (liga pelo texto do nome). Devolve quantos nomes receberam nota. */
    async applyVotes(ownerId: number, votes: Vote[]): Promise<number> {
      const all = await db.babyNames.where('babyId').equals(ownerId).toArray();
      const { matched } = matchVotes(all, votes);
      for (const { name, vote } of matched) await db.babyNames.update(name.id!, { partnerScore: vote.s, partnerNote: cleanNote(vote.x) });
      return matched.length;
    },
  };

  // --- Cartas para o bebê (lacradas até o dia de abrir) ---

  const letters = {
    list: (babyId: number): Promise<Letter[]> => db.letters.where('babyId').equals(babyId).toArray(),

    /** Guarda (ou troca) uma carta, limpando título e texto. Devolve false se faltar título, texto ou o dia de abrir. */
    async save(item: Letter): Promise<boolean> {
      const title = cleanLetterTitle(item.title);
      const text = cleanLetterText(item.text);
      if (!title || !text || !item.openOn) return false;
      await save(db.letters, { ...item, title, text });
      return true;
    },

    /** A mãe abriu a carta (no dia ou antes da hora, a pedido dela). */
    open: (id: number, day: LocalDate = today()) => db.letters.update(id, { openedAt: day }),

    remove: (id: number): Promise<void> => db.letters.delete(id),
  };

  // --- Visitas e presentes (por bebê; nomes de terceiros ficam só no aparelho) ---

  const visits = {
    list: (babyId: number): Promise<Visit[]> => db.visits.where('babyId').equals(babyId).toArray(),

    async save(item: Visit): Promise<boolean> {
      const who = cleanWho(item.who);
      if (!who || !item.date) return false;
      await save(db.visits, { ...item, who, gift: cleanGift(item.gift), notes: cleanVisitNotes(item.notes), thanked: item.thanked === true });
      return true;
    },

    setThanked: (id: number, thanked: boolean) => db.visits.update(id, { thanked }),

    remove: (id: number): Promise<void> => db.visits.delete(id),
  };

  // --- Dentes de leite (por bebê: a data em que cada um dos 20 apareceu) ---

  const teeth = {
    list: async (babyId: number): Promise<Tooth[]> => validTeeth(await db.teeth.where('babyId').equals(babyId).toArray()),

    /** Marca (ou troca a data de) um dente. Um registro por dente: se houver repetido de uma cópia antiga, os extras saem. */
    async mark(babyId: number, code: number, date: LocalDate): Promise<boolean> {
      if (!isToothCode(code) || !date) return false;
      const same = (await db.teeth.where('babyId').equals(babyId).toArray()).filter((t) => t.code === code);
      const [first, ...extra] = same;
      await save(db.teeth, { ...(first ?? {}), babyId, code, date });
      for (const t of extra) await db.teeth.delete(t.id!);
      return true;
    },

    /** Desmarca o dente (apaga o registro; não vai para a lixeira, porque é só uma data). */
    async unmark(babyId: number, code: number): Promise<void> {
      await db.teeth.where('babyId').equals(babyId).and((t) => t.code === code).delete();
    },
  };

  // --- Ordenha e estoque de leite materno (do perfil da mãe) ---

  const milk = {
    list: async (ownerId: number): Promise<MilkExpression[]> => (await db.milkExpressions.where('babyId').equals(ownerId).toArray()).sort((a, b) => (a.dateTime < b.dateTime ? 1 : a.dateTime > b.dateTime ? -1 : (b.id ?? 0) - (a.id ?? 0))),

    /** Guarda (ou troca) uma ordenha. Devolve false se os ml não forem um inteiro possível. */
    async save(item: MilkExpression): Promise<boolean> {
      if (!Number.isInteger(item.ml) || item.ml < MILK_ML_RANGE.min || item.ml > MILK_ML_RANGE.max) return false;
      await save(db.milkExpressions, { ...item, notes: item.notes?.trim().slice(0, 200) || null });
      return true;
    },

    /** Marca como usado (dá baixa no estoque). */
    markUsed: (id: number, at: LocalDateTime = now()) => db.milkExpressions.update(id, { usedAt: at, discardedAt: null }),

    /** Marca como descartado (o leite que venceu ou sobrou). */
    markDiscarded: (id: number, at: LocalDateTime = now()) => db.milkExpressions.update(id, { discardedAt: at, usedAt: null }),

    /** Volta ao estoque (desfaz "usado" ou "descartado"). */
    reopen: (id: number) => db.milkExpressions.update(id, { usedAt: null, discardedAt: null }),

    remove: (id: number): Promise<void> => db.milkExpressions.delete(id),
  };

  // --- Humor e bem-estar (um registro por dia, do perfil da mãe) ---

  const moods = {
    list: async (ownerId: number): Promise<MoodEntry[]> => (await db.moods.where('babyId').equals(ownerId).toArray()).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),

    /** Guarda o dia (um por data: guardar de novo troca o registro). Devolve false se o humor não for de 1 a 5. */
    async saveDay(ownerId: number, date: LocalDate, input: { mood: number; energy?: number | null; needsHelp: boolean; notes?: string | null }): Promise<boolean> {
      if (!isMood(input.mood)) return false;
      const existing = (await db.moods.where('babyId').equals(ownerId).toArray()).find((m) => m.date === date);
      const value: MoodEntry = { ...(existing ?? {}), babyId: ownerId, date, mood: input.mood, energy: isEnergy(input.energy) ? input.energy : null, needsHelp: input.needsHelp === true, notes: cleanMoodNote(input.notes) };
      await save(db.moods, value);
      return true;
    },

    remove: (id: number): Promise<void> => db.moods.delete(id),
  };

  // --- Plano de parto (um por perfil da mãe) ---

  const birthPlans = {
    /** O plano guardado, ou um plano vazio se ainda não existe. */
    async get(ownerId: number): Promise<BirthPlan> {
      return (await db.birthPlans.where('babyId').equals(ownerId).first()) ?? emptyBirthPlan(ownerId);
    },

    /** Guarda o plano (sempre sobre o mesmo registro), limpando os textos e as opções. */
    async save(ownerId: number, input: { companion?: string | null; support?: string | null; preferredName?: string | null; wishes: string[]; other?: string | null }): Promise<void> {
      const existing = await db.birthPlans.where('babyId').equals(ownerId).first();
      const value: BirthPlan = { ...(existing ?? {}), babyId: ownerId, companion: cleanPerson(input.companion), support: cleanPerson(input.support), preferredName: cleanPerson(input.preferredName), wishes: cleanWishes(input.wishes), other: cleanOther(input.other) };
      await save(db.birthPlans, value);
    },

    /** Apaga o plano (o perfil da mãe e o app continuam). */
    async clear(ownerId: number): Promise<void> {
      await db.birthPlans.where('babyId').equals(ownerId).delete();
    },
  };

  // --- Glicemia em casa (do perfil da mãe) ---

  const glucose = {
    list: async (ownerId: number): Promise<GlucoseReading[]> => (await db.glucose.where('babyId').equals(ownerId).toArray()).sort(byDateDescIdDesc((g) => g.dateTime)),

    /** Guarda (ou troca) uma medida. A observação é cortada no limite. */
    save: (item: GlucoseReading): Promise<number> => save(db.glucose, { ...item, notes: item.notes ? item.notes.trim().slice(0, GLUCOSE_NOTE_MAX) || null : null }),

    remove: (id: number): Promise<void> => db.glucose.delete(id),

    /** Liga ou desliga o acompanhamento (os dados continuam guardados). Cria o perfil da mãe se ainda não existir. */
    async setTracking(on: boolean): Promise<void> {
      const current = await mother.get();
      await mother.save({ ...(current ?? {}), tracksGlucose: on });
    },

    /** Guarda as metas máximas digitadas pela mãe (uma por momento; valor ausente tira a meta). */
    async setTargets(targets: GlucoseTarget[]): Promise<void> {
      const current = await mother.get();
      await mother.save({ ...(current ?? {}), glucoseTargets: cleanTargets(targets) });
    },
  };

  // --- Contatos de saúde (lista da família) ---

  const contacts = {
    list: async (): Promise<Contact[]> => sortedContacts(await db.contacts.toArray()),

    /** Acrescenta. Retorna { id } ou { error } em linguagem simples (nome vazio, telefone inválido, lista cheia). */
    async add(input: ContactInput): Promise<{ id: number } | { error: string }> {
      const checked = checkContact(input);
      if (!checked.ok) return { error: checked.error };
      if ((await db.contacts.count()) >= CONTACTS_MAX) return { error: `A lista aceita até ${CONTACTS_MAX} contatos.` };
      return { id: await db.contacts.add({ ...checked.value }) };
    },

    /** Troca os dados de um contato (a maternidade escolhida só continua escolhida se ele ainda for uma maternidade). */
    async update(id: number, input: ContactInput): Promise<{ ok: true } | { error: string }> {
      const checked = checkContact(input);
      if (!checked.ok) return { error: checked.error };
      const current = await db.contacts.get(id);
      if (!current) return { error: 'Esse contato não existe mais.' };
      await db.contacts.update(id, { ...checked.value, chosen: checked.value.kind === 'MATERNITY' ? current.chosen === true : false });
      return { ok: true };
    },

    remove: (id: number): Promise<void> => db.contacts.delete(id),

    /** Escolhe esta maternidade para o parto (só uma de cada vez). Escolher a que já é a escolhida tira a escolha. */
    async toggleChosenMaternity(id: number): Promise<void> {
      await db.transaction('rw', db.contacts, async () => {
        const target = await db.contacts.get(id);
        if (!target || target.kind !== 'MATERNITY') return;
        const wasChosen = target.chosen === true;
        for (const other of await db.contacts.where('kind').equals('MATERNITY').toArray()) {
          if (other.chosen) await db.contacts.update(other.id!, { chosen: false });
        }
        if (!wasChosen) await db.contacts.update(id, { chosen: true });
      });
    },
  };

  // --- Alergias (lista do perfil) ---

  const allergies = {
    list: async (babyId: number): Promise<Allergy[]> => sortedAllergies(await db.allergies.where('babyId').equals(babyId).toArray()),

    /** Acrescenta. Retorna o id, ou null se o nome ficou vazio ou a mesma alergia já está na lista. */
    async add(babyId: number, input: AllergyInput): Promise<number | null> {
      const clean = cleanAllergy(input);
      if (!clean) return null;
      if (hasAllergy(await allergies.list(babyId), clean)) return null;
      return db.allergies.add({ babyId, ...clean });
    },

    /** Troca os dados de uma alergia. Retorna false se o nome ficou vazio ou repete outra da lista. */
    async update(id: number, input: AllergyInput): Promise<boolean> {
      const clean = cleanAllergy(input);
      const current = await db.allergies.get(id);
      if (!clean || !current) return false;
      if (hasAllergy(await allergies.list(current.babyId), clean, id)) return false;
      await db.allergies.update(id, clean);
      return true;
    },

    remove: (id: number): Promise<void> => db.allergies.delete(id),
  };

  // --- Rotina diária (hábitos e marcações por dia) ---

  const routine = {
    /** Todos os itens do perfil, na ordem da lista (inclui os escondidos). */
    items: async (babyId: number): Promise<RoutineItem[]> => sortedItems(await db.routineItems.where('babyId').equals(babyId).toArray()),

    /** Marcações do perfil entre [from] e [to] (inclusive). */
    checks: async (babyId: number, from: LocalDate, to: LocalDate): Promise<RoutineCheck[]> =>
      (await db.routineChecks.where('babyId').equals(babyId).toArray()).filter((c) => c.date >= from && c.date <= to),

    /** Acrescenta um item no fim da lista. Retorna o id, ou null se o texto ficou vazio, já existe ou a lista está cheia. */
    async add(babyId: number, text: string): Promise<number | null> {
      const clean = cleanRoutineText(text);
      if (!clean) return null;
      const items = await routine.items(babyId);
      if (items.length >= ROUTINE_ITEMS_MAX || hasRoutineItem(items, clean)) return null;
      const order = items.reduce((max, i) => Math.max(max, i.order), 0) + 1;
      return db.routineItems.add({ babyId, text: clean, order, active: true });
    },

    /** Troca o texto de um item. Retorna false se ficou vazio ou repete outro item. */
    async rename(id: number, text: string): Promise<boolean> {
      const clean = cleanRoutineText(text);
      const item = await db.routineItems.get(id);
      if (!clean || !item) return false;
      if (hasRoutineItem(await routine.items(item.babyId), clean, id)) return false;
      await db.routineItems.update(id, { text: clean });
      return true;
    },

    setActive: (id: number, active: boolean) => db.routineItems.update(id, { active }),

    /** Sobe (-1) ou desce (+1) um item na lista, trocando de lugar com o vizinho. */
    async move(id: number, direction: -1 | 1): Promise<void> {
      await db.transaction('rw', db.routineItems, async () => {
        const item = await db.routineItems.get(id);
        if (!item) return;
        const items = await routine.items(item.babyId);
        const at = items.findIndex((i) => i.id === id);
        const other = items[at + direction];
        if (!other) return;
        // Renumera a lista inteira (as ordens podem estar repetidas) já com os dois trocados.
        const next = [...items];
        next[at] = other;
        next[at + direction] = item;
        await Promise.all(next.map((i, index) => db.routineItems.update(i.id!, { order: index + 1 })));
      });
    },

    /** Apaga o item e todo o histórico dele. */
    async remove(id: number): Promise<void> {
      await db.transaction('rw', db.routineItems, db.routineChecks, async () => {
        await db.routineChecks.where('itemId').equals(id).delete();
        await db.routineItems.delete(id);
      });
    },

    /** Marca ou desmarca o item neste dia. */
    async setDone(item: RoutineItem, date: LocalDate, done: boolean): Promise<void> {
      await db.transaction('rw', db.routineChecks, async () => {
        const existing = await db.routineChecks.where('[itemId+date]').equals([item.id!, date]).toArray();
        if (done && existing.length === 0) await db.routineChecks.add({ babyId: item.babyId, itemId: item.id!, date });
        if (!done && existing.length > 0) await db.routineChecks.bulkDelete(existing.map((c) => c.id!));
      });
    },
  };

  // --- Busca: todos os registros do perfil de uma vez (a busca roda em memória) ---

  /** Carrega tudo o que a busca pesquisa: os registros do perfil e a lista de contatos da família. */
  async function loadSearchData(babyId: number): Promise<SearchData> {
    const [growth, vaccines, appointments, healthEvents, feedings, medications, moments, sleeps, diapers, temperatures, activities, qs, als, cts, routineItems, exams] = await Promise.all([
      records.listGrowth(babyId),
      records.listVaccines(babyId),
      records.listAppointments(babyId),
      records.listHealthEvents(babyId),
      records.listFeedings(babyId),
      records.listMedications(babyId),
      records.listMoments(babyId),
      records.listSleeps(babyId),
      records.listDiapers(babyId),
      records.listTemperatures(babyId),
      records.listActivities(babyId),
      questions.list(babyId),
      allergies.list(babyId),
      contacts.list(),
      routine.items(babyId),
      records.listExams(babyId),
    ]);
    return { growth, vaccines, appointments, healthEvents, feedings, medications, moments, sleeps, diapers, temperatures, activities, questions: qs, allergies: als, contacts: cts, routineItems, exams };
  }

  // --- Lixeira ---

  /** A tabela onde mora cada tipo de registro que pode ir para a lixeira. */
  const tableFor = (type: TrashableType): Table<{ id?: number; babyId: number }, number> => {
    const tables: Record<TrashableType, Table<{ id?: number; babyId: number }, number>> = {
      GROWTH: db.growth,
      VACCINE: db.vaccines,
      APPOINTMENT: db.appointments,
      HEALTH_EVENT: db.healthEvents,
      FEEDING: db.feedings,
      MOMENT: db.moments,
      MEDICATION: db.medications,
      SLEEP: db.sleeps,
      DIAPER: db.diapers,
      TEMPERATURE: db.temperatures,
      ACTIVITY: db.activities,
      EXAM: db.exams,
    };
    return tables[type];
  };

  /**
   * Tira os registros da tabela de origem e guarda uma cópia inteira (a linha e as fotos) na lixeira, tudo
   * numa transação. Retorna os ids na lixeira, para desfazer. Registro que já não existe é ignorado.
   */
  async function moveToTrash(type: TrashableType, ids: number[]): Promise<number[]> {
    const trashIds: number[] = [];
    const day = today();
    await db.transaction('rw', db.allTables, async () => {
      const deletedAt = Date.now();
      for (const recordId of ids) {
        const row = await tableFor(type).get(recordId);
        if (!row) continue;
        const linked = await photos.forOwner(type, recordId);
        trashIds.push(
          await db.trash.add({ type, recordId, babyId: row.babyId, label: trashLabel(type, row as never, day), deletedAt, row: row as never, photos: linked }),
        );
        if (linked.length > 0) await db.photos.bulkDelete(linked.map((p) => p.id!));
        await tableFor(type).delete(recordId);
      }
    });
    return trashIds;
  }

  const trash = {
    /** O que foi apagado, o mais recente primeiro. */
    list: (): Promise<TrashItem[]> => db.trash.orderBy('deletedAt').reverse().toArray(),

    count: (): Promise<number> => db.trash.count(),

    /**
     * Devolve os registros à tabela de origem, com o mesmo id e as mesmas fotos. Retorna quantos voltaram.
     * Um registro cujo id já foi ocupado por outro fica na lixeira (não sobrescreve nada).
     */
    async restore(ids: number[]): Promise<number> {
      let restored = 0;
      await db.transaction('rw', db.allTables, async () => {
        for (const id of ids) {
          const item = await db.trash.get(id);
          if (!item) continue;
          if (await tableFor(item.type).get(item.recordId)) continue;
          await tableFor(item.type).add(item.row as never);
          for (const photo of item.photos) await db.photos.put(photo);
          await db.trash.delete(id);
          restored++;
        }
      });
      return restored;
    },

    /** Apaga de vez os itens escolhidos. */
    purge: (ids: number[]): Promise<void> => db.trash.bulkDelete(ids),

    /** Esvazia a lixeira. */
    empty: (): Promise<void> => db.trash.clear(),

    /** Apaga de vez o que passou do prazo. Roda quando o app abre. Retorna quantos saíram. */
    async purgeExpired(nowMs: number = Date.now()): Promise<number> {
      const expired = await db.trash.filter((t) => isTrashExpired(t.deletedAt, nowMs)).primaryKeys();
      if (expired.length > 0) await db.trash.bulkDelete(expired);
      return expired.length;
    },
  };

  // --- Registros ---

  const records = {
    // Crescimento
    listGrowth: async (babyId: number): Promise<GrowthMeasurement[]> =>
      (await db.growth.where('babyId').equals(babyId).toArray()).sort(byDateDescIdDesc((g) => g.date)),
    getGrowth: (id: number) => db.growth.get(id),
    saveGrowth: (item: GrowthMeasurement) => save(db.growth, item),
    /** Salva várias medidas de uma vez (todas ou nenhuma). Retorna os ids, na mesma ordem. */
    saveGrowthMany: (items: GrowthMeasurement[]): Promise<number[]> =>
      db.transaction('rw', db.growth, async () => {
        const ids: number[] = [];
        for (const item of items) ids.push(await save(db.growth, item));
        return ids;
      }),

    // Vacinas
    async listVaccines(babyId: number): Promise<Vaccine[]> {
      const all = await db.vaccines.where('babyId').equals(babyId).toArray();
      return all.sort((a, b) => {
        // Sem idade recomendada ("outras vacinas") vão para o fim.
        const aNull = a.recommendedAgeMonths == null;
        const bNull = b.recommendedAgeMonths == null;
        if (aNull !== bNull) return aNull ? 1 : -1;
        if (!aNull && !bNull && a.recommendedAgeMonths !== b.recommendedAgeMonths) {
          return a.recommendedAgeMonths! - b.recommendedAgeMonths!;
        }
        return cmp(vaccineReferenceDate(a) ?? '', vaccineReferenceDate(b) ?? '') || (a.id ?? 0) - (b.id ?? 0);
      });
    },
    getVaccine: (id: number) => db.vaccines.get(id),
    saveVaccine: (item: Vaccine) => save(db.vaccines, item),

    /** Adiciona as vacinas sugeridas da gestação (perfil da mãe) que ainda não existem. Retorna quantas entraram. */
    async addSuggestedPregnancyVaccines(ownerId: number, dueDate: LocalDate): Promise<number> {
      const existing = await db.vaccines.where('babyId').equals(ownerId).toArray();
      const missing = PregnancyVaccines.missingFor(ownerId, dueDate, existing);
      if (missing.length > 0) await db.vaccines.bulkAdd(missing);
      return missing.length;
    },

    /** Adiciona as vacinas do calendário sugerido que ainda não existem. Retorna quantas entraram. */
    async addSuggestedVaccines(baby: Baby): Promise<number> {
      const existing = await db.vaccines.where('babyId').equals(baby.id!).toArray();
      const missing = VaccineSchedule.missingFor(baby, existing);
      if (missing.length > 0) await db.vaccines.bulkAdd(missing);
      return missing.length;
    },

    // Consultas
    listAppointments: async (babyId: number): Promise<Appointment[]> =>
      (await db.appointments.where('babyId').equals(babyId).toArray()).sort(byDateDescIdDesc((a) => a.dateTime)),
    /** Consultas ainda agendadas a partir de [from], da mais próxima para a mais distante. */
    async upcomingAppointments(babyId: number, from: LocalDateTime, limit = 5): Promise<Appointment[]> {
      const all = await db.appointments.where('babyId').equals(babyId).toArray();
      return all
        .filter((a) => a.status === 'SCHEDULED' && a.dateTime >= from)
        .sort((a, b) => cmp(a.dateTime, b.dateTime))
        .slice(0, limit);
    },
    getAppointment: (id: number) => db.appointments.get(id),
    saveAppointment: (item: Appointment) => save(db.appointments, item),

    // Medicamentos
    listMedications: async (babyId: number): Promise<MedicationDose[]> =>
      (await db.medications.where('babyId').equals(babyId).toArray()).sort(byDateDescIdDesc((m) => m.scheduledAt)),
    getMedication: (id: number) => db.medications.get(id),
    saveMedication: (item: MedicationDose) => save(db.medications, item),

    /** Agenda várias doses de uma vez (ex.: de 8 em 8 horas). Retorna os ids. */
    saveMedicationDoses: (items: MedicationDose[]) => db.medications.bulkAdd(items, { allKeys: true }) as Promise<number[]>,

    /** Número para ligar as doses de uma mesma repetição. */
    nextSeriesId: async (): Promise<number> => {
      const last = await db.medications.orderBy('seriesId').last();
      return (last?.seriesId ?? 0) + 1;
    },

    /** Doses da mesma série, ainda agendadas, marcadas para depois de [dose]. */
    async followingInSeries(dose: MedicationDose): Promise<MedicationDose[]> {
      if (dose.seriesId == null) return [];
      const inSeries = await db.medications.where('seriesId').equals(dose.seriesId).toArray();
      return inSeries
        .filter((m) => m.id !== dose.id && m.status === 'SCHEDULED' && m.scheduledAt > dose.scheduledAt)
        .sort(byDateAscIdAsc((m) => m.scheduledAt));
    },

    /**
     * Repete nas doses seguintes a edição feita em [original] → [updated]: nome, dose, observações e o
     * deslocamento de horário (se a dose mudou 30 min, as próximas também mudam 30 min).
     */
    async applyEditToFollowing(original: MedicationDose, updated: MedicationDose): Promise<number> {
      const following = await records.followingInSeries(original);
      const shift = minutesBetween(original.scheduledAt, updated.scheduledAt);
      await db.medications.bulkPut(
        following.map((m) => ({
          ...m,
          name: updated.name,
          dosage: updated.dosage,
          notes: updated.notes,
          scheduledAt: plusMinutes(m.scheduledAt, shift),
        })),
      );
      return following.length;
    },

    /** Manda para a lixeira as doses seguintes da série. Retorna os ids na lixeira (para desfazer). */
    async deleteFollowingInSeries(dose: MedicationDose): Promise<number[]> {
      const following = await records.followingInSeries(dose);
      return moveToTrash(
        'MEDICATION',
        following.map((m) => m.id!),
      );
    },

    // Sintomas e mal-estar
    listHealthEvents: async (babyId: number): Promise<HealthEvent[]> =>
      (await db.healthEvents.where('babyId').equals(babyId).toArray()).sort(byDateDescIdDesc((e) => e.dateTime)),
    getHealthEvent: (id: number) => db.healthEvents.get(id),
    saveHealthEvent: (item: HealthEvent) => save(db.healthEvents, item),

    // Alimentação
    async listFeedingsOn(babyId: number, day: LocalDate): Promise<Feeding[]> {
      const from = startOfDay(day);
      const to = startOfDay(plusDays(day, 1));
      const all = await db.feedings.where('babyId').equals(babyId).toArray();
      return all.filter((f) => f.dateTime >= from && f.dateTime < to).sort(byDateAscIdAsc((f) => f.dateTime));
    },
    listFeedings: async (babyId: number): Promise<Feeding[]> =>
      (await db.feedings.where('babyId').equals(babyId).toArray()).sort(byDateDescIdDesc((f) => f.dateTime)),
    /** Alimentos já oferecidos, com a data da primeira vez; o mais recente primeiro. */
    async foodsTried(babyId: number): Promise<FoodTried[]> {
      const all = await db.feedings.where('babyId').equals(babyId).toArray();
      const groups = new Map<string, FoodTried>();
      for (const f of all) {
        const food = f.food?.trim();
        if (!food) continue;
        const key = food.toLowerCase();
        const current = groups.get(key);
        if (!current || f.dateTime < current.firstDateTime) groups.set(key, { food, firstDateTime: f.dateTime });
      }
      return [...groups.values()].sort((a, b) => cmp(b.firstDateTime, a.firstDateTime));
    },
    getFeeding: (id: number) => db.feedings.get(id),
    saveFeeding: (item: Feeding) => save(db.feedings, item),

    // Sono
    listSleeps: async (babyId: number): Promise<Sleep[]> =>
      (await db.sleeps.where('babyId').equals(babyId).toArray()).sort(byDateDescIdDesc((s) => s.start)),
    getSleep: (id: number) => db.sleeps.get(id),
    saveSleep: (item: Sleep) => save(db.sleeps, item),

    // Fraldas
    listDiapers: async (babyId: number): Promise<Diaper[]> =>
      (await db.diapers.where('babyId').equals(babyId).toArray()).sort(byDateDescIdDesc((d) => d.dateTime)),
    getDiaper: (id: number) => db.diapers.get(id),
    saveDiaper: (item: Diaper) => save(db.diapers, item),

    // Temperatura
    listTemperatures: async (babyId: number): Promise<Temperature[]> =>
      (await db.temperatures.where('babyId').equals(babyId).toArray()).sort(byDateDescIdDesc((t) => t.dateTime)),
    getTemperature: (id: number) => db.temperatures.get(id),
    saveTemperature: (item: Temperature) => save(db.temperatures, item),

    // Atividades (barriga para baixo, assoalho pélvico)
    listActivities: async (babyId: number, kind?: Activity['kind']): Promise<Activity[]> =>
      (await db.activities.where('babyId').equals(babyId).toArray())
        .filter((a) => kind === undefined || a.kind === kind)
        .sort(byDateDescIdDesc((a) => a.start)),
    getActivity: (id: number) => db.activities.get(id),
    saveActivity: (item: Activity) => save(db.activities, item),

    // Exames do pré-natal (perfil da mãe)
    listExams: async (babyId: number): Promise<Exam[]> => sortedExams(await db.exams.where('babyId').equals(babyId).toArray()),
    getExam: (id: number) => db.exams.get(id),
    saveExam: (item: Exam) => save(db.exams, item),

    // Momentos
    listMoments: async (babyId: number): Promise<Moment[]> =>
      (await db.moments.where('babyId').equals(babyId).toArray()).sort(byDateDescIdDesc((m) => m.dateTime)),
    getMoment: (id: number) => db.moments.get(id),
    saveMoment: (item: Moment) => save(db.moments, item),

    /** O relato de parto do bebê (um momento especial), ou undefined. */
    async getBirthStory(babyId: number): Promise<Moment | undefined> {
      return birthStoryOf(await db.moments.where('babyId').equals(babyId).toArray());
    },

    /**
     * Guarda o relato: cria o momento ou troca o que já existe. Sem nenhuma resposta, apaga o momento do relato (o relato
     * não vai para a lixeira, porque o que ela escreveu nele fica na tela até ela confirmar).
     */
    async saveBirthStory(babyId: number, birthDate: LocalDate, birthTime: string | null | undefined, input: Partial<Record<StoryKey, string | null | undefined>>): Promise<'SAVED' | 'REMOVED' | 'NOTHING'> {
      const existing = birthStoryOf(await db.moments.where('babyId').equals(babyId).toArray());
      const story = cleanStory(input);
      if (isStoryEmpty(story)) {
        if (!existing) return 'NOTHING';
        await db.moments.delete(existing.id!);
        return 'REMOVED';
      }
      await save(db.moments, { ...(existing ?? {}), babyId, dateTime: storyDateTime(birthDate, birthTime), title: BIRTH_STORY_TITLE, description: composeStory(story), kind: 'BIRTH_STORY', story });
      return 'SAVED';
    },

    /**
     * Guarda a foto do mês (mesversário) como o momento "N meses" do bebê, no dia do mesversário. Só há um por mês: guardar de novo
     * troca a foto. Devolve o id do momento, ou null se o mês não estiver entre 1 e 12.
     */
    async saveMonthly(babyId: number, months: number, date: LocalDate, photo: Blob): Promise<number | null> {
      if (!Number.isInteger(months) || months < 1 || months > 12 || !date) return null;
      const existing = (await db.moments.where('babyId').equals(babyId).toArray()).find((m) => m.kind === 'MONTHLY' && m.month === months);
      const id = await save(db.moments, { ...(existing ?? {}), babyId, dateTime: `${date}T12:00`, title: monthTitle(months), kind: 'MONTHLY', month: months });
      await photos.sync(babyId, 'MOMENT', id, [], [photo]);
      return id;
    },

    /**
     * Manda o registro e as fotos dele para a lixeira (ficam lá por 30 dias, com "Desfazer").
     * Retorna os ids na lixeira, para desfazer.
     */
    async delete(type: RecordType, id: number): Promise<number[]> {
      if (type === 'BABY') throw new Error('Use babies.delete para excluir um bebê.');
      if (type === 'BELLY') throw new Error('As fotos do álbum da barriga não vão para a lixeira: use photos.sync.');
      return moveToTrash(type, [id]);
    },
  };

  // --- Linha do tempo e relatório ---

  const timeline = {
    /** Junta todos os tipos de registro de [start] a [end] (inclusive) numa linha do tempo. */
    async range(babyId: number, start: LocalDate, end: LocalDate, today: LocalDate): Promise<TimelineItem[]> {
      const data = await timeline.loadData(babyId, start, end);
      return sortedChronologically([
        ...data.measurements.map(growthToTimelineItem),
        ...data.vaccines.flatMap((v) => vaccineToTimelineItem(v, today) ?? []),
        ...data.appointments.map(appointmentToTimelineItem),
        ...data.healthEvents.map(healthToTimelineItem),
        ...data.feedings.map(feedingToTimelineItem),
        ...data.moments.map(momentToTimelineItem),
        ...data.sleeps.map(sleepToTimelineItem),
        ...data.diapers.map(diaperToTimelineItem),
        ...data.temperatures.map(temperatureToTimelineItem),
        ...data.activities.map(activityToTimelineItem),
        ...data.exams.flatMap((x) => examToTimelineItem(x) ?? []),
        ...data.medications.map((m) => medicationToTimelineItem(m, now())),
      ]);
    },

    /** Carrega os registros do período (sem fotos). */
    async loadData(babyId: number, start: LocalDate, end: LocalDate): Promise<ReportData> {
      const from = startOfDay(start);
      const to = startOfDay(plusDays(end, 1));
      const inDay = (date: LocalDate) => date >= start && date <= end;
      const inTime = (t: LocalDateTime) => t >= from && t < to;
      const forBaby = <T>(table: { where(k: string): { equals(v: number): { toArray(): Promise<T[]> } } }) =>
        table.where('babyId').equals(babyId).toArray();
      const [measurements, vaccines, appointments, healthEvents, feedings, moments, medications, sleeps, diapers, temperatures, activities, exams] = await Promise.all([
        forBaby<GrowthMeasurement>(db.growth),
        forBaby<Vaccine>(db.vaccines),
        forBaby<Appointment>(db.appointments),
        forBaby<HealthEvent>(db.healthEvents),
        forBaby<Feeding>(db.feedings),
        forBaby<Moment>(db.moments),
        forBaby<MedicationDose>(db.medications),
        forBaby<Sleep>(db.sleeps),
        forBaby<Diaper>(db.diapers),
        forBaby<Temperature>(db.temperatures),
        forBaby<Activity>(db.activities),
        forBaby<Exam>(db.exams),
      ]);
      return {
        ...emptyReportData(),
        measurements: measurements.filter((m) => inDay(m.date)),
        vaccines: vaccines.filter((v) => {
          const ref = vaccineReferenceDate(v);
          return ref !== null && inDay(ref);
        }),
        appointments: appointments.filter((a) => inTime(a.dateTime)),
        healthEvents: healthEvents.filter((e) => inTime(e.dateTime)),
        feedings: feedings.filter((f) => inTime(f.dateTime)),
        moments: moments.filter((m) => inTime(m.dateTime)),
        medications: medications.filter((m) => inTime(medicationReferenceTime(m))),
        sleeps: sleeps.filter((s) => inTime(s.start)),
        diapers: diapers.filter((d) => inTime(d.dateTime)),
        temperatures: temperatures.filter((t) => inTime(t.dateTime)),
        activities: activities.filter((a) => inTime(a.start)),
        exams: exams.filter((x) => examDate(x) !== null && inDay(examDate(x) as string)),
      };
    },

    /**
     * Carrega os registros do período para o relatório (as fotos só se pedidas).
     * Traz também todas as medidas do perfil, para os gráficos de crescimento, e a data provável do parto da mãe.
     */
    async loadReportData(babyId: number, start: LocalDate, end: LocalDate, includePhotos: boolean): Promise<ReportData> {
      const data = await timeline.loadData(babyId, start, end);
      const growthHistory = await db.growth.where('babyId').equals(babyId).toArray();
      const dueDate = babyId === MOTHER_OWNER ? ((await pregnancies.latest())?.dueDate ?? null) : null;
      const marks = babyId === MOTHER_OWNER ? [] : await milestones.list(babyId);
      const mine = babyId === MOTHER_OWNER ? await mother.get() : undefined;
      const glucoseReadings = babyId === MOTHER_OWNER && mine?.tracksGlucose ? await glucose.list(babyId) : [];
      return { ...data, glucose: glucoseReadings, glucoseTargets: mine?.glucoseTargets ?? [], growthHistory, dueDate, milestones: marks, teeth: babyId === MOTHER_OWNER ? [] : await teeth.list(babyId), allergies: await allergies.list(babyId), questions: await questions.list(babyId), photos: includePhotos ? await photos.idsByOwner(babyId) : {} };
    },
  };

  // --- Apagar tudo ---

  /** "Apagar todos os dados" em Ajustes: banco, fotos e preferências deste aparelho. */
  async function eraseEverything(): Promise<void> {
    await db.transaction('rw', db.allTables, async () => {
      for (const table of db.allTables) await table.clear();
    });
    Prefs.clearAll();
  }

  return { babies, mother, pregnancies, milestones, checklist, trackers, timers, routine, allergies, contacts, questions, names, glucose, birthPlans, moods, milk, letters, visits, teeth, loadSearchData, photos, trash, records, timeline, eraseEverything, db };
}

export type Repos = ReturnType<typeof createRepos>;

/** Instância padrão usada pelo app. */
export const repos: Repos = createRepos();
