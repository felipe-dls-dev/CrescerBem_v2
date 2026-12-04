import { describe, expect, it } from 'vitest';
import { BIRTH_PLAN_GROUPS, BIRTH_PLAN_KEYS, BIRTH_PLAN_NOTE, BIRTH_PLAN_SOURCE } from '../content/birthPlan';
import { BIRTH_PLAN_LIMITS, birthPlanFileName, buildBirthPlanDocument, cleanOther, cleanPerson, cleanWishes, emptyBirthPlan, isBirthPlanEmpty } from './birthPlan';
import type { BirthPlan } from './types';

const ctx = { motherName: 'Ana', dueDate: '2027-03-01', now: '2026-11-19T10:00' };

describe('modelo do plano de parto (caderneta)', () => {
  it('tem os cinco grupos do modelo, sem chave repetida, e cita a fonte e o aviso de "carta de intenções"', () => {
    expect(BIRTH_PLAN_GROUPS.map((g) => g.title)).toEqual(['Durante o trabalho de parto', 'Durante o parto', 'Cuidados iniciais do bebê', 'Caso seja necessária uma cesariana', 'Placenta, contracepção e privacidade']);
    expect(new Set(BIRTH_PLAN_KEYS).size).toBe(BIRTH_PLAN_KEYS.length);
    expect(BIRTH_PLAN_KEYS).toHaveLength(28);
    expect(BIRTH_PLAN_SOURCE).toMatch(/Caderneta Brasileira da Gestante/);
    expect(BIRTH_PLAN_NOTE).toMatch(/carta de intenções/);
    expect(BIRTH_PLAN_NOTE).toMatch(/não é um contrato/i);
  });

  it('as frases são as da caderneta (amostra), em primeira pessoa', () => {
    const text = (key: string) => BIRTH_PLAN_GROUPS.flatMap((g) => g.options).find((x) => x.key === key)!.text;
    expect(text('labor-move')).toBe('Desejo ter liberdade para movimentação.');
    expect(text('birth-skin')).toMatch(/pele a pele comigo por pelo menos uma hora/);
    expect(text('labor-touch')).toBe('Solicito a realização apenas dos exames de toque vaginal estritamente necessários.');
    expect(text('cs-breastfeed')).toBe('Desejo amamentar na primeira hora de vida, se possível.');
  });
});

describe('plano de parto da mãe', () => {
  it('limpa os textos e só guarda opções que existem, sem repetir e na ordem do modelo', () => {
    expect(cleanPerson('  Maria   da Silva ')).toBe('Maria da Silva');
    expect(cleanPerson('   ')).toBeNull();
    expect(cleanPerson('x'.repeat(500))!.length).toBe(BIRTH_PLAN_LIMITS.person);
    expect(cleanOther('linha 1\n\n\n\nlinha 2')).toBe('linha 1\n\nlinha 2');
    expect(cleanWishes(['birth-skin', 'inventada', 'labor-move', 'labor-move', 5, null])).toEqual(['labor-move', 'birth-skin']);
    expect(cleanWishes('x')).toEqual([]);
  });

  it('plano vazio é reconhecido', () => {
    expect(isBirthPlanEmpty(emptyBirthPlan(-1))).toBe(true);
    expect(isBirthPlanEmpty({ ...emptyBirthPlan(-1), wishes: ['labor-move'] })).toBe(false);
    expect(isBirthPlanEmpty({ ...emptyBirthPlan(-1), other: 'x' })).toBe(false);
  });

  it('o documento leva só o que foi marcado ou escrito, nos grupos do modelo, com o aviso no rodapé', () => {
    const plan: BirthPlan = { babyId: -1, companion: 'Meu marido', support: 'Doula Bia', preferredName: 'Aninha', wishes: ['labor-move', 'birth-skin', 'cs-postop'], other: 'Gostaria de música baixa.' };
    const doc = buildBirthPlanDocument(plan, ctx);
    expect(doc.title).toBe('Plano de parto');
    expect(doc.headerLines).toEqual(['Gestante: Ana', 'Data provável do parto: 01/03/2027', 'Atualizado em: 19/11/2026']);
    expect(doc.sections.map((s) => s.title)).toEqual(['Quem me acompanha', 'Durante o trabalho de parto', 'Durante o parto', 'Caso seja necessária uma cesariana', 'Outras considerações']);
    const first = doc.sections[0].blocks.map((b) => (b.kind === 'paragraph' ? b.text : ''));
    expect(first).toContain('- Como prefere ser chamada: Aninha');
    expect(first.join('\n')).toContain('Acompanhante durante o trabalho de parto, parto e pós-parto: Meu marido');
    expect(first.join('\n')).toContain('Doula Bia');
    expect(JSON.stringify(doc.sections)).not.toContain('episiotomia'); // não marcou
    expect(doc.footer).toBe(BIRTH_PLAN_NOTE);
  });

  it('plano vazio vira um documento com a frase de que nada foi marcado, e o nome do arquivo não tem acento', () => {
    const doc = buildBirthPlanDocument(emptyBirthPlan(-1), { ...ctx, motherName: null, dueDate: null });
    expect(doc.headerLines).toEqual(['Gestante', 'Atualizado em: 19/11/2026']);
    expect(doc.sections).toHaveLength(1);
    expect(birthPlanFileName('Ana Júlia!', '2026-11-19')).toBe('plano-de-parto-ana-julia-2026-11-19.pdf');
    expect(birthPlanFileName(null, '2026-11-19')).toBe('plano-de-parto-gestante-2026-11-19.pdf');
  });
});
