// Alimentos novos (Rotina → Alimentos já experimentados → Alimentos novos): o que já foi oferecido e o que ainda não, por
// grupo do Guia Alimentar para Crianças Brasileiras Menores de 2 Anos. Só mostra o que a família anotou na alimentação;
// não diz quando oferecer cada alimento nem espera dias entre um e outro (o guia não traz isso).

import { useMemo } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { FOODS_ALLERGY_TEXT, FOODS_AVOID, FOODS_INTRO, FOODS_SOURCE } from '../../content/foods';
import { foodProgress } from '../../domain/foods';
import { Formats, plural } from '../../domain/formats';
import { Card, Loading, Section } from '../components';
import { useBabyContext } from '../context';
import { Icon } from '../icons';
import { Link } from '../link';
import { formPath, goBack } from '../router';
import { NoBaby } from './shared';

const plain = { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 } as const;

export function FoodsScreen() {
  const { baby } = useBabyContext();
  const feedings = useLive(async () => (baby && !baby.isMother ? repos.records.listFeedings(baby.id!) : null), [baby?.id, baby?.isMother]);
  const progress = useMemo(() => (feedings.value ? foodProgress(feedings.value) : null), [feedings.value]);

  if (!baby) return <NoBaby>Cadastre o bebê para acompanhar a introdução alimentar.</NoBaby>;
  if (baby.isMother) return <NoBaby>Alimentos novos é para o bebê. Troque para o perfil do bebê no topo da tela.</NoBaby>;
  if (feedings.loading || !progress) return <Loading />;

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Alimentos novos</h1>
      </header>

      <Card tone="primary">
        <p>{FOODS_INTRO}</p>
        <p>
          <strong>
            {baby.name} já experimentou {progress.offered} de {plural(progress.total, 'alimento', 'alimentos')}
          </strong>{' '}
          da lista do guia.
        </p>
        <p className="small-text muted">A lista é para variar o que o bebê come, não uma tarefa: cada criança tem o seu ritmo. Fonte: {FOODS_SOURCE}.</p>
      </Card>

      <Card tone="warn">
        <h2>Alergia alimentar</h2>
        <p className="small-text muted">O que o guia diz sobre alergia, na parte sobre amamentação:</p>
        {FOODS_ALLERGY_TEXT.map((t) => (
          <p key={t}>{t}</p>
        ))}
        <p className="small-text muted">Se o bebê tiver uma reação depois de um alimento, anote na alimentação (campo de reação) e converse com o pediatra.</p>
        <div className="btn-row">
          <Link className="btn tonal small" to="alergias">
            Ver alergias anotadas
          </Link>
        </div>
      </Card>

      {progress.groups.map(({ group, foods, offered }) => (
        <Section key={group.key} title={group.title} subtitle={`${offered} de ${foods.length} oferecidos`}>
          <div className="pad">
            <ul style={{ margin: '0 0 12px', paddingLeft: 20, display: 'grid', gap: 6 }}>
              {group.care.map((c) => (
                <li key={c} className="small-text" style={{ overflowWrap: 'anywhere' }}>
                  {c}
                </li>
              ))}
            </ul>
            <ul style={plain}>
              {foods.map(({ def, first, times }) => (
                <li key={def.name} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '2px 12px' }}>
                  <span style={{ overflowWrap: 'anywhere' }}>
                    <strong>{def.name}</strong>
                    {def.allergyNote && <span className="small-text"> · atenção aos sinais de alergia (veja o aviso acima)</span>}
                    <span className="small-text muted" style={{ display: 'block' }}>
                      {first ? `Oferecido pela primeira vez em ${Formats.date(first)} (${plural(times, 'vez', 'vezes')})` : 'Ainda não oferecido'}
                    </span>
                  </span>
                  {!first && (
                    <Link className="btn text small" to={formPath({ type: 'FEEDING', preset: group.feedingType, food: def.name.replace(/\s*\(.*\)/, ''), firstTime: true })}>
                      Anotar<span className="sr-only"> {def.name}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </Section>
      ))}

      {progress.others.length > 0 && (
        <Section title="Outros alimentos que você anotou" subtitle={`${progress.others.length} fora da lista do guia`}>
          <div className="pad">
            <ul style={plain}>
              {progress.others.map((o) => (
                <li key={o.food.toLowerCase()} style={{ overflowWrap: 'anywhere' }}>
                  <strong>{o.food}</strong>
                  <span className="small-text muted" style={{ display: 'block' }}>
                    Primeira vez em {Formats.date(o.first)} ({plural(o.times, 'vez', 'vezes')})
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      )}

      <Section title="O que o guia manda não oferecer" subtitle="Para criança menor de 2 anos">
        <div className="pad">
          <ul style={plain}>
            {FOODS_AVOID.map((a) => (
              <li key={a.title} style={{ overflowWrap: 'anywhere' }}>
                <strong>{a.title}</strong>
                <span className="small-text" style={{ display: 'block' }}>
                  {a.text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <p className="small-text muted">O Crescer Bem não substitui o pediatra: converse com ele antes de mudar a alimentação do bebê.</p>
    </>
  );
}
