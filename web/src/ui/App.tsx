import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { agendaSync } from '../calendar/sync';
import { repos } from '../data/repo';
import { Prefs } from '../data/prefs';
import { useLive } from '../data/live';
import type { LocalDate } from '../domain/types';
import { AgendaBanner } from './agenda';
import { Loading, Logo, ToastHost, showToast } from './components';
import { useBabyContext } from './context';
import { BabyContext } from './context';
import { Icon } from './icons';
import { Link } from './link';
import { isBabyOnlyPath, isTabOfProfile, motherTabs, navMotion, parseFormRoute, TABS, useRoute, type NavMotion, type Route, type TabDef } from './router';
import { RecordPicker } from './screens/picker';
import { useLocalReminders } from './localReminders';
import { TodayScreen } from './screens/today';
import { ownerLabel, motherOwner } from '../domain/owner';
import { paletteEntry, useActiveBabyId, useApplyTheme, useNightAuto, useThemeMode } from './theme';
import { TourHost } from './tour';

// Cada tela vira um pedaço do pacote, carregado só quando a pessoa abre (a primeira abertura fica leve). O app guarda tudo no cache
// pelo service worker, então continua funcionando sem internet.
const BabyForm = lazy(() => import('./forms/baby').then((m) => ({ default: m.BabyForm })));
const FeedingForm = lazy(() => import('./forms/care').then((m) => ({ default: m.FeedingForm })));
const HealthEventForm = lazy(() => import('./forms/care').then((m) => ({ default: m.HealthEventForm })));
const MedicationForm = lazy(() => import('./forms/care').then((m) => ({ default: m.MedicationForm })));
const ActivityForm = lazy(() => import('./forms/activity').then((m) => ({ default: m.ActivityForm })));
const ExamForm = lazy(() => import('./forms/exam').then((m) => ({ default: m.ExamForm })));
const DiaperForm = lazy(() => import('./forms/diaper').then((m) => ({ default: m.DiaperForm })));
const SleepForm = lazy(() => import('./forms/sleep').then((m) => ({ default: m.SleepForm })));
const TemperatureForm = lazy(() => import('./forms/temperature').then((m) => ({ default: m.TemperatureForm })));
const BirthForm = lazy(() => import('./forms/pregnancy').then((m) => ({ default: m.BirthForm })));
const PregnancyForm = lazy(() => import('./forms/pregnancy').then((m) => ({ default: m.PregnancyForm })));
const AppointmentForm = lazy(() => import('./forms/simple').then((m) => ({ default: m.AppointmentForm })));
const GrowthForm = lazy(() => import('./forms/simple').then((m) => ({ default: m.GrowthForm })));
const MomentForm = lazy(() => import('./forms/simple').then((m) => ({ default: m.MomentForm })));
const VaccineForm = lazy(() => import('./forms/simple').then((m) => ({ default: m.VaccineForm })));
const AboutScreen = lazy(() => import('./screens/about').then((m) => ({ default: m.AboutScreen })));
const BabyScreen = lazy(() => import('./screens/baby').then((m) => ({ default: m.BabyScreen })));
const CalendarScreen = lazy(() => import('./screens/calendar').then((m) => ({ default: m.CalendarScreen })));
const FeedingScreen = lazy(() => import('./screens/feeding').then((m) => ({ default: m.FeedingScreen })));
const HealthScreen = lazy(() => import('./screens/health').then((m) => ({ default: m.HealthScreen })));
const PregnancyScreen = lazy(() => import('./screens/pregnancy').then((m) => ({ default: m.PregnancyScreen })));
const ChecklistScreen = lazy(() => import('./screens/checklist').then((m) => ({ default: m.ChecklistScreen })));
const MilestonesScreen = lazy(() => import('./screens/milestones').then((m) => ({ default: m.MilestonesScreen })));
const SharedJourneyScreen = lazy(() => import('./screens/sharedJourney').then((m) => ({ default: m.SharedJourneyScreen })));
const ContractionsScreen = lazy(() => import('./screens/trackers').then((m) => ({ default: m.ContractionsScreen })));
const MovementsScreen = lazy(() => import('./screens/trackers').then((m) => ({ default: m.MovementsScreen })));
const ReportScreen = lazy(() => import('./screens/report').then((m) => ({ default: m.ReportScreen })));
const AllergiesScreen = lazy(() => import('./screens/allergies').then((m) => ({ default: m.AllergiesScreen })));
const ContactsScreen = lazy(() => import('./screens/contacts').then((m) => ({ default: m.ContactsScreen })));
const EmergencyScreen = lazy(() => import('./screens/emergency').then((m) => ({ default: m.EmergencyScreen })));
const DiapersScreen = lazy(() => import('./screens/diapers').then((m) => ({ default: m.DiapersScreen })));
const QuestionsScreen = lazy(() => import('./screens/questions').then((m) => ({ default: m.QuestionsScreen })));
const RoutineScreen = lazy(() => import('./screens/routine').then((m) => ({ default: m.RoutineScreen })));
const BabysitterScreen = lazy(() => import('./screens/babysitter').then((m) => ({ default: m.BabysitterScreen })));
const FoodsScreen = lazy(() => import('./screens/foods').then((m) => ({ default: m.FoodsScreen })));
const BirthPlanScreen = lazy(() => import('./screens/birthPlan').then((m) => ({ default: m.BirthPlanScreen })));
const ExamsScreen = lazy(() => import('./screens/exams').then((m) => ({ default: m.ExamsScreen })));
const GlucoseScreen = lazy(() => import('./screens/glucose').then((m) => ({ default: m.GlucoseScreen })));
const NamesScreen = lazy(() => import('./screens/names').then((m) => ({ default: m.NamesScreen })));
const MilkScreen = lazy(() => import('./screens/milk').then((m) => ({ default: m.MilkScreen })));
const MoodScreen = lazy(() => import('./screens/mood').then((m) => ({ default: m.MoodScreen })));
const BirthStoryScreen = lazy(() => import('./screens/birthStory').then((m) => ({ default: m.BirthStoryScreen })));
const TeethScreen = lazy(() => import('./screens/teeth').then((m) => ({ default: m.TeethScreen })));
const PlayScreen = lazy(() => import('./screens/play').then((m) => ({ default: m.PlayScreen })));
const BellyAlbumScreen = lazy(() => import('./screens/bellyAlbum').then((m) => ({ default: m.BellyAlbumScreen })));
const MonthCardScreen = lazy(() => import('./screens/monthCard').then((m) => ({ default: m.MonthCardScreen })));
const BookScreen = lazy(() => import('./screens/book').then((m) => ({ default: m.BookScreen })));
const LettersScreen = lazy(() => import('./screens/letters').then((m) => ({ default: m.LettersScreen })));
const PackScreen = lazy(() => import('./screens/pack').then((m) => ({ default: m.PackScreen })));
const VisitsScreen = lazy(() => import('./screens/visits').then((m) => ({ default: m.VisitsScreen })));
const PelvicScreen = lazy(() => import('./screens/pelvic').then((m) => ({ default: m.PelvicScreen })));
const ReturnToWorkScreen = lazy(() => import('./screens/returnToWork').then((m) => ({ default: m.ReturnToWorkScreen })));
const PostpartumScreen = lazy(() => import('./screens/postpartum').then((m) => ({ default: m.PostpartumScreen })));
const SearchScreen = lazy(() => import('./screens/search').then((m) => ({ default: m.SearchScreen })));
const SettingsScreen = lazy(() => import('./screens/settings').then((m) => ({ default: m.SettingsScreen })));
const SleepScreen = lazy(() => import('./screens/sleep').then((m) => ({ default: m.SleepScreen })));
const TemperatureScreen = lazy(() => import('./screens/temperature').then((m) => ({ default: m.TemperatureScreen })));
const TrashScreen = lazy(() => import('./screens/trash').then((m) => ({ default: m.TrashScreen })));

