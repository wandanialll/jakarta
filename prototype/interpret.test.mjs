import { test } from "node:test";
import assert from "node:assert/strict";
import { interpret } from "./interpret.ts";
test("v1 Unicode and encoded separators", () => {
  assert.deepEqual(
    interpret(
      "https://jakarta.wandanial.com/contribute.html#v=1&title=Caf%C3%A9%20%26%20tea&day=2&details=A%2BB",
    ),
    { title: "Café & tea", details: "Day 2\nA+B" },
  );
});
test("reject invalid and oversized payloads", () => {
  for (const text of [
    "{",
    '{"title":"x","day":0}',
    '{"title":"x","details":[]}',
    "#v=2&title=x",
    "#v=1&title=x&day=5",
    "#v=1&title=x&details=" + "x".repeat(1800),
  ])
    assert.throws(() => interpret(text));
});
test("text remains intact and JSON preserves sources", () => {
  assert.deepEqual(interpret("# Title\n<script>"), {
    title: "Title",
    details: "<script>",
  });
  const long = "x".repeat(130) + "\nmore";
  assert.equal(interpret(long).details, long);
  assert.equal(
    interpret('{"title":"x","sources":"https://example.com"}').details,
    "https://example.com",
  );
});
