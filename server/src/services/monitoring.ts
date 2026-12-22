import mongoose from "mongoose";
import limit from "p-limit";
import { Monitor, Incident, HealthCheck } from "../models/index.js";
import { Fault } from "../middleware/errors.js";
import { probe } from "./probe.js";
const pool = limit(6);
const busy = new Set<string>();
export async function exclusive<T>(id: string, action: () => Promise<T>) {
  const key = id.toLowerCase();
  if (busy.has(key)) throw new Fault(409, "Monitor busy. Try again shortly.");
  busy.add(key);
  try {
    return await action();
  } finally {
    busy.delete(key);
  }
}
export async function findMonitor(id: string) {
  const m = await Monitor.findById(id);
  if (!m) throw new Fault(404, "Monitor not found");
  return m;
}
export function runCheck(id: string, scheduled = false) {
  return exclusive(id, () =>
    pool(async () => {
      const m = await findMonitor(id);
      if (!m.isEnabled) throw new Fault(409, "Resume monitoring first");
      if (scheduled && m.nextCheckAt > new Date()) return;
      const result = await probe(m.url, m.timeout);
      const monitorId = m._id;
      return mongoose.connection.transaction(async (session) => {
        const [check] = await HealthCheck.create([{ monitorId, ...result }], {
          session,
        });
        await Monitor.updateOne(
          { _id: monitorId },
          {
            status: result.status,
            lastCheckedAt: result.checkedAt,
            nextCheckAt: new Date(+result.checkedAt + m.interval * 60000),
            lastResponseTime: result.responseTime,
            lastStatusCode: result.statusCode,
          },
          { session },
        );
        const open = { monitorId, status: "Ongoing" };
        if (result.status === "Down") {
          await Incident.updateOne(
            open,
            {
              $setOnInsert: {
                startedAt: result.checkedAt,
                reason: result.errorMessage,
              },
            },
            { session, upsert: true },
          );
        } else {
          await Incident.updateOne(
            open,
            [
              {
                $set: {
                  status: "Resolved",
                  resolvedAt: result.checkedAt,
                  duration: { $subtract: [result.checkedAt, "$startedAt"] },
                },
              },
            ],
            { session },
          );
        }
        return check;
      });
    }),
  );
}
export async function scan() {
  const due = await Monitor.find({
    isEnabled: true,
    nextCheckAt: { $lte: new Date() },
  })
    .sort({ nextCheckAt: 1 })
    .limit(60)
    .select("_id");
  await Promise.all(
    due.map((m) =>
      runCheck(String(m._id), true).catch((e) => {
        if (!(e instanceof Fault))
          console.error("Check persistence failed", e.name);
      }),
    ),
  );
}
