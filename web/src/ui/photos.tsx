// Fotos anexadas a um registro. As imagens ficam só no IndexedDB deste navegador.

import { useCallback, useEffect, useRef, useState } from 'react';
import { repos } from '../data/repo';
import { formatBytes, isPlayable, limitsText, mediaFileError, mediaKindOf, storageWarning } from '../domain/media';
import type { Photo, RecordType } from '../domain/types';
import { prepareStoredPhoto } from '../report/photoLoader';
import { showToast } from './components';
import { Icon } from './icons';
import { MediaRecorderDialog } from './mediaRecorder';

interface Added {
  key: string;
  blob: Blob;
  url: string;
}

interface Existing {
  photo: Photo;
  url: string;
}

export interface PhotoDraft {
  existing: Existing[];
  added: Added[];
  busy: boolean;
  add: (files: FileList | File[]) => Promise<void>;
  /** Áudio ou vídeo (gravado ou escolhido): entra no rascunho como as fotos, dentro dos limites da D7. */
  addMedia: (file: Blob) => void;
  removeExisting: (photoId: number) => void;
  removeAdded: (key: string) => void;
  /** Grava as mudanças: apaga as removidas e salva as novas. */
  commit: (babyId: number, ownerId: number) => Promise<void>;
  count: number;
}

/** Rascunho das fotos de um registro: nada é gravado até chamar [commit]. */
export function usePhotoDraft(type: RecordType, ownerId: number | undefined): PhotoDraft {
  const [existing, setExisting] = useState<Existing[]>([]);
  const [added, setAdded] = useState<Added[]>([]);
  const [busy, setBusy] = useState(false);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    if (ownerId === undefined) return;
    void repos.photos.forOwner(type, ownerId).then((photos) => {
      if (cancelled) return;
      const items = photos.map((photo) => {
        const url = URL.createObjectURL(photo.blob);
        urls.current.push(url);
        return { photo, url };
      });
      setExisting(items);
    });
    return () => {
      cancelled = true;
    };
  }, [type, ownerId]);

  useEffect(
    () => () => {
      urls.current.forEach((u) => URL.revokeObjectURL(u));
      urls.current = [];
    },
    [],
  );

  const add = useCallback(async (files: FileList | File[]) => {
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) {
          showToast('Escolha apenas imagens.');
          continue;
        }
        try {
          const blob = await prepareStoredPhoto(file);
          const url = URL.createObjectURL(blob);
          urls.current.push(url);
          setAdded((list) => [...list, { key: `${Date.now()}-${Math.random()}`, blob, url }]);
        } catch {
          showToast('Não foi possível usar uma das fotos. Tente outra.');
        }
      }
    } finally {
      setBusy(false);
    }
  }, []);

  const addMedia = useCallback((file: Blob) => {
    const problem = mediaFileError({ type: file.type, size: file.size });
    if (problem) return showToast(problem);
    const url = URL.createObjectURL(file);
    urls.current.push(url);
    setAdded((list) => [...list, { key: `${Date.now()}-${Math.random()}`, blob: file, url }]);
  }, []);

  return {
    existing,
    added,
    busy,
    add,
    addMedia,
    removeExisting: (photoId) => setExisting((list) => list.filter((e) => e.photo.id !== photoId)),
    removeAdded: (key) => setAdded((list) => list.filter((a) => a.key !== key)),
    commit: async (babyId, id) => {
      await repos.photos.sync(
        babyId,
        type,
        id,
        existing.map((e) => e.photo.id!),
        added.map((a) => a.blob),
      );
      // Vídeo e áudio pesam: pede ao navegador para não apagar os dados sozinho quando o espaço apertar.
      if (added.some((a) => isPlayable(a.blob.type))) void navigator.storage?.persist?.().catch(() => undefined);
    },
    count: existing.length + added.length,
  };
}

