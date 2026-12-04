// Atalhos de Hoje que a pessoa pode esconder: o filtro usado em Hoje e a escolha em Ajustes (Personalizar).

import { useSyncExternalStore, type ReactNode } from 'react';
import { Prefs, subscribePrefs } from '../data/prefs';
import { parseHiddenTools, serializeHiddenTools, toolsFor } from '../domain/tools';
import { Card } from './components';
import { CheckField } from './fields';

/** Os atalhos escondidos (muda na hora quando a pessoa escolhe em Ajustes). */
export function useHiddenTools(): Set<string> {
  const raw = useSyncExternalStore(subscribePrefs, () => Prefs.getHiddenTools());
  return parseHiddenTools(raw);
}

/** Mostra o atalho, a não ser que a pessoa o tenha escondido. */
export function Tool({ id, children }: { id: string; children: ReactNode }) {
  const hidden = useHiddenTools();
  return hidden.has(id) ? null : <>{children}</>;
}

/** Ajustes → Ferramentas em Hoje: marcar ou desmarcar cada atalho do perfil ativo. */
export function TodayToolsCard({ isMother }: { isMother: boolean }) {
  const hidden = useHiddenTools();
  const tools = toolsFor(isMother);
  const toggle = (id: string, visible: boolean) => {
    const next = new Set(hidden);
    if (visible) next.delete(id);
    else next.add(id);
    Prefs.setHiddenTools(serializeHiddenTools(next));
  };
  return (
    <Card>
      <h2>Ferramentas em Hoje</h2>
      <p className="small-text muted">
        Desmarque os atalhos que você não usa para a tela Hoje ficar mais enxuta. As telas continuam existindo e abrem por outros caminhos. O cartão de emergência sempre fica.
      </p>
      <fieldset className="field">
        <legend>Atalhos de Hoje</legend>
        {tools.map((t) => (
          <CheckField key={t.id} label={t.label} checked={!hidden.has(t.id)} onChange={(v) => toggle(t.id, v)} />
        ))}
      </fieldset>
      {hidden.size > 0 && (
        <div className="btn-row">
          <button type="button" className="btn tonal small" onClick={() => Prefs.setHiddenTools('')}>
            Mostrar todos de novo
          </button>
        </div>
      )}
    </Card>
  );
}
