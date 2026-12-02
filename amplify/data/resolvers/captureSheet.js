import { util } from '@aws-appsync/utils';

/** Devuelve una placa del listado por id (ficha de captura del operario). */
export function request(ctx) {
    return {
        operation: 'GetItem',
        key: util.dynamodb.toMapValues({ id: ctx.args.wantedPlateId }),
    };
}

export function response(ctx) {
    if (ctx.error) {
        util.error(ctx.error.message, ctx.error.type);
    }
    return ctx.result || null;
}
