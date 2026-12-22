import { Schema, model } from "mongoose";
const monitor = new Schema(
  {
    name: { type: String, required: true },
    url: { type: String, required: true },
    description: { type: String, default: "" },
    interval: { type: Number, default: 5 },
    timeout: { type: Number, default: 5000 },
    isEnabled: { type: Boolean, default: true },
    status: { type: String, default: "Pending" },
    lastCheckedAt: Date,
    nextCheckAt: { type: Date, default: Date.now },
    lastResponseTime: Number,
    lastStatusCode: Number,
  },
  { timestamps: true },
);
monitor.index({ isEnabled: 1, nextCheckAt: 1 });
export const Monitor = model("Monitor", monitor);
const monitorId = {
  type: Schema.Types.ObjectId,
  ref: "Monitor",
  required: true,
} as const;
const check = new Schema({
  monitorId,
  status: String,
  statusCode: Number,
  responseTime: Number,
  errorMessage: String,
  checkedAt: { type: Date, expires: 2592000 },
});
check.index({ monitorId: 1, checkedAt: -1 });
check.index({ checkedAt: -1 });
export const HealthCheck = model("HealthCheck", check);
const incident = new Schema(
  {
    monitorId,
    status: String,
    startedAt: Date,
    resolvedAt: Date,
    reason: String,
    duration: Number,
  },
  { timestamps: true },
);
incident.index(
  { monitorId: 1 },
  { unique: true, partialFilterExpression: { status: "Ongoing" } },
);
incident.index({ startedAt: -1 });
export const Incident = model("Incident", incident);
