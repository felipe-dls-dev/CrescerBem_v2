// Áudio e vídeo nos momentos: limites, tipo pelo MIME, arquivo escolhido e avisos de espaço. Dados fictícios.

import { describe, expect, it } from 'vitest';
import { MEDIA_LIMITS, backupSizeText, formatBytes, formatClock, isPlayable, limitsText, mediaFileError, mediaKindOf, recordingLimit, storageWarning } from './media';

const MB = 1024 * 1024;

describe('limites da D7', () => {
  it('áudio até 2 minutos, vídeo até 30 segundos e arquivo até 50 MB', () => {
    expect(MEDIA_LIMITS.audioSeconds).toBe(120);
    expect(MEDIA_LIMITS.videoSeconds).toBe(30);
    expect(MEDIA_LIMITS.fileBytes).toBe(50 * MB);
    expect(recordingLimit('AUDIO')).toBe(120);
    expect(recordingLimit('VIDEO')).toBe(30);
    expect(limitsText).toBe('Áudio até 2 minutos, vídeo até 30 segundos e arquivo escolhido até 50 MB.');
  });
});

describe('tipo pelo MIME', () => {
  it('separa foto, áudio e vídeo, com ou sem codec', () => {
    expect(mediaKindOf('image/jpeg')).toBe('IMAGE');
    expect(mediaKindOf('audio/webm;codecs=opus')).toBe('AUDIO');
    expect(mediaKindOf('Audio/MP4')).toBe('AUDIO');
    expect(mediaKindOf('video/mp4')).toBe('VIDEO');
    expect(mediaKindOf('application/pdf')).toBeNull();
    expect(mediaKindOf('')).toBeNull();
    expect(mediaKindOf(null)).toBeNull();
    expect(mediaKindOf(undefined)).toBeNull();
  });

  it('só áudio e vídeo tocam', () => {
    expect(isPlayable('audio/webm')).toBe(true);
    expect(isPlayable('video/webm')).toBe(true);
    expect(isPlayable('image/png')).toBe(false);
    expect(isPlayable('')).toBe(false);
  });
});

describe('arquivo escolhido', () => {
  it('aceita áudio e vídeo de até 50 MB', () => {
    expect(mediaFileError({ type: 'audio/mpeg', size: 3 * MB })).toBeNull();
    expect(mediaFileError({ type: 'video/mp4', size: 50 * MB })).toBeNull();
  });

  it('recusa outro tipo, vazio e grande demais, dizendo o motivo', () => {
    expect(mediaFileError({ type: 'application/pdf', size: 1000 })).toMatch(/áudio ou de vídeo/);
    expect(mediaFileError({ type: 'image/png', size: 1000 })).toMatch(/áudio ou de vídeo/);
    expect(mediaFileError({ type: 'video/mp4', size: 0 })).toMatch(/vazio/);
    expect(mediaFileError({ type: 'video/mp4', size: 50 * MB + 1 })).toMatch(/grande demais: o limite é 50,0 MB/);
  });
});

describe('formatos', () => {
  it('tamanho em KB e MB', () => {
    expect(formatBytes(0)).toBe('0 KB');
    expect(formatBytes(Number.NaN)).toBe('0 KB');
    expect(formatBytes(100)).toBe('1 KB');
    expect(formatBytes(850 * 1024)).toBe('850 KB');
    expect(formatBytes(12.34 * MB)).toBe('12,3 MB');
    expect(formatBytes(250 * MB)).toBe('250 MB');
  });

  it('relógio da gravação', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(7.9)).toBe('0:07');
    expect(formatClock(75)).toBe('1:15');
    expect(formatClock(120)).toBe('2:00');
    expect(formatClock(-3)).toBe('0:00');
  });
});

describe('avisos de espaço', () => {
  it('avisa com menos de 200 MB livres ou a partir de 80% de uso', () => {
    expect(storageWarning(100 * MB, 1000 * MB)).toBeNull();
    expect(storageWarning(850 * MB, 1000 * MB)).toMatch(/acabando/);
    expect(storageWarning(900 * MB, 1000 * MB)).toMatch(/restam cerca de 100 MB/);
    expect(storageWarning(2000 * MB, 2100 * MB)).toMatch(/acabando/); // sobram 100 MB
    expect(storageWarning(5000 * MB, 100_000 * MB)).toBeNull();
  });

  it('não avisa quando o navegador não informa', () => {
    expect(storageWarning(undefined, undefined)).toBeNull();
    expect(storageWarning(null, 1000)).toBeNull();
    expect(storageWarning(1000, 0)).toBeNull();
  });

  it('o texto da cópia só sugere tirar vídeos quando está grande e há vídeo', () => {
    expect(backupSizeText(2 * MB, true)).toBe('O arquivo da cópia tem 2,0 MB.');
    expect(backupSizeText(80 * MB, false)).toBe('O arquivo da cópia tem 80,0 MB.');
    expect(backupSizeText(80 * MB, true)).toMatch(/Não incluir os vídeos/);
  });
});
