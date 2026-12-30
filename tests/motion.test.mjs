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

import { paintOffice, initialFloors, seatTurn } from "../src/isometric.js";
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
  for (const id of [12, 13, 20, 21, 22, 23, 24]) {
    const { doors } = busy.layouts[id];
    assert.equal(doors.length, 2);
    const center = ({ n, k }) => [
      Math.floor((n % 24) / 2) + Math.floor((k % 24) / 2),
      Math.floor(n / 48) + Math.floor(k / 48),
    ];
    const [[x, y], [u, v]] = doors.map(center);
    assert.ok(Math.hypot(x - u, y - v) >= Math.sqrt(10), "door spacing " + id);
    assert.notEqual(doors[0].d, doors[1].d);
  }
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

test("executive suite keeps perpendicular desks and accessible seats across footprints", () => {
  const canvas = {
    getContext: () => new Proxy({}, { get: (o, k) => o[k] ?? (() => {}) }),
  };
  for (const [width, height, notch] of [
    [2, 2],
    [4, 3],
    [5, 3],
    [7, 6],
    [3, 5],
    [5, 4, true],
  ]) {
    const plan = initialFloors([])[0];
    plan.tiles.fill(-1);
    for (let y = 12 - height; y < 12; y++)
      for (let x = 12 - width; x < 12; x++) plan.tiles[y * 12 + x] = 14;
    if (notch) for (const n of [106, 107, 118, 119]) plan.tiles[n] = -1;
    const { seats, paths, furnishings, blocked, stations, door } = paintOffice(
      canvas,
      0,
      [],
      [],
      plan,
    ).layouts[14];
    const inRoom = (n) =>
      n >= 0 &&
      plan.tiles[Math.floor(n / 48) * 12 + Math.floor((n % 24) / 2)] === 14;
    if (width >= 5) assert.ok(furnishings.some((f) => f.kind === "sofa"));
    const conference = furnishings.find((f) => f.kind === "conference");
    if (width === 7) {
      assert.equal(conference.foot.length, 24);
      assert.ok(conference.foot.every((n) => blocked.has(n)));
    } else if (width <= 5) assert.equal(conference, undefined);
    for (const { front, rear } of furnishings) {
      assert.ok(front.every((n) => inRoom(n) && !blocked.has(n)));
      assert.ok(!rear.some(inRoom));
    }
    const [a, b] = seats;
    assert.equal(seats.length, 2);
    assert.ok([...blocked].every(inRoom));
    assert.ok(!blocked.has(door.n));
    assert.deepEqual(
      stations.map((d) => d.s),
      [1, -1],
    );
    assert.ok((a % 24) - Math.floor(a / 24) > (b % 24) - Math.floor(b / 24));
    if (width === 5 && !notch) assert.ok(stations[0].span > stations[1].span);
    for (const [index, path] of paths.entries()) {
      assert.ok(path.includes(door.n));
      assert.equal(path.at(-1), seats[index]);
      assert.ok(path.slice(0, -1).every((n) => !blocked.has(n)));
    }
  }
});

test("executive profiles stay at their own desks regardless of storage order", () => {
  const canvas = {
    width: 1000,
    height: 590,
    getContext: () => new Proxy({}, { get: (o, k) => o[k] ?? (() => {}) }),
  };
  const members = [
    { role: "assistant", look: 5 },
    { role: "ceo", look: 0 },
  ];
  const { hits, layouts } = paintOffice(
    canvas,
    0,
    [],
    members,
    initialFloors([])[0],
  );
  const suite = layouts[14];
  const ceo = hits.find((h) => h.person === members[1]),
    assistant = hits.find((h) => h.person === members[0]);
  assert.ok(ceo.x > assistant.x);
  assert.ok(suite.stations[0].span > suite.stations[1].span);
  assert.ok(suite.furnishings.some((f) => f.kind === "sofa"));
});

