// Lixeira (Ajustes → Lixeira): o que foi excluído fica 30 dias, com "Restaurar" e "Apagar de vez".

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { Formats } from '../../domain/formats';
import { recordTypeLabel } from '../../domain/labels';
import { ownerLabel } from '../../domain/owner';
import { trashDaysLeftText } from '../../domain/trash';
import { TRASH_DAYS, type TrashItem } from '../../domain/types';
import { Card, ConfirmDialog, EmptyHint, Loading, showToast } from '../components';
import { useBabyContext } from '../context';
import { Icon } from '../icons';
import { goBack } from '../router';

const dayOf = (ms: number): string => Formats.date(new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 10));

export function TrashScreen() {
  const { owners } = useBabyContext();
  const state = useLive(() => repos.trash.list(), []);
  const [asking, setAsking] = useState<{ kind: 'one'; item: TrashItem } | { kind: 'all' } | null>(null);
  const items = state.value ?? [];
  const nowMs = Date.now();

  const restore = async (item: TrashItem) => {
    const restored = await repos.trash.restore([item.id!]);
    showToast(restored > 0 ? 'Registro restaurado.' : 'Não deu para restaurar: já existe outro registro no lugar dele.');
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Lixeira</h1>
      </header>

      <p className="small-text">
        O que você exclui fica aqui por {TRASH_DAYS} dias, com as fotos, e depois some de vez. Restaurar devolve o registro ao lugar de antes.
      </p>

      {state.loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyHint>A lixeira está vazia.</EmptyHint>
      ) : (
        <>
          <ul className="trash-list" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
            {items.map((item) => {
              const owner = owners.find((o) => o.id === item.babyId);
              return (
                <li key={item.id}>
                  <Card>
                    <p className="overline">{recordTypeLabel[item.type]}</p>
                    <p style={{ overflowWrap: 'anywhere' }}>
                      <strong>{item.label}</strong>
                    </p>
                    <p className="small-text muted">
                      {owner ? `${ownerLabel(owner)} · ` : ''}Excluído em {dayOf(item.deletedAt)} · {trashDaysLeftText(item.deletedAt, nowMs)}
                      {item.photos.length > 0 ? ` · ${item.photos.length} foto(s)` : ''}
                    </p>
                    <div className="btn-row">
                      <button type="button" className="btn tonal small" aria-label={`Restaurar ${item.label}`} onClick={() => void restore(item)}>
                        Restaurar
                      </button>
                      <button
                        type="button"
                        className="btn danger-outline small"
                        aria-label={`Apagar de vez ${item.label}`}
                        onClick={() => setAsking({ kind: 'one', item })}
                      >
                        Apagar de vez
                      </button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
          <div>
            <button type="button" className="btn danger-outline" onClick={() => setAsking({ kind: 'all' })}>
              <Icon name="delete" size={20} />
              Esvaziar a lixeira
            </button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={asking !== null}
        title={asking?.kind === 'all' ? 'Esvaziar a lixeira?' : 'Apagar de vez?'}
        message={
          asking?.kind === 'all'
            ? `Os ${items.length} registro(s) da lixeira e as fotos deles serão apagados deste aparelho. Essa ação não pode ser desfeita.`
            : 'O registro e as fotos dele serão apagados deste aparelho. Essa ação não pode ser desfeita.'
        }
        confirmLabel={asking?.kind === 'all' ? 'Esvaziar' : 'Apagar de vez'}
        danger
        onCancel={() => setAsking(null)}
        onConfirm={async () => {
          const target = asking;
          setAsking(null);
          if (target?.kind === 'all') await repos.trash.empty();
          else if (target?.kind === 'one') await repos.trash.purge([target.item.id!]);
          showToast(target?.kind === 'all' ? 'Lixeira esvaziada.' : 'Registro apagado de vez.');
        }}
      />
    </>
  );
}
