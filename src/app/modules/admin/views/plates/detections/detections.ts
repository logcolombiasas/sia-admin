import { CommonModule } from '@angular/common';
import { Component, inject, OnDestroy, signal, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subscription } from 'rxjs';
import { AuthzService } from '../../../../../services/auth/authz.service';
import { DataService } from '../../../../../services/data/data.service';
import { StorageService } from '../../../../../services/storage/storage.service';
import { formatPlate } from '../../../../../utils/plate';

export const DETECTION_STATUS: Record<string, { label: string; css: string } | undefined> = {
  alerta: { label: 'Alerta', css: 'bg-danger' },
  en_gestion: { label: 'En gestión', css: 'bg-warning text-dark' },
  capturado: { label: 'Capturado', css: 'bg-success' },
  falso_positivo: { label: 'Falso positivo', css: 'bg-secondary' },
};

/** Estado del oficio del juzgado: solo el admin habilita la captura */
export const COURT_ORDER_STATUS: Record<string, { label: string; css: string; icon: string } | undefined> = {
  sin_oficio: { label: 'Sin oficio', css: 'bg-secondary', icon: 'help_outline' },
  solicitado: { label: 'Oficio solicitado', css: 'bg-warning text-dark', icon: 'hourglass_top' },
  habilitado: { label: 'Captura habilitada', css: 'bg-success', icon: 'verified' },
};

@Component({
  selector: 'log-detections',
  imports: [
    CommonModule,
    FormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatIconModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
  ],
  templateUrl: './detections.html',
  styleUrl: '../plates.scss'
})
export class Detections implements OnDestroy {

  loading = signal(true);
  statusFilter = 'todas';
  displayedColumns = ['detectedAt', 'plate', 'vehicle', 'status', 'courtOrder', 'detectedBy', 'location', 'actions'];
  courtOrderStatuses = COURT_ORDER_STATUS;
  /** Detección a la que se le está subiendo el oficio */
  uploadingFor = signal<string | null>(null);
  dataSource = new MatTableDataSource<any>();
  statuses = DETECTION_STATUS;
  statusKeys = Object.keys(DETECTION_STATUS);
  formatPlate = formatPlate;

  @ViewChild(MatPaginator, { static: true }) paginator!: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort!: MatSort;

  private _data = inject(DataService);
  private _snack = inject(MatSnackBar);
  private _storage = inject(StorageService);
  private _authz = inject(AuthzService);
  private plates = new Map<string, any>();
  private sub?: Subscription;
  private updateSub?: Subscription;

  constructor() {
    this.dataSource.filterPredicate = (row, filter) => filter === 'todas' || row.status === filter;
    this.loadData();
    this.sub = this._data.onCreate('PlateDetection').subscribe({
      // El aviso (sonido/notificación) lo muestra PlateAlertsService en todo el panel
      next: (detection: any) => {
        this.dataSource.data = [this.enrich(detection), ...this.dataSource.data];
      },
      error: (e: any) => console.log('Error suscripción detecciones', e)
    });
    // Cambios hechos desde la app (en gestión, capturado, fotos de cierre)
    this.updateSub = this._data.onUpdate('PlateDetection').subscribe({
      next: (detection: any) => {
        // Se ignoran los campos nulos: la suscripción puede no traer todos los campos
        const changes = Object.fromEntries(Object.entries(detection).filter(([, v]) => v != null));
        this.dataSource.data = this.dataSource.data.map(d => d.id === detection.id ? this.enrich({ ...d, ...changes }) : d);
      },
      error: (e: any) => console.log('Error suscripción detecciones (actualización)', e)
    });
  }

  async loadData() {
    this.loading.set(true);
    try {
      const [detections, plates] = await Promise.all([
        this._data.getAll('PlateDetection'),
        this._data.getAll('WantedPlate'),
      ]);
      plates.forEach(p => this.plates.set(p.id, p));
      detections.sort((a, b) => (b.detectedAt || b.createdAt || '').localeCompare(a.detectedAt || a.createdAt || ''));
      this.dataSource.data = detections.map(d => this.enrich(d));
    } catch (error) {
      console.log(error);
      this._snack.open('No fue posible cargar las detecciones', 'Cerrar', { duration: 4000 });
    }
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    this.applyFilter();
    this.loading.set(false);
  }

  private enrich(detection: any) {
    return { ...detection, wanted: this.plates.get(detection.wantedPlateId) };
  }

  applyFilter() {
    this.dataSource.filter = this.statusFilter;
    this.dataSource.paginator?.firstPage();
  }

  count(status: string) {
    return this.dataSource.data.filter(d => d.status === status).length;
  }

  async setStatus(row: any, status: string) {
    const { errors } = await this._data.updateData('PlateDetection', row.id, { status });
    if (errors?.length) {
      this._snack.open('No fue posible actualizar el estado', 'Cerrar', { duration: 4000 });
      return;
    }
    row.status = status;
    this.applyFilter();
  }

  courtOrderKey(row: any) {
    return row.courtOrderStatus || 'sin_oficio';
  }

  async setCourtOrderStatus(row: any, courtOrderStatus: string) {
    await this._authz.refresh();
    const body = {
      courtOrderStatus,
      courtOrderUpdatedAt: new Date().toISOString(),
      courtOrderUpdatedBy: this._authz.email() || 'admin',
    };
    const { errors } = await this._data.updateData('PlateDetection', row.id, body);
    if (errors?.length) {
      this._snack.open('No fue posible actualizar el oficio', 'Cerrar', { duration: 4000 });
      return;
    }
    Object.assign(row, body);
    if (courtOrderStatus === 'habilitado') {
      this._snack.open(`Captura de ${formatPlate(row.plate)} habilitada. El operario ya ve el oficio en la app.`, 'Cerrar', { duration: 5000 });
    }
  }

  /** Sube el PDF del oficio a la placa del listado (queda disponible para el operario) */
  async uploadCourtOrder(row: any, event: any) {
    const file: File | undefined = event.target.files?.[0];
    event.target.value = '';
    if (!file || !row.wanted) return;
    if (file.type && file.type !== 'application/pdf') {
      this._snack.open('El oficio debe ser un archivo PDF', 'Cerrar', { duration: 4000 });
      return;
    }
    this.uploadingFor.set(row.id);
    try {
      const path = await this._storage.uploadCourtOrder(row.wanted.id, file);
      const { errors } = await this._data.updateData('WantedPlate', row.wanted.id, { courtOrderPath: path });
      if (errors?.length) throw errors;
      if (row.wanted.courtOrderPath) await this._storage.remove(row.wanted.courtOrderPath);
      row.wanted.courtOrderPath = path;
      this._snack.open('Oficio cargado. Ahora puedes habilitar la captura.', 'Cerrar', { duration: 4000 });
    } catch (e) {
      console.log(e);
      this._snack.open('No fue posible subir el oficio', 'Cerrar', { duration: 4000 });
    }
    this.uploadingFor.set(null);
  }

  openFile(path: string) {
    this._storage.open(path);
  }

  mapUrl(row: any) {
    return `https://www.google.com/maps?q=${row.latitude},${row.longitude}`;
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    this.updateSub?.unsubscribe();
  }

}
