import assert from "node:assert/strict";
import { saverAt, within } from "../src/deck/idle.ts";
import { elapsed } from "../src/widgets/clocks.ts";

const at = (h, m = 0) => new Date(2026, 0, 1, h, m);
assert.ok(within(at(23), "23:00", "07:00") && within(at(3), "23:00", "07:00") && within(at(6, 59), "23:00", "07:00"), "a range across midnight");
assert.ok(!within(at(7), "23:00", "07:00") && !within(at(22, 59), "23:00", "07:00"), "the end is outside");
assert.ok(within(at(12), "09:00", "18:00") && !within(at(18), "09:00", "18:00") && !within(at(8), "09:00", "18:00"), "a range within a day");

const idle = { seconds: 90, level: 0.6 };
assert.equal(saverAt(idle, at(12)), "dim", "a deck from before screensavers only dims");
assert.equal(saverAt({ ...idle, mode: "photos" }, at(12)), "photos");
const night = { ...idle, mode: "photos", night: { mode: "black", from: "23:00", to: "07:00" } };
assert.equal(saverAt(night, at(12)), "photos");
assert.equal(saverAt(night, at(1)), "black");
assert.equal(saverAt(night, at(12), "clock"), "clock", "a screen's own choice replaces the day");
assert.equal(saverAt(night, at(1), "clock"), "black", "the night wins on every screen");

// Time gone by, counted on the wall clock. 29 February 2028 is a Tuesday.
const wall = (y, m, d, h = 0) => Date.UTC(y, m - 1, d, h) / 60000;
assert.deepEqual(elapsed("day", wall(2028, 2, 29, 18)), { done: 0.75, total: 24, cols: 6 });
assert.deepEqual(elapsed("week", wall(2028, 2, 28)), { done: 0, total: 7, cols: 7 }, "a week starts on Monday");
assert.equal(elapsed("week", wall(2028, 3, 5, 12)).done, 6.5 / 7, "and ends with Sunday, across a month");
assert.deepEqual(elapsed("month", wall(2028, 2, 29)), { done: 28 / 29, total: 29, cols: 7 }, "a leap February");
assert.equal(elapsed("year", wall(2028, 12, 31)).total, 366);
console.log("idle: ok");
