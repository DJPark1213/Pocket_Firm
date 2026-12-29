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
