import { a } from "@aws-amplify/backend";

/**
 * Listado de placas de vehículos que se deben ubicar/capturar.
 * La placa se guarda normalizada (mayúsculas, sin espacios ni guiones)
 * para que la consulta desde la app móvil sea exacta.
 */
export const WantedPlateModel = {
    WantedPlate: a.model({
        plate: a.string().required(),
        vehicleType: a.string(),
        brand: a.string(),
        line: a.string(),
        color: a.string(),
        modelYear: a.string(),
        owner: a.string(),
        reason: a.string(),
        priority: a.string(),
        notes: a.string(),
        active: a.boolean().default(true),

        // Datos opcionales para llenar el formato de inventario (Ley 1676 de 2013).
        // Llegan con el listado o los completa el admin cuando recibe el oficio.
        service: a.string(),
        bodyType: a.string(),
        engineNumber: a.string(),
        serialNumber: a.string(),
        /** Prenda / acreedor garantizado */
        pledge: a.string(),
        ownerDocument: a.string(),
        ownerPhone: a.string(),
        ownerAddress: a.string(),
        ownerEmail: a.string(),
        /** Datos de la solicitud (oficio del juzgado) */
        court: a.string(),
        processNumber: a.string(),
        reference: a.string(),
        courtOrderNumber: a.string(),
        plaintiff: a.string(),
        plaintiffId: a.string(),
        defendant: a.string(),
        defendantId: a.string(),
        /** Ruta en Storage del PDF del oficio (oficios/{id}/...) */
        courtOrderPath: a.string(),
    })
    .secondaryIndexes((index) => [
        index('plate').name('byPlate').queryField('listWantedPlatesByPlate')
    ])
    .authorization((allow) => [allow.groups(['admin'])]),

    PlateCheckResult: a.customType({
        found: a.boolean().required(),
        plate: a.string().required(),
        id: a.id(),
        vehicleType: a.string(),
        brand: a.string(),
        line: a.string(),
        color: a.string(),
        modelYear: a.string(),
        reason: a.string(),
        priority: a.string(),
        notes: a.string(),
    }),

    /** Datos que ve el operario para llenar a mano el formato de inventario impreso */
    CaptureSheet: a.customType({
        id: a.id().required(),
        plate: a.string().required(),
        vehicleType: a.string(),
        brand: a.string(),
        line: a.string(),
        color: a.string(),
        modelYear: a.string(),
        owner: a.string(),
        reason: a.string(),
        notes: a.string(),
        service: a.string(),
        bodyType: a.string(),
        engineNumber: a.string(),
        serialNumber: a.string(),
        pledge: a.string(),
        ownerDocument: a.string(),
        ownerPhone: a.string(),
        ownerAddress: a.string(),
        ownerEmail: a.string(),
        court: a.string(),
        processNumber: a.string(),
        reference: a.string(),
        courtOrderNumber: a.string(),
        plaintiff: a.string(),
        plaintiffId: a.string(),
        defendant: a.string(),
        defendantId: a.string(),
        courtOrderPath: a.string(),
    }),

    /**
     * Ficha de captura para la app móvil: devuelve los datos de UNA placa del
     * listado (el operario no puede listar WantedPlate).
     */
    captureSheet: a.query()
        .arguments({ wantedPlateId: a.id().required() })
        .returns(a.ref('CaptureSheet'))
        .authorization((allow) => [allow.groups(['admin', 'operario'])])
        .handler(a.handler.custom({
            dataSource: a.ref('WantedPlate'),
            entry: '../resolvers/captureSheet.js'
        })),

    /**
     * Endpoint que consume la app móvil: verifica si una placa está en el listado.
     * Solo expone el resultado de la placa consultada, nunca el listado completo.
     */
    checkPlate: a.query()
        .arguments({ plate: a.string().required() })
        .returns(a.ref('PlateCheckResult'))
        .authorization((allow) => [allow.groups(['admin', 'operario', 'camara'])])
        .handler(a.handler.custom({
            dataSource: a.ref('WantedPlate'),
            entry: '../resolvers/checkPlate.js'
        })),

    /**
     * Endpoint principal de la app y de las cámaras fijas: verifica la placa
     * (igual que checkPlate) y además guarda la lectura en el historial
     * PlateSighting, esté o no en el listado.
     */
    reportSighting: a.mutation()
        .arguments({
            plate: a.string().required(),
            latitude: a.float(),
            longitude: a.float(),
            locationName: a.string(),
            address: a.string(),
            accuracy: a.float(),
            sourceType: a.string(),
            sourceName: a.string(),
            rawText: a.string(),
        })
        .returns(a.ref('PlateCheckResult'))
        .authorization((allow) => [allow.groups(['admin', 'operario', 'camara'])])
        .handler([
            a.handler.custom({
                dataSource: a.ref('WantedPlate'),
                entry: '../resolvers/checkPlate.js'
            }),
            a.handler.custom({
                dataSource: a.ref('PlateSighting'),
                entry: '../resolvers/saveSighting.js'
            }),
        ]),
}
