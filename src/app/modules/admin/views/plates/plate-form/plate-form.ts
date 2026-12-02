import { Component, Inject, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { DataService } from '../../../../../services/data/data.service';
import { StorageService } from '../../../../../services/storage/storage.service';
import { isStandardPlate, isValidPlate, normalizePlate } from '../../../../../utils/plate';

export const VEHICLE_TYPES = ['Automóvil', 'Camioneta', 'Campero', 'Motocicleta', 'Camión', 'Bus', 'Tractocamión', 'Otro'];
export const PRIORITIES = ['Alta', 'Media', 'Baja'];

/** Campos opcionales que el operario necesita para llenar el formato de inventario */
export const INVENTORY_FIELDS = [
  { key: 'service', label: 'Servicio', col: 'col-6 col-md-4' },
  { key: 'bodyType', label: 'Carrocería', col: 'col-6 col-md-4' },
  { key: 'pledge', label: 'Prenda', col: 'col-12 col-md-4' },
  { key: 'engineNumber', label: 'No. motor', col: 'col-12 col-md-6' },
  { key: 'serialNumber', label: 'No. serie', col: 'col-12 col-md-6' },
  { key: 'ownerDocument', label: 'C.C. propietario', col: 'col-12 col-md-4' },
  { key: 'ownerPhone', label: 'Teléfono / celular', col: 'col-12 col-md-4' },
  { key: 'ownerEmail', label: 'E-mail', col: 'col-12 col-md-4' },
  { key: 'ownerAddress', label: 'Dirección', col: 'col-12' },
] as const;

export const COURT_FIELDS = [
  { key: 'court', label: 'Juzgado No.', col: 'col-12 col-md-6' },
  { key: 'processNumber', label: 'Proceso', col: 'col-12 col-md-6' },
  { key: 'reference', label: 'Referencia', col: 'col-12 col-md-6' },
  { key: 'courtOrderNumber', label: 'Oficio', col: 'col-12 col-md-6' },
  { key: 'plaintiff', label: 'Demandante', col: 'col-12 col-md-8' },
  { key: 'plaintiffId', label: 'C.C./NIT', col: 'col-12 col-md-4' },
  { key: 'defendant', label: 'Demandado', col: 'col-12 col-md-8' },
  { key: 'defendantId', label: 'C.C./NIT', col: 'col-12 col-md-4' },
] as const;

const optionalControls = () => Object.fromEntries(
  [...INVENTORY_FIELDS, ...COURT_FIELDS].map(f => [f.key, new FormControl<string | null>(null)])
) as Record<typeof INVENTORY_FIELDS[number]['key'] | typeof COURT_FIELDS[number]['key'], FormControl<string | null>>;

@Component({
  selector: 'log-plate-form',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatInputModule,
    MatFormFieldModule,
    MatButtonModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatExpansionModule,
    MatIconModule,
  ],
  templateUrl: './plate-form.html',
})
export class PlateForm {

  oldItem: any;
  vehicleTypes = VEHICLE_TYPES;
  priorities = PRIORITIES;
  saving = signal(false);
  error = signal('');

  itemForm = new FormGroup({
    plate: new FormControl<string>('', [Validators.required, (c: AbstractControl): ValidationErrors | null =>
      c.value && !isValidPlate(normalizePlate(c.value)) ? { plate: true } : null]),
    vehicleType: new FormControl<string | null>(null),
    brand: new FormControl<string | null>(null),
    line: new FormControl<string | null>(null),
    color: new FormControl<string | null>(null),
    modelYear: new FormControl<string | null>(null),
    owner: new FormControl<string | null>(null),
    reason: new FormControl<string | null>(null),
    priority: new FormControl<string | null>('Media'),
    notes: new FormControl<string | null>(null),
    active: new FormControl<boolean>(true),
    ...optionalControls(),
  });

  inventoryFields = INVENTORY_FIELDS;
  courtFields = COURT_FIELDS;
  /** PDF del oficio seleccionado para subir al guardar */
  courtOrderFile = signal<File | null>(null);
  private _storage = inject(StorageService);

  constructor(
    private _data: DataService,
    @Inject(MAT_DIALOG_DATA) readonly data: any,
    private _dialogRef: MatDialogRef<PlateForm>
  ) {
    this.oldItem = data?.item;
    if (this.oldItem) {
      this.itemForm.patchValue({ ...this.oldItem, active: this.oldItem.active !== false });
    }
  }

  get nonStandard() {
    const plate = normalizePlate(this.itemForm.value.plate);
    return isValidPlate(plate) && !isStandardPlate(plate);
  }

  async submit() {
    if (!this.itemForm.valid || this.saving()) return;
    this.error.set('');
    const body: any = { ...this.itemForm.value, plate: normalizePlate(this.itemForm.value.plate) };

    const duplicated = (this.data?.existing || []).find((p: any) => p.plate === body.plate && p.id !== this.oldItem?.id);
    if (duplicated) {
      this.error.set(`La placa ${body.plate} ya existe en el listado`);
      return;
    }

    this.saving.set(true);
    const { data: saved, errors } = this.oldItem
      ? await this._data.updateData('WantedPlate', this.oldItem.id, body)
      : await this._data.createData('WantedPlate', body);

    if (errors?.length) {
      this.saving.set(false);
      this.error.set('No fue posible guardar la placa');
      return;
    }

    const file = this.courtOrderFile();
    const id = saved?.id || this.oldItem?.id;
    if (file && id) {
      try {
        const path = await this._storage.uploadCourtOrder(id, file);
        await this._data.updateData('WantedPlate', id, { courtOrderPath: path });
        if (this.oldItem?.courtOrderPath) await this._storage.remove(this.oldItem.courtOrderPath);
      } catch (e) {
        console.log(e);
        this.saving.set(false);
        this.error.set('La placa se guardó, pero no fue posible subir el oficio. Intenta de nuevo.');
        this.oldItem = { ...(this.oldItem || {}), ...body, id };
        return;
      }
    }
    this.saving.set(false);
    this._dialogRef.close({ plate: body.plate, created: !this.oldItem });
  }

  onCourtOrderFile(event: any) {
    const file: File | undefined = event.target.files?.[0];
    if (!file) return;
    if (file.type && file.type !== 'application/pdf') {
      this.error.set('El oficio debe ser un archivo PDF');
      return;
    }
    this.error.set('');
    this.courtOrderFile.set(file);
  }

  openCourtOrder() {
    if (this.oldItem?.courtOrderPath) this._storage.open(this.oldItem.courtOrderPath);
  }

}
