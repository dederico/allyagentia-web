import { MemoryStore } from "./memory.js";
import { PostgresStore } from "./postgres.js";

export async function createStore(config) {
  if (!config.databaseUrl) return new MemoryStore({ trafficThreshold: config.trafficThreshold });
  const store = new PostgresStore(config);
  await store.checkConnection();
  return store;
}