const TITLES: Record<string, string> = {
  hoje: 'Hoje',
  calendario: 'Calendário',
  bebe: 'Bebê',
  saude: 'Saúde',
  alimentacao: 'Rotina',
  sono: 'Sono',
  fraldas: 'Fraldas',
  temperatura: 'Curva de temperatura',
  'rotina-diaria': 'Rotina do dia',
  alergias: 'Alergias',
  contatos: 'Contatos úteis',
  emergencia: 'Cartão de emergência',
  perguntas: 'Perguntas para a consulta',
  busca: 'Buscar nos registros',
  alimentos: 'Alimentos novos',
  'modo-baba': 'Modo babá',
  nomes: 'Lista de nomes',
  glicemia: 'Glicemia em casa',
  'plano-de-parto': 'Plano de parto',
  exames: 'Exames do pré-natal',
  'pos-parto': 'Pós-parto',
  humor: 'Humor e bem-estar',
  leite: 'Ordenha e estoque',
  cartas: 'Cartas para o bebê',
  visitas: 'Visitas e presentes',
  dentes: 'Dentes de leite',
  brincadeiras: 'Brincadeiras por idade',
  'album-da-barriga': 'Álbum da barriga',
  mesversario: 'Foto do mês',
  livro: 'Livro do primeiro ano',
  'relato-de-parto': 'Relato do parto',
  'assoalho-pelvico': 'Assoalho pélvico',
  'volta-ao-trabalho': 'Volta ao trabalho',
  pacote: 'Modo babá',
  gestacao: 'Gestação',
  ajustes: 'Ajustes',
  lixeira: 'Lixeira',
  relatorio: 'Relatórios',
  ver: 'Jornada compartilhada',
  sobre: 'Privacidade e ajuda',
  form: 'Registro',
};

