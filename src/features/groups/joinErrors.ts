import { DataError } from '@data/index';
import { INVALID_CODE_MESSAGE } from '@domain/groups';

export const JOIN_OFFLINE_MESSAGE =
  'Necesitas conexión para unirte al grupo. Vuelve a intentarlo cuando tengas señal.';

/** Mensaje para cada fallo de `GroupRepository.join` (T-015 · ACC-02.4, ACC-02.6). */
export function joinErrorMessage(error: unknown): string {
  if (!(error instanceof DataError)) return 'No pudimos unirte al grupo. Vuelve a intentarlo.';
  switch (error.code) {
    case 'not-found':
      return INVALID_CODE_MESSAGE;
    case 'permission-denied':
    case 'invalid-argument':
      return error.message;
    case 'unavailable':
      return JOIN_OFFLINE_MESSAGE;
    default:
      return 'No pudimos unirte al grupo. Vuelve a intentarlo.';
  }
}
