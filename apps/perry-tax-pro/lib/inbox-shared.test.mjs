import { test } from "node:test";
import assert from "node:assert/strict";
import { ago, groupNotices, kindOf, safeLink } from "./inbox-shared.js";

const now = Date.parse("2026-12-08T17:00:00Z"); // noon in New York

test("notices are grouped newest first by day", () => {
  const rows = [
    { id: "a", createdAt: "2026-12-01T15:00:00Z" },
    { id: "b", createdAt: "2026-12-08T16:30:00Z" },
    { id: "c", createdAt: "2026-12-07T15:00:00Z" },
    { id: "d", createdAt: "2026-12-05T15:00:00Z" },
    { id: "e", createdAt: "2026-12-08T13:00:00Z" },
  ];
  const groups = groupNotices(rows, now);
  assert.deepEqual(groups.map((g) => [g.label, g.items.map((i) => i.id)]), [
    ["Today", ["b", "e"]], ["Yesterday", ["c"]], ["This week", ["d"]], ["Earlier", ["a"]],
  ]);
});

test("only links inside the app can be opened from a notice", () => {
  assert.equal(safeLink("/m/business/appointments"), "/m/business/appointments");
  assert.equal(safeLink("/portal/business/growth"), "/portal/business/growth");
  assert.equal(safeLink("https://evil.example"), "");
  assert.equal(safeLink("//evil.example/m"), "");
  assert.equal(safeLink("javascript:alert(1)"), "");
  assert.equal(safeLink(undefined), "");
});

test("unknown kinds show as system notices, and times read naturally", () => {
  assert.equal(kindOf("review"), "review");
  assert.equal(kindOf("<x>"), "system");
  assert.equal(ago("2026-12-08T16:59:40Z", now), "now");
  assert.equal(ago("2026-12-08T16:35:00Z", now), "25 min");
  assert.equal(ago("2026-12-08T12:00:00Z", now), "5 h");
  assert.equal(ago("2026-11-20T12:00:00Z", now), "Nov 20");
});
