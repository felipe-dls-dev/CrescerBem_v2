import { useEffect, useMemo, useRef, useState } from 'react';
import { agendaSync } from '../calendar/sync';
import { repos } from '../data/repo';
import { Prefs } from '../data/prefs';
import { useLive } from '../data/live';
import type { LocalDate } from '../domain/types';
import { AgendaBanner } from './agenda';
import { Loading, Logo, ToastHost, showToast } from './components';
import { useBabyContext } from './context';
import { BabyContext } from './context';
import { BabyForm } from './forms/baby';
import { FeedingForm, HealthEventForm, MedicationForm } from './forms/care';
import { ActivityForm } from './forms/activity';
import { ExamForm } from './forms/exam';
import { DiaperForm } from './forms/diaper';
import { SleepForm } from './forms/sleep';
import { TemperatureForm } from './forms/temperature';
import { BirthForm, PregnancyForm } from './forms/pregnancy';
import { AppointmentForm, GrowthForm, MomentForm, VaccineForm } from './forms/simple';
import { Icon } from './icons';
import { Link } from './link';
import { MOTHER_TABS, parseFormRoute, TABS, useRoute, type Route, type TabDef } from './router';
import { AboutScreen } from './screens/about';
import { BabyScreen } from './screens/baby';
import { CalendarScreen } from './screens/calendar';
import { FeedingScreen } from './screens/feeding';
import { HealthScreen } from './screens/health';
import { PregnancyScreen } from './screens/pregnancy';
import { ChecklistScreen } from './screens/checklist';
import { MilestonesScreen } from './screens/milestones';
import { SharedJourneyScreen } from './screens/sharedJourney';
import { ContractionsScreen, MovementsScreen } from './screens/trackers';
import { RecordPicker } from './screens/picker';
import { ReportScreen } from './screens/report';
import { AllergiesScreen } from './screens/allergies';
import { ContactsScreen } from './screens/contacts';
import { EmergencyScreen } from './screens/emergency';
import { DiapersScreen } from './screens/diapers';
import { QuestionsScreen } from './screens/questions';
import { RoutineScreen } from './screens/routine';
import { BabysitterScreen } from './screens/babysitter';
import { FoodsScreen } from './screens/foods';
import { BirthPlanScreen } from './screens/birthPlan';
import { ExamsScreen } from './screens/exams';
import { GlucoseScreen } from './screens/glucose';
import { NamesScreen } from './screens/names';
import { MilkScreen } from './screens/milk';
import { MoodScreen } from './screens/mood';
import { BirthStoryScreen } from './screens/birthStory';
import { TeethScreen } from './screens/teeth';
import { PlayScreen } from './screens/play';
import { BellyAlbumScreen } from './screens/bellyAlbum';
import { MonthCardScreen } from './screens/monthCard';
import { BookScreen } from './screens/book';
import { LettersScreen } from './screens/letters';
import { PackScreen } from './screens/pack';
import { VisitsScreen } from './screens/visits';
import { PelvicScreen } from './screens/pelvic';
import { ReturnToWorkScreen } from './screens/returnToWork';
import { PostpartumScreen } from './screens/postpartum';
import { SearchScreen } from './screens/search';
import { SettingsScreen } from './screens/settings';
import { SleepScreen } from './screens/sleep';
import { TemperatureScreen } from './screens/temperature';
import { TodayScreen } from './screens/today';
import { TrashScreen } from './screens/trash';
import { ownerLabel, motherOwner } from '../domain/owner';
import { paletteEntry, useActiveBabyId, useApplyTheme, useNightAuto, useThemeMode } from './theme';
import { TourHost } from './tour';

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

function Screen({ route }: { route: Route }) {
  const first = route.path.split('/')[0];
  const { baby } = useBabyContext();
  // Telas só de bebê não existem para o perfil da mãe (um link antigo cai em Hoje). O sono vale para os dois.
  if (baby?.isMother && (first === 'bebe' || first === 'alimentacao' || first === 'fraldas')) return <TodayScreen />;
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

export function App() {
  const route = useRoute();
  const babiesState = useLive(() => repos.babies.list(), []);
  const motherState = useLive(() => repos.mother.get(), []);
  const activeId = useActiveBabyId();
  const babies = useMemo(() => babiesState.value ?? [], [babiesState.value]);
  const mother = motherState.value ?? null;
  const baby = repos.babies.resolveActive(babies, activeId, mother);
  const owners = useMemo(() => (mother ? [...babies, motherOwner(mother)] : babies), [babies, mother]);
  const tabs: readonly TabDef[] = baby?.isMother ? MOTHER_TABS : TABS;
  const narrow = useNarrowScreen();
  const effective = useApplyTheme(baby?.colorIndex ?? 0);
  const mode = useThemeMode();
  const nightAuto = useNightAuto();
  const [picker, setPicker] = useState<{ open: boolean; date?: LocalDate }>({ open: false });
  const main = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  const first = route.path.split('/')[0] || 'hoje';
  // "gestacao" é aba só da mãe, e só a tela principal (os formulários não têm barra).
  const isTab = (tabs.some((t) => t.path === first) && ((first !== 'gestacao' && first !== 'bebe') || route.path === first)) || route.path === '';

  // Google Agenda (opcional): só fala com o Google se a mãe tiver ligado em Ajustes.
  useEffect(() => agendaSync.start(), []);

  // Lixeira: o que passou de 30 dias some ao abrir o app.
  useEffect(() => {
    void repos.trash.purgeExpired();
  }, []);

  // Título da aba e foco no conteúdo a cada troca de tela (ajuda leitores de tela e teclado).
  useEffect(() => {
    document.title = `${TITLES[first] ?? 'Crescer Bem'} · Crescer Bem`;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    main.current?.focus({ preventScroll: true });
  }, [route.path, first]);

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
          <Screen key={`${route.path}?${route.params.toString()}`} route={route} />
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
