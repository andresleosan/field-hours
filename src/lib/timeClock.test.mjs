import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const esbuild = await import(pathToFileURL(require.resolve("esbuild", { paths: [dirname(require.resolve("lovable-tagger"))] })).href);
const out = await esbuild.build({ entryPoints: [fileURLToPath(new URL("./timeClock.ts", import.meta.url))], bundle: true, format: "esm", platform: "neutral", write: false });
const { formatCalendarDate, formatRecordedDateTime, formatWorkedDuration, workedTodayMinutes } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString("base64")}`);

test("E13: the worked-time counter stops 24 hours after clock-in", () => {
  const events = [{ id: "1", type: "clock_in", at: "2026-09-25T08:00:00.000Z" }];
  assert.equal(formatWorkedDuration(events, "working", Date.parse("2026-09-25T10:30:00.000Z")), "2h 30m");
  assert.equal(formatWorkedDuration(events, "working", Date.parse("2026-09-27T08:00:00.000Z")), "24h 00m");
});

test("worked today adds the finished shifts of the day to the one on screen, each of them once", () => {
  const timezone = "Pacific/Auckland";
  const now = Date.parse("2026-12-31T04:00:00.000Z"); // 17:00 of the 31st in Auckland.
  const recorded = (id, work_date, net_minutes, state = "complete") => ({ id, work_date, net_minutes, state });
  const onScreen = (id, state, ...times) => ({
    id,
    state,
    events: times.map((at, index) => ({ id: at, type: ["clock_in", "clock_out"][index], at: `2026-12-${at}:00.000Z` })),
  });
  const nothing = onScreen("new-shift", "off_shift");
  const worked = (history, shifts) => workedTodayMinutes(history, shifts, timezone, now);

  assert.equal(worked([], [nothing]), 0);
  assert.equal(worked([recorded("a", "2026-12-31", 480), recorded("old", "2026-12-30", 500)], [nothing]), 480);

  // A second shift starts from what is already worked; the history also lists it while it is open.
  const second = onScreen("b", "working", "31T03:30");
  assert.equal(worked([recorded("a", "2026-12-31", 480), recorded("b", "2026-12-31", 30, "working")], [second]), 510);

  // Just finished: it counts before the history brings it, and only once afterwards.
  const finished = onScreen("b", "complete", "31T03:00", "31T03:45");
  assert.equal(worked([recorded("a", "2026-12-31", 480)], [finished, nothing]), 525);
  assert.equal(worked([recorded("a", "2026-12-31", 480)], [finished, finished]), 525);
  assert.equal(worked([recorded("a", "2026-12-31", 480), recorded("b", "2026-12-31", 45)], [finished, nothing]), 525);

  // It began yesterday: its own time while it is open, and no longer today's once it is finished.
  assert.equal(worked([recorded("a", "2026-12-31", 60)], [onScreen("night", "working", "30T10:00")]), 60 + 18 * 60);
  assert.equal(worked([recorded("a", "2026-12-31", 60)], [onScreen("night", "complete", "30T10:00", "30T18:00"), nothing]), 60);
});

test("dates are written as in each language: 31 Dec 2026 in British English", () => {
  assert.equal(formatCalendarDate("2026-12-31", "en"), "31 Dec 2026");
  assert.equal(formatCalendarDate("2026-12-31", "es"), "31 dic 2026");
  assert.equal(formatCalendarDate("2026-12-31", "pt"), "31/12/2026");
  assert.equal(formatRecordedDateTime("2026-12-31T14:30:00.000Z", "Europe/Jersey", "en"), "31 Dec 2026, 14:30");
});
