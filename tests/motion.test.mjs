import { test } from "node:test";
import assert from "node:assert/strict";
import { idleWalks } from "../src/motion.js";

test("paused routes stay reserved and every employee gets a turn", () => {
  const actors = Array.from({ length: 16 }, (_, id) => {
    const start = 24 * id;
    return {
      hit: { person: { id } },
      homeSide: 1,
      route: [start, start + 1, ...(id % 2 ? [start - 23] : [start + 25])],
    };
  });
  const { walkers, advance } = idleWalks(actors);
  for (let i = 0; i < 15; i++) advance(0.05, () => false);
  const stopped = walkers[0].progress;
  assert.ok(stopped > 0);
  for (let i = 0; i < 100; i++) advance(0.05, (id) => id === 0);
  assert.equal(walkers[0].progress, stopped);
  assert.equal(walkers[1].progress, 0);
  for (let i = 0; i < 1600; i++) {
    advance(0.05, () => false);
    const moving = walkers.filter((w) => w.moving);
    assert.ok(moving.length <= 3);
    const cells = moving.flatMap((w) => w.route);
    assert.equal(cells.length, new Set(cells).size);
    for (const w of walkers.filter((w) => !w.moving && w.trips))
      assert.deepEqual([w.x, w.y], [0.5, w.hit.person.id + 0.5]);
  }
  assert.ok(walkers.every((w) => w.trips > 0));
});

import { paintOffice, initialFloors } from "../src/isometric.js";
test("both doors reach the hallway and desk capacity scales with staffing", () => {
  const teams = [1, 3, 2, 4, 5].map((theme, slot) => ({
    theme,
    slot,
    name: String(slot),
  }));
  const canvas = {
    getContext: () => new Proxy({}, { get: (o, k) => o[k] ?? (() => {}) }),
  };
  const plan = initialFloors(teams)[0];
  const solve = (n) =>
    paintOffice(
      canvas,
      0,
      teams.map((team) => ({
        team,
        people: Array.from({ length: n }, (_, i) => ({ look: i })),
      })),
      [],
      plan,
    );
  const sparse = solve(0),
    busy = solve(20);
  for (const id of [20, 21, 22, 23, 24]) {
    const room = busy.layouts[id];
    assert.equal(room.doors.length, 2);
    assert.notEqual(room.doors[0].d, room.doors[1].d);
    assert.ok(room.seats.length > sparse.layouts[id].seats.length);
    for (const [index, d] of room.doors.entries()) {
      assert.ok(room.paths[index].includes(d.n));
      assert.ok(room.paths[index].includes(d.k));
      assert.ok(!room.blocked.has(d.n));
    }
  }
  assert.equal(busy.hits.filter((h) => h.person).length, 20);
});
