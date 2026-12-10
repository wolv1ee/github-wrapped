import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeStats, yearShape, compareLabel, peakHour, localHours, safeTimeZone, clockPersona, formatHour, starsLine, prMergedFact,
} from "../lib/stats.ts";
import { countStarsGained, defaultYear, parseYear, previousRange } from "../lib/github.ts";
import { fakeYear } from "./helpers.ts";

test("longest streak finds the longest run and its dates", () => {
  // Active on days 10-14 (5 days) and 40-41 (2 days).
  const s = computeStats(fakeYear(2023, (i) => ((i >= 10 && i <= 14) || i === 40 || i === 41 ? 3 : 0)), 2023);
  assert.equal(s.longestStreak.length, 5);
  assert.equal(s.longestStreak.start, "2023-01-11");
  assert.equal(s.longestStreak.end, "2023-01-15");
  assert.equal(s.activeDays, 7);
});

test("a past year never reports a 'current' streak, even if it ended on one", () => {
  const s = computeStats(fakeYear(2023, () => 2), 2023);
  assert.equal(s.longestStreak.length, 365);
  assert.equal(s.currentStreak, 0);
});

test("a quiet year has zeros and the Lurker personality", () => {
  const s = computeStats(fakeYear(2019, () => 0), 2019);
  assert.equal(s.total, 0);
  assert.equal(s.longestStreak.length, 0);
  assert.equal(s.busiestDay.count, 0);
  assert.equal(s.persona.title, "The Lurker");
  assert.equal(s.joinedYear, 2021);
});

test("levels: zero days are level 0, the busiest days are level 4", () => {
  const s = computeStats(fakeYear(2023, (i) => i % 10), 2023);
  for (const d of s.days) if (d.count === 0) assert.equal(d.level, 0);
  const max = Math.max(...s.days.map((d) => d.count));
  for (const d of s.days) if (d.count === max) assert.equal(d.level, 4);
});

test("weekday and month totals add up to the calendar total", () => {
  const s = computeStats(fakeYear(2024, (i) => (i * 7) % 5), 2024);
  assert.equal(s.weekdayTotals.reduce((a, b) => a + b, 0), s.total);
  assert.equal(s.monthTotals.reduce((a, b) => a + b, 0), s.total);
});

test("yearShape: busier second half reads 'up', busier first half reads 'down'", () => {
  const up = computeStats(fakeYear(2023, (_, d) => (d >= "2023-07-01" ? 5 : 1)), 2023);
  assert.equal(yearShape(up).arc, "up");
  const down = computeStats(fakeYear(2023, (_, d) => (d < "2023-07-01" ? 5 : 1)), 2023);
  assert.equal(yearShape(down).arc, "down");
  const flat = computeStats(fakeYear(2023, () => 2), 2023);
  assert.equal(yearShape(flat).arc, "steady");
});

test("yearShape: the quietest month is never also the biggest, and zero months are found", () => {
  const s = computeStats(fakeYear(2023, (_, d) => (d.startsWith("2023-08") ? 0 : d.startsWith("2023-10") ? 9 : 2)), 2023);
  const shape = yearShape(s);
  assert.deepEqual(shape.quiet, { month: 7, count: 0 }); // August off
  assert.equal(s.bestMonth.month, 9); // October
});

test("compareLabel matches the comparison slide in every case", () => {
  const base = { prevYear: 2024 };
  assert.equal(compareLabel({ ...base, total: 10, prevTotal: null }), null);
  assert.deepEqual(compareLabel({ ...base, total: 0, prevTotal: 0 }), null);
  assert.deepEqual(compareLabel({ ...base, total: 50, prevTotal: 0 }), { text: "Up from 0 in 2024", up: true });
  assert.deepEqual(compareLabel({ ...base, total: 166, prevTotal: 4 }), { text: "Up from 4 in 2024", up: true });
  assert.deepEqual(compareLabel({ ...base, total: 110, prevTotal: 100 }), { text: "+10% vs 2024", up: true });
  assert.deepEqual(compareLabel({ ...base, total: 88, prevTotal: 100 }), { text: "–12% vs 2024", up: false });
  assert.deepEqual(compareLabel({ ...base, total: 102, prevTotal: 100 }), { text: "Steady vs 2024", up: true });
});

