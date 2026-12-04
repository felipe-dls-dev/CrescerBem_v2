// Livro do primeiro ano (Hoje → Livro do primeiro ano, perfil do bebê): um PDF para imprimir com capa, a espera, o nascimento e o
// relato, mês a mês, curvas de crescimento e cartas. A mãe escolhe o que entra. O PDF é montado neste aparelho, só quando ela pede,
// e só sai daqui se ela baixar ou compartilhar. Cartas lacradas e nomes de visitas nunca entram.

import { useEffect, useMemo, useState } from 'react';
import { downloadFile } from '../../backup/files';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { bellyWeekOf } from '../../domain/bellyAlbum';
import { BOOK_MAX_PHOTOS, DEFAULT_BOOK_OPTIONS, bookPhotoIds, buildBook, type BookOptions } from '../../domain/book';
import { today } from '../../domain/dates';
import { monthTitle } from '../../domain/monthiversary';
import { MOTHER_OWNER } from '../../domain/types';
import { bookPhotoLoader } from '../../report/photoLoader';
import { Card, Loading, showToast } from '../components';
import { useBabyContext } from '../context';
import { CheckField, SelectField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

const CHAPTERS: { key: keyof BookOptions; label: string; hint: string }[] = [
  { key: 'pregnancy', label: 'A espera', hint: 'A data provável do parto e o álbum da barriga' },
  { key: 'birth', label: 'O nascimento', hint: 'Data, hora e o relato do parto, se você escreveu' },
  { key: 'months', label: 'Mês a mês', hint: 'Foto do mês, momentos, primeiros alimentos, dentes, marcos e medidas' },
  { key: 'curves', label: 'Como cresceu', hint: 'Curvas de peso, altura e perímetro cefálico (precisa do sexo do bebê)' },
  { key: 'letters', label: 'Cartas', hint: 'Só as cartas que já foram abertas; as lacradas continuam surpresa' },
];

export function BookScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => {
    if (!baby || baby.isMother) return null;
    const id = baby.id!;
    const [moments, owners, milestones, feedings, teeth, growth, letters, pregnancy] = await Promise.all([
      repos.records.listMoments(id),
      repos.photos.idsByOwner(id),
      repos.milestones.list(id),
      repos.records.listFeedings(id),
      repos.teeth.list(id),
      repos.records.listGrowth(id),
      repos.letters.list(id),
      repos.pregnancies.forBaby(id),
    ]);
    const belly = pregnancy ? (await repos.photos.forType(MOTHER_OWNER, 'BELLY', pregnancy.id!)).map((p) => ({ week: bellyWeekOf(p.ownerId), photoId: p.id! })) : [];
    const momentPhotos: Record<number, number[]> = {};
    for (const m of moments) {
      const ids = owners[`MOMENT:${m.id}`];
      if (ids) momentPhotos[m.id!] = ids;
    }
    return { moments, momentPhotos, milestones, feedings, teeth, growth, letters, pregnancy: pregnancy ?? null, belly };
  }, [baby?.id, baby?.isMother]);

  const [options, setOptions] = useState<BookOptions>(DEFAULT_BOOK_OPTIONS);
  const [cover, setCover] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [ready, setReady] = useState<{ blob: Blob; name: string; pages: number } | null>(null);
  const busy = progress !== null;

  const book = useMemo(() => {
    if (!baby || baby.isMother || !state.value) return null;
    const v = state.value;
    return buildBook({ baby, today: today(), options, coverPhotoId: cover ? Number(cover) : null, pregnancy: v.pregnancy, bellyPhotos: v.belly, moments: v.moments, momentPhotos: v.momentPhotos, milestones: v.milestones, feedings: v.feedings, teeth: v.teeth, growth: v.growth, letters: v.letters });
  }, [baby, state.value, options, cover]);

  // Mudou uma escolha: o PDF pronto já não vale.
  useEffect(() => setReady(null), [options, cover]);

  if (!baby) return <NoBaby>Cadastre o bebê para montar o livro do primeiro ano.</NoBaby>;
  if (baby.isMother) return <NoBaby>O livro do primeiro ano fica no perfil do bebê. Troque para o perfil do bebê no topo da tela.</NoBaby>;
  if (state.loading || !state.value || !book) return <Loading />;

  const coverChoices = state.value.moments
    .filter((m) => m.kind === 'MONTHLY' && m.month && (state.value!.momentPhotos[m.id!]?.length ?? 0) > 0)
    .sort((a, b) => (a.month ?? 0) - (b.month ?? 0))
    .map((m) => ({ value: String(state.value!.momentPhotos[m.id!][0]), label: monthTitle(m.month!) }));
  const photos = new Set(bookPhotoIds(book)).size;
  const slug = baby.name.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
  const fileName = `livro-${slug || 'bebe'}.pdf`;
  const canShare = typeof navigator.canShare === 'function' && typeof navigator.share === 'function';

  const make = async () => {
    setReady(null);
    setProgress({ done: 0, total: photos });
    try {
      // O gerador de PDF só é carregado quando a mãe pede o livro.
      const { renderBookPdf } = await import('../../report/bookPdf');
      const { pdf, pageCount } = await renderBookPdf(book, bookPhotoLoader(repos), (done, total) => setProgress({ done, total }));
      setReady({ blob: pdf.output('blob'), name: fileName, pages: pageCount });
    } catch {
      showToast('Não foi possível montar o livro. Tente de novo, com menos capítulos.');
    } finally {
      setProgress(null);
    }
  };

  const share = async () => {
    if (!ready) return;
    const file = new File([ready.blob], ready.name, { type: 'application/pdf' });
    if (canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: book.title }).catch(() => undefined);
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Livro do primeiro ano</h1>
      </header>
      <p className="muted">Um PDF para imprimir com a história de {baby.name}. Ele é montado neste aparelho e só sai daqui se você baixar ou compartilhar. Escolha o que entra.</p>

      <Card>
        <fieldset className="field">
          <legend>O que entra no livro</legend>
          {CHAPTERS.map((c) => (
            <CheckField key={c.key} label={`${c.label}: ${c.hint}`} checked={options[c.key]} onChange={(v) => setOptions((o) => ({ ...o, [c.key]: v }))} />
          ))}
        </fieldset>
        {coverChoices.length > 0 && <SelectField label="Foto da capa" value={cover} onChange={setCover} options={[{ value: '', label: 'Automática (a foto do último mês)' }, ...coverChoices]} />}
      </Card>

      <Card>
        <h2>Resumo</h2>
        <p role="status">
          {book.chapters.length === 0 ? 'Nenhum capítulo com conteúdo ainda: o livro sairia só com a capa.' : `${book.chapters.length} capítulo(s) e ${photos} foto(s).`}
        </p>
        {book.photosOmitted > 0 && (
          <p className="small-text muted">
            {book.photosOmitted} foto(s) ficam de fora: o livro leva no máximo {BOOK_MAX_PHOTOS} fotos para não travar o celular.
          </p>
        )}
        {busy && (
          <p role="status">
            <progress aria-label="Progresso do livro" value={progress.done} max={Math.max(1, progress.total)} style={{ width: '100%' }} />
            {progress.total > 0 ? ` Preparando as fotos: ${progress.done} de ${progress.total}.` : ' Montando o livro…'}
          </p>
        )}
        <div className="btn-row">
          <button type="button" className="btn" disabled={busy} onClick={() => void make()}>
            {busy ? 'Montando…' : 'Montar o livro'}
          </button>
        </div>
      </Card>

      {ready && (
        <Card tone="primary">
          <h2>Livro pronto</h2>
          <p role="status">{ready.pages} página(s). O arquivo foi criado neste aparelho.</p>
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => downloadFile(ready.blob, ready.name, 'application/pdf')}>
              Baixar o PDF
            </button>
            {canShare && (
              <button type="button" className="btn tonal" onClick={() => void share()}>
                Compartilhar
              </button>
            )}
          </div>
        </Card>
      )}
    </>
  );
}
