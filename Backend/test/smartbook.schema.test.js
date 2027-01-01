const test = require("node:test");
const assert = require("node:assert/strict");
const s = require("../src/validators/smartbook.schema");

test("notebook create needs a title and defaults the template", () => {
  assert.equal(s.notebookCreate.safeParse({}).success, false);
  const r = s.notebookCreate.parse({ title: "  Physics  " });
  assert.equal(r.title, "Physics");
  assert.equal(r.template, "blank");
});

test("notebook update rejects empty and unknown fields", () => {
  assert.equal(s.notebookUpdate.safeParse({}).success, false);
  assert.equal(s.notebookUpdate.safeParse({ owner: "someone-else" }).success, false);
  assert.equal(s.notebookUpdate.safeParse({ archived: true }).success, true);
});

test("cover colour must be a hex colour", () => {
  assert.equal(s.notebookCreate.safeParse({ title: "x", coverColor: "red" }).success, false);
  assert.equal(s.notebookCreate.safeParse({ title: "x", coverColor: "#A1b2C3" }).success, true);
});

test("page content save needs baseRevision", () => {
  const content = { version: 1, blocks: [] };
  assert.equal(s.pageContentSave.safeParse({ content }).success, false);
  assert.equal(s.pageContentSave.safeParse({ content, baseRevision: 0 }).success, true);
  assert.equal(s.pageContentSave.safeParse({ content, baseRevision: -1 }).success, false);
});

test("ids must be Mongo ObjectIds", () => {
  assert.equal(s.objectId.safeParse("not-an-id").success, false);
  assert.equal(s.objectId.safeParse("64b7f0c2a1b2c3d4e5f60718").success, true);
});

test("task status only accepts pending or completed", () => {
  assert.equal(s.taskStatus.safeParse({ status: "done" }).success, false);
  assert.equal(s.taskStatus.safeParse({ status: "completed" }).success, true);
});

test("task dates must be ISO date-times and become Date values", () => {
  const r = s.taskCreate.parse({
    listId: "64b7f0c2a1b2c3d4e5f60718", title: "Read ch.3", dueDate: "2027-01-05T10:00:00.000Z",
  });
  assert.ok(r.dueDate instanceof Date);
  assert.equal(s.taskCreate.safeParse({ listId: "64b7f0c2a1b2c3d4e5f60718", title: "x", dueDate: "tomorrow" }).success, false);
});

test("task priority is limited to low, medium, high", () => {
  assert.equal(s.taskCreate.safeParse({ listId: "64b7f0c2a1b2c3d4e5f60718", title: "x", priority: "urgent" }).success, false);
});

test("planner dates must be YYYY-MM-DD and planned minutes are bounded", () => {
  assert.equal(s.planRange.safeParse({ from: "2027-01-01", to: "01/31/2027" }).success, false);
  assert.equal(s.planCreate.safeParse({ date: "2027-01-01", title: "x", plannedMinutes: 2000 }).success, false);
  assert.equal(s.planCreate.safeParse({ date: "2027-01-01", title: "x", plannedMinutes: 45 }).success, true);
});

test("planner stats accept a timezone offset and default it to UTC", () => {
  const r = s.planStatsQuery.parse({ from: "2027-01-01", to: "2027-01-07", tz: "330" });
  assert.equal(r.tz, 330);
  assert.equal(s.planStatsQuery.parse({ from: "2027-01-01", to: "2027-01-07" }).tz, 0);
});

test("preferences only accept allowed values", () => {
  assert.equal(s.preferencesUpdate.safeParse({ fontSize: 13 }).success, false);
  assert.equal(s.preferencesUpdate.safeParse({ fontFamily: "comic" }).success, false);
  assert.equal(s.preferencesUpdate.safeParse({ fontSize: 18, pageBackground: "white" }).success, true);
});
