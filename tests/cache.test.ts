import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { CACHE_MS, clearCachedStats, readCachedStats, writeCachedStats } from "../lib/cache.ts";
import type { Stats } from "../lib/stats.ts";

// A tiny in-memory sessionStorage for Node.
class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); Object.defineProperty(this, k, { value: v, enumerable: true, configurable: true }); }
  removeItem(k: string) { this.m.delete(k); delete (this as Record<string, unknown>)[k]; }
}

beforeEach(() => {
  (globalThis as { sessionStorage?: unknown }).sessionStorage = new MemoryStorage();
});

const stats = (year: number) => ({ year, login: "tester" }) as unknown as Stats;

test("cached stats come back within 10 minutes", () => {
  writeCachedStats(stats(2025));
  assert.equal(readCachedStats(2025)?.login, "tester");
  assert.equal(readCachedStats(2024), null);
});

test("cached stats expire after 10 minutes", () => {
  writeCachedStats(stats(2025));
  assert.equal(readCachedStats(2025, Date.now() + CACHE_MS + 1), null);
});

test("signing out clears every cached year", () => {
  writeCachedStats(stats(2025));
  writeCachedStats(stats(2026));
  sessionStorage.setItem("unrelated", "keep");
  clearCachedStats();
  assert.equal(readCachedStats(2025), null);
  assert.equal(readCachedStats(2026), null);
  assert.equal(sessionStorage.getItem("unrelated"), "keep");
});

test("blocked storage never throws", () => {
  (globalThis as { sessionStorage?: unknown }).sessionStorage = undefined;
  assert.equal(readCachedStats(2025), null);
  assert.doesNotThrow(() => writeCachedStats(stats(2025)));
  assert.doesNotThrow(() => clearCachedStats());
});
