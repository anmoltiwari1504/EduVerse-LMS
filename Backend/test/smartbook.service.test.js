const test = require("node:test");
const assert = require("node:assert/strict");
const { dayStart, dayEnd, sortTasks } = require("../src/services/smartbook.service");

test("day boundaries follow the student's timezone offset", () => {
  // 2027-01-01 00:00 in IST (UTC+5:30) is 2026-12-31T18:30Z
  assert.equal(dayStart("2027-01-01", 330).toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(dayEnd("2027-01-01", 330).toISOString(), "2027-01-01T18:29:59.999Z");
  // UTC default
  assert.equal(dayStart("2027-01-01").toISOString(), "2027-01-01T00:00:00.000Z");
});

test("tasks sort by due date with undated tasks last", () => {
  const tasks = [
    { title: "none", dueDate: null, priority: "low", createdAt: new Date(1) },
    { title: "later", dueDate: new Date("2027-02-01"), priority: "low", createdAt: new Date(2) },
    { title: "sooner", dueDate: new Date("2027-01-01"), priority: "low", createdAt: new Date(3) },
  ];
  assert.deepEqual(sortTasks([...tasks], "due").map((t) => t.title), ["sooner", "later", "none"]);
});

test("tasks sort by priority, then due date", () => {
  const tasks = [
    { title: "low", priority: "low", dueDate: new Date("2027-01-01"), createdAt: new Date(1) },
    { title: "high-late", priority: "high", dueDate: new Date("2027-03-01"), createdAt: new Date(2) },
    { title: "high-early", priority: "high", dueDate: new Date("2027-02-01"), createdAt: new Date(3) },
  ];
  assert.deepEqual(sortTasks([...tasks], "priority").map((t) => t.title), ["high-early", "high-late", "low"]);
});
