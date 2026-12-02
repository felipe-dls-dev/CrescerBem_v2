import { createContext, useContext } from 'react';
import type { Baby, LocalDate } from '../domain/types';

export interface BabyContextValue {
  /** Perfil selecionado no topo do app: um bebê ou a mãe (isMother). Null se ainda não há nenhum. */
  baby: Baby | null;
  /** Só os bebês cadastrados. */
  babies: Baby[];
  /** Bebês e, se houver, o perfil da mãe (para seletores e relatório). */
  owners: Baby[];
  /** Abre a folha "Registrar", opcionalmente já com uma data escolhida. */
  openPicker: (date?: LocalDate) => void;
}

export const BabyContext = createContext<BabyContextValue>({ baby: null, babies: [], owners: [], openPicker: () => {} });

export const useBabyContext = (): BabyContextValue => useContext(BabyContext);
