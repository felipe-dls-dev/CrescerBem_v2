import { describe, expect, it } from 'vitest';
import { cleanNameText, matchVotes, normalizeName, sameName, scoreText, sortedNames } from './names';
import { NP, buildNamesPack, buildNamesVote, validVotes, validateNamesPack, validateNamesVote } from './namesPack';
import { decodePack, encodePack } from './pack';
import type { BabyName } from './types';

const NOW = '2026-11-19T10:00';
const name = (id: number, text: string, extra: Partial<BabyName> = {}): BabyName => ({ id, babyId: -1, name: text, favorite: false, ...extra });

describe('nomes', () => {
  it('compara sem acento, sem maiúsculas e com um espaço só', () => {
    expect(normalizeName('  Maria   CLÁUDIA ')).toBe('maria claudia');
    expect(sameName('Cecília', 'cecilia')).toBe(true);
    expect(sameName('Ana', 'Anna')).toBe(false);
    expect(cleanNameText('  Ana   Júlia ')).toBe('Ana Júlia');
    expect(cleanNameText('   ')).toBeNull();
    expect(cleanNameText('x'.repeat(100))!.length).toBe(40);
  });

  it('ordena: favoritos, depois a nota do parceiro, depois o alfabeto', () => {
    const list = [name(1, 'Zélia'), name(2, 'Bia', { partnerScore: 3 }), name(3, 'Ana', { partnerScore: 5 }), name(4, 'Carol', { favorite: true }), name(5, 'Alice')];
    expect(sortedNames(list).map((n) => n.name)).toEqual(['Carol', 'Ana', 'Bia', 'Alice', 'Zélia']);
  });

  it('liga as notas ao nome pelo texto; o último voto de um nome vale; nome fora da lista fica à parte', () => {
    const { matched, unknown } = matchVotes([name(1, 'Helena'), name(2, 'Cecília')], [{ n: 'helena', s: 2 }, { n: 'HELENA', s: 5 }, { n: 'cecilia', s: 4, x: 'lindo' }, { n: 'Fantasma', s: 1 }]);
    expect(matched.map((m) => [m.name.name, m.vote.s])).toEqual([['Helena', 5], ['Cecília', 4]]);
    expect(unknown).toEqual([{ n: 'Fantasma', s: 1 }]);
    expect(scoreText(4)).toBe('4 de 5');
    expect(scoreText(null)).toBeNull();
  });
});

describe('votação por link', () => {
  const names = [name(1, 'Helena', { meaning: 'luz', origin: 'grega', note: 'minha avó', favorite: true, partnerScore: 5, partnerNote: 'amei' }), name(2, 'Cecília')];

  it('o pacote leva nome, significado e origem, e NÃO leva a observação dela, o favorito nem a nota do parceiro', () => {
    const pack = buildNamesPack(names, false, 'Mãe da Bia', 'abc12345', NOW);
    expect(pack).toEqual({ id: 'abc12345', mother: 'Mãe da Bia', at: NOW, names: [{ n: 'Helena', m: 'luz', o: 'grega' }, { n: 'Cecília' }] });
    const text = JSON.stringify(pack);
    for (const secret of ['minha avó', 'amei', 'favorite', 'partner']) expect(text).not.toContain(secret);
  });

  it('só os favoritos, no máximo 30 nomes', () => {
    expect(buildNamesPack(names, true, '', 'abc12345', NOW).names.map((n) => n.n)).toEqual(['Helena']);
    const many = Array.from({ length: 40 }, (_, i) => name(i + 1, `Nome ${String(i).padStart(2, '0')}`));
    expect(buildNamesPack(many, false, '', 'abc12345', NOW).names).toHaveLength(NP.send);
  });

  it('ida e volta pelo envelope mantêm o conteúdo', async () => {
    const pack = buildNamesPack(names, false, '', 'abc12345', NOW);
    expect(await decodePack(await encodePack('names', pack))).toEqual({ kind: 'names', data: pack });
    const vote = buildNamesVote(pack, [{ n: 'Helena', s: 4, x: 'bonito' }], '  Pai ', NOW);
    expect(vote).toEqual({ id: 'abc12345', who: 'Pai', at: NOW, votes: [{ n: 'Helena', s: 4, x: 'bonito' }] });
    expect(await decodePack(await encodePack('names-vote', vote))).toEqual({ kind: 'names-vote', data: vote });
  });

  it.each([
    ['lista vazia', { id: 'abc12345', at: NOW, names: [] }],
    ['mais de 30 nomes', { id: 'abc12345', at: NOW, names: Array.from({ length: 31 }, (_, i) => ({ n: `N${i}` })) }],
    ['nome que não é texto', { id: 'abc12345', at: NOW, names: [{ n: 5 }] }],
    ['significado grande demais', { id: 'abc12345', at: NOW, names: [{ n: 'Ana', m: 'x'.repeat(201) }] }],
    ['id inválido', { id: 'A', at: NOW, names: [{ n: 'Ana' }] }],
  ])('recusa lista com %s', (_, raw) => {
    expect(validateNamesPack(raw)).toBeNull();
  });

  it.each([
    ['nota 0', { id: 'abc12345', at: NOW, votes: [{ n: 'Ana', s: 0 }] }],
    ['nota 6', { id: 'abc12345', at: NOW, votes: [{ n: 'Ana', s: 6 }] }],
    ['nota quebrada', { id: 'abc12345', at: NOW, votes: [{ n: 'Ana', s: 3.5 }] }],
    ['nota em texto', { id: 'abc12345', at: NOW, votes: [{ n: 'Ana', s: '5' }] }],
    ['sem votos', { id: 'abc12345', at: NOW, votes: [] }],
    ['frase grande demais', { id: 'abc12345', at: NOW, votes: [{ n: 'Ana', s: 3, x: 'x'.repeat(201) }] }],
    ['nome vazio', { id: 'abc12345', at: NOW, votes: [{ n: '', s: 3 }] }],
  ])('recusa notas com %s', (_, raw) => {
    expect(validateNamesVote(raw)).toBeNull();
  });

  it('notas guardadas no aparelho são conferidas de novo ao ler', () => {
    expect(validVotes([{ n: 'Ana', s: 4 }, { n: 'Bia', s: 9 }, 'lixo', null, { n: 'Cris', s: 2, x: 'ok' }])).toEqual([{ n: 'Ana', s: 4 }, { n: 'Cris', s: 2, x: 'ok' }]);
    expect(validVotes('não é lista')).toEqual([]);
  });
});
