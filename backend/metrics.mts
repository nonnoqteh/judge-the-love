import { Counter, Gauge, Histogram, Registry } from "@prometheus-io/client";
import { timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { ApiError } from "./validation.mts";

export function metrics(
  app: FastifyInstance,
  token: string,
  active: () => number,
) {
  const registry = new Registry();
  const registers = [registry];
  const requests = new Counter({
    name: "mewo_http_requests_total",
    help: "Completed API requests",
    labelNames: ["method", "route", "status"] as const,
    registers,
  });
  const searches = new Counter({
    name: "mewo_story_search_total",
    help: "Story searches by HTTP status without search terms",
    labelNames: ["status"] as const,
    registers,
  });
  const latency = new Histogram({
    name: "mewo_http_duration_seconds",
    help: "End-to-end API response time",
    labelNames: ["method", "route"] as const,
    registers,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  });
  new Gauge({
    name: "mewo_api_active",
    help: "API requests in progress",
    registers,
    collect() {
      this.set(active());
    },
  });
  app.addHook("onResponse", async (req, res) => {
    // Only the registered route template. Never use raw user-supplied paths or query strings.
    const route = req.routeOptions.url;
    if (!route?.startsWith("/api/")) return;
    const labels = { method: req.method, route };
    if (
      route === "/api/stories" &&
      req.method === "GET" &&
      (req.query as { q?: string })?.q !== undefined
    ) {
      searches.inc({ status: String(res.statusCode) });
    }
    requests.inc({ ...labels, status: String(res.statusCode) });
    latency.observe(labels, res.elapsedTime / 1000);
  });
  const expected = Buffer.from("Bearer " + token);
  app.get("/metrics", async (req, res) => {
    const auth = Buffer.from(req.headers.authorization ?? "");
    if (auth.length !== expected.length || !timingSafeEqual(auth, expected))
      throw new ApiError(401, "METRICS_REQUIRED", "دسترسی پایش لازم است.");
    return res.type(registry.contentType).send(await registry.metrics());
  });
}