const HOME_ROUTE: Route = { path: 'hoje', params: new URLSearchParams() };

/** Qual perfil está ativo: o do bebê ou o da mãe. */
type ProfileKind = 'baby' | 'mother';

function Screen({ route }: { route: Route }) {
  const first = route.path.split('/')[0];
  const { baby } = useBabyContext();
  // Telas só de bebê não existem para o perfil da mãe (um link antigo cai em Hoje). O sono vale para os dois.
  if (baby?.isMother && isBabyOnlyPath(route.path)) return <TodayScreen />;
  switch (first) {
    case 'calendario':
      return <CalendarScreen />;
    case 'bebe':
      return route.path.split('/')[1] === 'marcos' ? <MilestonesScreen /> : <BabyScreen />;
    case 'saude':
      return <HealthScreen />;
    case 'alimentacao':
      return <FeedingScreen />;
    case 'sono':
      return <SleepScreen />;
    case 'fraldas':
      return <DiapersScreen />;
    case 'temperatura':
      return <TemperatureScreen />;
    case 'rotina-diaria':
      return <RoutineScreen />;
    case 'alergias':
      return <AllergiesScreen />;
    case 'contatos':
      return <ContactsScreen />;
    case 'emergencia':
      return <EmergencyScreen />;
    case 'perguntas':
      return <QuestionsScreen />;
    case 'busca':
      return <SearchScreen />;
    case 'alimentos':
      return <FoodsScreen />;
    case 'modo-baba':
      return <BabysitterScreen />;
    case 'pacote':
      return <PackScreen />;
    case 'nomes':
      return <NamesScreen />;
    case 'glicemia':
      return <GlucoseScreen />;
    case 'plano-de-parto':
      return <BirthPlanScreen />;
    case 'exames':
      return <ExamsScreen />;
    case 'pos-parto':
      return <PostpartumScreen />;
    case 'humor':
      return <MoodScreen />;
    case 'leite':
      return <MilkScreen />;
    case 'cartas':
      return <LettersScreen />;
    case 'visitas':
      return <VisitsScreen />;
    case 'dentes':
      return <TeethScreen />;
    case 'brincadeiras':
      return <PlayScreen />;
    case 'album-da-barriga':
      return <BellyAlbumScreen />;
    case 'mesversario':
      return <MonthCardScreen />;
    case 'livro':
      return <BookScreen />;
    case 'relato-de-parto':
      return <BirthStoryScreen />;
    case 'assoalho-pelvico':
      return <PelvicScreen />;
    case 'volta-ao-trabalho':
      return <ReturnToWorkScreen />;
    case 'gestacao': {
      const sub = route.path.split('/')[1];
      if (sub === 'editar') return <PregnancyForm />;
      if (sub === 'nasceu') return <BirthForm />;
      if (sub === 'checklist') return <ChecklistScreen />;
      if (sub === 'contracoes') return <ContractionsScreen />;
      if (sub === 'movimentos') return <MovementsScreen />;
      return <PregnancyScreen />;
    }
    case 'ajustes':
      return <SettingsScreen />;
    case 'lixeira':
      return <TrashScreen />;
    case 'relatorio':
      return <ReportScreen />;
    case 'ver':
      return <SharedJourneyScreen />;
    case 'sobre':
      return <AboutScreen />;
    case 'form': {
      const target = parseFormRoute(route);
      switch (target.type) {
        case 'BABY':
          return <BabyForm target={target} />;
        case 'MOMENT':
          return <MomentForm target={target} />;
        case 'VACCINE':
          return <VaccineForm target={target} />;
        case 'APPOINTMENT':
          return <AppointmentForm target={target} />;
        case 'HEALTH_EVENT':
          return <HealthEventForm target={target} />;
        case 'GROWTH':
          return <GrowthForm target={target} />;
        case 'FEEDING':
          return <FeedingForm target={target} />;
        case 'MEDICATION':
          return <MedicationForm target={target} />;
        case 'SLEEP':
          return <SleepForm target={target} />;
        case 'DIAPER':
          return <DiaperForm target={target} />;
        case 'TEMPERATURE':
          return <TemperatureForm target={target} />;
        case 'ACTIVITY':
          return <ActivityForm target={target} />;
        case 'EXAM':
          return <ExamForm target={target} />;
      }
      return <TodayScreen />;
    }
    default:
      return <TodayScreen />;
  }
}

