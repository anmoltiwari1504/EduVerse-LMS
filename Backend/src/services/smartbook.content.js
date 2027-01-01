// SmartBook page content: a block document (no HTML is ever stored).
// Only the node types, marks and values below are accepted. Anything else is rejected with a 400.
const { z } = require("zod");

const MAX_BLOCKS = 1000;
const MAX_INLINES_PER_BLOCK = 500;
const MAX_TEXT_CHARS = 200000; // total characters across the whole page
const HEX = /^#[0-9a-f]{6}$/i;
const ALIGN = z.enum(["left", "center", "right"]);

const safeLink = z
  .string()
  .max(2048)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  }, "Links must start with http:// or https://");

const marks = z
  .strictObject({
    bold: z.literal(true).optional(),
    italic: z.literal(true).optional(),
    underline: z.literal(true).optional(),
    highlight: z.string().regex(HEX, "Invalid highlight colour").optional(),
    color: z.string().regex(HEX, "Invalid text colour").optional(),
    link: safeLink.optional(),
  })
  .optional();

const inline = z.strictObject({
  text: z.string().max(2000),
  marks,
});

const inlines = z.array(inline).max(MAX_INLINES_PER_BLOCK);

const block = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("paragraph"), align: ALIGN.optional(), content: inlines }),
  z.strictObject({ type: z.literal("heading"), level: z.union([z.literal(1), z.literal(2), z.literal(3)]), align: ALIGN.optional(), content: inlines }),
  z.strictObject({ type: z.literal("bulletList"), items: z.array(z.strictObject({ content: inlines })).max(MAX_INLINES_PER_BLOCK) }),
  z.strictObject({ type: z.literal("orderedList"), items: z.array(z.strictObject({ content: inlines })).max(MAX_INLINES_PER_BLOCK) }),
  z.strictObject({ type: z.literal("checklist"), items: z.array(z.strictObject({ checked: z.boolean(), content: inlines })).max(MAX_INLINES_PER_BLOCK) }),
  z.strictObject({ type: z.literal("divider") }),
]);

const pageContent = z
  .strictObject({
    version: z.literal(1).default(1),
    blocks: z.array(block).max(MAX_BLOCKS),
  })
  .superRefine((doc, ctx) => {
    let total = 0;
    const count = (list) => list.forEach((inl) => (total += inl.text.length));
    for (const b of doc.blocks) {
      if (b.content) count(b.content);
      if (b.items) b.items.forEach((it) => count(it.content));
    }
    if (total > MAX_TEXT_CHARS) {
      ctx.addIssue({ code: "custom", message: `Page is too long (max ${MAX_TEXT_CHARS} characters)` });
    }
  });

const emptyParagraph = () => ({ type: "paragraph", content: [] });
const text = (t, marks) => (marks ? { text: t, marks } : { text: t });
const heading = (level, t) => ({ type: "heading", level, content: t ? [text(t)] : [] });
const listItem = (t = "") => ({ content: t ? [text(t)] : [] });

// Editable starting structures for each notebook template. Every template is real content, not an image.
const TEMPLATES = {
  blank: () => [emptyParagraph()],
  lecture: () => [
    heading(1, "Lecture title"),
    heading(2, "Key ideas"),
    { type: "bulletList", items: [listItem(), listItem()] },
    heading(2, "Questions"),
    { type: "checklist", items: [{ checked: false, content: [] }] },
  ],
  daily: () => [
    heading(1, "Today's plan"),
    { type: "checklist", items: [{ checked: false, content: [] }, { checked: false, content: [] }, { checked: false, content: [] }] },
    heading(2, "Notes"),
    emptyParagraph(),
  ],
  weekly: () => {
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const blocks = [heading(1, "This week")];
    for (const d of days) {
      blocks.push(heading(3, d));
      blocks.push({ type: "checklist", items: [{ checked: false, content: [] }] });
    }
    return blocks;
  },
  project: () => [
    heading(1, "Project goal"),
    emptyParagraph(),
    heading(2, "Milestones"),
    { type: "checklist", items: [{ checked: false, content: [] }, { checked: false, content: [] }, { checked: false, content: [] }] },
    heading(2, "Notes"),
    emptyParagraph(),
  ],
  journal: () => [heading(1, "Journal"), emptyParagraph(), emptyParagraph()],
};

const templateContent = (template) => ({
  version: 1,
  blocks: (TEMPLATES[template] || TEMPLATES.blank)(),
});

module.exports = {
  pageContent,
  templateContent,
  TEMPLATE_NAMES: Object.keys(TEMPLATES),
  MAX_BLOCKS,
  MAX_TEXT_CHARS,
};
