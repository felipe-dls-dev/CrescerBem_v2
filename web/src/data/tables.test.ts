// @vitest-environment node
// Guarda das tabelas: toda tabela nova do banco precisa ser tratada em todos os lugares que dependem da lista
// de tabelas (cópia de segurança, apagar o perfil, apagar tudo). Se este teste falhar, falta registrar a tabela nova.

import { describe, expect, it } from 'vitest';
import { CrescerBemDB } from './db';
import { BACKUP_VERSION, validateBackupData } from '../backup/backup';

/** Tabelas que não entram na cópia de segurança, cada uma com o motivo. */
const NOT_IN_BACKUP: Record<string, string> = {
  trash: 'o que foi excluído não deve voltar por um arquivo',
  timers: 'só guardam o que está contando agora; ao terminar viram registros',
};

/** Tabelas que não pertencem a um bebê nem à mãe como "dono" (não têm `babyId`). */
const OWNERLESS: string[] = ['babies', 'mother', 'pregnancies', 'checklist', 'trackers', 'trash', 'contacts'];

describe('tabelas do banco', () => {
  const db = new CrescerBemDB(`teste-${Math.random()}`);
  const names = db.tables.map((t) => t.name).sort();

  it('toda tabela entra em "apagar todos os dados" (allTables)', () => {
    expect(db.allTables.map((t) => t.name).sort()).toEqual(names);
  });

  it('toda tabela com dono (babyId) é apagada junto com o bebê e com o perfil da mãe (recordTables)', () => {
    const withOwner = names.filter((n) => !OWNERLESS.includes(n));
    expect(db.recordTables.map((t) => t.name).sort()).toEqual(withOwner.sort());
    for (const t of db.recordTables) expect(t.schema.idxByName.babyId, `índice babyId em ${t.name}`).toBeDefined();
  });

  it('toda tabela está na cópia de segurança, ou numa lista com o motivo de não estar', () => {
    const empty = Object.fromEntries(names.filter((n) => !(n in NOT_IN_BACKUP)).map((n) => [n, []]));
    // Se uma tabela nova faltar na cópia, validateBackupData (que só conhece as tabelas da cópia) recusa o "vazio" ou o ignora;
    // por isso comparamos as chaves que ela devolve com as tabelas esperadas.
    expect(Object.keys(validateBackupData(empty)).sort()).toEqual(Object.keys(empty).sort());
  });

  it('o número da versão da cópia não é menor que o das cópias já distribuídas', () => {
    expect(BACKUP_VERSION).toBeGreaterThanOrEqual(4);
  });
});
