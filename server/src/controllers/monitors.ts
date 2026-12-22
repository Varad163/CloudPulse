import mongoose from "mongoose";
import { Monitor, HealthCheck, Incident } from "../models/index.js";
import { exclusive, findMonitor } from "../services/monitoring.js";
import { destination } from "../services/probe.js";
import { input } from "../validators/input.js";
export async function create(body: unknown) {
  const data = input.parse(body);
  await destination(data.url);
  return Monitor.create({
    ...data,
    status: data.isEnabled === false ? "Paused" : "Pending",
  });
}
export function edit(id: string, body: unknown, toggle = false) {
  return exclusive(id, async () => {
    const m = await findMonitor(id);
    const data = toggle
      ? { isEnabled: !m.isEnabled }
      : input.partial().parse(body);
    if (data.url) await destination(data.url);
    if (
      (data.isEnabled !== undefined && data.isEnabled !== m.isEnabled) ||
      (data.url && data.url !== m.url)
    ) {
      m.status = (data.isEnabled ?? m.isEnabled) ? "Pending" : "Paused";
    }
    m.set(data);
    m.nextCheckAt = new Date();
    return m.save();
  });
}
export function remove(id: string) {
  return exclusive(id, async () => {
    await findMonitor(id);
    return mongoose.connection.transaction(async (session) => {
      await Monitor.deleteOne({ _id: id }, { session });
      await HealthCheck.deleteMany({ monitorId: id }, { session });
      await Incident.deleteMany({ monitorId: id }, { session });
      return { deleted: true };
    });
  });
}
