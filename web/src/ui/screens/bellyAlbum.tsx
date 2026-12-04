// Álbum da barriga (Gestação → Álbum da barriga, perfil da mãe): uma foto por semana de gestação, em grade. Duas semanas podem ser
// comparadas lado a lado, e o app monta uma colagem no aparelho para baixar ou compartilhar. As fotos ficam só neste aparelho.

import { useEffect, useMemo, useRef, useState } from 'react';
import { downloadFile } from '../../backup/files';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { BELLY_WEEKS, albumCount, albumCountText, bellyOwnerId, bellyWeekOf, comparePair, currentBellyWeek, weekLabel } from '../../domain/bellyAlbum';
import { today } from '../../domain/dates';
import { MOTHER_OWNER, type Photo } from '../../domain/types';
import { prepareStoredPhoto } from '../../report/photoLoader';
import { Card, ConfirmDialog, Dialog, Loading, Section, showToast } from '../components';
import { useBabyContext } from '../context';
import { SelectField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

/** Um endereço temporário por foto (para mostrar na tela), solto quando a foto sai da lista ou a tela fecha. */
function usePhotoUrls(photos: Photo[]): Map<number, string> {
  const urls = useMemo(() => new Map(photos.map((p) => [bellyWeekOf(p.ownerId), URL.createObjectURL(p.blob)] as const)), [photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  return urls;
}

export function BellyAlbumScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => {
    const pregnancy = (await repos.pregnancies.latest()) ?? null;
    const photos = pregnancy ? await repos.photos.forType(MOTHER_OWNER, 'BELLY', pregnancy.id!) : [];
    return { pregnancy, photos };
  }, []);
  const urls = usePhotoUrls(state.value?.photos ?? []);
  const [openWeek, setOpenWeek] = useState<number | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [collage, setCollage] = useState<{ url: string; blob: Blob; name: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const pick = useRef<number | null>(null);

  useEffect(() => () => (collage ? URL.revokeObjectURL(collage.url) : undefined), [collage]);

  if (!baby || !baby.isMother) return <NoBaby>O álbum da barriga fica no perfil da gestante. Troque para o seu perfil no topo da tela.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;
  const { pregnancy, photos } = state.value;
  if (!pregnancy) return <NoBaby>Cadastre a gestação para montar o álbum da barriga.</NoBaby>;

  const current = currentBellyWeek(pregnancy.dueDate, today());
  const withPhoto = [...urls.keys()].sort((x, y) => x - y);
  const pair = comparePair(a ? Number(a) : null, b ? Number(b) : null);
  const options = (extra: string) => [{ value: '', label: extra }, ...withPhoto.map((w) => ({ value: String(w), label: weekLabel(w) }))];

  const choose = (week: number) => {
    pick.current = week;
    input.current?.click();
  };

  const store = async (files: FileList | null) => {
    const week = pick.current;
    const file = files?.[0];
    if (week === null || !file) return;
    if (!file.type.startsWith('image/')) return showToast('Escolha uma imagem.');
    setBusy(true);
    try {
      const blob = await prepareStoredPhoto(file);
      await repos.photos.sync(MOTHER_OWNER, 'BELLY', bellyOwnerId(pregnancy.id!, week), [], [blob]);
      showToast(`Foto da ${weekLabel(week)} salva.`);
    } catch {
      showToast('Não foi possível usar essa foto. Tente outra.');
    } finally {
      setBusy(false);
    }
  };

  const make = async (weeks: number[], title: string, columns: number, name: string) => {
    setBusy(true);
    try {
      const items = weeks.map((w) => ({ blob: photos.find((p) => bellyWeekOf(p.ownerId) === w)!.blob, label: weekLabel(w) }));
      const { drawCollage } = await import('../collageCanvas');
      const blob = await drawCollage(items, { title, subtitle: 'Álbum da barriga · Crescer Bem', columns });
      setCollage({ url: URL.createObjectURL(blob), blob, name });
    } catch {
      showToast('Não foi possível montar a colagem. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (!collage) return;
    const file = new File([collage.blob], collage.name, { type: 'image/jpeg' });
    if (typeof navigator.canShare === 'function' && typeof navigator.share === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Álbum da barriga' }).catch(() => undefined);
    }
  };
  const canShare = typeof navigator.canShare === 'function' && typeof navigator.share === 'function';

  const photoOf = (week: number) => photos.find((p) => bellyWeekOf(p.ownerId) === week);

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Álbum da barriga</h1>
      </header>
      <p className="muted">Uma foto por semana de gestação. As fotos ficam só neste aparelho; a colagem só sai daqui se você baixar ou compartilhar.</p>

      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label="Escolher a foto da semana neste aparelho"
        onChange={(e) => {
          void store(e.target.files);
          e.target.value = '';
        }}
      />

      <Card tone="primary">
        <h2>{current ? `Você está na ${weekLabel(current)}` : 'O álbum começa na 4ª semana'}</h2>
        <p role="status">{albumCountText(albumCount(withPhoto))}</p>
        {current && (
          <div className="btn-row">
            <button type="button" className="btn" disabled={busy} onClick={() => choose(current)}>
              <Icon name="camera" size={20} />
              {busy ? 'Preparando…' : photoOf(current) ? `Trocar a foto da ${weekLabel(current)}` : `Foto da ${weekLabel(current)}`}
            </button>
          </div>
        )}
      </Card>

      <div role="list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 8 }}>
        {BELLY_WEEKS.map((week) => {
          const url = urls.get(week);
          return (
            <div role="listitem" key={week}>
              <button
                type="button"
                onClick={() => setOpenWeek(week)}
                aria-label={`${weekLabel(week)}: ${url ? 'com foto. Toque para ver' : 'sem foto. Toque para adicionar'}`}
                style={{ position: 'relative', display: 'block', width: '100%', aspectRatio: '1', padding: 0, overflow: 'hidden', borderRadius: 12, border: week === current ? '3px solid var(--primary)' : '1px solid var(--outline-strong)', background: 'var(--surface-field)', color: 'var(--text)', cursor: 'pointer' }}
              >
                {url ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : <Icon name="add" size={24} />}
                <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '2px 4px', fontSize: '0.75rem', fontWeight: 600, background: 'rgb(0 0 0 / 72%)', color: '#fff' }}>
                  {week}ª
                </span>
              </button>
            </div>
          );
        })}
      </div>

      <Section title="Comparar duas semanas" subtitle={withPhoto.length < 2 ? 'Precisa de duas fotos' : undefined} icon={<Icon name="sparkle" />}>
        {withPhoto.length < 2 ? (
          <p className="muted">Quando duas semanas tiverem foto, você poderá ver as duas lado a lado.</p>
        ) : (
          <>
            <SelectField label="Primeira semana" value={a} onChange={setA} options={options('Escolha a semana')} />
            <SelectField label="Segunda semana" value={b} onChange={setB} options={options('Escolha a semana')} />
            {pair && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {pair.map((w) => (
                  <figure key={w} style={{ margin: 0 }}>
                    <img src={urls.get(w)} alt={`Foto da ${weekLabel(w)}`} style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 12, display: 'block' }} />
                    <figcaption className="small-text" style={{ textAlign: 'center' }}>
                      {weekLabel(w)}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
            <div className="btn-row">
              <button type="button" className="btn tonal" disabled={!pair || busy} onClick={() => pair && void make(pair, `${weekLabel(pair[0])} e ${weekLabel(pair[1])}`, 2, `barriga-${pair[0]}-e-${pair[1]}.jpg`)}>
                Montar colagem das duas
              </button>
            </div>
          </>
        )}
      </Section>

      <Section title="Colagem do álbum" icon={<Icon name="camera" />}>
        <p className="muted">Junta todas as fotos do álbum numa imagem só, para guardar ou mandar para a família.</p>
        <div className="btn-row">
          <button type="button" className="btn tonal" disabled={withPhoto.length === 0 || busy} onClick={() => void make(withPhoto, 'Minha barriga, semana a semana', 4, 'album-da-barriga.jpg')}>
            {busy ? 'Montando…' : 'Montar colagem do álbum'}
          </button>
        </div>
      </Section>

      <Dialog
        open={openWeek !== null}
        onClose={() => setOpenWeek(null)}
        title={openWeek ? weekLabel(openWeek) : ''}
        actions={
          <>
            {openWeek !== null && photoOf(openWeek) && (
              <button type="button" className="btn text" onClick={() => { setRemoving(openWeek); setOpenWeek(null); }}>
                Remover a foto
              </button>
            )}
            {openWeek !== null && (
              <button type="button" className="btn tonal" disabled={busy} onClick={() => { choose(openWeek); setOpenWeek(null); }}>
                {photoOf(openWeek) ? 'Trocar a foto' : 'Adicionar a foto'}
              </button>
            )}
            <button type="button" className="btn" onClick={() => setOpenWeek(null)}>
              Fechar
            </button>
          </>
        }
      >
        {openWeek !== null && urls.get(openWeek) ? <img src={urls.get(openWeek)} alt={`Foto da ${weekLabel(openWeek)} da barriga`} style={{ width: '100%', borderRadius: 12 }} /> : <p className="muted">Ainda não há foto desta semana.</p>}
      </Dialog>

      <Dialog
        open={collage !== null}
        onClose={() => setCollage(null)}
        title="Colagem pronta"
        actions={
          <>
            <button type="button" className="btn text" onClick={() => setCollage(null)}>
              Fechar
            </button>
            {canShare && (
              <button type="button" className="btn tonal" onClick={() => void share()}>
                Compartilhar
              </button>
            )}
            <button type="button" className="btn" onClick={() => collage && downloadFile(collage.blob, collage.name, 'image/jpeg')}>
              Baixar a imagem
            </button>
          </>
        }
      >
        {collage && <img src={collage.url} alt="Colagem das fotos do álbum da barriga" style={{ width: '100%', borderRadius: 12 }} />}
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        title="Remover esta foto?"
        message={removing ? `A foto da ${weekLabel(removing)} será apagada deste aparelho.` : ''}
        confirmLabel="Remover"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing !== null) await repos.photos.sync(MOTHER_OWNER, 'BELLY', bellyOwnerId(pregnancy.id!, removing), [], []);
          setRemoving(null);
          showToast('Foto removida.');
        }}
      />
    </>
  );
}
