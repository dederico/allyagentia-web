import http from "node:http";
import { createApp } from "./src/app.js";
import { loadConfig } from "./src/config.js";
import { createStore } from "./src/store/index.js";
import { createAguaApp } from "./src/aguaincendio/app.js";
import { createAguaStore } from "./src/aguaincendio/store.js";
import { DriveClient } from "./src/aguaincendio/drive.js";
import { GeminiVideoClient } from "./src/aguaincendio/video.js";
import { AguaRobot } from "./src/aguaincendio/robot.js";

const config = loadConfig();
const store = await createStore(config);
const app = createApp({ config, store });
let aguaStore = null;
let aguaRobot = null;
let aguaApp = null;

if (config.aguaincendio.enabled) {
  const aguaConfig = { ...config.aguaincendio, production: config.production };
  aguaStore = await createAguaStore(config);
  aguaRobot = new AguaRobot({
    config: aguaConfig,
    store: aguaStore,
    drive: new DriveClient(aguaConfig.driveApiKey),
    video: new GeminiVideoClient({ apiKey: aguaConfig.geminiApiKey, model: aguaConfig.geminiModel })
  });
  aguaApp = createAguaApp({ config: aguaConfig, store: aguaStore, robot: aguaRobot });
}

function isAguaRequest(request) {
  const host = String(request.headers.host || "").split(":")[0].toLowerCase();
  return host === "aguaincendio.mx" || host === "www.aguaincendio.mx" || host === "allyagentia-web-app.onrender.com";
}

const server = http.createServer((request, response) => {
  if (aguaApp && isAguaRequest(request)) return aguaApp(request, response);
  return app(request, response);
}).listen(config.port, () => {
  const mode = store.kind === "postgres" ? "PostgreSQL" : "memoria (demo)";
  console.log(`AllyAgentia escuchando en :${config.port} · ${mode}`);
  if (aguaRobot && config.aguaincendio.driveApiKey) {
    syncAguaIncendio();
  }
});

function syncAguaIncendio() {
  return aguaRobot.sync()
    .then((report) => console.log("AguaIncendio sincronizado", report))
    .catch((error) => console.error("AguaIncendio sync falló", error));
}

if (aguaRobot && config.aguaincendio.driveApiKey) {
  setInterval(syncAguaIncendio, config.aguaincendio.syncIntervalMinutes * 60_000).unref();
}

async function shutdown(signal) {
  console.log(`${signal}: cerrando servicio`);
  server.close(async () => {
    await store.close();
    if (aguaStore) await aguaStore.close();
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
