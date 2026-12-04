// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { JourneyEvent, JourneyPhase } from './journey';
import {
  LONG_LINK_CHARS,
  SNAPSHOT_LIMITS,
  buildSnapshot,
  decodeSnapshot,
  encodeSnapshot,
  shareUrl,
  snapshotTitle,
  snapshotToPhases,
  validateSnapshot,
  type Snapshot,
} from './share';

const ev = (patch: Partial<JourneyEvent> & Pick<JourneyEvent, 'key' | 'title'>): JourneyEvent => ({ kind: 'RECORD', date: '2026-09-10', when: 'PAST', ...patch });

const phases: JourneyPhase[] = [
  {
    id: 'm0',
    title: 'Nascimento e 1º mês',
    subtitle: '04/07/2026 a 03/08/2026',
    current: false,
    events: [
      ev({ key: 'BIRTH', kind: 'MILESTONE', title: 'Luna nasceu', time: '05:40', detail: 'Com 39 semanas de gestação.' }),
      ev({ key: 'GROWTH:1', title: 'Peso: 3,200 kg', age: 'dia do nascimento', record: { type: 'GROWTH', id: 1 }, detail: 'Hospital X · balança' }),
      ev({ key: 'MOMENT:1', title: 'Primeiro sorriso', age: '4 dias', detail: 'Descrição longa e privada do momento', record: { type: 'MOMENT', id: 1 } }),
      ev({ key: 'APPOINTMENT:1', title: 'Consulta: Pediatra', detail: 'Dra. Lia · UBS Centro', record: { type: 'APPOINTMENT', id: 1 } }),
    ],
  },
  {
    id: 'm3',
    title: '4º mês',
    current: true,
    events: [ev({ key: 'DEV:2-segura', title: 'Marco: Segura objetos', href: '#/bebe/marcos', when: 'TODAY' }), ev({ key: 'VACCINE:9', title: 'Vacina prevista: Rotavírus', when: 'FUTURE' })],
  },
];

const options = { owner: { name: 'Luna' }, generatedOn: '2026-12-02', phases, includeMeasures: false };

describe('retrato da jornada', () => {
  it('leva títulos e datas, só os detalhes dos marcos do app, e deixa as medidas de fora por padrão', () => {
    const s = buildSnapshot(options);
    const flat = s.phases.flatMap((p) => p.e);
    expect(flat.map((e) => e.t)).toEqual(['Luna nasceu', 'Primeiro sorriso', 'Consulta: Pediatra', 'Marco: Segura objetos', 'Vacina prevista: Rotavírus']);
    expect(flat[0]).toMatchObject({ h: '05:40', x: 'Com 39 semanas de gestação.', m: 1, w: 'P' });
    // Registros nunca levam detalhe (descrição, local, profissional).
    expect(JSON.stringify(s)).not.toMatch(/Descrição longa|Hospital X|Dra\. Lia|UBS/);
    expect(flat[1].x).toBeUndefined();
    expect(s.phases[1]).toMatchObject({ c: 1 });
    expect(flat.map((e) => e.w)).toEqual(['P', 'P', 'P', 'T', 'F']);
    expect(s).toMatchObject({ v: 1, kind: 'BABY', name: 'Luna', at: '2026-12-02' });
  });

  it('exames do pré-natal nunca entram no link, nem com as medidas ligadas', () => {
    const withExam: JourneyPhase[] = [{ ...phases[0], events: [...phases[0].events, ev({ key: 'EXAM:7', title: 'Exame: Hemograma', record: { type: 'EXAM', id: 7 } })] }, phases[1]];
    for (const includeMeasures of [false, true]) {
      const s = buildSnapshot({ ...options, phases: withExam, includeMeasures });
      expect(JSON.stringify(s)).not.toContain('Hemograma');
    }
  });

  it('as medidas entram só se a mãe pedir', () => {
    const s = buildSnapshot({ ...options, includeMeasures: true });
    expect(s.phases[0].e.map((e) => e.t)).toContain('Peso: 3,200 kg');
    expect(JSON.stringify(s)).not.toContain('balança');
  });

  it('o perfil da mãe sem nome vira um título sem "Você"', () => {
    const s = buildSnapshot({ ...options, owner: { name: 'Você', isMother: true } });
    expect(s).toMatchObject({ kind: 'MOTHER', name: '' });
    expect(snapshotTitle(s)).toBe('Jornada da gestação');
    expect(snapshotTitle(buildSnapshot({ ...options, owner: { name: 'Ana', isMother: true } }))).toBe('Jornada de Ana');
    expect(snapshotTitle(buildSnapshot(options))).toBe('Jornada de Luna');
  });

  it('textos muito longos são cortados', () => {
    const long = [{ ...phases[0], events: [ev({ key: 'x', title: 'a'.repeat(900) })] }];
    const s = buildSnapshot({ ...options, phases: long, owner: { name: 'n'.repeat(300) } });
    expect(s.phases[0].e[0].t.length).toBe(SNAPSHOT_LIMITS.title);
    expect(s.name.length).toBe(SNAPSHOT_LIMITS.name);
  });
});

