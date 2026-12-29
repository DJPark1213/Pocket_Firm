import { themes, extras, signature } from "./departmentArt.js";
import { idleWalks } from "./motion.js";
function shade(c, n) {
  return (
    "#" +
    c
      .slice(1)
      .match(/../g)
      .map((v) =>
        Math.min(255, Math.max(0, parseInt(v, 16) + n))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

export function actor(ctx, uniform, time) {
  const c = ctx,
    ink = "#30243c",
    cream = "#fff3cd";
  let t = time;
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function box(x, y, w, h, color) {
    rect(x, y, w, h, ink);
    rect(x + 2, y + 2, w - 4, h - 4, color);
  }
  const colors = [
    "#ec826a",
    "#7ba8f0",
    "#f7c258",
    "#83cbaa",
    "#c68bec",
    "#ec92ab",
    "#69c7d6",
    "#db9365",
  ];
  // Each row pairs a hairstyle with four different palettes.
  const tones = [
    "#ffe0c8",
    "#ffd1aa",
    "#edaf83",
    "#b77049",
    "#844932",
    "#f6c391",
  ];
  const hairColors = [
    "#75422d",
    "#edbd56",
    "#191928",
    "#302336",
    "#aa4b2d",
    "#524456",
    "#31211e",
    "#d6d2d0",
  ];
  const variants = [
    "00 21 32 32 51 24 20 02 53 10",
    "23 11 04 14 02 66 45 60 33 22",
    "74 72 65 54 31 12 32 44 60 35",
    "45 33 71 10 63 00 74 35 11 71",
  ].flatMap((row) => row.split(" "));
  function sprite(a) {
    const variant = variants[a.i - 20],
      cut = a.i % 10;
    const glasses = variant
      ? cut === 3 || [36, 45, 51, 58].includes(a.i)
      : a.i % 3 === 1;
    const x = Math.round(a.x),
      y = Math.round(a.y),
      walk = a.path.length > 0,
      step = walk ? Math.floor(t * 7) % 2 : 0;
    const bob = walk ? step * 2 : Math.round(Math.sin(t * 3 + a.i)),
      hair = variant
        ? hairColors[+variant[0]]
        : [
            ink,
            "#73432f",
            "#c85c61",
            "#453253",
            "#84482f",
            "#342435",
            "#ad673d",
            "#543747",
            "#242036",
            "#a55332",
            "#354256",
            "#633661",
            "#805139",
            "#273641",
            "#705942",
            "#37445a",
            "#292133",
            "#572e29",
            "#252338",
            "#725044",
          ][a.i];
    rect(x - 12, y, 25, 4, "#48263955");
    for (let j of [-1, 1])
      rect(
        x + j * 5 - 3,
        y - 6 + (walk && step === (j + 1) / 2 ? 3 : 0),
        6,
        8,
        ink,
      );
    const v = y - 2 - bob;
    const accent = colors[a.i % 8],
      skin = variant
        ? tones[+variant[1]]
        : a.i >= 8
          ? [
              "#995338",
              "#f4bb8c",
              "#cc8153",
              "#ffcc9c",
              "#834a37",
              "#eab685",
              "#b96e48",
              "#ffcfad",
              "#aa6441",
              "#ffbd89",
              "#824c38",
              "#edaa76",
            ][a.i - 8]
          : a.i % 3 === 1
            ? "#ce875c"
            : "#ffcc9c";
    box(x - 10, v - 15, 21, 15, uniform);
    for (let j of [-1, 1])
      rect(
        x + j * 11 - 2,
        v - 10 + (walk && step === (1 - j) / 2 ? 2 : 0),
        5,
        7,
        skin,
      );

    rect(x - 8, v - 6, 17, 4, shade(uniform, -23));
    rect(x - 6, v - 12, 12, 2, shade(uniform, 32));
    rect(x - 3, v - 13, 6, 3, cream);
    rect(x - 1, v - 11, 2, 7, ink);
    rect(x + 4, v - 9, 4, 4, cream);
    rect(x + 4, v - 9, 4, 1, accent);
    if (a.i === 3) {
      rect(x - 13, v - 26, 5, 16, hair);
      rect(x + 8, v - 26, 5, 16, hair);
    }
    box(x - 11, v - 33, 23, 21, skin);
    rect(x - 12, v - 32, 25, 8, hair);
    rect(x - 8, v - 36, 17, 6, hair);
    rect(x - 11, v - 27, 5, 9, hair);
    if ([0, 2, 6].includes(a.i)) rect(x - 13, v - 39, 10, 9, hair);
    if (a.i === 2 || a.i === 6) rect(x - 13, v - 33, 27, 7, colors[a.i % 8]);

    const shine = shade(hair, 36);
    rect(x - 6, v - 35, 10, 2, shine);
    if (a.i === 1 || a.i === 5) {
      rect(x - 3, v - 38, 7, 4, hair);
      rect(x + 6, v - 34, 5, 5, hair);
    }
    if (a.i === 3) rect(x + 7, v - 27, 4, 10, hair);
    if (a.i === 0 || a.i === 4) {
      rect(x - 3, v - 26, 6, 4, hair);
      rect(x + 5, v - 27, 3, 3, hair);
    }
    if (a.i === 6) {
      rect(x - 14, v - 28, 12, 2, ink);
      rect(x - 12, v - 31, 22, 2, cream);
    }
    if (a.i === 5) {
      rect(x - 13, v - 26, 4, 9, accent);
      rect(x + 10, v - 26, 4, 9, accent);
    }
    // Silhouettes stay inside the 40 x 50 portrait and walking footprint.
    const patch = (dx, dy, w, h, c = hair) => rect(x + dx, v + dy, w, h, c);
    if (variant) {
      const stripe = (x, y, w, h) => patch(x, y, w, h, shine);
      switch (cut) {
        case 0: // cropped side part
          patch(-10, -37, 15, 5);
          stripe(-9, -35, 12, 2);
          patch(5, -34, 2, 8, ink);
          patch(8, -29, 4, 11);
          patch(-9, -24, 6, 1);
          patch(4, -24, 6, 1);
          break;
        case 1: // long wave
          for (const x of [-14, 9]) {
            patch(x, -30, 6, 21);
            patch(x - 1, -14, 8, 5);
            stripe(x + 1, -28, 2, 15);
          }
          patch(-4, -27, 12, 3);
          patch(4, -25, 6, 4);
          stripe(-8, -35, 16, 3);
          break;
        case 2: // center part
          patch(-10, -37, 9, 6);
          patch(2, -37, 9, 6);
          patch(-1, -32, 3, 10, skin);
          patch(-8, -27, 5, 6);
          patch(5, -27, 6, 6);
          stripe(-9, -34, 6, 2);
          stripe(4, -34, 6, 2);
          break;
        case 3: // layered fringe and square glasses
          patch(-10, -37, 21, 6);
          patch(-6, -39, 9, 4);
          for (const x of [-10, -4, 2, 8]) patch(x, -27, 4, 4);
          stripe(1, -34, 7, 2);
          patch(9, -28, 3, 10);
          break;
        case 4: // short textured cut
          for (let x = -12; x < 12; x += 5) {
            patch(x, -36 + (x % 3), 5, 8);
            stripe(x, -34 + (x % 3), 3, 2);
          }
          patch(-11, -29, 23, 4, shine);
          patch(-5, -16, 10, 4);
          break;
        case 5: // high ponytail and ribbon
          patch(-13, -41, 12, 11);
          patch(-15, -36, 5, 20);
          stripe(-11, -39, 7, 2);
          patch(-11, -34, 7, 4, accent);
          patch(6, -28, 5, 9);
          break;
        case 6: // close beard and brushed back hair
          patch(-11, -37, 23, 6);
          patch(-5, -40, 14, 6);
          stripe(-7, -36, 12, 2);
          for (const x of [-11, 8]) patch(x, -24, 4, 12);
          patch(-8, -16, 17, 5);
          patch(-4, -17, 9, 3, skin);
          break;
        case 7: // rounded bob
          for (const x of [-14, 10]) {
            patch(x, -31, 5, 20);
            stripe(x + 1, -27, 2, 9);
          }
          patch(-10, -36, 21, 6);
          patch(-10, -28, 22, 4);
          patch(-12, -29, 6, 2, accent);
          break;
        case 8: // cap
          patch(-11, -36, 23, 9, accent);
          patch(-7, -39, 14, 4, accent);
          patch(-15, -29, 26, 4, ink);
          patch(-14, -29, 23, 2, shade(accent, -26));
          patch(-4, -35, 5, 4, cream);
          break;
        case 9: // tapered sides and loose fringe
          patch(-11, -37, 21, 6);
          patch(4, -40, 7, 7);
          patch(-13, -36, 7, 8);
          patch(-8, -26, 9, 3);
          patch(-7, -23, 4, 3);
          stripe(-9, -35, 12, 2);
          patch(8, -25, 4, 7);
          break;
      }
    }
    switch (a.i) {
      case 4: // auburn side part
        patch(-11, -33, 24, 9);
        patch(-9, -35, 11, 3, shine);
        patch(2, -35, 2, 6, ink);
        patch(8, -28, 4, 10);
        patch(-5, -17, 11, 2);
        break;
      case 7: // undercut
        patch(-12, -30, 25, 6);
        patch(-7, -38, 16, 5);
        patch(-4, -37, 8, 2, shine);
        patch(-8, -14, 17, 3);
        break;
      case 16: // bald crown, silver temples and moustache
        patch(-12, -36, 25, 12, skin);
        patch(-10, -36, 19, 2, "#d99769");
        for (const dx of [-12, 9]) patch(dx, -29, 4, 9, "#d5c7c1");
        patch(-6, -17, 13, 3);
        patch(-2, -18, 5, 2);
        break;
      case 17: // copper quiff and full beard
        patch(-10, -39, 14, 7);
        patch(-14, -37, 8, 6);
        patch(-10, -38, 7, 2, shine);
        patch(-10, -20, 3, 8);
        patch(8, -20, 3, 8);
        patch(-9, -16, 19, 5);
        patch(-5, -12, 11, 3);
        patch(-4, -17, 9, 3, skin);
        break;
      case 18: // high top with a shaved stripe
        patch(-10, -40, 21, 14);
        patch(-10, -39, 21, 2, shine);
        patch(-12, -30, 25, 5, shine);
        patch(-13, -28, 6, 2, skin);
        patch(-4, -15, 9, 4);
        break;
      case 19: // swept back hair and salt-and-pepper jaw
        patch(-10, -37, 23, 7);
        patch(2, -40, 11, 5);
        patch(-6, -35, 15, 2, shine);
        for (const dx of [-11, 8]) {
          patch(dx, -29, 4, 7, "#c5b6ac");
          patch(dx, -19, 4, 7, "#776568");
        }
        patch(-7, -14, 15, 3, "#776568");
        patch(-3, -14, 7, 3, "#b9aaa1");
        break;
      case 8: // curls
        for (let j = -14; j <= 10; j += 6) {
          patch(j, -35 + (j % 4), 7, 10);
          patch(j + 1, -34 + (j % 4), 4, 2, shine);
        }
        break;
      case 9: // high ponytail
        patch(7, -39, 9, 19);
        patch(5, -37, 4, 6, accent);
        patch(11, -36, 3, 11, shine);
        patch(-6, -26, 9, 4);
        break;
      case 10: // knit cap
        patch(-10, -37, 21, 8, "#be5837");
        patch(-13, -32, 27, 6, "#f39249");
        patch(-4, -41, 9, 5, cream);
        patch(5, -31, 5, 4, cream);
        break;
      case 11: // twin buns
        for (const j of [-14, 6]) {
          patch(j, -39, 9, 9);
          patch(j + 2, -37, 5, 2, shine);
          patch(j, -31, 9, 2, accent);
        }
        patch(7, -26, 4, 7);
        break;
      case 12: // short fade and beard
        patch(-12, -33, 25, 7, shine);
        patch(-10, -18, 21, 6);
        patch(-6, -18, 13, 3, skin);
        break;
      case 13: // headphones
        patch(-11, -37, 23, 3, accent);
        for (const j of [-15, 10]) {
          patch(j, -32, 6, 15, ink);
          patch(j + 1, -26, 4, 8, "#4ad5c4");
        }
        break;
      case 14: // silver swept fringe
        patch(-12, -33, 25, 8, "#a19aab");
        patch(-8, -37, 18, 6, "#d8d5df");
        patch(-7, -28, 10, 6, "#d8d5df");
        patch(3, -31, 6, 6, "#d8d5df");
        break;
      case 15: // straight bob with gold clips
        for (const j of [-13, 9]) patch(j, -29, 5, 18);
        patch(-9, -27, 18, 3);
        patch(6, -30, 6, 2, "#ffcc57");
        patch(6, -27, 6, 2, "#ffcc57");
        break;
    }
    rect(x - 8, v - 17, 3, 2, "#c76e64");
    rect(x + 6, v - 17, 3, 2, "#c76e64");
    if (glasses) rect(x - 2, v - 21, 5, 2, ink);
    for (let j of [-1, 1]) {
      if (glasses) box(x + j * 5 - 4, v - 24, 9, 9, cream);
      rect(x + j * 5 - 1, v - 22, 3, 4, ink);
    }
    rect(x - 1, v - 16, 4, 1, ink);
    rect(x + 3, v - 17, 1, 1, ink);
  }
  return sprite;
}
// Pixel art and path solver adapted from the approved Pocket Firm office study.
// The room keys below are local to a floor. They are never employee or team IDs.

export function initialFloors(teams) {
  let maps = [
    [
      "AAAA.RRRR.BB",
      "AAAA.RRRR.BB",
      "AAA..RRRR.BB",
      "AA........BB",
      "AA.MMM.KK.BB",
      "...MMM.KK..B",
      "CC.MMM.KKK..",
      "CC.MMM.KKK..",
      "CC..........",
      "CCDD...EEEEE",
      "DDDD...EEEEE",
      "DDDDS.OEEEEE",
    ].flatMap((r) =>
      [...r].map(
        (c) =>
          ({
            A: 0,
            B: 1,
            R: 10,
            M: 12,
            C: 2,
            D: 15,
            E: 14,
            S: 16,
            K: 13,
            O: 17,
          })[c] ?? -1,
      ),
    ),
  ];
  Object.assign(maps[0], {
    9: -3,
    60: -17,
    95: -7,
    107: -12,
    113: -10,
    137: -13,
  });

  return Array.from(
    { length: Math.floor((teams.at(-1)?.slot ?? 0) / 5) + 1 },
    (_, f) => ({
      name: f + 1 + "F",
      turns: Object.assign(Array(144).fill(0), { 95: 1, 107: 3, 137: 2 }),
      tiles: maps[0].map((i) => {
        const index = [0, 1, 10, 15, 2].indexOf(i);
        if (index < 0) return i === 14 && f > 0 ? -1 : i;
        const slot = f * 5 + index;
        return teams.some((t) => t.slot === slot) ? 20 + slot : -1;
      }),
    }),
  );
}
const paletteColors = ["#527ed8", "#e66a54", "#389977", "#ad71bd"];
paletteColors.push(
  "#df9636",
  "#3999bf",
  "#8864a5",
  "#ae7841",
  "#469a98",
  "#57649a",
  "#c875aa",
  "#448eab",
  "#607d91",
  "#e6a338",
);
paletteColors.push("#ad7145", "#bf68af", "#576eaa", "#429997");

export function uniformFor(theme) {
  return themes[theme]?.accent ?? paletteColors[14];
}
// Seating starts facing +y. Skip only walls touching its front edge.
export function seatTurn(tiles, j, turn, kind = tiles[j]) {
  if (kind !== -3 && kind !== -10) return turn;
  for (let offset = 0; offset < 4; offset++) {
    const t = (turn + offset) % 4,
      x = (j % 12) + [0, -1, 0, 1][t],
      y = Math.floor(j / 12) + [1, 0, -1, 0][t];
    if (x < 0 || x >= 12 || y < 0 || y >= 12) continue;
    const other = tiles[x + 12 * y];
    if (other < 0 || other === 16 || other === 17) return t;
  }
  return -1;
}

export function paintOffice(C, floor, groups, executives, plan, options = {}) {
  const g = C.getContext("2d"),
    ink = "#372b42",
    paper = "#fff1ce",
    hits = [];
  const colors = paletteColors.slice();
  const types = colors.map((_, i) => i);
  const names = {
    12: "Boardroom",
    13: "Creative Room",
    14: "Executive office",
    16: "Database",
    17: "Operations",
  };
  const tints = colors.map(
    (c, i) =>
      ["#bcd5f9", "#ffd1ba", "#b6e2cc", "#e7cbf0"][i] ||
      shade(c, i < 14 ? 95 : 94),
  );
  const shared = (i) => [12, 13, 16, 17].includes(i);
  const keys = groups.map(({ team }) => 20 + team.slot);
  const occupants = {
    14: ["ceo", "assistant"].map((role) =>
      executives.find((e) => e.role === role),
    ),
  };
  groups.forEach(({ team, people }, slot) => {
    const i = keys[slot];
    types[i] = [
      11, 0, 10, 1, 15, 2, 6, 4, 3, 5, 4, 9, 8, 10, 11, 7, 7, 8, 0, 1,
    ][team.theme];
    const theme = themes[team.theme] ?? themes[0];
    colors[i] = theme.accent;
    tints[i] = theme.floor;
    occupants[i] = people;
    names[i] = team.name;
  });
  let orientation = null;
  const O = (x, y, z = 0) => [
    Math.round(C.width / 2 + 20 * (x - y)),
    Math.round(65 + 10 * (x + y) - z),
  ];
  function R(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function slab(x, y, w, h, z, d, c) {
    if (orientation) {
      let [a, b, t] = orientation;
      for (let j = 0; j < t; j++)
        [x, y, w, h] = [a + b - y - h, b + x - a, h, w];
    }
    let [u, v] = O(x, y, z + d),
      l = Math.round(w * 20),
      r = Math.round(h * 20),
      left = shade(c, -46),
      right = shade(c, -72);
    for (let i = -r; i < l; i++) {
      let start = v + Math.floor(Math.abs(i) / 2),
        end = v + Math.floor(Math.min(2 * l - i, 2 * r + i) / 2);
      R(u + i, start, 1, end - start, c);
      if (d) R(u + i, end, 1, d, i < l - r ? left : right);
    }
  }
  function B(x, y, w, h, c) {
    R(x, y, w, h, ink);
    R(x + 1, y + 1, w - 2, h - 2, c);
  }
  let q = [];
  const actors = [];
  function put(x, y, fn, w = 0.8, d = 0.8, height = 44) {
    const a = x - w / 2,
      b = y - d / 2;
    q.push({
      draw: () => fn(...O(x, y)),
      a,
      b,
      right: a + w,
      end: b + d,
      left: a - b - d,
      last: a + w - b,
      top: a + b - height / 10,
      bottom: a + b + w + d,
      depth: x + y,
      behind: [],
    });
  }
  function tree(x, y, s = 1) {
    put(x, y, (u, v) => {
      g.save();
      g.translate(u, v);
      g.scale(s, s);
      R(-7, -2, 15, 4, "#43274544");
      B(-5, -9, 11, 10, "#bb6952");
      R(-4, -8, 9, 2, paper);
      R(-1, -17, 3, 10, "#875236");
      for (let [i, j] of [
        [-8, -17],
        [2, -18],
        [-4, -23],
        [-3, -16],
      ]) {
        B(i, j, 8, 9, "#43836a");
        R(i + 1, j + 1, 5, 5, "#82b85b");
        R(i + 1, j + 1, 3, 2, "#c8df75");
      }
      g.restore();
    });
  }
  const seated = new Set();
  const seatKey = (x, y) => Math.round(x * 100) * 10000 + Math.round(y * 100);
  function chair(x, y, c, back = "-y", occupied = false) {
    const fade = occupied || seated.has(seatKey(x, y));
    if (fade) {
      g.save();
      g.globalAlpha = 0.16;
    }
    slab(x - 0.38, y - 0.38, 0.76, 0.76, 0, 6, c);
    // Backrest sits on the edge opposite the desk or meeting table.
    if (back.endsWith("x"))
      slab(
        x + (back === "+x" ? 0.18 : -0.38),
        y - 0.38,
        0.2,
        0.76,
        6,
        11,
        shade(c, 16),
      );
    else
      slab(
        x - 0.38,
        y + (back === "+y" ? 0.18 : -0.38),
        0.76,
        0.2,
        6,
        11,
        shade(c, 16),
      );
    if (fade) g.restore();
  }
  function couch(x, y, c, back = "-y") {
    for (let i = 0; i < 3; i++) {
      const a = x + (back.endsWith("y") ? i * 0.72 : 0),
        b = y + (back.endsWith("x") ? i * 0.72 : 0);
      put(a, b, () => chair(a, b, c, back), 0.76, 0.76, 18);
    }
  }

  function plane(x, y, z, side, w, h, c) {
    if (orientation) {
      let [a, b, t] = orientation,
        dx = side === 1 ? 1 : 0,
        dy = 1 - dx;
      for (let j = 0; j < t; j++) {
        [x, y] = [a + b - y, b + x - a];
        [dx, dy] = [-dy, dx];
      }
      if (dx + dy < 0) return;
      side = dx ? 1 : -1;
    }
    let [u, v] = O(x, y, z);
    for (let i = 0; i < w; i++) R(u + side * i, v + (i >> 1) - h, 1, h, c);
  }
  function panel(x, y, z, s, w, h, c) {
    plane(x, y, z, s, w, h, ink);
    plane(
      x + (s > 0 ? 0.05 : 0),
      y + (s < 0 ? 0.05 : 0),
      z + 1,
      s,
      w - 2,
      h - 2,
      c,
    );
  }
  function pane(x, y, len, s, type) {
    if (!partitions) return;
    let w = Math.round(len * 20),
      h = type === 2 ? 27 : type === 1 ? 22 : 11;
    for (let i = 0; i < w; i++) {
      let [u, v] = O(x, y);
      u += i * s;
      v += i >> 1;
      R(
        u,
        v - h,
        1,
        h,
        type === 1 ? "#b1e0ee75" : type === 2 ? "#94849d" : "#c89272",
      );
      if (type === 1 && i % 28 < 5) R(u, v - h + 3, 1, h - 4, "#defdff88");
      if (i === 0 && Math.round((x + y) * 2) % 3 === 0) R(u, v - h, 1, h, ink);
      R(u, v - 3, 1, 3, ink);
      R(u, v - h - 2, 1, 3, ink);
      R(u, v - h - 2, 1, 1, type === 1 ? "#e2fcff" : "#ffddb0");
    }
  }
  function wall(x, y, w, s, h, opening = false) {
    let len = opening ? (w - 1.8) / 2 : w;
    function piece(st, l) {
      let X = x + (s === 1 ? st : 0),
        Y = y + (s === -1 ? st : 0);
      for (let a = 0; a < l - 0.001; a += 0.5) {
        let b = X + (s === 1 ? a : 0),
          d = Y + (s === -1 ? a : 0);
        const size = Math.min(0.5, l - a),
          w = s === 1 ? size : 0,
          depth = s === 1 ? 0 : size;
        put(
          b + w / 2,
          d + depth / 2,
          () => pane(b, d, size, s, h),
          w,
          depth,
          h ? 32 : 14,
        );
      }
    }
    piece(0, len);
    if (opening) piece(w - len, len);
  }
  function windowRun(x, y, n, s) {
    let [u, v] = O(x, y);
    for (let i = 0; i < n * 20; i++) {
      let j = i % 60,
        X = u + i * s,
        Y = v + (i >> 1);
      R(X, Y - 55, 1, 56, ink);
      R(X, Y - 52, 1, 48, "#d7a277");
      R(X, Y - 52, 1, 4, "#ffe5b7");
      if (j > 3 && j < 57) {
        R(X, Y - 47, 1, 39, ink);
        R(X, Y - 45, 1, 35, "#8fc7ed");
        R(X, Y - 31, 1, 21, "#c0e9ed");
        let m = 7 + ((((i / 8) | 0) * 7) % 11);
        R(X, Y - 10 - m, 1, m, "#93afc3");
        R(X, Y - 16 - ((i % 13) >> 1), 1, 6 + ((i % 13) >> 1), "#75a78a");
        if (j < 10) R(X, Y - 45, 1, 35, "#ffffff55");
        if (j === 30 || j === 31) R(X, Y - 46, 1, 37, ink);
        R(X, Y - 37, 1, 2, ink);
        R(X, Y - 9, 1, 3, paper);
      }
    }
  }
  function seatActor(px, py, s, c, i, index, back) {
    const person = index < 4 ? occupants[i]?.[index] : undefined;

    put(px, py, () =>
      chair(
        px,
        py,
        i === 14 ? c : person ? shade(c, -20) : c,
        back,
        !!person && (i === 14 || !options.animate),
      ),
    );
    if (person && i !== 14 && options.animate) {
      const [u, v] = O(px, py);
      const hit = { x: u, y: v - 17, person };
      hits.push(hit);
      const path = layouts[i].paths[index].slice().reverse();
      const door = path.indexOf(
        layouts[i].doors[index % layouts[i].doors.length].n,
      );
      actors.push({
        hit,
        x: px,
        y: py,
        homeSide: s,
        side: s,
        color: c,
        route: options.inMeeting?.has(person.id) ? [] : path.slice(0, door + 2),
      });
    } else if (person) {
      const [u, v] = O(px, py);
      hits.push({ x: u, y: v - 17, person });
      put(px, py, (u, v) => {
        g.save();
        g.translate(u, v - (i === 14 ? 5 : 2));
        g.scale(s * 0.77, 0.77);
        actor(g, c, 0)({ i: person.look, x: 0, y: 0, path: [] });
        g.restore();
      });
    }
  }

  function drawWorkstation(a, offset, span, flip, rev, i, id, index) {
    let [px, py] = pos(a);
    let u = px + (flip ? 0 : offset),
      v = py + (flip ? offset : 0);
    let c = colors[i];
    let sx = u + (flip ? (rev ? -1 : 1) : 0),
      sy = v + (flip ? 0 : rev ? -1 : 1);
    seatActor(
      sx,
      sy,
      (rev ? -1 : 1) * (flip ? 1 : -1),
      c,
      i,
      index,
      (rev ? "-" : "+") + (flip ? "x" : "y"),
    );
    let W = flip ? 1 : span,
      H = flip ? span : 1;
    put(
      u,
      v,
      () => {
        let wood = [2, 12, 13].includes(id)
          ? "#f1ead1"
          : id === 5
            ? "#c88554"
            : "#ffcc92";
        slab(
          u - W / 2 + 0.12,
          v - H / 2 + 0.12,
          W - 0.24,
          H - 0.24,
          0,
          9,
          "#926045",
        );
        slab(u - W / 2, v - H / 2, W, H, 9, 3, wood);
        let sign = rev ? -1 : 1;
        function top(l, b, w, d, z, h, color) {
          slab(
            u + (flip ? b * sign : l) - (flip ? d : w) / 2,
            v + (flip ? l : b * sign) - (flip ? w : d) / 2,
            flip ? d : w,
            flip ? w : d,
            z,
            h,
            color,
          );
        }
        top(0, -0.18, 0.44, 0.25, 12, 2, ink);
        top(0, -0.19, 1, 0.1, 14, 11, "#323249");
        if (!rev) {
          top(0, -0.12, 0.86, 0.04, 15, 8, id === 4 ? "#ffebcf" : "#465a76");
          top(-0.1, -0.09, 0.48, 0.03, 20, 1, "#7af8e1");
          top(0.12, -0.09, 0.4, 0.03, 17, 1, "#ffbd79");
        }
        top(0, 0.25, 0.78, 0.3, 12, 1, "#483a4f");
        top(Math.min(0.6, span / 2 - 0.09), 0.24, 0.14, 0.19, 12, 1, ink);
      },
      W,
      H,
      26,
    );
  }
  function station(x, y, s, t, c, seat, i, index, span = 1.55) {
    if (i === 14) c = index === 0 ? "#344e8c" : "#258378";
    let dx = s === 1 ? 0.83 : 0,
      dy = s === -1 ? 0.83 : 0;

    if (seat !== null)
      seatActor(...pos(seat), s, c, i, index, s === 1 ? "+x" : "+y");
    put(
      x,
      y,
      (u, v) => {
        let w = s === 1 ? 1 : span,
          d = s === 1 ? span : 1;
        slab(x - w / 2, y - d / 2, w, d, 0, 1, "#ac795d");
        for (let i of [-1, 1])
          slab(
            x + i * (w / 2 - 0.14),
            y + i * (d / 2 - 0.14),
            0.16,
            0.16,
            0,
            10,
            "#7a5045",
          );
        if (i === 14) {
          slab(x - w / 2, y - d / 2, w, d, 8, 2, "#efb754");
          slab(
            x - w / 2,
            y - d / 2,
            w,
            d,
            10,
            2,
            index === 0 ? "#8c493b" : "#c78259",
          );
          slab(x - 0.4, y - 0.4, 0.8, 0.8, 12, 0.5, "#25605c");
          const offset = span / 2 - 0.24;
          const lx = x + (s === 1 ? 0 : offset),
            ly = y + (s === 1 ? offset : 0);
          slab(lx - 0.1, ly - 0.1, 0.2, 0.2, 12, 1, "#ffd479");
          slab(lx - 0.04, ly - 0.04, 0.08, 0.08, 13, 5, "#e6ac56");
          slab(lx - 0.13, ly - 0.13, 0.26, 0.26, 18, 3, "#349984");
        } else slab(x - w / 2, y - d / 2, w, d, 9, 3, "#ffd095");
        if (["meeting", "library", "notes", "sofa"].includes(t)) {
          slab(x - 0.3, y - 0.27, 0.62, 0.54, 12, 1, paper);
          slab(x - 0.15, y - 0.2, 0.35, 0.1, 13, 1, "#a28fa0");
          return;
        }
        if (t === "tools" || t === "boxes") {
          slab(
            x - 0.3,
            y - 0.3,
            0.6,
            0.6,
            12,
            6,
            t === "tools" ? "#97b7c4" : "#dc9754",
          );
          R(u - 4, v - 17, 5, 2, "#ffdf8d");
          return;
        }
        let X = x - (s === 1 ? 0.24 : 0.48),
          Y = y - (s === 1 ? 0.48 : 0.24),
          dir = -s;
        slab(x - 0.19, y - 0.19, 0.38, 0.38, 12, 2, ink);
        panel(X, Y, 16, dir, 19, 13, t === "art" ? paper : "#30334d");
        let [a, b] = O(X, Y, 16);
        for (let i = 0; i < 13; i++) {
          let h = Math.floor((i + 3) / 2);
          R(
            a + dir * (3 + i),
            b + h - 10,
            1,
            t === "art" ? 7 : 2,
            ["#67d9e0", "#ff9374", "#b197ff"][Math.floor(i / 5)],
          );
          if (i < 9 && t !== "art")
            R(a + dir * (3 + i), b + h - 6, 1, 2, "#ffb087");
        }
        slab(
          x - 0.12 + dx * 0.35,
          y - 0.12 + dy * 0.35,
          0.3,
          0.3,
          12,
          1,
          "#64475a",
        );
      },
      s === 1 ? 1 : span,
      s === 1 ? span : 1,
      34,
    );
  }
  function prop(x, y, t) {
    put(x, y, (u, v) => {
      if (
        ["lock", "server", "library", "vault", "tools", "boxes"].includes(t)
      ) {
        let books = t === "library",
          rack = t === "lock" || t === "server";
        slab(
          x - 0.55,
          y - 0.55,
          1.1,
          1.1,
          0,
          34,
          books
            ? "#c78a56"
            : rack
              ? "#596482"
              : t === "boxes"
                ? "#cc8751"
                : "#9a93a9",
        );
        if (rack || t === "boxes") {
          // An asymmetric top lip keeps all four orientations legible.
          slab(
            x + 0.28,
            y - 0.45,
            0.18,
            0.9,
            34,
            1,
            rack ? "#8de0d2" : "#f5c184",
          );
          slab(
            x - 0.32,
            y - 0.3,
            0.36,
            0.22,
            34,
            1,
            rack ? "#30374e" : "#fff0cb",
          );
        }
        for (let j = 0; j < 4; j++) {
          plane(x + 0.55, y - 0.5, 9 + j * 7, -1, 20, 6, ink);
          for (let i = 0; i < 4; i++)
            plane(
              x + 0.55,
              y - 0.44 + 0.23 * i,
              10 + j * 7,
              -1,
              4,
              books ? 5 : 3,
              books
                ? [paper, "#d47264", "#66a8bc", "#efb650"][(j + i) % 4]
                : rack
                  ? i === 0
                    ? "#7df6d7"
                    : "#455276"
                  : t === "tools"
                    ? "#efac65"
                    : "#c1bacc",
            );
        }
        return;
      }
      if (t === "film") {
        slab(x - 0.75, y - 0.5, 1.75, 0.15, 0, 30, "#ffad95");
        slab(x - 0.25, y - 0.15, 0.65, 0.65, 0, 8, paper);
        B(u - 6, v - 19, 7, 10, "#ac6997");
        R(u - 21, v - 10, 2, 16, ink);
        B(u - 27, v - 15, 14, 9, "#536880");
        return;
      }
      let X = x - 0.8,
        Y = y - 0.32;
      slab(X, Y, 1.7, 0.14, 0, 3, "#855652");
      panel(X, Y, 6, 1, 34, 22, paper);
      let [a, b] = O(X, Y);
      for (let i = 0; i < 4; i++) {
        let h = t === "graph" || t === "meeting" ? 5 + i * 3 : 8;
        R(
          a + 4 + i * 7,
          b - 10 + i * 3 - h,
          5,
          h,
          ["#eb9375", "#759cca", "#7bb897", "#d995bb"][i],
        );
      }
    });
  }
  const partitions = true;
  function floorTile(x, y, w, h, c) {
    slab(x, y, w, h, 0, 1, c);
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++)
        slab(
          x + i,
          y + j,
          0.97,
          0.97,
          1,
          0,
          shade(c, 7 + ((i * 3 + j) % 4) * 3),
        );
  }
  function rug(x, y, w, h, c) {
    slab(x, y, w, h, 1, 0, c);
    slab(x + 0.12, y + 0.12, w - 0.24, h - 0.24, 1, 0, shade(c, 28));
  }
  function executiveArt(a, b) {
    put(
      a + 1.5,
      b + 0.5,
      () => {
        plane(a + 0.25, b + 0.12, 12, 1, 50, 30, "#54334a");
        plane(a + 0.35, b + 0.12, 14, 1, 46, 26, "#ffca77");
        plane(a + 0.45, b + 0.12, 16, 1, 42, 22, "#e7967d");
        for (let j = 0; j < 42; j++) {
          const x = a + 0.45 + j / 20,
            y = b + 0.12;
          if (Math.abs(j - 29) < 5)
            plane(
              x,
              y,
              28 + Math.floor(Math.abs(j - 29) / 2),
              1,
              1,
              8 - 2 * Math.floor(Math.abs(j - 29) / 2),
              "#fff3ad",
            );
          plane(
            x,
            y,
            16,
            1,
            1,
            Math.max(5, 16 - Math.abs(j - 13), 13 - Math.abs(j - 38)),
            "#786486",
          );
          plane(
            x,
            y,
            16,
            1,
            1,
            Math.max(3, 10 - Math.abs(j - 24) / 2),
            "#324869",
          );
        }
        slab(a + 0.2, b + 0.22, 2.6, 0.62, 0, 10, "#874338");
        slab(a + 0.15, b + 0.2, 2.7, 0.7, 10, 2, "#d59154");
      },
      2.7,
      0.8,
    );
  }
  function lamp(x, y) {
    put(x, y, (u, v) => {
      slab(x - 0.25, y - 0.25, 0.5, 0.5, 0, 2, ink);
      R(u - 1, v - 27, 3, 26, ink);
      B(u - 7, v - 35, 15, 14, paper);
      R(u - 4, v - 33, 9, 9, "#fffef6");
    });
  }
  function board(x, y, i, columns = 9) {
    put(
      x + (columns * 0.33 + 0.33) / 2,
      y,
      () => {
        const span = columns * 0.33 + 0.33;
        slab(x, y - 0.1, span, 0.24, 0, 3, "#564c65");
        panel(x, y, 3, 1, Math.round(span * 20), 35, ink);
        for (let j = 0; j < columns; j++) {
          let h = i === 2 ? 6 + Math.floor(j * 2.4 + 4 * Math.sin(j)) : 5;
          plane(
            x + 0.22 + j * 0.33,
            y,
            6,
            1,
            5,
            h,
            i === 2 ? "#78e5b1" : colors[i],
          );
          if (i !== 2)
            for (let k = 0; k < 3; k++)
              plane(
                x + 0.22 + j * 0.33,
                y,
                14 + k * 7,
                1,
                5,
                4,
                [paper, "#fa9473", "#76d2ed"][(j + k) % 3],
              );
        }
      },
      columns * 0.33 + 0.33,
      0.24,
      42,
    );
  }
  function vault(x, y) {
    put(x + 0.8, y + 0.7, () => {
      slab(x, y, 1.6, 1.4, 0, 35, "#7e90a6");
      panel(x + 1.6, y + 0.1, 3, -1, 24, 29, "#586381");
      plane(x + 1.6, y + 0.6, 11, -1, 5, 13, paper);
      plane(x + 1.6, y + 0.4, 16, -1, 13, 3, paper);
    });
  }
  function table(x, y, w, d) {
    put(
      x + w / 2,
      y + d / 2,
      () => {
        slab(x + 0.2, y + 0.2, w - 0.4, d - 0.4, 0, 10, "#98644e");
        slab(x, y, w, d, 10, 3, "#fac28b");
        for (let i = 0; i < w - 1; i++)
          slab(x + 0.3 + i, y + 0.45, 0.6, 0.55, 13, 1, paper);
      },
      w,
      d,
      15,
    );
  }
  function flush() {
    // Sweep projected horizontal spans. For overlapping projections a separating
    // floor axis establishes draw order, even for long tables beside short panes.
    for (const a of q) {
      a.visited = false;
      a.behind.length = 0;
    }
    q.sort((a, b) => a.left - b.left);
    for (let i = 0; i < q.length; i++) {
      const a = q[i];
      for (let j = i + 1; j < q.length; j++) {
        const b = q[j];
        if (b.left >= a.last - 1e-6) break;
        if (b.bottom < a.top || a.bottom < b.top) continue;
        if (a.right <= b.a + 1e-6 || a.end <= b.b + 1e-6) b.behind.push(a);
        else if (b.right <= a.a + 1e-6 || b.end <= a.b + 1e-6) a.behind.push(b);
      }
    }
    function paint(item) {
      if (item.visited) return;
      item.visited = true;
      item.behind.forEach(paint);
      item.draw();
    }
    q.sort((a, b) => a.depth - b.depth).forEach(paint);
    q = [];
  }
  function desk(t) {
    if (t === 15) return "art";
    if (t === 14) return "notes";
    return (
      [
        "server",
        "art",
        "server",
        "sofa",
        "server",
        "server",
        "notes",
        "boxes",
        "tools",
        "server",
        "tools",
        "server",
      ][t] || "server"
    );
  }
  const X = (j) => j % 12,
    Y = (j) => Math.floor(j / 12),
    at = (x, y) => (x >= 0 && x < 12 && y >= 0 && y < 12 ? 12 * y + x : -1),
    near = (j) => [
      at(X(j) - 1, Y(j)),
      at(X(j) + 1, Y(j)),
      at(X(j), Y(j) - 1),
      at(X(j), Y(j) + 1),
    ],
    cells = (m, id) => m.flatMap((v, j) => (v === id ? [j] : [])),
    ids = (m) => [...new Set(m.filter((i) => i >= 0))],
    lift = 4;
  function anchor(m, i) {
    for (let size of [3, 2, 1])
      for (let j of cells(m, i)) {
        let ok = true;
        for (let x = 0; x < size; x++)
          for (let y = 0; y < size; y++)
            if (m[at(X(j) + x, Y(j) + y)] !== i) ok = false;
        if (ok) return [X(j) * 2, Y(j) * 2, size];
      }
  }
  const fx = (n) => n % 24,
    fy = (n) => Math.floor(n / 24),
    cell = (x, y) => (x < 0 || y < 0 || x >= 24 || y >= 24 ? -1 : y * 24 + x),
    adj = (n) => [
      cell(fx(n) - 1, fy(n)),
      cell(fx(n) + 1, fy(n)),
      cell(fx(n), fy(n) - 1),
      cell(fx(n), fy(n) + 1),
    ],
    tile = (n) => (n < 0 ? -1 : at(fx(n) >> 1, fy(n) >> 1)),
    pos = (n) => [fx(n) + 0.5, fy(n) + 0.5];
  function flood(start, allow) {
    let parent = new Map([[start, -1]]);
    for (let n of parent.keys())
      for (let k of adj(n))
        if (k >= 0 && !parent.has(k) && allow(k)) parent.set(k, n);
    return parent;
  }
  function pathTo(parent, n) {
    let a = [];
    while (n >= 0) {
      a.push(n);
      n = parent.get(n);
    }
    return a.reverse();
  }
  function solve(m) {
    let error = null;
    let lobby = flood(8, (n) => m[tile(n)] === -1),
      rooms = {};
    for (let i of ids(m)) {
      if (fixture(i)) continue;
      let tiles = cells(m, i),
        inside = (n) => n >= 0 && m[tile(n)] === i,
        units = tiles.flatMap((j) => {
          let a = cell(X(j) * 2, Y(j) * 2);
          return [a, a + 1, a + 24, a + 25];
        });
      let entries = [];
      for (let n of units)
        adj(n).forEach((k, d) => {
          if (lobby.has(k))
            entries.push({
              n,
              k,
              d,
              score:
                pathTo(lobby, k).length +
                (units.reduce(
                  (a, b) =>
                    a + Math.abs(fx(b) - fx(n)) + Math.abs(fy(b) - fy(n)),
                  0,
                ) /
                  units.length) *
                  2,
            });
        });
      // Odd directions are the low cutaway edges facing the viewer.
      const rank = (e) => e.score + (i >= 20 && e.d % 2 === 0 ? 10000 : 0);
      entries.sort((a, b) => rank(a) - rank(b));
      const edges = entries.filter(
        (e, j) =>
          entries.findIndex((o) => tile(o.n) === tile(e.n) && o.d === e.d) ===
          j,
      );
      if (!edges.length) {
        error ??= "No corridor access";
        continue;
      }
      let candidates = [];
      for (let n of units)
        for (let s of [1, -1]) {
          let x = fx(n),
            y = fy(n),
            b = s === 1 ? cell(x, y + 1) : cell(x + 1, y),
            seat = s === 1 ? cell(x + 1, y) : cell(x, y + 1);
          if (!inside(b) || !inside(seat)) continue;
          let wallSide = s === 1 ? 0 : 2;
          let score =
            (!inside(adj(n)[wallSide]) ? 8 : 0) +
            (!inside(adj(b)[wallSide]) ? 5 : 0) +
            (Math.abs(x - fx(edges[0].n)) + Math.abs(y - fy(edges[0].n))) / 4;
          candidates.push({ n, b, seat, s, x, y, score });
        }
      candidates.sort((a, b) => b.score - a.score);

      const clearance = (entry) =>
        units.filter(
          (n) =>
            tile(n) === tile(entry.n) &&
            (entry.d < 2 ? fx(n) === fx(entry.n) : fy(n) === fy(entry.n)),
        );
      const midpoint = (e) => [
        X(tile(e.n)) + X(tile(e.k)),
        Y(tile(e.n)) + Y(tile(e.k)),
      ];
      const pairs = [];
      if (i === 14) {
        const exits = edges.map((e) => [e, clearance(e)]);
        // Anchor the assistant by the entrance and the CEO across the room.
        const left = Math.min(...units.map(fx)),
          right = Math.max(...units.map(fx)),
          top = Math.min(...units.map(fy)),
          bottom = Math.max(...units.map(fy));
        const nearSeat = (s, x, y) =>
          candidates
            .slice()
            .sort(
              (a, b) =>
                Number(b.s === s) - Number(a.s === s) ||
                distanceTo(a, x, y) - distanceTo(b, x, y),
            );
        function distanceTo(c, x, y) {
          return Math.abs(fx(c.seat) - x) + Math.abs(fy(c.seat) - y);
        }
        const chiefs = nearSeat(1, right, Math.ceil((top + bottom) / 2)),
          aides = nearSeat(-1, left, top + 1);
        let suite;
        // Relax the orientation only when the room cannot fit the preferred pair.
        search: for (const compact of [false, true])
          for (const chief of chiefs)
            for (const aide of aides) {
              if (!compact && (chief.s !== 1 || aide.s !== -1)) continue;
              if (
                fx(chief.seat) -
                  fy(chief.seat) -
                  fx(aide.seat) +
                  fy(aide.seat) <
                (compact ? 2 : 3)
              )
                continue;
              const desks = [chief, aide],
                taken = new Set(desks.flatMap((c) => [c.n, c.b, c.seat]));
              if (taken.size !== 6) continue;
              const exit = exits
                .filter(([, cells]) => cells.every((n) => !taken.has(n)))
                .sort(
                  ([a], [b]) =>
                    Number(b.d === 2) - Number(a.d === 2) ||
                    distanceTo(aide, fx(a.n), fy(a.n)) -
                      distanceTo(aide, fx(b.n), fy(b.n)),
                )[0];
              if (!exit) continue;
              const walk = flood(exit[0].n, (n) => inside(n) && !taken.has(n));
              if (
                walk.size + 6 === units.length &&
                desks.every((c) => adj(c.seat).some((n) => walk.has(n)))
              ) {
                suite = { desks, door: exit[0] };
                break search;
              }
            }
        if (suite) {
          candidates = suite.desks;
          pairs.push({ doors: [suite.door], gap: 0 });
        }
      } else {
        for (const [j, a] of edges.entries())
          for (const b of edges.slice(j + 1)) {
            if (a.d === b.d || tile(a.k) === tile(b.k)) continue;
            const [x, y] = midpoint(a),
              [u, v] = midpoint(b);
            const gap = (x - u) ** 2 + (y - v) ** 2;
            if (gap >= 10) pairs.push({ doors: [a, b], gap });
          }
        const visibility = (p) => p.doors.filter((e) => e.d % 2).length;
        pairs.sort((a, b) => visibility(b) - visibility(a) || b.gap - a.gap);
      }
      if (!pairs.length && edges.length)
        pairs.push({ doors: [edges[0]], gap: 0 });
      let best = null;
      // Keep tight custom rooms usable even when no equipment fits alongside a desk.
      const attempts =
        i >= 20
          ? pairs.concat(pairs.map((p) => ({ ...p, bare: true })))
          : pairs;
      for (const { doors, gap, bare } of attempts) {
        const door = doors[0];
        let blocked = new Set(),
          objects = [],
          seats = [],
          protectedCells = new Set(doors.flatMap(clearance)),
          furnishings = [];
        function fit(foot, seat, draw) {
          if (
            foot.some(
              (n) => !inside(n) || blocked.has(n) || protectedCells.has(n),
            )
          )
            return false;
          let b = new Set([...blocked, ...foot]),
            p = flood(door.n, (k) => inside(k) && !b.has(k));
          if (
            p.size + b.size !== units.length ||
            furnishings.some(
              (f) =>
                f.accessCells?.every((n) => !p.has(n)) ||
                f.chairs?.some((c) => !adj(c.at).some((k) => p.has(k))),
            ) ||
            [...seats, ...(seat >= 0 ? [seat] : [])].some(
              (s) => !adj(s).some((n) => p.has(n)),
            )
          )
            return false;
          blocked = b;
          if (draw) objects.push(draw);
          if (seat >= 0) seats.push(seat);
          return true;
        }
        const themeId = groups[keys.indexOf(i)]?.team.theme ?? 0;
        const narrow =
          Math.min(
            ...[fx, fy].map(
              (f) => Math.max(...units.map(f)) - Math.min(...units.map(f)) + 1,
            ),
          ) <= 4;
        const crowded =
          i >= 20 && occupants[i].length > Math.ceil(tiles.length * 0.31);
        let tableIsland;
        if (i >= 20) {
          const id = themeId,
            area = tiles.length;
          const equipment = [id, ...extras[id]].slice(
            0,
            area < 9 ? 1 : area < 16 ? 2 : 3,
          );
          const centers = [];
          function place(code, w = 2, h = 2) {
            let choices = [];
            for (let n of units) {
              const x = fx(n),
                y = fy(n);
              if (x + w > 24 || y + h > 24) continue;
              let foot = Array.from({ length: w * h }, (_, k) =>
                cell(x + (k % w), y + Math.floor(k / w)),
              );
              if (
                foot.some(
                  (k) => !inside(k) || protectedCells.has(k) || blocked.has(k),
                )
              )
                continue;
              const [u, v] = O(x + w / 2, y + h / 2);
              if (
                seats.some((k) => {
                  const [a, b] = O(...pos(k));
                  return v > b && v - b < 42 && Math.abs(a - u) < 32;
                })
              )
                continue;
              let wall = foot.filter((k) =>
                adj(k).some((a) => !inside(a)),
              ).length;
              let spread = Math.min(
                6,
                ...centers.map(([a, b]) => Math.hypot(x - a, y - b)),
              );
              let score =
                code === 20
                  ? -foot.reduce(
                      (s, k) => s + Math.hypot(fx(k) - cx, fy(k) - cy),
                      0,
                    )
                  : wall * 3 + spread - (x + y) * 0.1;
              for (let axis of [0, 1]) {
                const front = Array.from({ length: axis ? w : h }, (_, j) =>
                  axis ? [x + j, y + h] : [x + w, y + j],
                );
                const free = front.filter(
                  ([a, b]) =>
                    a < 24 &&
                    b < 24 &&
                    inside(cell(a, b)) &&
                    !blocked.has(cell(a, b)),
                );
                if (!free.length) continue;
                const backs = front.every((_, j) =>
                  axis
                    ? y === 0 || !inside(cell(x + j, y - 1))
                    : x === 0 || !inside(cell(x - 1, y + j)),
                );
                if (code !== 20 && !backs) continue;
                choices.push({
                  x,
                  y,
                  foot,
                  axis,
                  front: free.map(([a, b]) => cell(a, b)),
                  score:
                    score +
                    (code === 20
                      ? 0
                      : (axis ? y : x) === 0
                        ? axis
                          ? 0
                          : 36
                        : 44) +
                    free.length * 2 +
                    (axis ? cy - y : cx - x),
                });
              }
            }
            for (let { x, y, foot, axis, front } of choices.sort(
              (a, b) => b.score - a.score,
            )) {
              if (
                fit(foot, -1, () => {
                  if (code === 20) {
                    put(
                      x + 1.5,
                      y + 1,
                      () => {
                        for (let j of [0.2, 2.4])
                          slab(x + j, y + 0.35, 0.32, 1.25, 0, 12, "#875441");
                        slab(x, y + 0.18, 3, 1.64, 12, 3, "#e4a668");
                        slab(
                          x + 0.12,
                          y + 0.3,
                          2.75,
                          1.38,
                          15,
                          1,
                          themes[id].floor,
                        );
                        for (let j = 0; j < 4; j++)
                          slab(
                            x + 0.28 + j * 0.62,
                            y + 0.65 + (j % 2) * 0.22,
                            0.43,
                            0.56,
                            16,
                            j % 2 ? 2 : 4,
                            j % 2 ? paper : colors[i],
                          );
                      },
                      3,
                      2,
                      22,
                    );
                  } else signature({ put, slab, R, g }, x, y, code, axis);
                })
              ) {
                centers.push([x, y]);
                furnishings.push({ kind: code, foot, accessCells: front });
                return;
              }
            }
          }
          const cx = units.reduce((s, k) => s + fx(k), 0) / units.length,
            cy = units.reduce((s, k) => s + fy(k), 0) / units.length;
          for (let code of bare
            ? []
            : narrow || crowded
              ? equipment.slice(0, 1)
              : equipment)
            place(code);
          tableIsland = () => !bare && place(20, 3, 2);
        }
        let goal = i === 14 ? 2 : 0;
        const stations = [];
        let deskGroups;
        if (i >= 20) {
          const size = tiles.length,
            id = themeId;
          goal = Math.max(
            Math.min(occupants[i].length, 12),
            size <= 6
              ? 1
              : size < 10
                ? 2
                : size < 16
                  ? 3
                  : size < 23
                    ? 4
                    : size < 30
                      ? 6
                      : size < 40
                        ? 8
                        : 12,
          );
          const cx = units.reduce((a, n) => a + fx(n), 0) / units.length,
            cy = units.reduce((a, n) => a + fy(n), 0) / units.length;
          // A row faces a wall. A double row joins tabletops with chairs on the perimeter.
          const packs = [],
            layoutGroups = [];
          const clear = new Set();
          for (let n of units)
            for (let flip of [false, true])
              for (let both of [true, false])
                for (let count of [2, 3, 1, 4]) {
                  const total = count * (both ? 2 : 1);
                  if (
                    total > goal ||
                    (both && count > 3) ||
                    (total === 1 && goal > 1 && size > 7 && !narrow)
                  )
                    continue;
                  let x = fx(n),
                    y = fy(n),
                    w = crowded ? Math.ceil(1.25 * count) : 2 * count,
                    h = both ? 4 : 2;
                  let atLocal = (a, b) =>
                    cell(x + (flip ? b : a), y + (flip ? a : b));
                  if (
                    !both &&
                    !Array.from(
                      { length: w },
                      (_, k) => !inside(atLocal(k, -1)),
                    ).every(Boolean)
                  )
                    continue;
                  let foot = [],
                    aisle = [],
                    places = [];
                  for (let j = 0; j < h; j++)
                    for (let k = 0; k < w; k++) foot.push(atLocal(k, j));
                  if (
                    foot.some(
                      (k) =>
                        !inside(k) || blocked.has(k) || protectedCells.has(k),
                    )
                  )
                    continue;
                  for (let j = 0; j < count; j++)
                    for (let rev of both ? [true, false] : [false]) {
                      let row = rev ? 1 : h - 2,
                        side = rev ? -1 : 1;
                      const span = w / count,
                        center = (j + 0.5) * span,
                        k = Math.floor(center - 0.001);
                      places.push({
                        a: atLocal(k, row),
                        seat: atLocal(k, row + side),
                        flip,
                        rev,
                        span,
                        offset: center - k - 0.5,
                      });
                      aisle.push(atLocal(k, row + 2 * side));
                    }
                  if (aisle.some((k) => !inside(k) || blocked.has(k))) continue;
                  const dx = x + (flip ? h : w) / 2 - 0.5,
                    dy = y + (flip ? w : h) / 2 - 0.5;
                  let score =
                    (both && count === 1 ? -35 : 0) +
                    (!both && (flip ? x : y) === 0 ? 28 : 0) +
                    total * 13 +
                    (both ? (count === 2 ? 62 : 12) : 6) +
                    (both && [0, 3, 4, 7].includes(id) ? 8 : 0) -
                    Math.hypot(dx - cx, dy - cy) * (both ? 4 : 0.5);
                  packs.push({
                    places,
                    foot,
                    aisle,
                    score,
                    dx,
                    dy,
                    flip,
                    both,
                  });
                }
          // Compare wall only, cluster only and both hybrid placement orders from the same fixture plan.
          const baseBlocked = blocked,
            baseObjects = objects.length,
            baseClear = [...protectedCells];
          let winner = null;
          for (const mode of ["wall", "center", "mix", "reverse"]) {
            blocked = baseBlocked;
            objects.length = baseObjects;
            seats.length = 0;
            layoutGroups.length = 0;
            clear.clear();
            protectedCells = new Set(baseClear);
            while (seats.length < goal) {
              let left = goal - seats.length,
                ok = false;
              for (let pack of packs
                .map((p) => ({
                  ...p,
                  rank:
                    p.score +
                    ((mode === "mix" || mode === "reverse") &&
                    p.both ===
                      (layoutGroups.length === 0
                        ? mode === "reverse"
                        : !layoutGroups[0].both)
                      ? 180
                      : 0) +
                    (left === p.places.length ? 25 : 0) -
                    (left - p.places.length === 1 ? 30 : 0) +
                    layoutGroups.reduce(
                      (a, q) =>
                        a +
                        (q.flip === p.flip ? 22 : 0) +
                        (p.dx === q.dx || p.dy === q.dy ? 32 : 0) +
                        Math.min(9, Math.hypot(p.dx - q.dx, p.dy - q.dy)) * 2,
                      0,
                    ),
                }))
                .sort((a, b) => b.rank - a.rank)) {
                let { places, foot, aisle } = pack;
                if (narrow && pack.both) continue;
                if (
                  (mode === "wall" && pack.both) ||
                  (mode === "center" && !pack.both)
                )
                  continue;
                if (
                  places.length > left ||
                  foot.some((k) => clear.has(k) || blocked.has(k)) ||
                  aisle.some((k) => blocked.has(k))
                )
                  continue;
                if (
                  layoutGroups.some((q) =>
                    foot.some((n) => adj(n).some((k) => q.foot.includes(k))),
                  )
                )
                  continue;
                let start = seats.length;
                if (
                  !fit(foot, -1, () =>
                    places.forEach(({ a, offset, span, flip, rev }, j) => {
                      drawWorkstation(
                        a,
                        offset,
                        span,
                        flip,
                        rev,
                        i,
                        id,
                        start + j,
                      );
                    }),
                  )
                )
                  continue;
                aisle.forEach((k) => {
                  clear.add(k);
                  protectedCells.add(k);
                });
                places.forEach((p) => seats.push(p.seat));
                layoutGroups.push(pack);
                ok = true;
                break;
              }
              if (!ok) break;
            }
            let wall = layoutGroups
                .filter((q) => !q.both)
                .reduce((a, q) => a + q.places.length, 0),
              center = seats.length - wall;
            let value =
              seats.length * 15 +
              Math.min(occupants[i].length, seats.length) * 12 +
              (wall && center && size >= 15 ? 85 : 0) +
              (wall && size < 15 ? 40 : 0) -
              layoutGroups.length * 2;
            if (!winner || winner.value < value)
              winner = {
                value,
                blocked,
                objects: objects.slice(),
                seats: seats.slice(),
                protectedCells,
                wall,
                center,
              };
          }
          ({ blocked, objects, seats, protectedCells } = winner);
          deskGroups = { wall: winner.wall, central: winner.center };
          if (seats.length) goal = seats.length;
          else goal = 1;
        }
        if (!seats.length)
          for (let { n, b, seat, s, x, y } of candidates) {
            if (seats.length >= goal) break;
            let index = seats.length;
            const spec = { x, y, s, span: 1.55, shift: 0 };
            if (
              fit([n, b, seat], seat, () => {
                station(
                  x + (s === 1 ? 0.5 : 1 + spec.shift),
                  y + (s === 1 ? 1 + spec.shift : 0.5),
                  s,
                  desk(types[i]),
                  colors[i],
                  seat,
                  i,
                  index,
                  spec.span,
                );
              })
            )
              stations.push(spec);
          }
        if (!shared(i) && !seats.length) continue;
        if (deskGroups && !deskGroups.wall && !deskGroups.central)
          deskGroups.wall = seats.length;
        let order = units
          .slice()
          .sort(
            (a, b) =>
              adj(b).filter((k) => !inside(k)).length -
              adj(a).filter((k) => !inside(k)).length,
          );

        if (shared(i)) {
          const center = units.reduce(
            ([a, b], n) => [a + fx(n) / units.length, b + fy(n) / units.length],
            [0, 0],
          );
          // Prefer the largest central island that leaves a connected aisle.
          island: for (const [length, depth] of i === 12
            ? [
                [6, 2],
                [5, 2],
                [4, 2],
                [4, 1],
                [3, 1],
                [2, 1],
              ]
            : [
                [3, 1],
                [2, 1],
              ]) {
            for (const vertical of [true, false]) {
              const w = vertical ? depth : length,
                h = vertical ? length : depth;
              const distance = (n) =>
                Math.hypot(
                  fx(n) + (w - 1) / 2 - center[0],
                  fy(n) + (h - 1) / 2 - center[1],
                );
              for (const n of [...units].sort(
                (a, b) => distance(a) - distance(b),
              )) {
                const x = fx(n),
                  y = fy(n);
                const top = Array.from({ length: w * h }, (_, j) =>
                  cell(x + (j % w), y + Math.floor(j / w)),
                );
                if (!top.every(inside)) continue;
                const chairs = [];
                const count = i === 12 ? Math.ceil(length / 2) : 1;
                for (const side of [-1, 1])
                  for (let j = 0; j < count; j++) {
                    const offset = Math.round(
                      (j * (length - 1)) / Math.max(1, count - 1),
                    );
                    const across = side < 0 ? -1 : depth;
                    chairs.push({
                      at: cell(
                        x + (vertical ? across : offset),
                        y + (vertical ? offset : across),
                      ),
                      back: (side < 0 ? "-" : "+") + (vertical ? "x" : "y"),
                    });
                  }
                const foot = [...top, ...chairs.map((c) => c.at)];
                if (
                  chairs.some(
                    (c) =>
                      !adj(c.at).some(
                        (k) =>
                          inside(k) && !blocked.has(k) && !foot.includes(k),
                      ),
                  )
                )
                  continue;
                if (
                  fit(foot, -1, () => {
                    put(
                      x + w / 2,
                      y + h / 2,
                      () => {
                        slab(
                          x + 0.17,
                          y + 0.17,
                          w - 0.34,
                          h - 0.34,
                          0,
                          10,
                          "#865245",
                        );
                        slab(
                          x,
                          y,
                          w,
                          h,
                          10,
                          3,
                          i === 12 ? "#edac72" : "#f4d69a",
                        );
                        for (let j = 0; j < length; j++) {
                          const a = x + (vertical ? 0.2 : j + 0.2),
                            b = y + (vertical ? j + 0.2 : 0.2);
                          slab(
                            a,
                            b,
                            0.58,
                            0.58,
                            13,
                            1,
                            i === 12
                              ? paper
                              : ["#fa8578", "#71bcd3", "#b782dd"][j],
                          );
                          if (depth === 2)
                            slab(
                              a + (vertical ? 1 : 0),
                              b + (vertical ? 0 : 1),
                              0.54,
                              0.5,
                              13,
                              1,
                              j % 2 ? paper : "#436380",
                            );
                        }
                      },
                      w,
                      h,
                      16,
                    );
                    for (const { at, back } of chairs) {
                      const [a, b] = pos(at);
                      put(a, b, () => chair(a, b, colors[i], back));
                    }
                  })
                ) {
                  furnishings.push({
                    kind: i === 12 ? "conference" : "workbench",
                    top,
                    chairs,
                  });
                  break island;
                }
              }
            }
          }
          for (const kind of ["board", "lamp", "supplies"]) {
            const width =
              kind === "board" ? (i === 13 ? 3 : 4) : kind === "lamp" ? 1 : 2;
            for (const n of order) {
              const x = fx(n),
                y = fy(n);
              const foot = Array.from({ length: width }, (_, k) =>
                cell(x + k, y),
              );
              if (
                kind === "board" &&
                foot.some((k) => inside(cell(fx(k), y - 1)))
              )
                continue;
              if (kind !== "board" && adj(n).every(inside)) continue;
              if (
                fit(foot, -1, () => {
                  if (kind === "board")
                    board(
                      x + 0.35,
                      y + 0.4,
                      i === 12 ? 2 : 4,
                      i === 13 ? 6 : 9,
                    );
                  else if (kind === "lamp") lamp(x + 0.5, y + 0.5);
                  else
                    put(x + 1, y + 0.5, () => {
                      slab(x + 0.05, y + 0.1, 1.9, 0.8, 0, 10, "#97614d");
                      slab(x, y, 2, 1, 10, 2, "#fac28b");
                      for (let j = 0; j < 4; j++)
                        slab(
                          x + 0.15 + j * 0.45,
                          y + 0.3,
                          0.3,
                          0.4,
                          12,
                          j % 2 ? 5 : 3,
                          (i === 12
                            ? ["#6297bb", paper]
                            : ["#e8726a", "#568eba", "#ffc355", "#75ba89"])[
                            j % (i === 12 ? 2 : 4)
                          ],
                        );
                    });
                })
              ) {
                furnishings.push({ kind, foot });
                break;
              }
            }
          }
        }
        if (i >= 20 && tiles.length >= 24) tableIsland();
        if (i === 14 && stations.length === 2) {
          const [chief, aide] = stations;
          const rect = (x, y, w, h) =>
            Array.from({ length: w * h }, (_, k) =>
              cell(x + (k % w), y + Math.floor(k / w)),
            );
          const available = (n) =>
            inside(n) && !blocked.has(n) && !protectedCells.has(n);
          const carpet = (x, y, w, h, color) => {
            rug(x, y, w, h, color);
            slab(x + 0.21, y + 0.21, w - 0.42, h - 0.42, 1, 0, color);
          };
          const { x, y, s } = chief;
          const cross = s === 1;
          const extension = cross ? cell(x, y - 1) : cell(x - 1, y);
          if (fit([extension], -1, null)) {
            chief.span = 2.94;
            chief.shift = -0.5;
          }
          const guest = cross ? cell(x - 2, y) : cell(x, y - 2);
          const aisle = cross ? cell(x - 1, y) : cell(x, y - 1);
          if (
            available(aisle) &&
            fit([guest], -1, () => {
              const [a, b] = pos(guest);
              put(a, b, () => chair(a, b, "#bd6944", cross ? "-x" : "-y"));
            })
          ) {
            protectedCells.add(aisle);
            const rx = x - (cross ? 2 : 1),
              ry = y - (cross ? 1 : 2),
              w = cross ? 4 : 3,
              h = cross ? 3 : 4;
            if (rect(rx, ry, w, h).every(inside))
              objects.push(() => carpet(rx, ry, w, h, "#365570"));
          }
          // Keep the sofa and coffee table together on a cutaway edge.
          const center =
            Math.round(
              units.reduce((sum, n) => sum + fx(n), 0) / units.length,
            ) - 3;
          const rank = (n) => fy(n) - Math.abs(fx(n) - center);
          let lounge = false;
          for (const n of units.slice().sort((a, b) => rank(b) - rank(a))) {
            const a = fx(n),
              b = fy(n);
            const rear = rect(a, b + 1, 3, 1),
              front = rect(a, b - 1, 3, 1);
            if (
              rear.some(inside) ||
              !front.every(available) ||
              !rect(a, b - 2, 3, 1).every(available)
            )
              continue;
            if (
              !fit([...rect(a, b, 3, 1), ...rect(a, b - 2, 2, 1)], -1, () => {
                carpet(a, b - 2, 3, 3, "#913e4b");
                couch(a + 0.78, b + 0.5, "#28635f", "+y");
                put(
                  a + 1,
                  b - 1.4,
                  () => {
                    slab(a + 0.28, b - 1.7, 1.44, 0.6, 1, 5, "#814838");
                    slab(a + 0.15, b - 1.8, 1.7, 0.8, 6, 2, "#db9462");
                    slab(a + 0.66, b - 1.57, 0.4, 0.35, 8, 1, paper);
                    slab(a + 1.26, b - 1.5, 0.17, 0.18, 8, 3, "#fff3cf");
                  },
                  1.7,
                  0.8,
                );
              })
            )
              continue;
            front.forEach((k) => protectedCells.add(k));
            furnishings.push({ kind: "sofa", front, rear, back: "+y" });
            lounge = true;
            fit([cell(a + 2, b - 2)], -1, () =>
              put(a + 2.5, b - 1.5, () =>
                chair(a + 2.5, b - 1.5, "#d38c44", "-y"),
              ),
            );
            fit([cell(a - 1, b)], -1, () => lamp(a - 0.5, b + 0.5));
            break;
          }
          const px = aide.x + 2,
            py = aide.y + 1;
          if (aide.s === -1)
            fit(rect(px, py, 1, 2), -1, () =>
              put(
                px + 0.5,
                py + 1,
                () => {
                  slab(px + 0.26, py + 0.16, 0.48, 1.65, 0, 7, "#a45a39");
                  for (let j = 0; j < 4; j++) {
                    slab(
                      px + 0.23,
                      py + 0.16 + j * 0.4,
                      0.54,
                      0.4,
                      7,
                      5,
                      j % 2 ? "#387454" : "#56984d",
                    );
                    slab(
                      px + 0.34,
                      py + 0.16 + j * 0.4,
                      0.26,
                      0.28,
                      12,
                      2,
                      "#a3c656",
                    );
                  }
                },
                0.54,
                1.65,
              ),
            );
          let cabinet = false,
            bookcase = false;
          for (const n of units
            .slice()
            .sort(
              (a, b) => Math.abs(fx(a) - x + 2) - Math.abs(fx(b) - x + 2),
            )) {
            const a = fx(n),
              b = fy(n);
            if (
              rect(a, b - 1, 3, 1).some(inside) ||
              !rect(a, b + 1, 3, 1).every(available)
            )
              continue;
            if (fit(rect(a, b, 3, 1), -1, () => executiveArt(a, b))) {
              cabinet = true;
              // Tuck a bookcase against the same wall as the landscape.
              const rear = rect(a - 2, b - 1, 2, 1),
                front = rect(a - 2, b + 1, 2, 1);
              if (
                !rear.some(inside) &&
                front.every(available) &&
                fit(rect(a - 2, b, 2, 1), -1, () =>
                  put(
                    a - 1,
                    b + 0.5,
                    () => {
                      slab(a - 1.9, b + 0.1, 1.8, 0.8, 0, 30, "#9a5935");
                      for (let row = 0; row < 3; row++)
                        for (let j = 0; j < 7; j++) {
                          plane(
                            a - 1.8 + j * 0.23,
                            b + 0.91,
                            2 + row * 9,
                            1,
                            4,
                            6 + (j % 2),
                            ["#f5b964", "#587595", "#fff1c7", "#a74747"][
                              (row + j) % 4
                            ],
                          );
                        }
                      slab(a - 1.95, b + 0.07, 1.9, 0.87, 30, 2, "#cf9058");
                    },
                    1.9,
                    0.9,
                  ),
                )
              ) {
                front.forEach((k) => protectedCells.add(k));
                furnishings.push({ kind: "shelf", front, rear, back: "-y" });
                bookcase = true;
              }
              break;
            }
          }
          // Reserve the whole footprint and protect both seats and the entry.
          for (const kind of [
            ...(lounge ? [] : ["sofa"]),
            ...(bookcase ? [] : ["shelf"]),
            ...(cabinet ? [] : ["sideboard"]),
          ]) {
            placement: for (const back of kind === "sofa"
              ? ["-y", "-x", "+y", "+x"]
              : kind === "shelf"
                ? ["-x", "-y"]
                : ["-y", "+y"]) {
              const vertical = back.endsWith("x"),
                width = kind === "sofa" ? (vertical ? 1 : 3) : 2,
                depth = kind === "shelf" ? 2 : vertical ? 3 : 1;
              for (const n of order) {
                const x = fx(n),
                  y = fy(n);

                const edge = (rear) =>
                  Array.from({ length: vertical ? depth : width }, (_, j) => {
                    const low = rear === back.startsWith("-");
                    return vertical
                      ? cell(x + (low ? -1 : width), y + j)
                      : cell(x + j, y + (low ? -1 : depth));
                  });
                const front = edge(false);
                if (
                  edge(true).some(inside) ||
                  front.some((n) => !inside(n) || blocked.has(n))
                )
                  continue;

                const footprint = Array.from(
                  { length: width * depth },
                  (_, k) => cell(x + (k % width), y + Math.floor(k / width)),
                );
                const [u, v] = O(x + width / 2, y + depth / 2);
                if (
                  seats.some((seat) => {
                    const [a, b] = O(...pos(seat));
                    return v > b - 6 && v - b < 58 && Math.abs(a - u) < 52;
                  })
                )
                  continue;
                if (
                  fit(footprint, -1, () => {
                    if (kind === "shelf") prop(x + 1, y + 1, "library");
                    else if (kind === "sofa")
                      couch(
                        x + (vertical ? 0.5 : 0.78),
                        y + (vertical ? 0.78 : 0.5),
                        "#28635f",
                        back,
                      );
                    else
                      put(x + 1, y + 0.5, () => {
                        slab(x + 0.06, y + 0.06, 1.88, 0.88, 1, 10, "#713f38");
                        slab(x + 0.04, y + 0.04, 1.92, 0.92, 11, 2, "#ecb767");
                        slab(x + 0.34, y + 0.3, 0.28, 0.28, 13, 6, "#fbebcd");
                        slab(x + 1.1, y + 0.2, 0.56, 0.48, 13, 3, "#265653");
                      });
                  })
                ) {
                  front.forEach((n) => protectedCells.add(n));
                  furnishings.push({ kind, front, rear: edge(true), back });
                  break placement;
                }
              }
            }
          }

          // Furnish clear spans, keeping a walkable ring around each grouping.
          function island(kind, w, h, draw) {
            const occupied = units.filter(
              (n) => !available(n) || adj(n).some((k) => !inside(k)),
            );
            const sites = [];
            for (const n of units) {
              const a = fx(n),
                b = fy(n);
              const footprint = rect(a, b, w, h);
              if (!footprint.every(available)) continue;
              const ring = rect(a - 1, b - 1, w + 2, h + 2).filter(
                (k) => !footprint.includes(k),
              );
              if (!ring.every((k) => inside(k) && !blocked.has(k))) continue;
              const clearance = Math.min(
                ...occupied.map((k) =>
                  Math.hypot(fx(k) - a - (w - 1) / 2, fy(k) - b - (h - 1) / 2),
                ),
              );
              sites.push({ a, b, footprint, ring, clearance });
            }
            for (const { a, b, footprint, ring } of sites.sort(
              (p, q) => q.clearance - p.clearance,
            )) {
              if (!fit(footprint, -1, () => draw(a, b))) continue;
              ring.forEach((k) => protectedCells.add(k));
              furnishings.push({
                kind,
                front: ring,
                rear: [],
                foot: footprint,
              });
              return true;
            }
            return false;
          }
          if (tiles.length >= 21) {
            for (const width of tiles.length >= 36 ? [6, 4] : [4]) {
              if (
                island("conference", width, 4, (a, b) => {
                  carpet(a, b, width, 4, "#306560");
                  table(a + 0.28, b + 1.1, width - 0.56, 1.8);
                  for (let j = 1; j < width; j += 2) {
                    for (const side of [0, 3]) {
                      const u = a + j,
                        v = b + side + 0.5;
                      put(u, v, () =>
                        chair(u, v, "#995743", side ? "+y" : "-y"),
                      );
                    }
                  }
                })
              )
                break;
            }
          }
          if (
            tiles.length >= 30 ||
            (tiles.length >= 20 &&
              !furnishings.some((f) => f.kind === "conference"))
          ) {
            island("reading", 4, 3, (a, b) => {
              carpet(a, b, 4, 3, "#a26a39");
              for (const side of [0, 3]) {
                const u = a + side + 0.5;
                put(u, b + 1.5, () =>
                  chair(u, b + 1.5, "#405878", side ? "+x" : "-x"),
                );
              }
              put(a + 2, b + 1.5, () => {
                slab(a + 1.5, b + 1.15, 1, 0.7, 1, 6, "#734236");
                slab(a + 1.35, b + 1, 1.3, 1, 7, 2, "#dfa369");
                slab(a + 1.6, b + 1.24, 0.46, 0.5, 9, 1, paper);
              });
              lamp(a + 0.5, b + 0.5);
              tree(a + 3.5, b + 0.5, 0.85);
            }) ||
              island("bistro", 3, 2, (a, b) => {
                carpet(a, b, 3, 2, "#a26a39");
                for (const side of [0, 2])
                  put(a + side + 0.5, b + 1, () =>
                    chair(a + side + 0.5, b + 1, "#405878", side ? "+x" : "-x"),
                  );
                table(a + 1, b + 0.4, 1, 1.2);
              });
          }
          for (let j = 0; j < Math.floor(tiles.length / 32); j++) {
            if (
              !island("greenery", 3, 1, (a, b) => {
                put(
                  a + 1.5,
                  b + 0.5,
                  () => {
                    slab(a + 0.1, b + 0.12, 2.8, 0.76, 0, 7, "#9c583c");
                    for (let k = 0; k < 5; k++)
                      slab(
                        a + 0.15 + k * 0.54,
                        b + 0.16,
                        0.54,
                        0.68,
                        7,
                        k % 2 ? 6 : 9,
                        k % 2 ? "#599651" : "#80ae57",
                      );
                  },
                  2.8,
                  0.76,
                );
              })
            )
              break;
          }
        }
        let plants = 0;
        for (let n of order)
          if (
            adj(n).filter((k) => !inside(k)).length >= 2 &&
            fit([n], -1, () => tree(...pos(n), 0.86)) &&
            ++plants >= Math.ceil(tiles.length / 9)
          )
            break;
        const routes = doors.map((entry) => ({
          p: flood(entry.n, (k) => inside(k) && !blocked.has(k)),
          hall: pathTo(lobby, entry.k),
        }));
        let paths = seats.map((s, index) => {
          const { p, hall } = routes[index % routes.length];
          return [
            ...hall,
            ...pathTo(
              p,
              adj(s)
                .filter((n) => p.has(n))
                .sort((a, b) => pathTo(p, a).length - pathTo(p, b).length)[0],
            ),
            s,
          ];
        });
        let score =
          seats.length * 10000 +
          gap +
          objects.length +
          doors.filter((entry) => entry.d % 2).length * 1000;
        if (!best || best.score < score)
          best = {
            door,
            doors,
            paths,
            objects,
            blocked,
            seats,
            furnishings,
            deskGroups,
            ...(i === 14 ? { stations } : {}),
            score,
          };
        if (seats.length === goal && (i >= 20 || objects.length > 0)) break;
      }
      if (!best) {
        error ??= "No accessible desk in " + names[i] + ". Widen the room.";
        continue;
      }
      rooms[i] = best;
    }
    return { rooms, error };
  }
  const fixture = (i) => i === 16 || i === 17;
  function decor(j, k, t = 0) {
    let first = q.length;
    if (fixture(k))
      prop(X(j) * 2 + 1, Y(j) * 2 + 1, k === 16 ? "server" : "boxes");
    else rawDecor(j, k);
    for (let i = first; i < q.length; i++) {
      // Manual furnishings stay within their rotated tile footprint.
      const item = q[i],
        x = X(j) * 2 + 1,
        y = Y(j) * 2 + 1;
      const wide = k === -10 || k === -3 || k === -7 || k === -6;
      const rx = wide ? (t % 2 ? 0.55 : 0.92) : 0.75,
        ry = wide ? (t % 2 ? 0.92 : 0.55) : 0.75;
      Object.assign(item, {
        a: x - rx,
        b: y - ry,
        right: x + rx,
        end: y + ry,
        left: x - y - rx - ry,
        last: x - y + rx + ry,
        top: x + y - rx - ry - 5,
        bottom: x + y + rx + ry,
      });
      let fn = q[i].draw;
      q[i].draw = () => {
        orientation = t ? [X(j) * 2 + 1, Y(j) * 2 + 1, t] : null;
        try {
          if (t && [-2, -5, -15, -17].includes(k)) {
            let [px, py] = O(X(j) * 2 + 1, Y(j) * 2 + 1);
            g.save();
            g.translate(px, py);
            g.scale(t === 1 || t === 2 ? -1 : 1, 1);
            g.translate(-px, -py);
            fn();
            g.restore();
          } else fn();
        } finally {
          orientation = null;
        }
      };
    }
  }
  function rawDecor(j, k) {
    let x = X(j) * 2 + 1,
      y = Y(j) * 2 + 1;
    if (k <= -8)
      put(x, y, (u, v) => {
        const dark = "#47415c",
          white = "#fff1cd",
          red = "#dd684f",
          blue = "#68cdda";
        let block = (w, h, d, z, c) =>
          slab(x - w / 2, y - h / 2, w, h, z, d, c);
        if (k === -8) {
          block(1.6, 0.8, 10, 0, dark);
          block(1.6, 0.8, 14, 10, "#77e4eb");
          block(1.7, 0.9, 2, 24, dark);
          R(u - 12, v - 16, 6, 3, "#ffae41");
          R(u + 4, v - 14, 5, 3, red);
          R(u - 7, v - 20, 2, 2, white);
        }
        if (k === -9) {
          block(1.25, 1, 32, 0, red);
          panel(x + 0.625, y - 0.47, 10, -1, 19, 21, dark);
          for (let j = 0; j < 3; j++)
            for (let i = 0; i < 3; i++)
              plane(
                x + 0.625,
                y - 0.36 + j * 0.28,
                12 + i * 6,
                -1,
                3,
                4,
                [blue, white, "#f6c83c"][j],
              );
          plane(x + 0.625, y - 0.3, 4, -1, 12, 3, dark);
        }
        if (k === -10) {
          block(1.8, 0.95, 7, 0, "#a04f62");
          for (let a of [-0.41, 0.41])
            slab(x + a - 0.39, y - 0.19, 0.78, 0.6, 7, 2, "#ffb9a4");
          slab(x - 0.9, y - 0.5, 1.8, 0.25, 6, 10, "#ea8c83");
        }
        if (k === -11) {
          block(0.22, 0.22, 29, 0, "#a06142");
          panel(x - 0.7, y, 7, 1, 28, 21, white);
          plane(x - 0.56, y, 11, 1, 22, 13, blue);
          plane(x - 0.3, y, 12, 1, 6, 6, "#ffdf65");
          plane(x - 0.56, y, 10, 1, 22, 5, "#699967");
        }
        if (k === -12) {
          block(0.83, 0.83, 19, 0, white);
          block(0.59, 0.59, 11, 19, blue);
          R(u + 2, v - 14, 6, 6, dark);
          R(u + 3, v - 14, 2, 2, red);
        }
        if (k === -13) {
          block(1.6, 0.8, 12, 0, "#bb7a51");
          block(1.7, 0.9, 2, 12, white);
          block(0.7, 0.64, 10, 14, dark);
          R(u - 4, v - 20, 8, 2, red);
          R(u, v - 16, 4, 3, white);
        }
        if (k === -14) {
          block(1, 1, 16, 0, "#7163bb");
          block(1, 0.76, 15, 16, dark);
          panel(x + 0.5, y - 0.37, 18, -1, 15, 11, blue);
          block(1.1, 0.85, 3, 31, "#ff8cab");
          R(u + 1, v - 12, 4, 3, "#ffdf45");
        }
        if (k === -15) {
          block(0.95, 0.95, 9, 0, "#cd7753");
          for (let a of [-7, 0, 7]) {
            R(u + a, v - 17 + a / 3, 2, 10, "#529156");
            B(u + a - 3, v - 22 + a / 3, 8, 8, a === 0 ? "#fbd767" : "#ff7da0");
            R(u + a, v - 19 + a / 3, 2, 2, white);
          }
        }
        if (k === -16) {
          block(1.3, 0.95, 16, 0, "#aab8cb");
          block(1.4, 1, 5, 16, dark);
          block(1, 0.7, 2, 21, white);
          plane(x + 0.65, y - 0.33, 8, -1, 13, 4, dark);
        }
        if (k === -17) {
          block(0.75, 0.75, 28, 0, "#af6941");
          B(u - 9, v - 33, 19, 18, white);
          R(u, v - 30, 2, 8, dark);
          R(u, v - 24, 5, 2, dark);
          R(u - 1, v - 14, 2, 10, "#ffcf63");
        }
      });

    if (k === -2) tree(x, y, 1.3);
    if (k === -3)
      put(x, y, () => {
        for (let a of [-0.4, 0.4]) chair(x + a, y, "#608b86");
      });
    if (k === -4) prop(x, y, "library");
    if (k === -5) lamp(x, y);
    if (k === -6) table(x - 0.8, y - 0.55, 1.6, 1.1);
    if (k === -7)
      put(x, y, () => {
        slab(x - 0.87, y - 0.37, 1.74, 0.74, 0, 8, "#c68058");
        for (let a of [-0.55, 0, 0.55]) {
          slab(x + a - 0.26, y - 0.26, 0.52, 0.52, 8, 6, "#509168");
          slab(x + a - 0.19, y - 0.19, 0.38, 0.38, 14, 3, "#9fcd74");
        }
      });
  }

  // Four pods share one continuous 24×24 interior. Front rows use the lower
  // doorway and back rows use the side aisle, keeping both rows clear of desks.
  function department(i) {
    const c = colors[i],
      t = types[i],
      tint = tints[i],
      members = occupants[i],
      n = Math.min(32, members.length);
    const attendees = options.attendees || [];
    function feature(t, x, y, c) {
      if (t === 14) {
        table(x, y + 1, 3, 1.7);
        prop(x + 4, y + 1, "library");
        return;
      }
      if (t === 15) {
        board(x, y, 1);
        table(x, y + 2, 3, 1.6);
        return;
      }
      if (t === 16 || t === 17) {
        for (let a = 0; a < 3; a++)
          prop(x + a * 1.5, y + 1, t === 16 ? "server" : "boxes");
        return;
      }
      if (t === 12) {
        table(x + 0.35, y + 1.5, 3.7, 1.7);
        for (let j of [1, 2.3, 3.5])
          for (let b of [0.9, 3.9])
            put(x + j, y + b, () =>
              chair(x + j, y + b, c, b > 2 ? "+y" : "-y"),
            );
        return;
      }
      if (t === 13 || t === 1) {
        rug(x - 0.3, y - 0.3, 4.6, 2.35, c);
        prop(x + 1.6, y + 1, "film");
        lamp(x + 3.6, y + 0.6);
        return;
      }
      if (t === 2) {
        vault(x - 0.25, y - 0.25);
        prop(x + 2.5, y + 0.5, "vault");
        return;
      }
      if (t === 3 || t === 5) {
        couch(x + 0.5, y + 0.55, c);
        tree(x + 3.5, y + 0.25);
        return;
      }
      if (t === 4 || t === 11) {
        board(x + 0.3, y + 0.2, 2);
        return;
      }
      for (let a = 0; a < 3; a++)
        prop(
          x + 0.2 + a * 1.35,
          y + 0.35,
          {
            0: "server",
            6: "library",
            7: "boxes",
            8: "tools",
            9: "lock",
            10: "library",
          }[t] || "library",
        );
    }

    slab(0, 0, 24, 24, -17, 10, ink);
    slab(0, 0, 24, 24, -7, 8, "#c18e70");
    floorTile(0, 0, 24, 24, "#e6c6a3");
    windowRun(0, 0, 24, 1);
    windowRun(0, 0, 24, -1);

    function floorRoom(x, y, w, h, col) {
      floorTile(x, y, w, h, col);
      slab(x, y, w, 0.14, 1, 2, c);
      slab(x, y, 0.14, h, 1, 2, c);
    }
    function glass(x, y, w, h) {
      if (x) wall(x, y, h, -1, 1, true);
      if (y) wall(x, y, w, 1, 1, true);
      wall(x + w, y, h, -1, 0, true);
      wall(x, y + h, w, 1, 0, true);
    }
    let pods = [
      [0, 0],
      [11, 0],
      [0, 10],
      [11, 10],
    ];
    for (let [p, [x, y]] of pods.entries()) {
      floorRoom(x, y, 9, 8, p === 0 || p === 3 ? tint : shade(tint, 9));
      glass(x, y, 9, 8);
      let count = Math.floor(n / 4) + (p < n % 4 ? 1 : 0);
      let idsHere = Array.from({ length: count }, (_, m) => p + 4 * m);
      if (p === 0 || p === 3) tree(x + 0.65, y + 0.8);
      if (p === 1 || p === 2) lamp(x + 0.7, y + 0.8);
      if (count <= 4) {
        if (p === 0) feature(t, x + 1.25, y + 0.95, c);
        else if (p === 1) {
          board(x + 2.7, y + 0.7, t % 4);
          prop(x + 7.7, y + 1, t === 0 ? "tools" : "library");
        } else if (p === 2) {
          couch(x + 1.7, y + 1.2, c);
          table(x + 1.8, y + 2.1, 2, 1);
          tree(x + 7.7, y + 1);
        } else {
          prop(x + 1.4, y + 1, t === 2 ? "vault" : "library");
          prop(x + 2.7, y + 1, t === 0 ? "server" : "library");
          board(x + 4.8, y + 0.65, t % 4);
        }
      }
      if (!count) {
        rug(x + 1, y + 4, 6.9, 2.9, shade(tint, -21));
        table(x + 2.7, y + 4.6, 3.5, 1.5);
      }
      for (let [m, id] of idsHere.entries()) {
        const a = x + 1.5 + (m % 4) * 2,
          b = y + (m < 4 ? 5.5 : 1.5);
        station(a, b, -1, t === 0 && p === 1 ? "tools" : desk(t), c, null);
        const person = members[id],
          attendance = attendees.indexOf(person.id);
        const sx = a,
          sy = b + 1;
        put(sx, sy, () => chair(sx, sy, shade(c, -10), "+y"));
        if (attendance >= 0) continue;
        const start = Math.floor(sx) + 24 * Math.floor(sy);
        const route = [start, start + 24];
        const target = x + (m < 4 ? 4 : 8);
        while (route.at(-1) % 24 !== target)
          route.push(route.at(-1) + Math.sign(target - (route.at(-1) % 24)));
        route.push(route.at(-1) + (m < 4 ? 24 : 1));
        const hit = { person, x: 0, y: 0 };
        hits.push(hit);
        actors.push({
          hit,
          x: sx,
          y: sy,
          color: c,
          route,
          side: -1,
          homeSide: -1,
        });
      }
    }
    floorRoom(21, 0, 3, 18, shade(tint, -4));
    for (let row of [0, 6, 12]) {
      wall(21, row, 6, -1, 1, true);
      if (row) wall(21, row, 3, 1, 0, false);
      for (let a of [1, 2.45, 3.9])
        prop(
          23,
          row + a,
          {
            0: row === 0 ? "server" : "tools",
            1: "library",
            2: "vault",
            7: "boxes",
            10: "tools",
            15: "library",
          }[t] || "library",
        );
    }
    wall(21, 18, 3, 1, 0);
    floorRoom(0, 19, 8, 5, "#b6dcd4");
    glass(0, 19, 8, 5);
    table(1.8, 20.65, 4.6, 1.55);
    for (let a of [2.2, 3.45, 4.7, 5.95])
      for (let b of [20.06, 22.88])
        put(a, b, () => chair(a, b, "#54817e", b > 21 ? "+y" : "-y"));
    tree(0.6, 23.3);
    tree(7.4, 19.75);
    floorRoom(9, 19, 6, 5, "#f5d9a6");
    wall(9, 19, 5, -1, 0, true);
    wall(15, 19, 5, -1, 0, true);
    put(12, 20, () => {
      slab(10, 19.86, 4, 0.28, 0, 5, "#986552");
      panel(10, 20, 4, 1, 80, 37, "#b2774d");
      for (let f = 0; f < 10; f++) {
        let X = 10.24 + (f % 5) * 0.72,
          z = f < 5 ? 23 : 9;
        plane(
          X,
          20,
          z,
          1,
          11,
          11,
          ["#ffefa1", "#f5ac94", "#b6dfd3", "#fff0e0"][f % 4],
        );
        plane(X + 0.2, 20, z + 10, 1, 3, 2, ink);
      }
    });
    tree(9.6, 23.3);
    lamp(14.4, 20);
    table(11, 22.4, 2.4, 1);
    floorRoom(16, 19, 8, 5, "#efc3a5");
    wall(16, 19, 5, -1, 1, true);
    wall(16, 19, 8, 1, 1, true);
    rug(17, 19.7, 5.5, 3.8, "#d08d74");
    couch(17.6, 20.5, c);
    couch(20.1, 20.5, c);
    table(18.3, 21.55, 3, 1.15);
    tree(23.3, 23.2);
    lamp(22.8, 20.6);
    for (let [x, y] of [
      [9.6, 1],
      [10.3, 17.35],
      [0.75, 9.2],
      [20.5, 8.65],
    ])
      tree(x, y);

    attendees.forEach((id, index) => {
      const person = members.find((p) => p.id === id);
      if (!person) return;
      const x = 2.2 + (index % 4) * 1.25,
        y = index < 4 ? 20.06 : 22.88;
      const hit = { person, x: 0, y: 0 };
      hits.push(hit);
      actors.push({
        hit,
        x,
        y,
        color: c,
        route: [],
        side: index < 4 ? 1 : -1,
        homeSide: 1,
      });
    });
    for (const [x, key] of [
      [4, 12],
      [12, 13],
    ]) {
      const [a, b] = O(x, 24, -50);
      hits.push({ x: a, y: b, key });
    }
  }
  if (options.icon) {
    const [x, y] = O(1, 1);
    g.translate(C.width / 2 - x, C.height - 12 - y);
    decor(0, options.icon, options.turn);
    flush();
    return;
  }
  const m = plan.tiles;
  const { rooms: layouts, error } = options.room
    ? { rooms: {}, error: null }
    : solve(m);
  if (options.check)
    return (
      !error &&
      Object.entries(layouts).every(
        ([id, layout]) => Number(id) === 14 || layout.doors.length === 2,
      ) &&
      (!layouts[14] || layouts[14].seats.length === 2)
    );
  const invalid = !!error;
  g.clearRect(0, 0, 1000, 590);
  q = [];
  if (options.room) department(20 + options.room.slot);
  else {
    slab(0, 0, 24, 24, -18, 11, ink);
    slab(0, 0, 24, 24, -7, 7, "#c39972");
    floorTile(0, 0, 24, 24, "#e1c5a3");
    windowRun(0, 0, 24, 1);
    windowRun(0, 0, 24, -1);
    panel(8, 0, 0, 1, 40, 55, "#55516a");
    for (let a of [8.15, 9]) panel(a, 0, 1, 1, 17, 39, "#a5b1c0");
    let [u, v] = O(9, 0, 46);
    g.font = "bold 9px monospace";
    g.fillStyle = paper;
    g.fillText(floor + 1 + "F", u - 5, v + 3);

    for (let j = 0; j < 144; j++)
      if (m[j] < -1) decor(j, m[j], Math.max(0, seatTurn(m, j, plan.turns[j])));
    for (let j = 0; j < 144; j++)
      if (m[j] >= 0 && !fixture(m[j]))
        floorTile(X(j) * 2, Y(j) * 2, 2, 2, tints[m[j]]);
    for (let i of ids(m)) {
      let a = cells(m, i),
        c = colors[i],
        t = types[i],
        core = anchor(m, i);
      if (fixture(i)) {
        let x = X(a[0]) * 2,
          y = Y(a[0]) * 2;
        decor(a[0], i, plan.turns[a[0]]);

        let [u, v] = O(x + 1, y + 1, i === 16 ? 54 : 38);
        hits.push({ x: u, y: v, key: i });
        continue;
      }
      let edges = a.flatMap((j) =>
        near(j)
          .map((n, d) => ({ j, n, d }))
          .filter((e) => m[e.n] !== i),
      );

      for (let e of edges) {
        let { j, d, n } = e;
        if (
          (n < 0 && d % 2 === 0) ||
          (n >= 0 && m[n] >= 0 && !fixture(m[n]) && d % 2 === 0)
        )
          continue;
        let x = 2 * X(j) + (d === 1 ? 2 : 0),
          y = 2 * Y(j) + (d === 3 ? 2 : 0);
        wall(
          x,
          y,
          2,
          d < 2 ? -1 : 1,
          d % 2 ? 0 : 1,
          !!layouts[i] &&
            layouts[i].doors.some(
              (entry) => j === tile(entry.n) && d === entry.d,
            ),
        );
      }
      if (!core) continue;
      let [x, y, r] = core;
      if (layouts[i]) for (let obj of layouts[i].objects) obj();
      let [a1, b1] = O(x + r, y + r, 35 + 10 * r);
      if (i === 20) b1 -= 46;
      else if (i === 24) b1 += 36;
      else if ([21, 22, 23, 14].includes(i)) b1 -= 22;

      hits.push({
        x: a1,
        y: b1,
        key: i,
        team: groups[keys.indexOf(i)]?.team,
        color: c,
      });
    }
  }
  // Cache the floor and windows. Depth-sort furniture, walls and walkers
  // together each time an employee changes position.
  const motion = idleWalks(actors);
  const objects = q.slice();
  const base = actors.length ? document.createElement("canvas") : null;
  if (base) {
    base.width = C.width;
    base.height = C.height;
    base.getContext("2d").drawImage(C, 0, 0);
  }
  function render() {
    if (base) {
      g.clearRect(0, 0, C.width, C.height);
      g.drawImage(base, 0, 0);
      q = objects.slice();
      seated.clear();
      for (const w of motion.walkers) {
        if (!w.moving) seated.add(seatKey(w.x, w.y));
        put(w.x, w.y, (u, v) => {
          g.save();
          g.translate(u, v - (w.moving ? 2 : 5));
          g.scale(0.77 * w.side, 0.77);
          actor(
            g,
            w.color,
            w.progress * 0.65,
          )({
            i: w.hit.person.look,
            x: 0,
            y: 0,
            path: w.moving ? w.route : [],
          });
          g.restore();
          w.hit.x = u;
          w.hit.y = v - 17;
        });
      }
    }
    flush();
  }
  render();
  if (!options.room && options.animate) {
    // Prefer labels above tall equipment, including after a room is reshaped.
    const fixtures = Object.values(layouts).flatMap((room) =>
      room.furnishings
        .filter((f) => f.accessCells)
        .map((f) => O(fx(f.foot[0]) + 1, fy(f.foot[0]) + 1)),
    );
    // Keep department signs clear of the initial desk positions.
    for (const h of hits.filter((h) => h.team)) {
      const radius = Math.min(94, 26 + h.team.name.length * 4);
      const fits = (y) =>
        y > 12 &&
        y < 570 &&
        !hits.some(
          (other) =>
            other !== h &&
            Math.abs(y - other.y) < (other.person ? 31 : 26) &&
            Math.abs(h.x - other.x) < radius + (other.person ? 14 : 50),
        );
      const offsets = [0, -30, -55, -75, 30, 55];
      const shift =
        offsets.find(
          (d) =>
            fits(h.y + d) &&
            fixtures.every(
              ([x, y]) =>
                Math.abs(x - h.x) > radius + 28 ||
                h.y + d < y - 63 ||
                h.y + d > y + 22,
            ),
        ) ?? offsets.find((d) => fits(h.y + d));
      h.y += shift ?? 0;
    }
  }
  return {
    tick(dt, paused) {
      if (!motion.advance(dt, paused)) return false;
      render();
      return true;
    },
    hits,
    layouts,
    invalid,
    roomAt(x, y) {
      const j = at(
        Math.floor((y - 65) / 40 + (x - 500) / 80),
        Math.floor((y - 65) / 40 - (x - 500) / 80),
      );
      if (options.room) {
        const localX = (y - 65) / 20 + (x - 500) / 40,
          z = (y - 65) / 20 - (x - 500) / 40;
        if (z >= 19 && z < 24 && localX >= 0 && localX < 15)
          return hits.find((h) => h.key === (localX < 8 ? 12 : 13));
        return;
      }
      return hits.find((h) => h.key !== undefined && h.key === m[j]);
    },
  };
}