test("only the occupied chair fades at a desk or meeting", () => {
  let fades = 0;
  const canvas = {
    width: 1000,
    height: 590,
    getContext: () =>
      new Proxy(
        {},
        {
          get: (o, k) => o[k] ?? (() => {}),
          set: (o, k, v) => {
            if (k === "globalAlpha" && v === 0.16) fades++;
            o[k] = v;
            return true;
          },
        },
      ),
  };
  const team = { theme: 1, slot: 0, name: "Engineering" },
    person = { look: 0, id: 1 },
    plan = initialFloors([team])[0];
  const draw = (options) =>
    paintOffice(canvas, 0, [{ team, people: [person] }], [], plan, {
      animate: true,
      ...options,
    });
  const previous = globalThis.document;
  try {
    globalThis.document = { createElement: () => ({ ...canvas }) };
    const scene = draw({});
    assert.equal(fades, 1);
    fades = 0;
    scene.tick(0.6, () => false);
    assert.equal(fades, 0);
    for (let i = 0; i < 300 && fades === 0; i++) scene.tick(0.1, () => false);
    assert.equal(fades, 1);
    fades = 0;
    draw({ room: team, attendees: [1] });
    assert.equal(fades, 1);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test("benches and sofas skip only immediately adjacent walls", () => {
  const m = Array(144).fill(-1);
  for (const kind of [-3, -10]) {
    m[13] = kind;
    m[37] = 20;
    assert.equal(seatTurn(m, 13, 0), 0);
    m[25] = -6;
    assert.equal(seatTurn(m, 13, 0), 0);
    m[25] = 14;
    assert.equal(seatTurn(m, 13, 0), 1);
    assert.equal(seatTurn(m, 0, 1, kind), 3);
    assert.equal(seatTurn(m, 12, 1, kind), 2);
    m[25] = -1;
  }
});
test("shared rooms have one accessible table each and distinct boards", () => {
  const canvas = { getContext: () => new Proxy({}, { get: () => () => {} }) };
  const { layouts } = paintOffice(canvas, 0, [], [], initialFloors([])[0]);
  for (const id of [12, 13]) {
    const { furnishings, blocked, doors } = layouts[id];
    assert.equal(doors.length, 2);
    const tables = furnishings.filter((f) => f.top);
    assert.equal(tables.length, 1);
    assert.ok(tables[0].top.length >= (id === 12 ? 10 : 2));
    const { top, chairs } = tables[0];
    const width = new Set(top.map(n => n % 24)).size;
    const height = top.length / width;
    const axis = width > height ? "y" : "x";
    assert.equal(new Set(chairs.map(c => c.at)).size, chairs.length);
    for (const sign of ["+", "-"])
      assert.equal(chairs.filter(c => c.back === sign + axis).length, Math.max(width, height));
    assert.ok(furnishings.some((f) => f.kind === "board"));
    for (const { at, back } of tables[0].chairs) {
      assert.ok(
        tables[0].top.includes(
          at + { "-x": 1, "+x": -1, "-y": 24, "+y": -24 }[back],
        ),
      );
      assert.ok([1, -1, 24, -24].some((d) => !blocked.has(at + d)));
    }
  }
});

test("glass behind the executive sofa leaves its whole backrest visible", () => {
  // Track the green top edge through later canvas draws, including translucent panes.
  const edge = new Map();
  const context = new Proxy(
    {
      fillRect(x, y, w, h) {
        if (this.fillStyle === "#38736f" && h > 0) edge.set(x, y);
        else if (edge.size)
          for (let u = x; u < x + w; u++)
            if (y <= edge.get(u) && edge.get(u) < y + h) edge.delete(u);
      },
    },
    { get: (o, k) => o[k] ?? (() => {}) },
  );
  paintOffice(
    { width: 1000, height: 590, getContext: () => context },
    0,
    [],
    [],
    initialFloors([])[0],
  );
  assert.ok(edge.size >= 44);
  assert.equal(
    Math.max(...edge.keys()) - Math.min(...edge.keys()) + 1,
    edge.size,
  );
});
