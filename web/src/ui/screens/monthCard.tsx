// Mesversário (Hoje → "Fazer a foto do mês", perfil do bebê): a mãe escolhe a foto do mês, uma moldura e, se quiser, o peso e a
// altura; o app monta o cartão no aparelho para baixar ou compartilhar e guarda a foto como o momento "N meses". Mês a mês, formam
// o álbum do primeiro ano. A imagem só sai do aparelho se a mãe baixar ou compartilhar; peso e altura vêm desligados.

import { useEffect, useMemo, useRef, useState } from 'react';
import { downloadFile } from '../../backup/files';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { BabyAge } from '../../domain/babyAge';
import { today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { isPlayable } from '../../domain/media';
import { MONTHIVERSARY_MAX, MONTHIVERSARY_MIN, monthTitle, monthiversaryDate, monthiversaryToCelebrate, monthsDone, parseMonth } from '../../domain/monthiversary';
import { prepareStoredPhoto } from '../../report/photoLoader';
import { Card, Loading, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { ChoiceChips, CheckField, SelectField } from '../fields';
import { Icon } from '../icons';
import { FRAME_STYLES, type FrameStyle } from '../monthCanvas';
import { goBack, useRoute } from '../router';
import { NoBaby } from './shared';

const MONTHS = Array.from({ length: MONTHIVERSARY_MAX - MONTHIVERSARY_MIN + 1 }, (_, i) => MONTHIVERSARY_MIN + i);

export function MonthCardScreen() {
  const { baby } = useBabyContext();
  const route = useRoute();
  const state = useLive(async () => {
    if (!baby || baby.isMother) return null;
    const moments = await repos.records.listMoments(baby.id!);
    const growth = await repos.records.listGrowth(baby.id!);
    const photos = new Map<number, Blob>();
    for (const m of moments) {
      if (m.kind === 'MONTHLY' && m.month) {
        const first = (await repos.photos.forOwner('MOMENT', m.id!)).find((p) => !isPlayable(p.blob.type));
        if (first) photos.set(m.month, first.blob);
      }
    }
    return { moments, growth, photos };
  }, [baby?.id, baby?.isMother]);

  const thumbs = useMemo(() => new Map([...(state.value?.photos ?? new Map<number, Blob>())].map(([m, b]) => [m, URL.createObjectURL(b)] as const)), [state.value?.photos]);
  useEffect(() => () => thumbs.forEach((u) => URL.revokeObjectURL(u)), [thumbs]);

  const day = today();
  const done = useMemo(() => monthsDone(state.value?.moments ?? []), [state.value?.moments]);
  const suggested = baby && !baby.isMother ? monthiversaryToCelebrate(baby.birthDate, day, done) : null;
  const fromLink = parseMonth(route.params.get('mes'));
  const age = baby && !baby.isMother ? BabyAge.months(baby.birthDate, day) : 0;
  const [month, setMonth] = useState<number>(fromLink ?? suggested?.months ?? Math.min(Math.max(age, MONTHIVERSARY_MIN), MONTHIVERSARY_MAX));
  const [style, setStyle] = useState<FrameStyle>('SOFT');
  const [showWeight, setShowWeight] = useState(false);
  const [showHeight, setShowHeight] = useState(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [card, setCard] = useState<{ url: string; blob: Blob } | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const weight = state.value?.growth.find((g) => g.type === 'WEIGHT');
  const height = state.value?.growth.find((g) => g.type === 'HEIGHT');

  // Redesenha o cartão quando a foto ou uma escolha muda. O gerador de imagem só carrega aqui.
  useEffect(() => {
    if (!photo || !baby) return;
    let cancelled = false;
    let url: string | null = null;
    void (async () => {
      try {
        const { drawMonthCard } = await import('../monthCanvas');
        const blob = await drawMonthCard(photo, {
          name: baby.name,
          months: month,
          style,
          weight: showWeight && weight ? Formats.measurement('WEIGHT', weight.value) : null,
          height: showHeight && height ? Formats.measurement('HEIGHT', height.value) : null,
        });
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setCard((old) => {
          if (old) URL.revokeObjectURL(old.url);
          return { url: url!, blob };
        });
      } catch {
        if (!cancelled) showToast('Não foi possível montar o cartão. Tente outra foto.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [photo, baby, month, style, showWeight, showHeight, weight, height]);
  useEffect(() => () => (card ? URL.revokeObjectURL(card.url) : undefined), [card]);

  if (!baby) return <NoBaby>Cadastre o bebê para fazer a foto do mês.</NoBaby>;
  if (baby.isMother) return <NoBaby>A foto do mês fica no perfil do bebê. Troque para o perfil do bebê no topo da tela.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;

  const slug = baby.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  const fileName = `${slug || 'bebe'}-${month}-${month === 1 ? 'mes' : 'meses'}.jpg`;
  const canShare = typeof navigator.canShare === 'function' && typeof navigator.share === 'function';

  const choose = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return showToast('Escolha uma imagem.');
    setBusy(true);
    try {
      setPhoto(await prepareStoredPhoto(file));
    } catch {
      showToast('Não foi possível usar essa foto. Tente outra.');
    } finally {
      setBusy(false);
    }
  };

  const keep = async () => {
    if (!photo) return;
    await repos.records.saveMonthly(baby.id!, month, monthiversaryDate(baby.birthDate, month), photo);
    showToast(`Foto de ${monthTitle(month)} guardada nos momentos.`);
  };

  const share = async () => {
    if (!card) return;
    const file = new File([card.blob], fileName, { type: 'image/jpeg' });
    if (canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: `${baby.name}, ${monthTitle(month)}` }).catch(() => undefined);
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Foto do mês</h1>
      </header>
      <p className="muted">Monte o cartão do mesversário de {baby.name}. A foto é redesenhada neste aparelho, sem a localização, e só sai daqui se você baixar ou compartilhar.</p>

      {suggested && (
        <Card tone="primary">
          <h2>{suggested.date === day ? `Hoje ${baby.name} completa ${monthTitle(suggested.months)}!` : `${baby.name} completou ${monthTitle(suggested.months)} em ${Formats.date(suggested.date)}`}</h2>
        </Card>
      )}

      <Card>
        <SelectField label="Mês" value={String(month)} onChange={(v) => setMonth(Number(v))} options={MONTHS.map((m) => ({ value: String(m), label: `${monthTitle(m)}${done.has(m) ? ' (com foto)' : ''}` }))} />
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          aria-label="Escolher a foto do mês neste aparelho"
          onChange={(e) => {
            void choose(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="btn-row">
          <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>
            <Icon name="camera" size={20} />
            {busy ? 'Preparando…' : photo ? 'Trocar a foto' : 'Escolher a foto'}
          </button>
        </div>
        <ChoiceChips legend="Moldura" value={style} onChange={(v) => v && setStyle(v)} options={FRAME_STYLES.map((s) => ({ value: s.id, label: s.label }))} />
        <CheckField label={weight ? `Mostrar o peso (${Formats.measurement('WEIGHT', weight.value)})` : 'Mostrar o peso (nenhum peso registrado)'} checked={showWeight} onChange={setShowWeight} />
        <CheckField label={height ? `Mostrar a altura (${Formats.measurement('HEIGHT', height.value)})` : 'Mostrar a altura (nenhuma altura registrada)'} checked={showHeight} onChange={setShowHeight} />
      </Card>

      {card && (
        <Card>
          <img src={card.url} alt={`Cartão do mesversário de ${baby.name}, ${monthTitle(month)}`} style={{ width: '100%', maxWidth: 420, display: 'block', margin: '0 auto', borderRadius: 12 }} />
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => downloadFile(card.blob, fileName, 'image/jpeg')}>
              Baixar a imagem
            </button>
            {canShare && (
              <button type="button" className="btn tonal" onClick={() => void share()}>
                Compartilhar
              </button>
            )}
            <button type="button" className="btn tonal" onClick={() => void keep()}>
              Guardar nos momentos
            </button>
          </div>
        </Card>
      )}

      <Section title="Álbum mês a mês" subtitle={`${done.size} de ${MONTHS.length}`} icon={<Icon name="sparkle" />}>
        <div role="list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 8 }}>
          {MONTHS.map((m) => {
            const url = thumbs.get(m);
            return (
              <div role="listitem" key={m}>
                <button
                  type="button"
                  onClick={() => setMonth(m)}
                  aria-label={`${monthTitle(m)}: ${url ? 'com foto' : done.has(m) ? 'guardado sem foto' : 'sem foto'}`}
                  aria-pressed={m === month}
                  style={{ position: 'relative', display: 'block', width: '100%', aspectRatio: '1', padding: 0, overflow: 'hidden', borderRadius: 12, border: m === month ? '3px solid var(--primary)' : '1px solid var(--outline-strong)', background: 'var(--surface-field)', color: 'var(--text)', cursor: 'pointer' }}
                >
                  {url ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : <Icon name="add" size={24} />}
                  <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '2px 4px', fontSize: '0.75rem', fontWeight: 600, background: 'rgb(0 0 0 / 72%)', color: '#fff' }}>
                    {m}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </Section>
    </>
  );
}
