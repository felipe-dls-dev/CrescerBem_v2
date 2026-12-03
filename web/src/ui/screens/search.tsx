// Busca (Hoje → Buscar nos registros): procura um texto em tudo o que o perfil tem. Roda no aparelho; nada é enviado.

import { useMemo, useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { MIN_QUERY_LENGTH, SEARCH_LIMIT, buildSearchEntries, queryWords, searchEntries, searchKindLabel, type SearchEntry } from '../../domain/search';
import type { RecordType } from '../../domain/types';
import { Card, Loading, Row, TypeBadge } from '../components';
import { useBabyContext } from '../context';
import { TextField } from '../fields';
import { Icon } from '../icons';
import { formPath, goBack } from '../router';
import { NoBaby } from './shared';

/** Para onde cada resultado leva: o formulário do registro ou a tela da lista. */
function hrefOf(e: SearchEntry): string {
  switch (e.kind) {
    case 'QUESTION':
      return '#/perguntas';
    case 'ALLERGY':
      return '#/alergias';
    case 'CONTACT':
      return '#/contatos';
    case 'ROUTINE':
      return '#/rotina-diaria';
    case 'BABY':
      return '#/hoje';
    default:
      return `#/${formPath({ type: e.kind as RecordType, id: e.id })}`;
  }
}

export function SearchScreen() {
  const { baby } = useBabyContext();
  const [query, setQuery] = useState('');
  const data = useLive(async () => (baby ? repos.loadSearchData(baby.id!) : null), [baby?.id]);
  const day = today();
  const entries = useMemo(() => (data.value ? buildSearchEntries(data.value, day) : []), [data.value, day]);
  const { results, total } = useMemo(() => searchEntries(entries, query), [entries, query]);

  if (!baby) return <NoBaby>Cadastre o perfil para buscar nos registros.</NoBaby>;
  if (data.loading || !data.value) return <Loading />;
  const searching = queryWords(query).length > 0;

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Buscar nos registros</h1>
      </header>
      <p className="small-text">
        Procura em remédios, vacinas, consultas, sintomas, alimentação, momentos, sono, fraldas, temperatura, perguntas, alergias, contatos e hábitos de {baby.isMother ? 'você' : baby.name}. Sem
        diferença de acento ou de maiúsculas; com mais de uma palavra, todas precisam aparecer. O que está na lixeira não entra.
      </p>

      <Card>
        <TextField label="O que você procura?" value={query} onChange={setQuery} hint={`Digite pelo menos ${MIN_QUERY_LENGTH} letras.`} autoFocus />
      </Card>

      <p role="status" aria-live="polite" className="small-text muted">
        {!searching ? '' : total === 0 ? 'Nada encontrado.' : total > SEARCH_LIMIT ? `${total} resultados; mostrando os ${SEARCH_LIMIT} mais recentes. Use mais palavras para refinar.` : `${total} ${total === 1 ? 'resultado' : 'resultados'}.`}
      </p>

      {searching && total === 0 && <p className="empty">Nenhum registro tem esse texto. Confira a escrita ou use outra palavra.</p>}
      {results.length > 0 && (
        <div role="list">
          {results.map((e) => (
            <div role="listitem" key={`${e.kind}-${e.id}`}>
              <Row
                href={hrefOf(e)}
                badge={e.kind === 'QUESTION' || e.kind === 'ALLERGY' || e.kind === 'CONTACT' || e.kind === 'ROUTINE' ? undefined : <TypeBadge type={e.kind as RecordType} />}
                overline={`${searchKindLabel[e.kind]}${e.date ? ` · ${Formats.date(e.date)}` : ''}`}
                headline={e.title}
                support={e.detail ?? undefined}
                actionLabel="Abrir"
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
