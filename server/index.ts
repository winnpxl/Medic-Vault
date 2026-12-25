import { cleanPendingDocuments } from './documents';
import { workspaceApi } from './workspaces';
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { requireAuth } from "./auth";
import { config } from "./config";
import { checkDatabaseReadiness, dbDriver, runMigrations } from "./db/client";
import { seedDemoPatientsIfEmpty } from "./db/seed";
import { errorHandler, notFoundHandler } from "./errors";
import { applyObservabilityMiddleware, initializeMonitoring } from "./observability";
import { applySecurityMiddleware } from "./security";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function createApp() {
  const app = express();
  // Number of reverse proxies in front of the app (e.g. Vercel rewrite + Railway edge = 2),
  // so req.ip / rate limiting use the real client IP instead of the proxy's.
  app.set("trust proxy", config.trustProxyHops);
  initializeMonitoring();
  applyObservabilityMiddleware(app);
  applySecurityMiddleware(app);
  app.get("/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      env: config.nodeEnv,
    });
  });
  app.get("/ready", async (_req, res) => {
    const dbReady = await checkDatabaseReadiness();
    if (!dbReady) {
      res.status(503).json({
        status: "not_ready",
        dependencies: {
          database: "down",
        },
      });
      return;
    }

    res.set("Cache-Control", "no-store").status(200).json({
      status: "ready",
      environment: process.env.RAILWAY_ENVIRONMENT_NAME,
      revision: process.env.RAILWAY_GIT_COMMIT_SHA,
      dependencies: {
        database: "up",
      },
    });
  });

  const api = express.Router();
  api.use(requireAuth);

  api.use(workspaceApi);
  // Legacy global demo data must never be exposed to signed-in real accounts.
  api.get(['/patients', '/stats'], (_req, res) => {
    res.status(410).json({ error: 'Select a workspace to access records.' });
  });
  app.use("/api", api);

  // Vite middleware for development
  if (!config.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(config.appBaseDir, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

async function startServer() {
  // Single replica for now, so migrating on boot is safe. With several replicas,
  // move this to a Railway pre-deploy command (`npm run db:migrate`).
  await runMigrations();
  const sweep = () => cleanPendingDocuments().catch(() => console.warn('Document cleanup unavailable.'));
  void sweep();
  setInterval(sweep, 3600000).unref();
  if (!config.isProduction && process.env.SEED_DEMO_DATA === "true") {
    const seeded = await seedDemoPatientsIfEmpty();
    if (seeded > 0) console.log(`Seeded ${seeded} demo patients`);
  }
  console.log(`Database ready (${dbDriver})`);
  const app = await createApp();
  app.listen(config.port, config.host, () => {
    console.log(`Server running on http://localhost:${config.port}`);
  });
}

if (!config.isTest) {
  startServer().catch((error) => {
    console.error("Failed to start server", error);
    process.exit(1);
  });
}
