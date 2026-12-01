import { createApp } from "./src/app.js";
import { loadConfig } from "./src/config.js";
import { createStore } from "./src/store/index.js";

const config = loadConfig();
const store = await createStore(config);
const app = createApp({ config, store });

const server = app.listen(config.port, () => {
  const mode = store.kind === "postgres" ? "PostgreSQL" : "memoria (demo)";
  console.log(`AllyAgentia escuchando en :${config.port} · ${mode}`);
});

async function shutdown(signal) {
  console.log(`${signal}: cerrando servicio`);
  server.close(async () => {
    await store.close();
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
