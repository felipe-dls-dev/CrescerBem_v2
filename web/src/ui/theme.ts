// Tema do Crescer Bem na web: mesma paleta do app Android (ui/theme/Color.kt).
// Cada bebê tem uma cor; só a cor principal muda, o resto da paleta é fixo.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Prefs, subscribePrefs, type ThemeMode } from '../data/prefs';
import { DEFAULT_NIGHT_AUTO, isNightNow, type NightAuto } from '../domain/nightMode';
import type { LocalTime, RecordType } from '../domain/types';

export interface BabyPaletteEntry {
  label: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  primaryDark: string;
  onPrimaryDark: string;
  primaryContainerDark: string;
  onPrimaryContainerDark: string;
}

/** 8 tons curados com contraste validado. O índice fica gravado no bebê (colorIndex). */
export const BABY_PALETTE: BabyPaletteEntry[] = [
  { label: 'Verde-menta', primary: '#2F6F6A', onPrimary: '#FFFFFF', primaryContainer: '#CFEDE8', onPrimaryContainer: '#00201D', primaryDark: '#96D3CB', onPrimaryDark: '#00201D', primaryContainerDark: '#1E504C', onPrimaryContainerDark: '#CFEDE8' },
  { label: 'Azul', primary: '#2A5FA5', onPrimary: '#FFFFFF', primaryContainer: '#D3E4FF', onPrimaryContainer: '#001B3D', primaryDark: '#9AC4F8', onPrimaryDark: '#003062', primaryContainerDark: '#08458A', onPrimaryContainerDark: '#D3E4FF' },
  { label: 'Lilás', primary: '#63559A', onPrimary: '#FFFFFF', primaryContainer: '#E7DEFF', onPrimaryContainer: '#1F1147', primaryDark: '#CBBEFF', onPrimaryDark: '#1F1147', primaryContainerDark: '#4B3D80', onPrimaryContainerDark: '#E7DEFF' },
  { label: 'Rosa', primary: '#9C4A6B', onPrimary: '#FFFFFF', primaryContainer: '#FFD8E6', onPrimaryContainer: '#3D0024', primaryDark: '#F4B8D0', onPrimaryDark: '#5C1133', primaryContainerDark: '#7B2F51', onPrimaryContainerDark: '#FFD8E6' },
  { label: 'Amarelo', primary: '#7A6000', onPrimary: '#FFFFFF', primaryContainer: '#FFE07A', onPrimaryContainer: '#261A00', primaryDark: '#EDD56A', onPrimaryDark: '#3D2F00', primaryContainerDark: '#5C4700', onPrimaryContainerDark: '#FFE07A' },
  { label: 'Pêssego', primary: '#9A4A38', onPrimary: '#FFFFFF', primaryContainer: '#FFDAD1', onPrimaryContainer: '#3A0A00', primaryDark: '#FFB4A2', onPrimaryDark: '#3A0A00', primaryContainerDark: '#7A3626', onPrimaryContainerDark: '#FFDAD1' },
  { label: 'Turquesa', primary: '#1A6E7A', onPrimary: '#FFFFFF', primaryContainer: '#B3EEFF', onPrimaryContainer: '#001F26', primaryDark: '#8AD4DF', onPrimaryDark: '#003640', primaryContainerDark: '#00525C', onPrimaryContainerDark: '#B3EEFF' },
  { label: 'Areia', primary: '#7A5C3A', onPrimary: '#FFFFFF', primaryContainer: '#FFDDBB', onPrimaryContainer: '#2C1600', primaryDark: '#E0C8A8', onPrimaryDark: '#442B10', primaryContainerDark: '#5E4124', onPrimaryContainerDark: '#FFDDBB' },
];

export const paletteEntry = (index: number): BabyPaletteEntry => BABY_PALETTE[index] ?? BABY_PALETTE[0];

/** Cor de cada categoria de registro (marcadores, ícones, chips). Sempre acompanha ícone e texto. */
export const CATEGORY_COLORS: Record<RecordType, string> = {
  BABY: '#9333EA',
  MOMENT: '#C2185B',
  VACCINE: '#2E7D32',
  APPOINTMENT: '#1565C0',
  HEALTH_EVENT: '#B94600',
  GROWTH: '#9333EA',
  FEEDING: '#00796B',
  MEDICATION: '#3949AB',
  SLEEP: '#5E35B1',
  DIAPER: '#8D6E00',
  TEMPERATURE: '#A12A2A',
  ACTIVITY: '#00695C',
  EXAM: '#5E35B1',
  BELLY: '#C2185B',
};