describe('texto do link', () => {
  it('ida e volta preserva tudo, com acentos e emoji, e vira uma jornada de novo', async () => {
    const s = buildSnapshot({ ...options, phases: [{ ...phases[1], events: [ev({ key: 'a', title: 'Primeira vez: açaí 🍓' })] }, phases[0]] });
    const payload = await encodeSnapshot(s);
    expect(payload[0]).toBe('z');
    expect(payload).toMatch(/^[zj][A-Za-z0-9_-]+$/); // seguro para endereço, sem + / =
    const back = await decodeSnapshot(payload);
    expect(back).toEqual(s);
    const out = snapshotToPhases(back!);
    expect(out[0]).toMatchObject({ title: '4º mês', current: true });
    expect(out[0].events[0]).toMatchObject({ title: 'Primeira vez: açaí 🍓', kind: 'RECORD', when: 'PAST', detail: null });
    expect(out[0].events.every((e) => e.record === undefined && e.href === undefined)).toBe(true);
    expect(out[1].events[0]).toMatchObject({ kind: 'MILESTONE', time: '05:40' });
  });

  it('um ano inteiro de jornada cabe num link de tamanho razoável', async () => {
    const big: JourneyPhase[] = Array.from({ length: 13 }, (_, i) => ({
      id: `m${i}`,
      title: i === 0 ? 'Nascimento e 1º mês' : `${i + 1}º mês`,
      subtitle: '04/07/2026 a 03/08/2026',
      current: i === 12,
      events: Array.from({ length: 10 }, (_, j) => ev({ key: `${i}-${j}`, title: ['Vacina aplicada: Pentavalente · 1ª dose', 'Consulta: Pediatra', 'Primeiro sorriso', 'Marco: Senta-se sem apoio'][j % 4], age: `${i} meses e ${j} dias`, date: `2026-0${(i % 9) + 1}-1${j % 9}` })),
    }));
    const payload = await encodeSnapshot(buildSnapshot({ ...options, phases: big }));
    expect(payload.length).toBeLessThan(LONG_LINK_CHARS);
    expect(shareUrl('https://exemplo.github.io/CrescerBem_v2/#/relatorio?aba=jornada', payload).length).toBeLessThan(SNAPSHOT_LIMITS.shareUrl);
  });

  it('o endereço troca o que havia depois do #', () => {
    expect(shareUrl('https://x.github.io/app/#/hoje', 'zABC')).toBe('https://x.github.io/app/#/ver?d=zABC');
    expect(shareUrl('https://x.github.io/app/', 'jABC')).toBe('https://x.github.io/app/#/ver?d=jABC');
  });
});

