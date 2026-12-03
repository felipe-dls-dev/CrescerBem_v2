// Aviso de "excluído" com o botão "Desfazer", que tira o registro da lixeira.

import { repos } from '../data/repo';
import { showToast } from './components';

/** Mostra "[mensagem]" com "Desfazer". [trashIds] são os ids que `repos.records.delete` devolveu. */
export function toastDeleted(message: string, trashIds: number[]): void {
  if (trashIds.length === 0) {
    showToast(message);
    return;
  }
  showToast(message, {
    label: 'Desfazer',
    onAction: async () => {
      const restored = await repos.trash.restore(trashIds);
      showToast(restored > 0 ? (restored === 1 ? 'Registro de volta.' : `${restored} registros de volta.`) : 'Não foi possível desfazer.');
    },
  });
}
