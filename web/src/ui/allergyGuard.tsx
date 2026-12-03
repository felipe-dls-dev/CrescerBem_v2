// Aviso de possível alergia ao salvar um remédio ou um alimento com o mesmo nome de uma alergia anotada.
// A mãe sempre pode salvar mesmo assim; o app só repete o que foi anotado.

import { useState, type ReactNode } from 'react';
import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { allergyWarning, matchAllergies } from '../domain/allergy';
import type { Allergy, AllergyKind } from '../domain/types';
import { ConfirmDialog } from './components';
import { useBabyContext } from './context';

export function useAllergyGuard(
  babyId: number,
  kind: AllergyKind,
): { check: (text: string, proceed: () => void | Promise<void>) => void | Promise<void>; dialog: ReactNode; allergies: Allergy[] } {
  const { baby } = useBabyContext();
  const allergies = useLive(() => repos.allergies.list(babyId), [babyId]).value ?? [];
  const [pending, setPending] = useState<{ matches: Allergy[]; proceed: () => void | Promise<void> } | null>(null);

  const check = (text: string, proceed: () => void | Promise<void>) => {
    const matches = matchAllergies(allergies, text, kind);
    if (matches.length === 0) return proceed();
    setPending({ matches, proceed });
  };

  const dialog = (
    <ConfirmDialog
      open={pending !== null}
      title="Possível alergia"
      message={pending ? allergyWarning(pending.matches, !!baby?.isMother) : null}
      confirmLabel="Salvar mesmo assim"
      cancelLabel="Corrigir"
      onCancel={() => setPending(null)}
      onConfirm={() => {
        const current = pending;
        setPending(null);
        void current?.proceed();
      }}
    />
  );
  return { check, dialog, allergies };
}
