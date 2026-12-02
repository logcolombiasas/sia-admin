import { Injectable } from '@angular/core';
import { getUrl, remove, uploadData } from 'aws-amplify/storage';

/** Archivos del proceso de captura en S3 (ver amplify/storage/resource.ts) */
@Injectable({ providedIn: 'root' })
export class StorageService {

  /** Sube el PDF del oficio del juzgado de una placa del listado y devuelve la ruta */
  async uploadCourtOrder(wantedPlateId: string, file: File): Promise<string> {
    const name = file.name.normalize('NFD').replace(/[^\w.-]+/g, '_');
    const path = `oficios/${wantedPlateId}/${Date.now()}-${name}`;
    await uploadData({ path, data: file, options: { contentType: file.type || 'application/pdf' } }).result;
    return path;
  }

  /** URL temporal (firmada) para ver un archivo */
  async url(path: string): Promise<string> {
    const { url } = await getUrl({ path, options: { expiresIn: 3600 } });
    return url.toString();
  }

  async open(path: string) {
    window.open(await this.url(path), '_blank', 'noopener');
  }

  async remove(path: string) {
    try { await remove({ path }); } catch (e) { console.log('No se pudo borrar', path, e); }
  }
}
