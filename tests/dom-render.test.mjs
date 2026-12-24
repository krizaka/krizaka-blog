import { strict as assert } from "node:assert";
import { createRequire } from "node:module";
import test from "node:test";

// domutils is pinned to 4.x by an override (krizaka-internal#7949) while html-to-text (the e-mail plain-text part)
// asks for 3.x: what renders through it must not change. These cases are what the newsletter and the SVG figures use.
const require = createRequire(import.meta.url);
const { convert } = require("html-to-text");
const { parseDocument } = require("htmlparser2");
const { getElementsByTagName, getOuterHTML, textContent } = require("domutils");

test("the plain-text part of an e-mail keeps links, headings and lists", () => {
  const html = `<h1>New post</h1><p>Read <a href="https://blog.krizaka.com/en/">the blog</a>.</p><ul><li>one</li><li>two</li></ul>`;
  const text = convert(html, { wordwrap: false });
  assert.match(text, /NEW POST/);
  assert.match(text, /Read the blog \[https:\/\/blog\.krizaka\.com\/en\/\]\./);
  assert.match(text, / \* one\n \* two/);
});

test("an SVG figure is read and written back with its attributes and text", () => {
  const svg = `<svg viewBox="0 0 10 10" role="img"><title>Arc</title><path d="M0 0L10 10" stroke="currentColor"/><text x="1" y="2">A &amp; B</text></svg>`;
  const doc = parseDocument(svg, { xmlMode: true });
  const [root] = getElementsByTagName("svg", doc.children, true);
  assert.equal(root.attribs.viewBox, "0 0 10 10");
  assert.equal(getElementsByTagName("path", doc.children, true)[0].attribs.d, "M0 0L10 10");
  assert.equal(textContent(getElementsByTagName("text", doc.children, true)[0]), "A & B");
  assert.match(getOuterHTML(root, { xmlMode: true }), /<path d="M0 0L10 10" stroke="currentColor"\/>/);
});
