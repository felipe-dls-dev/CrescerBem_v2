// Brincadeiras por idade (Hoje → Ideia do dia, Marcos do desenvolvimento): sugestões de como estimular o bebê, por faixa de idade,
// da Caderneta de Saúde da Criança. São sugestões, não metas: o app não avalia o desenvolvimento.

import { today } from '../../domain/dates';
import { STIMULATION_BANDS, STIMULATION_CONCERN, STIMULATION_DISCLAIMER, STIMULATION_SOURCE } from '../../content/stimulation';
import { bandFor, dailyIdea } from '../../domain/stimulation';
import { Card, Section } from '../components';
import { useBabyContext } from '../context';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

export function PlayScreen() {
  const { baby } = useBabyContext();
  if (!baby) return <NoBaby>Cadastre o bebê para ver as brincadeiras da idade dele.</NoBaby>;
  if (baby.isMother) return <NoBaby>As brincadeiras ficam no perfil do bebê. Troque para o perfil do bebê no topo da tela.</NoBaby>;

  const day = today();
  const current = bandFor(baby.birthDate, day);
  const idea = dailyIdea(baby.birthDate, day);

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Brincadeiras por idade</h1>
      </header>
      <p className="muted">Ideias de como brincar e estimular {baby.name}, por faixa de idade. {STIMULATION_DISCLAIMER}</p>

      {!current && (
        <Card>
          <p>A caderneta traz sugestões até os 3 anos. As faixas abaixo continuam disponíveis para consulta.</p>
        </Card>
      )}
      {current && idea && (
        <Card tone="primary">
          <p className="overline">Ideia de hoje</p>
          <p style={{ overflowWrap: 'anywhere' }}>{idea.item.text}</p>
        </Card>
      )}

      {STIMULATION_BANDS.map((band) => (
        <Section key={band.id} title={band.title} subtitle={band.id === current?.id ? 'Faixa atual' : undefined} icon={<Icon name="sparkle" />} defaultOpen={band.id === current?.id}>
          <ul>
            {band.items.map((item) => (
              <li key={item.text} style={{ overflowWrap: 'anywhere' }}>
                {item.text}
              </li>
            ))}
          </ul>
        </Section>
      ))}

      <Section title="Se tiver dúvida no desenvolvimento" icon={<Icon name="info" />}>
        <ul>
          {STIMULATION_CONCERN.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p>
          <a href="#/bebe/marcos">Ver os marcos do desenvolvimento</a>
        </p>
      </Section>
      <p className="small-text muted">Fonte: {STIMULATION_SOURCE}.</p>
    </>
  );
}
