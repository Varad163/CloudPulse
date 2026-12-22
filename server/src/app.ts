import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { api } from "./routes/api.js";
import { errors } from "./middleware/errors.js";
export function makeApp(origin: string) {
  const app = express();
  app.use(
    helmet(),
    cors({ origin }),
    rateLimit({
      windowMs: 60000,
      limit: 240,
      message: { error: "Too many requests" },
    }),
    express.json({ limit: "16kb" }),
  );
  app.use("/api", api);
  app.use((req, res) => {
    res.status(404).json({ error: "Route not found" });
  });
  app.use(errors);
  return app;
}