describe('link que não é confiável', () => {
  const good = async () => encodeSnapshot(buildSnapshot(options));

  it('vazio, com caracteres estranhos ou de outro formato não abre', async () => {
    for (const bad of ['', 'z', 'zzzz!!!', 'x123', '<script>alert(1)</script>', 'j', 'z_-', ' z' + 'A'.repeat(20)]) expect(await decodeSnapshot(bad), bad).toBeNull();
  });

  it('cortado ou adulterado não abre (nunca lança erro)', async () => {
    const payload = await good();
    expect(await decodeSnapshot(payload.slice(0, Math.floor(payload.length / 2)))).toBeNull();
    const mid = Math.floor(payload.length / 2);
    const tampered = payload.slice(0, mid) + (payload[mid] === 'A' ? 'B' : 'A') + payload.slice(mid + 1);
    // Pode até descompactar, mas nunca devolve algo diferente do original e válido.
    const out = await decodeSnapshot(tampered);
    expect(out === null || JSON.stringify(out) !== JSON.stringify(buildSnapshot(options))).toBe(true);
  });

  it('conteúdo que expande demais (bomba de compressão) é recusado', async () => {
    const bomb = new Uint8Array(2_000_000).fill(97);
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    void writer.write(bomb).then(() => writer.close());
    const packed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    let bin = '';
    for (const b of packed) bin += String.fromCharCode(b);
    const payload = `z${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    expect(payload.length).toBeLessThan(SNAPSHOT_LIMITS.payload);
    expect(await decodeSnapshot(payload)).toBeNull();
    expect(await decodeSnapshot('z' + 'A'.repeat(SNAPSHOT_LIMITS.payload))).toBeNull();
  });

  it('a validação confere versão, datas reais, tamanhos e tipos, e descarta campos desconhecidos', () => {
    const valid: Snapshot = buildSnapshot(options);
    expect(validateSnapshot(valid)).toEqual(valid);
    const clone = () => JSON.parse(JSON.stringify(valid));
    const bad = (mutate: (s: any) => void) => {
      const s = clone();
      mutate(s);
      return validateSnapshot(s);
    };
    expect(bad((s) => (s.v = 2))).toBeNull();
    expect(bad((s) => (s.kind = 'OUTRO'))).toBeNull();
    expect(bad((s) => (s.at = '2026-02-30'))).toBeNull();
    expect(bad((s) => (s.phases[0].e[0].d = '10/09/2026'))).toBeNull();
    expect(bad((s) => (s.phases[0].e[0].h = '25:99x'))).toBeNull();
    expect(bad((s) => (s.phases[0].e[0].w = 'X'))).toBeNull();
    expect(bad((s) => (s.phases[0].e[0].t = 'a'.repeat(SNAPSHOT_LIMITS.title + 1)))).toBeNull();
    expect(bad((s) => (s.phases = []))).toBeNull();
    expect(bad((s) => (s.phases = Array.from({ length: SNAPSHOT_LIMITS.phases + 1 }, () => s.phases[0])))).toBeNull();
    expect(bad((s) => (s.phases[0].e = Array.from({ length: SNAPSHOT_LIMITS.events + 1 }, () => s.phases[0].e[0])))).toBeNull();
    expect(validateSnapshot(null)).toBeNull();
    expect(validateSnapshot('texto')).toBeNull();
    const extra = bad((s) => ((s.phases[0].e[0] as any).onclick = 'alert(1)'));
    expect(extra && JSON.stringify(extra)).not.toContain('onclick');
  });

  it('HTML no texto continua sendo só texto', () => {
    const s = clone();
    function clone() {
      const base = buildSnapshot(options);
      base.phases[0].e[0].t = '<img src=x onerror=alert(1)>';
      return base;
    }
    expect(validateSnapshot(s)?.phases[0].e[0].t).toBe('<img src=x onerror=alert(1)>');
  });
});