test("peak hour looks at 3-hour windows and wraps around midnight", () => {
  const hours = Array(24).fill(0);
  hours[23] = 5;
  hours[0] = 6;
  hours[1] = 5;
  hours[14] = 8; // one busy hour loses to a busy late-night window
  assert.equal(peakHour(hours), 0);
});

test("commit hours use the viewer's time zone, including daylight saving", () => {
  const winter = "2026-01-15T03:00:00Z"; // 10 PM the night before in Detroit (UTC-5)
  const summer = "2026-07-15T03:00:00Z"; // 11 PM in Detroit (UTC-4)
  assert.equal(localHours([winter], "America/Detroit")[22], 1);
  assert.equal(localHours([summer], "America/Detroit")[23], 1);
  assert.equal(localHours([winter], "UTC")[3], 1);
  assert.equal(localHours(["not a date"], "UTC").reduce((a, b) => a + b, 0), 0);
});

test("safeTimeZone only lets real IANA zones through", () => {
  assert.equal(safeTimeZone("America/Detroit"), "America/Detroit");
  assert.equal(safeTimeZone("Not/AZone"), undefined);
  assert.equal(safeTimeZone("<script>"), undefined);
  assert.equal(safeTimeZone("x".repeat(65)), undefined);
  assert.equal(safeTimeZone(null), undefined);
});

test("clock personalities and hour labels", () => {
  assert.equal(clockPersona(22).title, "a night owl");
  assert.equal(clockPersona(2).title, "a night owl");
  assert.equal(clockPersona(6).title, "an early bird");
  assert.equal(clockPersona(10).title, "a morning person");
  assert.equal(clockPersona(14).title, "an afternoon builder");
  assert.equal(clockPersona(19).title, "an evening coder");
  assert.equal(formatHour(0), "12 AM");
  assert.equal(formatHour(12), "12 PM");
  assert.equal(formatHour(23), "11 PM");
});

test("last year's range: same stretch for the current year, full year otherwise", () => {
  const now = new Date(Date.UTC(2026, 11, 9, 15));
  const current = previousRange(2026, now);
  assert.equal(current.from.toISOString().slice(0, 10), "2025-01-01");
  assert.equal(current.to.toISOString().slice(0, 10), "2025-12-09");
  const past = previousRange(2024, now);
  assert.equal(past.to.toISOString().slice(0, 10), "2023-12-31");
});

test("last year's range on Feb 29 stops at Feb 28 instead of rolling into March", () => {
  const leap = previousRange(2028, new Date(Date.UTC(2028, 1, 29, 12)));
  assert.equal(leap.to.toISOString().slice(0, 10), "2027-02-28");
});

test("the card's PR stat only says 'x of y' when every PR was looked at", () => {
  assert.deepEqual(prMergedFact({ opened: 64, counted: 64, merged: 57, biggest: null }, 64), ["PRs merged", "57 of 64"]);
  // 150 opened, only the last 100 looked at: 80 of those merged is 80%, not "80 of 150".
  assert.deepEqual(prMergedFact({ opened: 150, counted: 100, merged: 80, biggest: null }, 150), ["PRs merged", "80%"]);
  assert.deepEqual(prMergedFact(null, 12), ["Pull requests", "12"]);
  // GitHub said 5 were opened but returned none to look at: show the count, not "0%".
  assert.deepEqual(prMergedFact({ opened: 5, counted: 0, merged: 0, biggest: null }, 5), ["Pull requests", "5"]);
});

