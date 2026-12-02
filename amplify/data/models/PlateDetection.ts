import { a } from "@aws-amplify/backend";

/**
 * Registro de las detecciones de placas buscadas hechas desde la app móvil
 * (operarios) o desde cámaras fijas (ej. parqueaderos).
 * status: 'alerta' | 'en_gestion' | 'capturado' | 'falso_positivo'
 * sourceType: 'movil' | 'fija'
 * courtOrderStatus: 'sin_oficio' | 'solicitado' | 'habilitado'
 *   Solo el admin lo cambia: habilita la captura cuando tiene el oficio del juzgado.
 */
const ADMIN_ONLY_WRITE = (allow: any) => [
    allow.groups(['admin']),
    allow.groups(['operario']).to(['read']),
];

export const PlateDetectionModel = {
    PlateDetection: a.model({
        plate: a.string().required(),
        rawText: a.string(),
        wantedPlateId: a.id(),
        status: a.string(),
        latitude: a.float(),
        longitude: a.float(),
        locationName: a.string(),
        address: a.string(),
        accuracy: a.float(),
        sourceType: a.string(),
        detectedBy: a.string(),
        detectedAt: a.datetime(),
        notes: a.string(),

        courtOrderStatus: a.string().authorization(ADMIN_ONLY_WRITE),
        courtOrderUpdatedAt: a.datetime().authorization(ADMIN_ONLY_WRITE),
        courtOrderUpdatedBy: a.string().authorization(ADMIN_ONLY_WRITE),
        /** Rutas en Storage (capturas/{id}/...) del formato firmado y fotos del vehículo */
        closingPhotos: a.string().array(),
        capturedAt: a.datetime(),
    })
    .authorization((allow) => [
        allow.groups(['admin']),
        allow.groups(['operario']).to(['create', 'read', 'update']),
        allow.groups(['camara']).to(['create'])
    ])
}