export function PhotoAttachments({
  draft,
  label = 'Fotos',
  hint = 'Opcional. As fotos ficam só neste aparelho.',
  media = false,
}: {
  draft: PhotoDraft;
  label?: string;
  hint?: string;
  /** Também aceita áudio e vídeo (gravados ou escolhidos): só nos momentos. */
  media?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const mediaInput = useRef<HTMLInputElement>(null);
  const [recording, setRecording] = useState<'AUDIO' | 'VIDEO' | null>(null);
  const [space, setSpace] = useState<string | null>(null);

  // Quem anexa vídeo ou áudio vê um aviso se o espaço do navegador estiver acabando.
  useEffect(() => {
    if (!media) return;
    void navigator.storage
      ?.estimate?.()
      .then(({ usage, quota }) => setSpace(storageWarning(usage, quota)))
      .catch(() => undefined);
  }, [media]);

  const imagesOf = <T extends { blob?: Blob; photo?: Photo }>(items: T[]) => items.filter((i) => mediaKindOf((i.blob ?? i.photo!.blob).type) !== 'AUDIO' && mediaKindOf((i.blob ?? i.photo!.blob).type) !== 'VIDEO');
  const existingImages = imagesOf(draft.existing);
  const addedImages = imagesOf(draft.added);
  const existingMedia = draft.existing.filter((e) => isPlayable(e.photo.blob.type));
  const addedMedia = draft.added.filter((a) => isPlayable(a.blob.type));

  const player = (kind: 'AUDIO' | 'VIDEO', url: string, name: string) =>
    kind === 'AUDIO' ? <audio controls src={url} aria-label={name} style={{ width: '100%' }} /> : <video controls playsInline src={url} aria-label={name} style={{ width: '100%', borderRadius: 12 }} />;

  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="photos">
        {existingImages.map(({ photo, url }, i) => (
          <div className="photo" key={photo.id}>
            <img src={url} alt={`Foto ${i + 1}`} />
            <button type="button" aria-label={`Remover foto ${i + 1}`} onClick={() => draft.removeExisting(photo.id!)}>
              <Icon name="close" size={18} />
            </button>
          </div>
        ))}
        {addedImages.map((a, i) => (
          <div className="photo" key={a.key}>
            <img src={a.url} alt={`Foto nova ${i + 1}`} />
            <button type="button" aria-label={`Remover foto nova ${i + 1}`} onClick={() => draft.removeAdded(a.key)}>
              <Icon name="close" size={18} />
            </button>
          </div>
        ))}
      </div>

      {media && (existingMedia.length > 0 || addedMedia.length > 0) && (
        <div role="list" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {existingMedia.map(({ photo, url }, i) => {
            const kind = mediaKindOf(photo.blob.type) as 'AUDIO' | 'VIDEO';
            const name = `${kind === 'AUDIO' ? 'Áudio' : 'Vídeo'} ${i + 1}`;
            return (
              <div role="listitem" key={photo.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {player(kind, url, name)}
                <span className="small-text muted">
                  {name} · {formatBytes(photo.blob.size)}
                </span>
                <button type="button" className="btn text small" onClick={() => draft.removeExisting(photo.id!)}>
                  Remover {name.toLowerCase()}
                </button>
              </div>
            );
          })}
          {addedMedia.map((a, i) => {
            const kind = mediaKindOf(a.blob.type) as 'AUDIO' | 'VIDEO';
            const name = `${kind === 'AUDIO' ? 'Áudio' : 'Vídeo'} novo ${i + 1}`;
            return (
              <div role="listitem" key={a.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {player(kind, a.url, name)}
                <span className="small-text muted">
                  {name} · {formatBytes(a.blob.size)}
                </span>
                <button type="button" className="btn text small" onClick={() => draft.removeAdded(a.key)}>
                  Remover {name.toLowerCase()}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="btn-row">
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-label="Escolher fotos neste aparelho"
          onChange={(e) => {
            if (e.target.files) void draft.add(e.target.files);
            e.target.value = '';
          }}
        />
        <button type="button" className="btn tonal small" onClick={() => input.current?.click()} disabled={draft.busy}>
          <Icon name="camera" size={20} />
          {draft.busy ? 'Preparando…' : 'Adicionar foto'}
        </button>
        {media && (
          <>
            <input
              ref={mediaInput}
              type="file"
              accept="audio/*,video/*"
              className="sr-only"
              tabIndex={-1}
              aria-label="Escolher áudio ou vídeo neste aparelho"
              onChange={(e) => {
                for (const file of Array.from(e.target.files ?? [])) draft.addMedia(file);
                e.target.value = '';
              }}
            />
            <button type="button" className="btn tonal small" onClick={() => setRecording('AUDIO')}>
              Gravar áudio
            </button>
            <button type="button" className="btn tonal small" onClick={() => setRecording('VIDEO')}>
              Gravar vídeo
            </button>
            <button type="button" className="btn text small" onClick={() => mediaInput.current?.click()}>
              Escolher áudio ou vídeo
            </button>
          </>
        )}
      </div>
      <span className="hint">{media ? `${hint} ${limitsText}` : hint}</span>
      {media && space && (
        <p className="small-text" role="status" style={{ fontWeight: 600 }}>
          {space}
        </p>
      )}
      {recording && (
        <MediaRecorderDialog
          kind={recording}
          onClose={() => setRecording(null)}
          onUse={(blob) => {
            draft.addMedia(blob);
            setRecording(null);
          }}
        />
      )}
    </fieldset>
  );
}
