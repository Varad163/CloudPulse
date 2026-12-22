import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import ip from "ipaddr.js";
import axios from "axios";
import { Fault } from "../middleware/errors.js";

export async function destination(raw: string) {
  const url = new URL(raw);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const reject = new Fault(
    400,
    "Use a publicly reachable HTTP or HTTPS URL without credentials",
  );
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    /(^|\.)localhost\.?$/i.test(host) ||
    host === "168.63.129.16"
  )
    throw reject;
  const addresses = await lookup(host, { all: true }).catch(() => {
    throw reject;
  });
  for (const { address } of addresses) {
    const parsed = ip.parse(address);
    if (
      parsed.range() !== "unicast" ||
      address === "168.63.129.16" ||
      (parsed.kind() === "ipv6" && !/^[23]/.test(parsed.toNormalizedString()))
    )
      throw reject;
  }
  if (!addresses.length) throw reject;
  return addresses[0];
}
async function request(url: string, timeout: number, signal: AbortSignal) {
  const { address, family } = await destination(url);
  signal.throwIfAborted();
  // Use the original hostname for Host and TLS, with a pinned socket address.
  const options: http.AgentOptions = {
    keepAlive: false,
    family,
    lookup: (_host, _opts, done) => done(null, address, family),
  };
  const response = await axios.get(url, {
    httpAgent: new http.Agent(options),
    httpsAgent: new https.Agent(options),
    proxy: false,
    maxRedirects: 0,
    maxContentLength: 2 * 1024 * 1024,
    decompress: false,
    timeout,
    signal,
    validateStatus: () => true,
  });
  return response.status;
}
export async function probe(url: string, timeout: number) {
  const start = performance.now();
  const signal = AbortSignal.timeout(timeout);
  let statusCode: number | null = null,
    errorMessage = "";
  try {
    statusCode = await Promise.race([
      request(url, timeout, signal),
      new Promise<never>((_, reject) =>
        signal.addEventListener("abort", () => reject(new Error("timeout")), {
          once: true,
        }),
      ),
    ]);
    if (statusCode < 200 || statusCode >= 300)
      errorMessage = "HTTP " + statusCode;
  } catch (e) {
    errorMessage =
      signal.aborted ||
      (axios.isAxiosError(e) &&
        ["ECONNABORTED", "ETIMEDOUT"].includes(e.code ?? ""))
        ? "Request timed out"
        : e instanceof Fault
          ? "Destination blocked or unresolved"
          : "Connection or response failed";
  }
  return {
    checkedAt: new Date(),
    responseTime: Math.round(performance.now() - start),
    statusCode,
    errorMessage,
    status: errorMessage ? "Down" : "Operational",
  };
}