/** Telas estreitas (menos de 375 px): o menu inferior usa os textos curtos. */
function useNarrowScreen(): boolean {
  const query = '(max-width: 374px)';
  const [narrow, setNarrow] = useState(() => (typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(query);
    const onChange = () => setNarrow(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return narrow;
}

/**
 * Direção da animação de entrada da tela atual. Calculada uma vez por tela (por isso o `useMemo`): se a tela só se atualiza com dados
 * novos, o valor não muda e a animação não recomeça. Na primeira carga e quando só os parâmetros mudam, não anima.
 */
function useNavMotion(path: string, screenKey: string): NavMotion {
  const previous = useRef<string | null>(null);
  // `path` já faz parte de `screenKey`: o cálculo roda só quando a tela muda.
  const motion = useMemo(() => navMotion(previous.current, path), [screenKey]);
  useEffect(() => {
    previous.current = path;
  }, [path, screenKey]);
  return motion;
}

/** Depois do nascimento: não há gestação em curso e a mais recente virou nascimento. */
async function isPostpartum(): Promise<boolean> {
  if (await repos.pregnancies.active()) return false;
  return (await repos.pregnancies.latest())?.status === 'BORN';
}

export function App() {
  const route = useRoute();
  const babiesState = useLive(() => repos.babies.list(), []);
  const motherState = useLive(() => repos.mother.get(), []);
  const activeId = useActiveBabyId();
  const babies = useMemo(() => babiesState.value ?? [], [babiesState.value]);
  const mother = motherState.value ?? null;
  const baby = repos.babies.resolveActive(babies, activeId, mother);
  const owners = useMemo(() => (mother ? [...babies, motherOwner(mother)] : babies), [babies, mother]);
  const postpartum = useLive(isPostpartum, []).value ?? false;
  const tabs: readonly TabDef[] = baby?.isMother ? motherTabs(postpartum) : TABS;
  const narrow = useNarrowScreen();
  const effective = useApplyTheme(baby?.colorIndex ?? 0);
  const mode = useThemeMode();
  const nightAuto = useNightAuto();
  const [picker, setPicker] = useState<{ open: boolean; date?: LocalDate }>({ open: false });
  const main = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // Telas que o perfil atual não tem. Sem tratar isso, a tela cai em Hoje (ou fica na Gestação do bebê) SEM a barra superior e a inferior,
  // porque `isTab` olha as abas do perfil NOVO e a rota continua numa aba do perfil anterior. Em vez disso mostra Hoje, com as barras,
  // e corrige o endereço. Acontece em dois casos:
  //  - a mãe numa tela só do bebê (troca de perfil estando em Bebê ou Rotina, link antigo ou botão voltar do aparelho);
  //  - troca de perfil estando numa aba que só o perfil anterior tinha (ex.: Gestação da mãe ao passar para o bebê).
  // A tela Gestação aberta de propósito no perfil do bebê (Ajustes > Abrir gestação) continua como está: ali não houve troca de perfil.
  // Decidido durante a renderização (não num efeito) para não aparecer nem um quadro sem barras.
  // Só vale depois que os bebês E a mãe carregaram: no meio do caminho o perfil ativo é provisório (os bebês chegam antes da mãe, e o
  // inverso), e decidir com ele guardaria o perfil errado ou redirecionaria quem só recarregou a página na aba certa.
  const loaded = !babiesState.loading && !motherState.loading;
  const routeKey = `${route.path}?${route.params.toString()}`;
  const kind: ProfileKind | null = loaded && baby ? (baby.isMother ? 'mother' : 'baby') : null;
  // Com qual perfil a tela atual foi aberta (guardado enquanto a tela não muda, para notar a troca de perfil).
  const [openedWith, setOpenedWith] = useState<{ key: string; kind: ProfileKind | null }>({ key: routeKey, kind });
  useEffect(() => {
    setOpenedWith((prev) => (prev.key === routeKey && prev.kind !== null ? prev : { key: routeKey, kind }));
  }, [routeKey, kind]);
  const leftBehind = openedWith.key === routeKey && openedWith.kind !== null && kind !== null && openedWith.kind !== kind && isTabOfProfile(route.path, openedWith.kind === 'mother');
  const redirect = (kind === 'mother' && isBabyOnlyPath(route.path)) || leftBehind;
  const shown = redirect ? HOME_ROUTE : route;
  useEffect(() => {
    if (redirect) window.location.replace('#/hoje'); // troca a entrada do histórico: o "voltar" não cai de novo na tela que não existe
  }, [redirect]);

  const screenKey = `${shown.path}?${shown.params.toString()}`;
  const motion = useNavMotion(shown.path, screenKey);
  const first = shown.path.split('/')[0] || 'hoje';
  // "gestacao" é aba só da mãe, e só a tela principal (os formulários não têm barra).
  const isTab = (tabs.some((t) => t.path === first) && ((first !== 'gestacao' && first !== 'bebe') || shown.path === first)) || shown.path === '';

  // Google Agenda (opcional): só fala com o Google se a mãe tiver ligado em Ajustes.
  useEffect(() => agendaSync.start(), []);

  // Avisos neste aparelho (opcionais): remédio e consulta, com o app aberto.
  useLocalReminders();

  // Lixeira: o que passou de 30 dias some ao abrir o app.
  useEffect(() => {
    void repos.trash.purgeExpired();
  }, []);

  // Título da aba e foco no conteúdo a cada troca de tela (ajuda leitores de tela e teclado).
  useEffect(() => {
    document.title = `${(first === 'gestacao' && baby?.isMother && postpartum ? 'Pós-parto' : TITLES[first]) ?? 'Crescer Bem'} · Crescer Bem`;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    main.current?.focus({ preventScroll: true });
  }, [shown.path, first]);

  const ctx = useMemo(() => ({ baby, babies, owners, openPicker: (date?: LocalDate) => setPicker({ open: true, date }) }), [baby, babies, owners]);

  if (babiesState.loading || motherState.loading) return <Loading />;

  return (
    <BabyContext.Provider value={ctx}>
      <a className="skip-link" href="#conteudo" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>
        Pular para o conteúdo
      </a>
      <div className="app">
        {isTab && (
          <header className={`topbar${owners.length > 1 ? ' has-profiles' : ''}`}>
            <span className="brand">
              <Logo />
              <span className="sr-only">Crescer Bem</span>
            </span>
            {owners.length > 1 ? (
              <div className="profile-wrap">
                <label className="profile-switch">
                  <span className="sr-only">Perfil ativo</span>
                  <span className="profile-dot" aria-hidden="true" style={{ background: paletteEntry(baby?.colorIndex ?? 0).primary }} />
                  <select value={baby?.id ?? ''} onChange={(e) => Prefs.setActiveBabyId(Number(e.target.value))}>
                    {owners.map((b) => (
                      <option key={b.id} value={b.id}>
                        {ownerLabel(b)}
                      </option>
                    ))}
                  </select>
                  <span className="profile-chevron" aria-hidden="true">
                    <Icon name="expand" size={22} />
                  </span>
                </label>
              </div>
            ) : (
              <span style={{ flex: 1, fontWeight: 700, fontSize: '1.0625rem', overflowWrap: 'anywhere' }}>{baby ? baby.name : 'Crescer Bem'}</span>
            )}
            <div className="topbar-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label={effective === 'night' ? 'Sair do modo madrugada' : effective === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
              onClick={() => {
                if (effective === 'night') {
                  // Sai da madrugada escolhida e, se ela ligou pelo horário, desliga o horário (a pessoa pode ligar de novo em Ajustes).
                  if (mode === 'NIGHT') Prefs.setTheme('SYSTEM');
                  if (nightAuto.on) {
                    Prefs.setNightAuto({ ...nightAuto, on: false });
                    showToast('Horário automático do modo madrugada desligado. Ligue de novo em Ajustes.');
                  }
                  return;
                }
                Prefs.setTheme(effective === 'dark' ? 'LIGHT' : 'DARK');
              }}
              data-mode={mode}
            >
              <Icon name={effective === 'dark' || effective === 'night' ? 'sun' : 'moon'} />
            </button>
            <Link className="icon-btn" to="ajustes" ariaLabel="Ajustes" tour="ajustes">
              <Icon name="settings" />
            </Link>
            </div>
          </header>
        )}

        <main id="conteudo" ref={main} tabIndex={-1} className={`content ${isTab ? '' : 'no-nav'}`} style={{ outline: 'none' }}>
          {isTab && <AgendaBanner />}
          {/* O wrapper nasce quando a tela termina de carregar, então a animação de entrada toca com o conteúdo já pronto. */}
          <Suspense fallback={<Loading />}>
            <div key={screenKey} className="screen" data-motion={motion}>
              <Screen route={shown} />
            </div>
          </Suspense>
        </main>

        {isTab && (
          <>
            {baby && (
              <button type="button" className="fab" data-tour="registrar" onClick={() => setPicker({ open: true })}>
                <Icon name="add" />
                Registrar
              </button>
            )}
            <nav className={`bottom-nav${tabs.length > 5 ? ' dense' : ''}`} aria-label="Principal">
              <div className="inner">
                {tabs.map((tab) => (
                  <a key={tab.path} href={`#/${tab.path}`} aria-current={first === tab.path ? 'page' : undefined} data-tour={`tab-${tab.path}`}>
                    <span className="pill">
                      <Icon name={tab.icon} />
                    </span>
                    <span className="nav-label">{narrow && tab.short ? tab.short : tab.label}</span>
                  </a>
                ))}
              </div>
            </nav>
          </>
        )}
      </div>
      <RecordPicker open={picker.open} date={picker.date} onClose={() => setPicker({ open: false })} />
      <TourHost kind={baby ? (baby.isMother ? 'gestacao' : 'bebe') : null} canAutoStart={!!baby && first === 'hoje'} />
      <ToastHost />
    </BabyContext.Provider>
  );
}
