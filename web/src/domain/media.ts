// Áudio e vídeo nos momentos: os limites (decisão D7 do plano), o tipo de cada arquivo, a conferência de um arquivo escolhido e os
// avisos de espaço. O arquivo em si fica na tabela de fotos, no próprio aparelho, e só entra na cópia de segurança.

export const MEDIA_LIMITS = {
  /** Gravação de áudio: até 2 minutos. */
  audioSeconds: 120,
  /** Gravação de vídeo: até 30 segundos. */
  videoSeconds: 30,
  /** Arquivo escolhido: até 50 MB. */
  fileBytes: 50 * 1024 * 1024,
} as const;

export type MediaKind = 'IMAGE' | 'AUDIO' | 'VIDEO';

/** O tipo pelo MIME ("image/jpeg", "audio/webm;codecs=opus", "video/mp4"); null se não for foto, áudio nem vídeo. */
export function mediaKindOf(mime: string | null | undefined): MediaKind | null {
  const type = (mime ?? '').trim().toLowerCase();
  if (type.startsWith('image/')) return 'IMAGE';
  if (type.startsWith('audio/')) return 'AUDIO';
  if (type.startsWith('video/')) return 'VIDEO';
  return null;
}

export const isPlayable = (mime: string | null | undefined): boolean => {
  const kind = mediaKindOf(mime);
  return kind === 'AUDIO' || kind === 'VIDEO';
};

export const kindLabel: Record<MediaKind, string> = { IMAGE: 'Foto', AUDIO: 'Áudio', VIDEO: 'Vídeo' };

/** "12,3 MB", "850 KB", "0 KB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1).replace('.', ',')} MB`;
}

/** Relógio da gravação: 7 → "0:07", 75 → "1:15". */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** O limite de tempo de uma gravação. */
export const recordingLimit = (kind: 'AUDIO' | 'VIDEO'): number => (kind === 'AUDIO' ? MEDIA_LIMITS.audioSeconds : MEDIA_LIMITS.videoSeconds);

export const limitsText = `Áudio até ${MEDIA_LIMITS.audioSeconds / 60} minutos, vídeo até ${MEDIA_LIMITS.videoSeconds} segundos e arquivo escolhido até ${MEDIA_LIMITS.fileBytes / (1024 * 1024)} MB.`;

/** Por que um arquivo escolhido não pode entrar, ou null se pode (áudio ou vídeo, não vazio, até 50 MB). */
export function mediaFileError(file: { type: string; size: number }): string | null {
  const kind = mediaKindOf(file.type);
  if (kind !== 'AUDIO' && kind !== 'VIDEO') return 'Escolha um arquivo de áudio ou de vídeo.';
  if (!(file.size > 0)) return 'O arquivo está vazio.';
  if (file.size > MEDIA_LIMITS.fileBytes) return `O arquivo é grande demais: o limite é ${formatBytes(MEDIA_LIMITS.fileBytes)}.`;
  return null;
}

/**
 * Aviso de pouco espaço no navegador: quando o que já está guardado passa de 80% do que o navegador permite, ou quando sobram
 * menos de 200 MB. null se está tudo bem ou se o navegador não informa.
 */
export function storageWarning(usage: number | null | undefined, quota: number | null | undefined): string | null {
  if (!usage || !quota || !(quota > 0)) return null;
  const left = quota - usage;
  if (usage / quota >= 0.8 || left < 200 * 1024 * 1024) {
    return `O espaço do navegador está acabando: restam cerca de ${formatBytes(Math.max(0, left))}. Faça uma cópia de segurança e considere guardar menos vídeos.`;
  }
  return null;
}

/** Texto do tamanho de uma cópia de segurança, com a dica de tirar os vídeos quando ela é grande (a partir de 50 MB). */
export function backupSizeText(bytes: number, hasVideo: boolean): string {
  const size = `O arquivo da cópia tem ${formatBytes(bytes)}.`;
  return bytes >= MEDIA_LIMITS.fileBytes && hasVideo ? `${size} Ele está grande por causa dos vídeos: marque "Não incluir os vídeos" para uma cópia menor.` : size;
}
