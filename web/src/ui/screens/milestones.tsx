// Marcos do desenvolvimento: a mãe marca quando cada um acontece. A lista é da Caderneta da Criança
// (Ministério da Saúde). Só registra; quem avalia o desenvolvimento é o pediatra.

import { useEffect, useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { today } from '../../domain/dates';
import { MILESTONE_BANDS, MILESTONES_INTRO, MILESTONES_PRETERM_NOTE, MILESTONES_SOURCE } from '../../content/milestones';
import { achievedKeys, bandProgress, currentBand, developmentAgeMonths } from '../../domain/development';
import type { Baby } from '../../domain/types';
import { Card, Loading, Row, Section } from '../components';
import { useBabyContext } from '../context';
import { CheckField, DateField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

export function MilestonesScreen() {
  const { baby } = useBabyContext();
  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Marcos do desenvolvimento</h1>
      </header>
      {!baby || baby.isMother ? <NoBaby>Escolha ou cadastre um bebê para marcar os marcos do desenvolvimento dele.</NoBaby> : <Milestones key={baby.id} baby={baby} />}
    </>
  );
}

function Milestones({ baby }: { baby: Baby }) {
  const state = useLive(() => repos.milestones.list(baby.id!), [baby.id]);
  // O toque aparece na hora; o banco confirma logo depois (a lista nova apaga o que estava pendente).
  const [pending, setPending] = useState<Record<string, boolean>>({});
  useEffect(() => setPending({}), [state.value]);
  if (state.loading || !state.value) return <Loading />;
  const records = state.value;
  const saved = achievedKeys(records);
  const keys = new Set([...saved].filter((k) => pending[k] !== false).concat(Object.keys(pending).filter((k) => pending[k])));
  const dateOf = new Map(records.map((r) => [r.key, r.achievedDate]));
  const day = today();
  const age = developmentAgeMonths(baby, day);
  const current = currentBand(age.months);

  return (
    <>
      <p className="muted">{MILESTONES_INTRO}</p>
      <Card>
        <Row href="#/brincadeiras" headline="Brincadeiras para esta idade" support="Ideias de como estimular, da Caderneta de Saúde da Criança" actionLabel="Abrir as brincadeiras por idade" />
      </Card>
      {age.corrected && <p className="small-text muted">{MILESTONES_PRETERM_NOTE}</p>}
      {MILESTONE_BANDS.map((band) => {
        const progress = bandProgress(band, keys, age.months);
        const subtitle = [
          band.id === current.id ? 'Faixa atual' : null,
          `${progress.done} de ${progress.total} marcos`,
          progress.passed && progress.missing.length > 0 ? `${progress.missing.length} sem registro` : null,
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <Section key={band.id} title={band.title} subtitle={subtitle} defaultOpen={band.id === current.id}>
            {progress.passed && progress.missing.length > 0 && (
              <p className="small-text muted" style={{ padding: '0 8px' }}>
                Esta faixa de idade já passou e {progress.missing.length === 1 ? 'um marco está' : `${progress.missing.length} marcos estão`} sem registro. Se ainda não aconteceu, converse com o pediatra na próxima consulta.
              </p>
            )}
            {band.items.map((item) => {
              const achieved = keys.has(item.key);
              const when = dateOf.get(item.key) ?? day;
              return (
                <div key={item.key} className="milestone">
                  <CheckField
                    label={item.text}
                    checked={achieved}
                    onChange={(on) => {
                      setPending((p) => ({ ...p, [item.key]: on }));
                      void (on ? repos.milestones.set(baby.id!, item.key, day) : repos.milestones.clear(baby.id!, item.key));
                    }}
                  />
                  {achieved && (
                    <DateField
                      label={`Quando aconteceu: ${item.text}`}
                      value={when}
                      min={baby.birthDate}
                      max={day}
                      onChange={(value) => {
                        if (value && value >= baby.birthDate && value <= day) void repos.milestones.set(baby.id!, item.key, value);
                      }}
                    />
                  )}
                  <details className="milestone-how">
                    <summary>Como observar</summary>
                    <p className="small-text">{item.how}</p>
                  </details>
                </div>
              );
            })}
          </Section>
        );
      })}
      <Card>
        <p className="small-text muted">
          {records.length === 0 ? 'Nenhum marco marcado ainda. ' : `${records.length} marco(s) marcado(s). `}
          Fonte da lista: {MILESTONES_SOURCE} Esta lista é um registro da família e não substitui a avaliação do desenvolvimento pelo profissional de saúde.
        </p>
      </Card>
    </>
  );
}
