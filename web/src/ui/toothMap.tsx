// Mapa da boca com os 20 dentes de leite. É só um desenho para ver o conjunto e tocar num dente; quem usa teclado ou leitor de
// tela faz tudo pela lista logo abaixo (cada dente tem o seu botão lá), por isso o desenho é uma imagem com texto equivalente.

import { TOOTH_CODES, countText, isUpper, toothKind, toothName, type ToothCode } from '../domain/teeth';

interface Place {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

const SIZE = { CENTRAL_INCISOR: [11, 15], LATERAL_INCISOR: [9, 13], CANINE: [10, 15], FIRST_MOLAR: [15, 12], SECOND_MOLAR: [17, 12] } as const;

/** Posição de cada dente: dois arcos de 10 dentes, o de cima aberto para baixo e o de baixo aberto para cima. */
function placeOf(code: ToothCode): Place {
  const index = TOOTH_CODES.indexOf(code) % 10; // 0 a 9, da direita da criança para a esquerda
  const t = (index / 9) * Math.PI;
  const upper = isUpper(code);
  const [rx, ry] = SIZE[toothKind(code)];
  const x = 150 - 118 * Math.cos(t);
  const y = upper ? 104 - 80 * Math.sin(t) : 116 + 80 * Math.sin(t);
  return { x, y, rx, ry };
}

export function ToothMap({ erupted, onPick }: { erupted: ReadonlySet<number>; onPick: (code: ToothCode) => void }) {
  const done = TOOTH_CODES.filter((c) => erupted.has(c)).length;
  return (
    <svg viewBox="0 0 300 220" role="img" aria-label={`Desenho da boca da criança. ${countText(done)} Use a lista abaixo para marcar cada dente.`} style={{ width: '100%', maxWidth: 360, display: 'block', margin: '0 auto' }}>
      {TOOTH_CODES.map((code) => {
        const { x, y, rx, ry } = placeOf(code);
        const on = erupted.has(code);
        return (
          <ellipse
            key={code}
            cx={x}
            cy={y}
            rx={rx}
            ry={ry}
            fill={on ? 'var(--primary)' : 'var(--surface-field)'}
            stroke={on ? 'var(--primary)' : 'var(--outline-strong)'}
            strokeWidth={2}
            style={{ cursor: 'pointer' }}
            onClick={() => onPick(code)}
            data-tooth={code}
          >
            <title>{`${toothName(code)}: ${on ? 'já apareceu' : 'ainda não apareceu'}`}</title>
          </ellipse>
        );
      })}
      <text x="150" y="110" textAnchor="middle" fill="var(--text-muted)" fontSize="12">
        de cima
      </text>
      <text x="150" y="128" textAnchor="middle" fill="var(--text-muted)" fontSize="12">
        de baixo
      </text>
    </svg>
  );
}
