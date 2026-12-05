// Roteamento por hash (#/hoje, #/form/MOMENT?id=3). Funciona em qualquer hospedagem estática,
// inclusive GitHub Pages, sem configuração de servidor.

import { useEffect, useState } from 'react';
import { RECORD_TYPES, type LocalDate, type RecordType } from '../domain/types';
import type { IconName } from './icons';

/** [short]: texto mais curto que aparece em telas estreitas (o nome da aba é sempre o texto visível). */
export interface TabDef {
  path: string;
  label: string;
  icon: IconName;
  short?: string;
}

export const TABS = [
  { path: 'hoje', label: 'Hoje', icon: 'today' },
  { path: 'calendario', label: 'Calendário', icon: 'calendar' },
  { path: 'bebe', label: 'Bebê', icon: 'baby' },
  { path: 'saude', label: 'Saúde', icon: 'health' },
  { path: 'alimentacao', label: 'Rotina', icon: 'food' },
  { path: 'relatorio', label: 'Relatórios', icon: 'report' },
] as const satisfies readonly TabDef[];

/** Abas quando o perfil ativo é a mãe: sem Bebê e Rotina, com Gestação. Relatórios é aba nos dois casos. */
export const MOTHER_TABS = [
  { path: 'hoje', label: 'Hoje', icon: 'today' },
  { path: 'calendario', label: 'Calendário', icon: 'calendar' },
  { path: 'saude', label: 'Saúde', icon: 'health' },
  { path: 'gestacao', label: 'Gestação', icon: 'baby' },
  { path: 'relatorio', label: 'Relatórios', icon: 'report' },
] as const satisfies readonly TabDef[];

/**
 * As abas da mãe. Depois que o bebê nasceu (e sem outra gestação em curso), a aba "Gestação" passa a se chamar "Pós-parto": o
 * caminho continua o mesmo (`gestacao`), só o nome e o conteúdo mudam.
 */
export const motherTabs = (postpartum: boolean): readonly TabDef[] => (postpartum ? MOTHER_TABS.map((t) => (t.path === 'gestacao' ? { ...t, label: 'Pós-parto' } : t)) : MOTHER_TABS);

export type TabPath = (typeof TABS)[number]['path'];

export interface Route {
  path: string;
  params: URLSearchParams;
}

function parse(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  return { path: path || 'hoje', params: new URLSearchParams(query) };
}

/** Telas que só existem para o perfil do bebê (sono e outras valem para os dois). Para a mãe, um link antigo cai em Hoje. */
export function isBabyOnlyPath(path: string): boolean {
  const first = path.split('/')[0];
  return first === 'bebe' || first === 'alimentacao' || first === 'fraldas';
}

/**
 * A aba existe só para um dos perfis: Bebê e Rotina são do bebê; Gestação (a aba, não as telas dentro dela) é da mãe. Serve para saber,
 * depois de trocar de perfil, se a pessoa ficou numa aba que o perfil novo não tem (sem isso a tela fica sem barra superior e inferior).
 */
export function isTabOfProfile(path: string, mother: boolean): boolean {
  return mother ? path === 'gestacao' : path === 'bebe' || path === 'alimentacao';
}

/** Como a tela nova entra: `none` (primeira carga ou mesma tela), avançando, voltando, ou só trocando de aba. */
export type NavMotion = 'none' | 'forward' | 'back' | 'swap';

/** Caminhos que são abas (a tela principal de cada uma). `gestacao` só conta sem subtela. */
const TAB_ROOTS: ReadonlySet<string> = new Set(['hoje', 'calendario', 'bebe', 'saude', 'alimentacao', 'relatorio', 'gestacao']);

/** Profundidade da tela: 0 = aba, 1 = tela aberta a partir de uma aba, 2 = formulário de registro. */
export function screenLevel(path: string): 0 | 1 | 2 {
  const [first = '', sub] = path.split('/');
  if (first === 'form') return 2;
  return (first === '' || TAB_ROOTS.has(first)) && !sub ? 0 : 1;
}

/**
 * Direção da animação de entrada. Descer de nível (aba → tela → formulário) é "avançar"; subir é "voltar"; no mesmo nível a tela só
 * esmaece. Vale tanto para o botão de voltar do app quanto para o do aparelho: depende só das duas telas, não do histórico.
 */
export function navMotion(from: string | null, to: string): NavMotion {
  if (from === null || from === to) return 'none';
  const a = screenLevel(from);
  const b = screenLevel(to);
  return b > a ? 'forward' : b < a ? 'back' : 'swap';
}

let navigatedInApp = false;

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      navigatedInApp = true;
      setRoute(parse(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(to: string): void {
  window.location.hash = to.startsWith('#') ? to : `#/${to}`;
}

/** Volta à tela anterior; se o app foi aberto direto num formulário, vai para Hoje. */
export function goBack(): void {
  if (navigatedInApp) window.history.back();
  else navigate('hoje');
}

export interface FormTarget {
  type: RecordType;
  id?: number;
  date?: LocalDate;
  preset?: string;
  /** Alimento já preenchido (vindo de "Alimentos novos"). */
  food?: string;
  /** Já marcar "primeira vez" (vindo de "Alimentos novos"). */
  firstTime?: boolean;
  /** Exame sugerido do catálogo da caderneta (vindo de "Exames do pré-natal"). */
  examKey?: string;
}

export const formPath = ({ type, id, date, preset, food, firstTime, examKey }: FormTarget): string => {
  const params = new URLSearchParams();
  if (id !== undefined) params.set('id', String(id));
  if (date) params.set('date', date);
  if (preset) params.set('preset', preset);
  if (food) params.set('food', food);
  if (firstTime) params.set('first', '1');
  if (examKey) params.set('exam', examKey);
  const query = params.toString();
  return `form/${type}${query ? `?${query}` : ''}`;
};

export function parseFormRoute(route: Route): FormTarget {
  const type = route.path.split('/')[1] as RecordType;
  const id = Number(route.params.get('id'));
  const date = route.params.get('date');
  return {
    type: RECORD_TYPES.includes(type) ? type : 'MOMENT',
    id: Number.isInteger(id) && id > 0 ? id : undefined,
    date: date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
    preset: route.params.get('preset') ?? undefined,
    food: route.params.get('food')?.slice(0, 80) || undefined,
    firstTime: route.params.get('first') === '1' ? true : undefined,
    examKey: /^[a-z0-9-]{1,20}$/.test(route.params.get('exam') ?? '') ? (route.params.get('exam') as string) : undefined,
  };
}
