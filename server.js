import http from "node:http";
import { createApp } from "./src/app.js";
import { loadConfig } from "./src/config.js";
import { createStore } from "./src/store/index.js";
import { createAguaApp } from "./src/aguaincendio/app.js";
import { createAguaStore } from "./src/aguaincendio/store.js";
import { DriveClient } from "./src/aguaincendio/drive.js";
import { FallbackVideoClient, GeminiVideoClient, LocalCampaignVideoClient, MagiVideoClient, shouldUseCienegaLocalFallback } from "./src/aguaincendio/video.js";
import { AguaRobot } from "./src/aguaincendio/robot.js";
import { canonicalAguaUrl, hostname, isAguaAlias, isAguaHost } from "./src/aguaincendio/host-routing.js";
import { EmailNotifier } from "./src/aguaincendio/notifier.js";

const config = loadConfig();
const store = await createStore(config);
const app = createApp({ config, store });
let aguaStore = null;
let aguaRobot = null;
let aguaApp = null;

if (config.aguaincendio.enabled) {
  const aguaConfig = { ...config.aguaincendio, production: config.production };
  const aguaOrigin = aguaConfig.publicOrigin.replace(/\/$/, "");
  const notifier = new EmailNotifier(aguaConfig);
  if (!notifier.enabled) console.warn("AguaIncendio: alertas de video desactivadas; faltan", notifier.missingConfig);
  const geminiVideo = aguaConfig.geminiApiKey
    ? new GeminiVideoClient({ apiKey: aguaConfig.geminiApiKey, model: aguaConfig.geminiModel })
    : null;
  const magiVideo = aguaConfig.magiFallbackEnabled && aguaConfig.sandApiKey
    ? new MagiVideoClient({
        apiKey: aguaConfig.sandApiKey,
        baseUrl: aguaConfig.magiBaseUrl,
        model: aguaConfig.magiModel,
        masterVideoUrls: {
          2: `${aguaOrigin}/api/aguaincendio/campaigns/monterrey/video`,
          3: `${aguaOrigin}/api/aguaincendio/campaigns/gubernatura/video`
        }
      })
    : null;
  if (aguaConfig.magiFallbackEnabled && !magiVideo) console.warn("AguaIncendio: fallback de video desactivado; falta SAND_API_KEY");
  const generatedVideo = geminiVideo && magiVideo
    ? new FallbackVideoClient({ primary: geminiVideo, fallback: magiVideo })
    : geminiVideo || magiVideo;
  const video = generatedVideo
    ? new FallbackVideoClient({
        primary: generatedVideo,
        fallback: new LocalCampaignVideoClient(),
        shouldFallback: shouldUseCienegaLocalFallback
      })
    : null;
  aguaStore = await createAguaStore(config);
  aguaRobot = new AguaRobot({
    config: aguaConfig,
    store: aguaStore,
    drive: new DriveClient(aguaConfig.driveApiKey),
    video,
    notifier
  });
  aguaApp = createAguaApp({ config: aguaConfig, store: aguaStore, robot: aguaRobot });
}

const server = http.createServer((request, response) => {
  const host = hostname(request);
  if (aguaApp && isAguaAlias(host)) {
    response.writeHead(308, { Location: canonicalAguaUrl(request) });
    return response.end();
  }
  if (aguaApp && isAguaHost(host)) return aguaApp(request, response);
  return app(request, response);
}).listen(config.port, () => {
  const mode = store.kind === "postgres" ? "PostgreSQL" : "memoria (demo)";
  console.log(`AllyAgentia escuchando en :${config.port} · ${mode}`);
  void aguaApp?.locals.warmOgImages().catch((error) => console.error("AguaIncendio precarga OG falló", error));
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

if (aguaStore?.cleanupVoteSecurity) {
  aguaStore.cleanupVoteSecurity().catch((error) => console.error("AguaIncendio limpieza antifraude falló", error));
  setInterval(() => aguaStore.cleanupVoteSecurity().catch((error) => console.error("AguaIncendio limpieza antifraude falló", error)), 60 * 60_000).unref();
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
