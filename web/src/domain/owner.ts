// A mãe como "dono" de registros. Consultas, vacinas, remédios, sintomas, medidas, momentos e fotos
// já eram gravados com um dono (babyId); para a mãe esse valor é MOTHER_OWNER (-1), que nunca
// coincide com o id de um bebê (os ids dos bebês começam em 1).

import { MOTHER_OWNER, SYMPTOMS, type Baby, type Mother, type Symptom } from './types';

/** Cor do perfil da mãe na paleta do app. */
export const MOTHER_COLOR_INDEX = 5;

/** O perfil da mãe no formato de Baby, para as telas existentes funcionarem sem mudança. */
export function motherOwner(mother: Mother): Baby {
  return {
    id: MOTHER_OWNER,
    name: mother.name?.trim() || 'Você',
    birthDate: '2000-01-01', // não é usado: as telas da mãe não mostram idade
    colorIndex: MOTHER_COLOR_INDEX,
    isMother: true,
  };
}

/** Rótulo no seletor do topo e nas listas. */
export const ownerLabel = (owner: Baby): string => (owner.isMother ? `${owner.name} (mãe)` : owner.name);

/** Sintomas que só fazem sentido para bebê: não aparecem para a mãe. */
const BABY_ONLY_SYMPTOMS: Symptom[] = ['COLIC', 'FEEDING_REFUSAL', 'IRRITABILITY'];
export const symptomsFor = (isMother: boolean): readonly Symptom[] => (isMother ? SYMPTOMS.filter((s) => !BABY_ONLY_SYMPTOMS.includes(s)) : SYMPTOMS);
