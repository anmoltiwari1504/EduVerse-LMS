// Converts between the editor DOM and the stored block document (see backend services/smartbook.content.js).
// Only the tags below are read. Everything else becomes plain text, so nothing unsafe is ever stored.
// Rendering goes through DOM APIs (createElement / textContent), never innerHTML.

const HEX = /^#[0-9a-f]{6}$/i;

const toHex = (value) => {
  if (!value) return null;
  if (HEX.test(value)) return value.toLowerCase();
  const m = /rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(value);
  if (!m) return null;
  return "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("");
};

const safeHref = (href) => {
  try {
    const u = new URL(href);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
};

const alignOf = (el) => {
  const a = el.style?.textAlign || el.getAttribute?.("data-align");
  return a === "center" || a === "right" || a === "left" ? a : undefined;
};

// ---------- DOM -> blocks ----------

const readInlines = (node, marks = {}, out = []) => {
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      if (child.textContent) out.push({ text: child.textContent, marks: marks });
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const tag = child.tagName;
    if (tag === "BR") {
      out.push({ text: "\n", marks });
      return;
    }
    const next = { ...marks };
    if (tag === "B" || tag === "STRONG" || child.style?.fontWeight === "bold" || Number(child.style?.fontWeight) >= 600) next.bold = true;
    if (tag === "I" || tag === "EM" || child.style?.fontStyle === "italic") next.italic = true;
    if (tag === "U" || child.style?.textDecorationLine?.includes("underline")) next.underline = true;
    const bg = toHex(child.style?.backgroundColor) || (tag === "MARK" ? toHex(child.style?.backgroundColor || "#fef08a") : null);
    if (tag === "MARK" || bg) next.highlight = bg || "#fef08a";
    const color = toHex(child.style?.color);
    if (color && tag !== "MARK") next.color = color;
    if (tag === "A") {
      const href = safeHref(child.getAttribute("href") || "");
      if (href) next.link = href;
    }
    readInlines(child, next, out);
  });
  return mergeInlines(out);
};

const sameMarks = (a, b) => JSON.stringify(a || {}) === JSON.stringify(b || {});
const mergeInlines = (list) => {
  const out = [];
  for (const item of list) {
    const marks = Object.keys(item.marks || {}).length ? item.marks : undefined;
    const prev = out[out.length - 1];
    if (prev && sameMarks(prev.marks, marks)) prev.text += item.text;
    else out.push({ text: item.text, ...(marks ? { marks } : {}) });
  }
  return out.filter((i) => i.text.length > 0);
};

const blockFromElement = (el) => {
  const tag = el.tagName;
  const align = alignOf(el);
  const withAlign = (b) => (align ? { ...b, align } : b);
  if (tag === "H1" || tag === "H2" || tag === "H3") {
    return withAlign({ type: "heading", level: Number(tag[1]), content: readInlines(el) });
  }
  if (tag === "HR") return { type: "divider" };
  if (tag === "UL" && el.hasAttribute("data-checklist")) {
    return {
      type: "checklist",
      items: [...el.children].filter((li) => li.tagName === "LI").map((li) => ({
        checked: li.getAttribute("data-checked") === "true",
        content: readInlines(li),
      })),
    };
  }
  if (tag === "UL" || tag === "OL") {
    return {
      type: tag === "UL" ? "bulletList" : "orderedList",
      items: [...el.children].filter((li) => li.tagName === "LI").map((li) => ({ content: readInlines(li) })),
    };
  }
  // P, DIV and anything else: a paragraph
  return withAlign({ type: "paragraph", content: readInlines(el) });
};

export const domToDoc = (root) => {
  const blocks = [];
  root.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const content = node.textContent ? [{ text: node.textContent }] : [];
      if (content.length) blocks.push({ type: "paragraph", content });
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.tagName === "BR") {
      blocks.push({ type: "paragraph", content: [] });
      return;
    }
    blocks.push(blockFromElement(node));
  });
  return { version: 1, blocks };
};

// ---------- blocks -> DOM ----------

const appendInline = (parent, inline) => {
  const m = inline.marks || {};
  let node = document.createTextNode(inline.text);
  if (m.link) {
    const a = document.createElement("a");
    a.setAttribute("href", m.link);
    a.setAttribute("target", "_blank");
    a.setAttribute("rel", "noopener noreferrer");
    a.appendChild(node);
    node = a;
  }
  if (m.color) {
    const span = document.createElement("span");
    span.style.color = m.color;
    span.appendChild(node);
    node = span;
  }
  if (m.highlight) {
    const mark = document.createElement("mark");
    mark.style.backgroundColor = m.highlight;
    mark.appendChild(node);
    node = mark;
  }
  if (m.underline) {
    const u = document.createElement("u");
    u.appendChild(node);
    node = u;
  }
  if (m.italic) {
    const em = document.createElement("em");
    em.appendChild(node);
    node = em;
  }
  if (m.bold) {
    const strong = document.createElement("strong");
    strong.appendChild(node);
    node = strong;
  }
  parent.appendChild(node);
};

const fillInlines = (el, inlines) => {
  if (!inlines || inlines.length === 0) {
    el.appendChild(document.createElement("br"));
    return;
  }
  inlines.forEach((i) => appendInline(el, i));
};

const applyAlign = (el, align) => {
  if (align) el.style.textAlign = align;
};

export const docToDom = (doc, root) => {
  root.textContent = "";
  for (const block of doc.blocks || []) {
    if (block.type === "paragraph") {
      const p = document.createElement("p");
      applyAlign(p, block.align);
      fillInlines(p, block.content);
      root.appendChild(p);
    } else if (block.type === "heading") {
      const h = document.createElement(`h${block.level}`);
      applyAlign(h, block.align);
      fillInlines(h, block.content);
      root.appendChild(h);
    } else if (block.type === "divider") {
      root.appendChild(document.createElement("hr"));
    } else if (block.type === "checklist") {
      const ul = document.createElement("ul");
      ul.setAttribute("data-checklist", "");
      for (const item of block.items) {
        const li = document.createElement("li");
        li.setAttribute("data-checked", item.checked ? "true" : "false");
        fillInlines(li, item.content);
        ul.appendChild(li);
      }
      root.appendChild(ul);
    } else if (block.type === "bulletList" || block.type === "orderedList") {
      const list = document.createElement(block.type === "bulletList" ? "ul" : "ol");
      for (const item of block.items) {
        const li = document.createElement("li");
        fillInlines(li, item.content);
        list.appendChild(li);
      }
      root.appendChild(list);
    }
  }
  if (!root.firstChild) root.appendChild(document.createElement("p")).appendChild(document.createElement("br"));
};

export const emptyDoc = () => ({ version: 1, blocks: [{ type: "paragraph", content: [] }] });
export { toHex };
