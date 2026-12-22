import { env } from "./config/env.js";
import { makeApp } from "./app.js";
import mongoose from "mongoose";
import cron from "node-cron";
import { scan } from "./services/monitoring.js";
import { Monitor, Incident, HealthCheck } from "./models/index.js";
async function start() {
  await mongoose.connect(env.MONGODB_URI);
  await Promise.all([Monitor.init(), Incident.init(), HealthCheck.init()]);
  const server = makeApp(env.CLIENT_URL).listen(env.PORT, () =>
    console.log("CloudPulse listening on", env.PORT),
  );
  let active: Promise<void> | undefined;
  const job = cron.schedule(
    "*/10 * * * * *",
    async () => {
      active = scan().catch(() => console.error("Monitor scan failed"));
      await active;
    },
    { noOverlap: true },
  );
  async function stop() {
    await job.stop();
    await Promise.all([
      active,
      new Promise((resolve) => server.close(resolve)),
    ]);
    await mongoose.disconnect();
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
start().catch(() => {
  console.error(
    "Startup failed. Check Atlas configuration and network access.",
  );
  process.exit(1);
});
