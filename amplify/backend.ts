import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';

const backend = defineBackend({
  auth,
  data,
  storage,
});

// El historial de placas vistas se borra solo después del tiempo definido
// en amplify/data/resolvers/saveSighting.js (atributo `ttl`).
backend.data.resources.cfnResources.amplifyDynamoDbTables['PlateSighting'].timeToLiveAttribute = {
  attributeName: 'ttl',
  enabled: true,
};
