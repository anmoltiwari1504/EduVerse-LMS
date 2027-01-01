const test = require("node:test");
const assert = require("node:assert/strict");
const { pageContent, templateContent, TEMPLATE_NAMES } = require("../src/services/smartbook.content");

const doc = (blocks) => ({ version: 1, blocks });
const para = (text, marks) => ({ type: "paragraph", content: [marks ? { text, marks } : { text }] });

test("every template produces valid, editable block content", () => {
  for (const name of TEMPLATE_NAMES) {
    const parsed = pageContent.safeParse(templateContent(name));
    assert.equal(parsed.success, true, `template ${name} should validate`);
    assert.ok(parsed.data.blocks.length > 0, `template ${name} should have blocks`);
  }
});

test("accepts supported node types and marks", () => {
  const r = pageContent.safeParse(doc([
    { type: "heading", level: 2, align: "center", content: [{ text: "Hi", marks: { bold: true, color: "#ff0000" } }] },
    para("link", { link: "https://example.com/path?x=1", underline: true, highlight: "#fef08a" }),
    { type: "bulletList", items: [{ content: [{ text: "a" }] }] },
    { type: "orderedList", items: [{ content: [] }] },
    { type: "checklist", items: [{ checked: true, content: [{ text: "done" }] }] },
    { type: "divider" },
  ]));
  assert.equal(r.success, true, r.error?.message);
});

test("rejects unknown block types (no raw HTML or scripts can be stored)", () => {
  assert.equal(pageContent.safeParse(doc([{ type: "script", content: [] }])).success, false);
  assert.equal(pageContent.safeParse(doc([{ type: "html", html: "<img onerror=x>" }])).success, false);
});

test("rejects unknown marks and unsafe links", () => {
  assert.equal(pageContent.safeParse(doc([para("x", { onclick: "alert(1)" })])).success, false);
  assert.equal(pageContent.safeParse(doc([para("x", { link: "javascript:alert(1)" })])).success, false);
  assert.equal(pageContent.safeParse(doc([para("x", { link: "data:text/html,hi" })])).success, false);
  assert.equal(pageContent.safeParse(doc([para("x", { color: "red" })])).success, false);
});

test("rejects extra keys on blocks (mass-assignment guard)", () => {
  assert.equal(pageContent.safeParse(doc([{ type: "paragraph", content: [], ownerId: "x" }])).success, false);
});

test("rejects pages over the size limit", () => {
  const big = "a".repeat(2000);
  const blocks = Array.from({ length: 120 }, () => ({ type: "paragraph", content: [{ text: big }] }));
  assert.equal(pageContent.safeParse(doc(blocks)).success, false);
});
