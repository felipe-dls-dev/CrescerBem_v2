// Gravar áudio ou vídeo curto pelo navegador (MediaRecorder), para guardar num momento. Nada é enviado: a gravação fica no aparelho.
// Os limites vêm da D7 do plano: áudio até 2 minutos e vídeo até 30 segundos; ao chegar no limite a gravação para sozinha.

import { useCallback, useEffect, useRef, useState } from 'react';
import { MEDIA_LIMITS, formatBytes, formatClock, recordingLimit } from '../domain/media';
import { Dialog } from './components';

type Phase = 'STARTING' | 'READY' | 'RECORDING' | 'DONE' | 'ERROR';

const AUDIO_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
const VIDEO_TYPES = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];

/** O primeiro formato que este navegador sabe gravar (o Safari grava mp4; os outros, webm). */
function pickType(kind: 'AUDIO' | 'VIDEO'): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return (kind === 'AUDIO' ? AUDIO_TYPES : VIDEO_TYPES).find((t) => MediaRecorder.isTypeSupported(t));
}

const supported = (): boolean => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

function describeError(error: unknown, kind: 'AUDIO' | 'VIDEO'): string {
  const name = error instanceof DOMException ? error.name : '';
  const device = kind === 'AUDIO' ? 'o microfone' : 'a câmera e o microfone';
  if (name === 'NotAllowedError' || name === 'SecurityError') return `Não foi possível usar ${device}: permita o acesso no navegador e tente de novo.`;
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return `Este aparelho não tem ${device} disponível. Você pode escolher um arquivo.`;
  return 'Não foi possível gravar neste navegador. Você pode escolher um arquivo.';
}

export function MediaRecorderDialog({ kind, onUse, onClose }: { kind: 'AUDIO' | 'VIDEO'; onUse: (blob: Blob) => void; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>('STARTING');
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const live = useRef<HTMLVideoElement>(null);
  const timer = useRef<number | null>(null);
  const limit = recordingLimit(kind);

  const stopStream = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
  }, []);

  /** Pede o microfone (e a câmera) e mostra a prévia; ainda não grava. */
  const open = useCallback(async () => {
    setError(null);
    setPhase('STARTING');
    if (!supported()) {
      setError('Este navegador não grava áudio nem vídeo. Você pode escolher um arquivo.');
      setPhase('ERROR');
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia(kind === 'VIDEO' ? { audio: true, video: { facingMode: 'user' } } : { audio: true });
      if (live.current) live.current.srcObject = stream.current;
      setPhase('READY');
    } catch (e) {
      setError(describeError(e, kind));
      setPhase('ERROR');
    }
  }, [kind]);

  useEffect(() => {
    void open();
    return () => {
      recorder.current?.state === 'recording' && recorder.current.stop();
      stopStream();
    };
  }, [open, stopStream]);

  useEffect(() => () => (result ? URL.revokeObjectURL(result.url) : undefined), [result]);

  // A prévia ao vivo só existe depois que o elemento aparece na tela.
  useEffect(() => {
    if (live.current && stream.current) live.current.srcObject = stream.current;
  }, [phase]);

  const start = () => {
    if (!stream.current) return;
    const chunks: Blob[] = [];
    const type = pickType(kind);
    const rec = new MediaRecorder(stream.current, type ? { mimeType: type } : undefined);
    recorder.current = rec;
    rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: rec.mimeType || type || (kind === 'AUDIO' ? 'audio/webm' : 'video/webm') });
      stopStream();
      setResult({ blob, url: URL.createObjectURL(blob) });
      setPhase('DONE');
    };
    const began = Date.now();
    setElapsed(0);
    rec.start(500);
    setPhase('RECORDING');
    timer.current = window.setInterval(() => {
      const seconds = (Date.now() - began) / 1000;
      setElapsed(seconds);
      if (seconds >= limit && rec.state === 'recording') rec.stop(); // chegou ao limite: para sozinha
    }, 200);
  };

  const stop = () => recorder.current?.state === 'recording' && recorder.current.stop();

  const again = () => {
    setResult(null);
    void open();
  };

  const title = kind === 'AUDIO' ? 'Gravar áudio' : 'Gravar vídeo';
  const limitText = kind === 'AUDIO' ? `até ${MEDIA_LIMITS.audioSeconds / 60} minutos` : `até ${MEDIA_LIMITS.videoSeconds} segundos`;

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      actions={
        <>
          <button type="button" className="btn text" onClick={onClose}>
            Cancelar
          </button>
          {phase === 'READY' && (
            <button type="button" className="btn" onClick={start}>
              Começar a gravar
            </button>
          )}
          {phase === 'RECORDING' && (
            <button type="button" className="btn" onClick={stop}>
              Parar
            </button>
          )}
          {phase === 'DONE' && result && (
            <>
              <button type="button" className="btn tonal" onClick={again}>
                Gravar de novo
              </button>
              <button type="button" className="btn" onClick={() => onUse(result.blob)}>
                Usar esta gravação
              </button>
            </>
          )}
          {phase === 'ERROR' && (
            <button type="button" className="btn tonal" onClick={() => void open()}>
              Tentar de novo
            </button>
          )}
        </>
      }
    >
      <p className="small-text muted">
        A gravação fica só neste aparelho. Limite: {limitText}.
      </p>
      {phase === 'STARTING' && <p role="status">Pedindo permissão ao navegador…</p>}
      {kind === 'VIDEO' && (phase === 'READY' || phase === 'RECORDING') && <video ref={live} muted playsInline autoPlay aria-label="Prévia da câmera" style={{ width: '100%', borderRadius: 12, background: '#000' }} />}
      {phase === 'READY' && <p role="status">Pronto para gravar.</p>}
      {phase === 'RECORDING' && (
        <p role="status" style={{ fontWeight: 600 }}>
          Gravando… {formatClock(elapsed)} de {formatClock(limit)}
        </p>
      )}
      {phase === 'DONE' && result && (
        <>
          {kind === 'AUDIO' ? <audio controls src={result.url} aria-label="Ouvir a gravação" style={{ width: '100%' }} /> : <video controls playsInline src={result.url} aria-label="Ver a gravação" style={{ width: '100%', borderRadius: 12 }} />}
          <p className="small-text muted" role="status">
            Gravação pronta: {formatBytes(result.blob.size)}.
          </p>
        </>
      )}
      {phase === 'ERROR' && error && (
        <p role="alert" style={{ fontWeight: 600 }}>
          {error}
        </p>
      )}
    </Dialog>
  );
}
