import { defineStorage } from '@aws-amplify/backend';

/**
 * Archivos del proceso de captura (bucket S3):
 *  - oficios/{wantedPlateId}/...   PDF del oficio del juzgado. Lo sube el admin;
 *                                  el operario solo lo puede ver.
 *  - capturas/{detectionId}/...    Fotos de cierre que toma el operario al capturar
 *                                  (formato de inventario firmado y vehículo).
 */
export const storage = defineStorage({
  name: 'siaFiles',
  access: (allow) => ({
    'oficios/*': [
      allow.groups(['admin']).to(['read', 'write', 'delete']),
      allow.groups(['operario']).to(['read']),
    ],
    'capturas/*': [
      allow.groups(['admin']).to(['read', 'write', 'delete']),
      allow.groups(['operario']).to(['read', 'write']),
    ],
  }),
});