export type EffectiveTheme = 'light' | 'dark' | 'night';

const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

const pad2 = (n: number) => String(n).padStart(2, '0');
const clockNow = (): LocalTime => {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

/** O tema que vale agora: madrugada (escolhida ou pelo horário), ou claro/escuro (escolhido ou o do aparelho). */
export function effectiveTheme(mode: ThemeMode, auto: NightAuto = Prefs.getNightAuto(), at: LocalTime = clockNow()): EffectiveTheme {
  if (mode === 'NIGHT' || isNightNow(auto, at)) return 'night';
  if (mode === 'LIGHT') return 'light';
  if (mode === 'DARK') return 'dark';
  return media?.matches ? 'dark' : 'light';
}

/** Aplica o tema e a cor do bebê na raiz do documento. */
export function applyTheme(mode: ThemeMode, colorIndex: number, auto: NightAuto = Prefs.getNightAuto()): EffectiveTheme {
  const theme = effectiveTheme(mode, auto);
  const p = paletteEntry(colorIndex);
  const root = document.documentElement;
  root.dataset.theme = theme;
  const dark = theme === 'dark';
  if (theme === 'night') {
    // Madrugada: a cor do bebê não vale; tudo em âmbar sobre preto (veja as cores em styles.css).
    root.style.setProperty('--primary', NIGHT.primary);
    root.style.setProperty('--on-primary', NIGHT.onPrimary);
    root.style.setProperty('--primary-container', NIGHT.primaryContainer);
    root.style.setProperty('--on-primary-container', NIGHT.onPrimaryContainer);
  } else {
    root.style.setProperty('--primary', dark ? p.primaryDark : p.primary);
    root.style.setProperty('--on-primary', dark ? p.onPrimaryDark : p.onPrimary);
    root.style.setProperty('--primary-container', dark ? p.primaryContainerDark : p.primaryContainer);
    root.style.setProperty('--on-primary-container', dark ? p.onPrimaryContainerDark : p.onPrimaryContainer);
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'night' ? '#000000' : dark ? '#121413' : p.primary);
  return theme;
}

/** Cores do modo madrugada (âmbar sobre preto: pouca luz azul, e contraste alto). */
const NIGHT = { primary: '#ffb74d', onPrimary: '#1a0f00', primaryContainer: '#3a2400', onPrimaryContainer: '#ffd9a0' } as const;

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribePrefs, Prefs.getTheme, () => 'SYSTEM' as ThemeMode);
}

export function useNightAuto(): NightAuto {
  return useSyncExternalStore(subscribePrefs, Prefs.getNightAuto, () => DEFAULT_NIGHT_AUTO);
}

/** Muda a cada minuto enquanto [active]: faz o tema reavaliar o horário do modo madrugada automático. */
function useMinuteTick(active: boolean): number {
  const [tick, setTick] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick(Math.floor(Date.now() / 60_000)), 5_000);
    return () => clearInterval(id);
  }, [active]);
  return tick;
}

export function useActiveBabyId(): number | null {
  return useSyncExternalStore(subscribePrefs, Prefs.getActiveBabyId, () => null);
}

// Pré-visualização da cor enquanto o formulário do bebê está aberto (nada é gravado).
let colorPreview: number | null = null;
const previewListeners = new Set<() => void>();
const subscribePreview = (cb: () => void) => {
  previewListeners.add(cb);
  return () => previewListeners.delete(cb);
};

/** Mostra uma cor no app sem salvar; use null para voltar à cor do bebê ativo. */
export function setColorPreview(index: number | null): void {
  if (colorPreview === index) return;
  colorPreview = index;
  previewListeners.forEach((cb) => cb());
}

/** Reaplica o tema quando o modo, a cor do bebê, a pré-visualização ou a preferência do sistema mudam. */
export function useApplyTheme(babyColorIndex: number): EffectiveTheme {
  const mode = useThemeMode();
  const auto = useNightAuto();
  const minute = useMinuteTick(auto.on);
  const preview = useSyncExternalStore(subscribePreview, () => colorPreview, () => null);
  const colorIndex = preview ?? babyColorIndex;
  useEffect(() => {
    applyTheme(mode, colorIndex, auto);
    if (!media) return;
    const listener = () => applyTheme(mode, colorIndex, auto);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
    // `minute` faz o tema reavaliar o horário automático.
  }, [mode, colorIndex, auto, minute]);
  return effectiveTheme(mode, auto);
}
