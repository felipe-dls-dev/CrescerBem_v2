// Tour guiado: passa pelas telas reais e destaca cada área, com Próximo, Voltar e Pular.
//
// Acessibilidade: é um <dialog> modal (prende o foco, fecha com Esc). O destaque é só visual;
// título e texto de cada passo são o nome e a descrição do diálogo e mudam numa região "viva",
// para o leitor de tela anunciar. O botão principal recebe o foco a cada passo.

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { TOUR_STEPS } from '../content/tour';
import { Prefs, subscribePrefs, type TourKind } from '../data/prefs';
import { navigate } from './router';

/** Qual tour está aberto agora (null = nenhum). */
let running: TourKind | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Abre o tour do bebê ou o da gestação (por Ajustes, pelos "Primeiros passos" ou sozinho depois do primeiro cadastro). */
export function startTour(kind: TourKind): void {
  if (running) return;
  running = kind;
  emit();
}

function finishTour(kind: TourKind): void {
  running = null;
  Prefs.setTour('done', kind);
  emit();
  navigate('hoje');
}

/**
 * Fica no App. [kind] é o tour do perfil ativo (bebê ou mãe; null se não há perfil). Começa sozinho quando
 * esse tour está pendente e a pessoa chega em Hoje.
 */
export function TourHost({ kind, canAutoStart }: { kind: TourKind | null; canAutoStart: boolean }) {
  const open = useSyncExternalStore(subscribe, () => running);
  const pending = useSyncExternalStore(subscribePrefs, () => kind !== null && Prefs.getTour(kind) === 'pending');
  useEffect(() => {
    if (kind && canAutoStart && pending) startTour(kind);
  }, [kind, canAutoStart, pending]);
  return open ? <Tour kind={open} onFinish={() => finishTour(open)} /> : null;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const sameBox = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height);

/** Quanto esperar a tela desenhar o elemento antes de desistir dele. */
const FIND_TIMEOUT_MS = 2000;
const SPOT_PAD = 6;
const GAP = 12;
const EDGE = 16;

const currentTab = () => window.location.hash.replace(/^#\/?/, '').split('?')[0].split('/')[0] || 'hoje';

function Tour({ kind, onFinish }: { kind: TourKind; onFinish: () => void }) {
  const steps = TOUR_STEPS[kind];
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [ready, setReady] = useState(false);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });
  const direction = useRef<1 | -1>(1);
  const dialog = useRef<HTMLDialogElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  const go = (delta: 1 | -1) => {
    direction.current = delta;
    setIndex((i) => Math.min(Math.max(i + delta, 0), steps.length - 1));
  };

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (d?.open) d.close();
    };
  }, []);

  // A cada passo: abre a tela certa, espera o elemento aparecer e acompanha a posição dele.
  useEffect(() => {
    let frame = 0;
    let stopped = false;
    let shown = false;
    let element: HTMLElement | null = null;
    const started = performance.now();
    setReady(false);
    setBox(null);
    if (step.route && currentTab() !== step.route) navigate(step.route);
    if (!step.target) {
      setReady(true);
      return;
    }
    const tick = () => {
      if (stopped) return;
      if (element && !element.isConnected) element = null; // a tela foi redesenhada
      element ??= document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
      if (element) {
        if (!shown) {
          element.scrollIntoView({ block: 'nearest' });
          shown = true;
          setReady(true);
        }
        const r = element.getBoundingClientRect();
        const next = { top: r.top, left: r.left, width: r.width, height: r.height };
        setBox((prev) => (sameBox(prev, next) ? prev : next));
      } else if (!shown && performance.now() - started > FIND_TIMEOUT_MS) {
        if (step.optional) {
          // Ex.: "Primeiros passos" oculto: pula o passo.
          stopped = true;
          if (last && direction.current === 1) onFinish();
          else go(direction.current);
          return;
        }
        shown = true;
        setReady(true); // mostra a explicação no centro
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    if (ready) primary.current?.focus();
  }, [ready, index]);

  const width = Math.min(380, viewport.w - 2 * EDGE);
  let cardStyle: CSSProperties;
  if (!box) {
    cardStyle = { width, left: (viewport.w - width) / 2, top: '50%', transform: 'translateY(-50%)', maxHeight: viewport.h - 2 * EDGE };
  } else {
    const below = viewport.h - (box.top + box.height) >= box.top;
    const left = Math.min(Math.max(box.left + box.width / 2 - width / 2, EDGE), viewport.w - width - EDGE);
    const offset = SPOT_PAD + GAP;
    cardStyle = below
      ? { width, left, top: box.top + box.height + offset, maxHeight: viewport.h - (box.top + box.height + offset) - EDGE }
      : { width, left, bottom: viewport.h - box.top + offset, maxHeight: box.top - offset - EDGE };
  }

  return (
    <dialog
      ref={dialog}
      className="tour"
      aria-labelledby="tour-titulo"
      aria-describedby="tour-texto"
      onCancel={(e) => {
        e.preventDefault();
        onFinish();
      }}
    >
      {box ? (
        <div
          className="tour-spot"
          aria-hidden="true"
          style={{ top: box.top - SPOT_PAD, left: box.left - SPOT_PAD, width: box.width + 2 * SPOT_PAD, height: box.height + 2 * SPOT_PAD }}
        />
      ) : (
        <div className="tour-dim" aria-hidden="true" />
      )}
      {ready && (
        <div className="tour-card" style={cardStyle}>
          <p className="label-text muted">
            Passo {index + 1} de {steps.length}
          </p>
          <div aria-live="polite">
            <h2 id="tour-titulo">{step.title}</h2>
            <p id="tour-texto">{step.text}</p>
          </div>
          <div className="tour-actions">
            {!last && (
              <button type="button" className="btn text small" onClick={onFinish}>
                Pular tour
              </button>
            )}
            <span style={{ flex: 1 }} />
            {index > 0 && (
              <button type="button" className="btn outline small" onClick={() => go(-1)}>
                Voltar
              </button>
            )}
            <button ref={primary} type="button" className="btn small" onClick={() => (last ? onFinish() : go(1))}>
              {last ? 'Concluir' : 'Próximo'}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