test("stars gained: counts the year, and knows when it is only a lower bound", () => {
  const star = (d: string) => ({ starredAt: `${d}T12:00:00Z` });
  const small = [star("2026-03-01"), star("2025-06-01"), star("2024-01-01")];
  assert.deepEqual(countStarsGained([small], 2025), { count: 1, atLeast: false });
  // A full page of 100 stars that all came after the year: older 2025 stars were cut off.
  const busy = Array.from({ length: 100 }, () => star("2026-05-01"));
  assert.deepEqual(countStarsGained([busy, small], 2025), { count: 1, atLeast: true });
  // A full page that reaches back before the year saw all of that year's stars.
  const reachesBack = [...Array.from({ length: 99 }, () => star("2025-05-01")), star("2024-12-31")];
  assert.deepEqual(countStarsGained([reachesBack], 2025), { count: 99, atLeast: false });
});

test("the stars line names the right year and says 'at least' when it has to", () => {
  assert.equal(starsLine({ starsGained: 46, starsAtLeast: false, year: 2026 }, 2026), "Your public repositories picked up 46 new stars this year.");
  assert.equal(starsLine({ starsGained: 1, starsAtLeast: false, year: 2025 }, 2026), "Your public repositories picked up 1 new star in 2025.");
  assert.equal(starsLine({ starsGained: 120, starsAtLeast: true, year: 2024 }, 2026), "Your public repositories picked up at least 120 new stars in 2024.");
  assert.equal(starsLine({ starsGained: 0, starsAtLeast: false, year: 2026 }, 2026), null);
});

test("one month of data is never called a sprint", () => {
  const raw = fakeYear(2026, () => 2);
  const cal = raw.contributionsCollection.contributionCalendar;
  cal.weeks = cal.weeks
    .map((w) => ({ contributionDays: w.contributionDays.filter((d) => d.date < "2026-02-01") }))
    .filter((w) => w.contributionDays.length);
  const s = computeStats(raw, 2026);
  assert.equal(s.monthsCovered, 1);
  assert.notEqual(s.persona.title, "The Sprinter");
});

test("the polyglot line uses the real language count", () => {
  // Weekdays only, every other day: no long streak, no weekend work, spread over the year.
  const raw = fakeYear(2025, (i, date) => {
    const wd = new Date(date).getUTCDay();
    return wd > 0 && wd < 6 && i % 2 === 0 ? 1 : 0;
  });
  const langs = ["Go", "Rust", "Python", "TypeScript", "Ruby", "Elixir", "Zig"];
  raw.contributionsCollection.commitContributionsByRepository = [{
    contributions: { totalCount: 70 },
    repository: {
      nameWithOwner: "t/r", url: "", isPrivate: false, stargazerCount: 0, primaryLanguage: null,
      languages: { totalSize: 700, edges: langs.map((name) => ({ size: 100, node: { name, color: null } })) },
    },
  }];
  const s = computeStats(raw, 2025);
  assert.equal(s.persona.title, "The Polyglot");
  assert.match(s.persona.line, /^7 languages/);
});

test("January opens on the year that just ended; from February on, the current year", () => {
  assert.equal(defaultYear(new Date(Date.UTC(2027, 0, 1, 9))), 2026);
  assert.equal(defaultYear(new Date(Date.UTC(2027, 0, 31, 23))), 2026);
  assert.equal(defaultYear(new Date(Date.UTC(2027, 1, 1))), 2027);
  assert.equal(defaultYear(new Date(Date.UTC(2026, 11, 10))), 2026);
  const jan = new Date(Date.UTC(2027, 0, 5));
  assert.equal(parseYear(null, jan), 2026);
  assert.equal(parseYear("2027", jan), 2027); // the new year can still be asked for
  assert.equal(parseYear("2028", jan), 2026); // the future can't
  assert.equal(parseYear("2007", jan), 2026);
  assert.equal(parseYear(["2020", "2021"], jan), 2020);
});
