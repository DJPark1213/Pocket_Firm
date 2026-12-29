import test from "node:test";
import assert from "node:assert/strict";
import { paintOffice, uniformFor } from "../src/isometric.js";
import { themes } from "../src/departmentArt.js";

function render(theme, w, h, slot = 0, cut = false) {
  const id = 20 + slot;
  const canvas = {
    width: 1000,
    height: 590,
    getContext: () =>
      new Proxy({}, { get: (obj, key) => obj[key] ?? (() => {}) }),
  };
  const tiles = Array.from({ length: 144 }, (_, j) => {
    const x = j % 12,
      y = Math.floor(j / 12) - 1; // Leave the elevator and its corridor open.
    return x < w && y >= 0 && y < h && !(cut && x >= 4 && y >= 3) ? id : -1;
  });
  const result = paintOffice(
    canvas,
    0,
    [{ team: { theme, slot, name: "Renamed" }, people: [] }],
    [],
    { tiles, turns: Array(144).fill(0) },
  );
  assert.equal(result.invalid, false);
  const room = result.layouts[id];
  assert.equal(room.doors.length, 2);
  assert.equal(room.furnishings[0].kind, theme);
  for (const f of room.furnishings)
    assert.ok(f.accessCells.some((n) => !room.blocked.has(n)));
  for (const path of room.paths)
    assert.ok(path.slice(0, -1).every((k) => !room.blocked.has(k)));
  assert.equal(result.hits.find((h) => h.key === id).color, uniformFor(theme));
  return room;
}

test("all 20 department themes keep their colors, fixtures and hybrid seating across slots", () => {
  assert.equal(themes.length, 20);
  assert.equal(new Set(themes.map((t) => t.floor)).size, 20);
  for (let i = 0; i < 20; i++) {
    const a = render(i, 6, 5),
      b = render(i, 6, 5, 3);
    assert.deepEqual(a.seats, b.seats);
    assert.deepEqual(a.furnishings, b.furnishings);
    assert.ok(a.deskGroups.wall > 0 && a.deskGroups.central > 0);
    assert.equal(a.deskGroups.central % 2, 0);
    assert.equal(a.furnishings.length, 4);
  }
});
test("wall rows fit narrow rooms and larger rooms gain fixtures without blocking doors", () => {
  assert.equal(render(2, 2, 7).deskGroups.central, 0);
  for (const [w, h, n] of [
    [3, 2, 1],
    [4, 3, 2],
    [4, 4, 3],
    [8, 6, 4],
  ])
    assert.equal(render(4, w, h).furnishings.length, n);
  assert.ok(render(1, 6, 5, 0, true).seats.length >= 4);
});
