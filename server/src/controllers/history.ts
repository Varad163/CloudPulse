import { Types } from "mongoose";
import { HealthCheck, Incident, Monitor } from "../models/index.js";
import { paging } from "../validators/input.js";
export async function history(query: unknown, incident: boolean) {
  const { page, limit, status, monitorId } = paging.parse(query);
  const filter = { ...(monitorId && { monitorId }), ...(status && { status }) };
  const collection = incident ? Incident : HealthCheck;
  const items = incident
    ? await Incident.find(filter)
        .sort({ startedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
    : await HealthCheck.find(filter)
        .sort({ checkedAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
  return { items, total: await collection.countDocuments(filter), page, limit };
}
const match = (id?: string) =>
  id ? { monitorId: new Types.ObjectId(id) } : {};
export async function stats(id?: string) {
  const counts: Record<string, number> = {
    Operational: 0,
    Down: 0,
    Pending: 0,
    Paused: 0,
  };
  for (const row of await Monitor.aggregate([
    { $match: id ? { _id: new Types.ObjectId(id) } : {} },
    { $group: { _id: "$status", n: { $sum: 1 } } },
  ]))
    counts[row._id] = row.n;
  const [summary] = await HealthCheck.aggregate([
    { $match: match(id) },
    {
      $group: {
        _id: null,
        checks: { $sum: 1 },
        successful: {
          $sum: { $cond: [{ $eq: ["$status", "Operational"] }, 1, 0] },
        },
        average: { $avg: "$responseTime" },
      },
    },
  ]);
  return {
    ...counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
    checks: summary?.checks ?? 0,
    average: summary ? Math.round(summary.average) : null,
    uptime: summary ? (100 * summary.successful) / summary.checks : null,
  };
}
export function chart(id?: string) {
  return HealthCheck.aggregate([
    { $match: match(id) },
    { $sort: { checkedAt: -1 } },
    { $limit: 60 },
    { $project: { responseTime: 1, checkedAt: 1 } },
    { $sort: { checkedAt: 1 } },
  ]);
}
