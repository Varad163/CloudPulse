import { beforeAll, afterAll, beforeEach, it, expect, vi } from "vitest";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import request from "supertest";
import mongoose from "mongoose";
import axios from "axios";
import { makeApp } from "../src/app.js";
import { Monitor, Incident, HealthCheck } from "../src/models/index.js";
import { scan } from "../src/services/monitoring.js";
vi.mock("node:dns/promises", () => ({
  lookup: async (host: string) => [
    { address: host === "example.org" ? "93.184.216.34" : host, family: 4 },
  ],
}));
const get = vi.spyOn(axios, "get");
let db: MongoMemoryReplSet;
const api = request(makeApp("http://localhost:5173"));
const path = "/api/monitors";
const valid = { name: "API", url: "https://example.org" };
beforeAll(async () => {
  db = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    replSet: { count: 1 },
  });
  await mongoose.connect(db.getUri());
  await Promise.all([Monitor.init(), Incident.init(), HealthCheck.init()]);
}, 180000);
beforeEach(async () => {
  get.mockReset();
  await Promise.all([
    Monitor.deleteMany(),
    HealthCheck.deleteMany(),
    Incident.deleteMany(),
  ]);
});
afterAll(async () => {
  await mongoose.disconnect();
  await db?.stop();
});
async function create() {
  const { body } = await api.post(path).send(valid).expect(201);
  expect(body.data.status).toBe("Pending");
  return path + "/" + body.data._id;
}
it("creates, updates, pauses and deletes", async () => {
  const url = await create();
  expect(
    (await api.patch(url).send({ interval: 1 }).expect(200)).body.data.interval,
  ).toBe(1);
  await api.patch(url + "/toggle").expect(200);
  await api.post(url + "/check").expect(409);
  await api.delete(url).expect(200);
  await api.get(url).expect(404);
});
it.each([
  "bad",
  "file:///etc",
  "http://localhost",
  "http://127.1",
  "https://10.0.0.5",
  "http://169.254.169.254",
  "http://[::1]",
  "http://[::ffff:127.0.0.1]",
])("rejects %s", async (url) => {
  await api
    .post(path)
    .send({ ...valid, url })
    .expect(400);
  expect(get).not.toHaveBeenCalled();
});
it("handles malformed ids and unknown routes", async () => {
  await api.get(path + "/bad").expect(400);
  await api.get("/api/missing").expect(404, { error: "Route not found" });
});
it("records outage once and resolves it with correct uptime", async () => {
  const url = await create();
  expect((await api.get("/api/dashboard/stats")).body.data.uptime).toBeNull();
  for (const status of [200, 503, 302, 204]) {
    get.mockResolvedValueOnce({ status });
    await api.post(url + "/check").expect(200);
    if (status === 302)
      expect(await Incident.countDocuments({ status: "Ongoing" })).toBe(1);
  }
  expect((await api.get(url + "/incidents")).body.data.items).toMatchObject([
    { status: "Resolved", reason: "HTTP 503", duration: expect.any(Number) },
  ]);
  expect((await api.get("/api/dashboard/stats")).body.data).toMatchObject({
    total: 1,
    Operational: 1,
    uptime: 50,
    checks: 4,
  });
  expect(
    (await api.get("/api/health-checks?status=Down&limit=1")).body.data.total,
  ).toBe(2);
});
it("times out and avoids duplicate scheduled work", async () => {
  const url = await create();
  await api.patch(url).send({ timeout: 500 }).expect(200);
  get.mockImplementation(() => new Promise(() => {}));
  await Promise.all([scan(), scan()]);
  await scan();
  expect(get).toHaveBeenCalledTimes(1);
  expect(await HealthCheck.findOne()).toMatchObject({
    errorMessage: "Request timed out",
    status: "Down",
  });
});
