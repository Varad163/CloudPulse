import { Router } from "express";
import mongoose from "mongoose";
import { Monitor } from "../models/index.js";
import { id } from "../validators/input.js";
import { create, edit, remove } from "../controllers/monitors.js";
import { stats, chart, history } from "../controllers/history.js";
import { findMonitor, runCheck } from "../services/monitoring.js";
export const api = Router();
api.param("id", (req, res, next, value) => {
  id.parse(value);
  next();
});
api.get("/health", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ data: { ready } });
});
api.get("/monitors", async (req, res) => {
  res.json({ data: await Monitor.find().sort({ createdAt: -1 }) });
});
api.post("/monitors", async (req, res) => {
  res.status(201).json({ data: await create(req.body) });
});
api.get("/monitors/:id", async (req, res) => {
  res.json({ data: await findMonitor(req.params.id) });
});
api.patch("/monitors/:id", async (req, res) => {
  res.json({ data: await edit(req.params.id, req.body) });
});
api.delete("/monitors/:id", async (req, res) => {
  res.json({ data: await remove(req.params.id) });
});
api.patch("/monitors/:id/toggle", async (req, res) => {
  res.json({ data: await edit(req.params.id, {}, true) });
});
api.post("/monitors/:id/check", async (req, res) => {
  res.json({ data: await runCheck(req.params.id) });
});
for (const path of ["incidents", "health-checks"]) {
  api.get(["/" + path, "/monitors/:id/" + path], async (req, res) => {
    const monitorId = req.params.id ?? req.query.monitorId;
    if (req.params.id) await findMonitor(String(req.params.id));
    res.json({
      data: await history({ ...req.query, monitorId }, path === "incidents"),
    });
  });
}
api.get("/dashboard/stats", async (req, res) => {
  res.json({ data: await stats(id.optional().parse(req.query.monitorId)) });
});
api.get("/dashboard/response-times", async (req, res) => {
  res.json({ data: await chart(id.optional().parse(req.query.monitorId)) });
});
