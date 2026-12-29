// Indexed by the stored department theme, independent of floor placement.
export const themes = [
  {
    name: "Product",
    accent: "#df8833",
    floor: "#ffdbab",
    fixture: "Roadmap board",
  },
  {
    name: "Engineering",
    accent: "#467ce0",
    floor: "#b9d6ff",
    fixture: "Server rack",
  },
  {
    name: "Research",
    accent: "#128ba5",
    floor: "#9eebf1",
    fixture: "Microscope & samples",
  },
  {
    name: "Marketing & Growth",
    accent: "#ee684f",
    floor: "#ffbfab",
    fixture: "Campaign billboard",
  },
  {
    name: "Design",
    accent: "#d14c94",
    floor: "#ffc0df",
    fixture: "Color swatch easel",
  },
  {
    name: "Finance",
    accent: "#24895a",
    floor: "#b6e7c2",
    fixture: "Combination safe",
  },
  {
    name: "Legal & Ethics",
    accent: "#8b5541",
    floor: "#e8c4a4",
    fixture: "Law library",
  },
  {
    name: "Strategy & Planning",
    accent: "#6753bc",
    floor: "#c4b9f4",
    fixture: "Tactics board",
  },
  {
    name: "Human Resources",
    accent: "#ce9625",
    floor: "#ffe699",
    fixture: "Personnel files",
  },
  {
    name: "Customer Support",
    accent: "#11998d",
    floor: "#9be4d6",
    fixture: "Headset station",
  },
  {
    name: "Data Analytics",
    accent: "#3b5dc6",
    floor: "#adbef9",
    fixture: "Chart display",
  },
  {
    name: "Information Security",
    accent: "#465071",
    floor: "#a3adc8",
    fixture: "Network monitoring console",
  },
  {
    name: "Quality Assurance",
    accent: "#75a02c",
    floor: "#d3ef92",
    fixture: "Inspection bench",
  },
  {
    name: "Health, Safety & Environment",
    accent: "#e47c23",
    floor: "#ffcb88",
    fixture: "First aid cabinet",
  },
  {
    name: "Sales",
    accent: "#c54154",
    floor: "#ffa7b3",
    fixture: "Trophy pedestal",
  },
  {
    name: "Procurement",
    accent: "#9a6834",
    floor: "#e5bb86",
    fixture: "Sample shelves",
  },
  {
    name: "Logistics",
    accent: "#b18831",
    floor: "#ebd49b",
    fixture: "Pallet & freight",
  },
  {
    name: "Manufacturing",
    accent: "#657788",
    floor: "#c6cfd9",
    fixture: "Hydraulic press",
  },
  {
    name: "IT Services",
    accent: "#317297",
    floor: "#9bcce4",
    fixture: "Repair bench",
  },
  {
    name: "Communications",
    accent: "#975aca",
    floor: "#dbbafa",
    fixture: "Studio camera on tripod",
  },
];
// Up to two supporting fixtures. The fourth position is reserved for a shared table.
export const extras = [
  [4, 15],
  [18, 1],
  [6, 12],
  [19, 10],
  [15, 19],
  [10, 8],
  [8, 6],
  [10, 0],
  [6, 0],
  [10, 9],
  [1, 10],
  [1, 11],
  [18, 12],
  [8, 13],
  [10, 7],
  [16, 15],
  [15, 16],
  [12, 17],
  [1, 18],
  [9, 3],
];
export function signature({ put, slab, R, g }, x, y, id, axis) {
  const a = themes[id].accent,
    dark = "#33304a",
    metal = "#67718a",
    white = "#fff4d8",
    gold = "#ffbf46",
    red = "#ed574a",
    mint = "#5ee1b9",
    wood = "#bd7a48";
  put(
    x + 1,
    y + 1,
    (u, v) => {
      g.save();
      let shift = [0, 3, 4, 7, 10].includes(id)
        ? 0.75
        : [6, 15, 13].includes(id)
          ? 0.4
          : 0.18;
      g.translate((axis ? 1 : -1) * 20 * shift, -10 * shift);
      if (axis !== Number([0, 3, 4, 6, 7, 10, 11, 13, 15, 18].includes(id))) {
        g.translate(2 * u, 0);
        g.scale(-1, 1);
      }
      const b = (j, k, w, d, z, h, c) => slab(x + j, y + k, w, d, z, h, c),
        p = (j, k, w, h, c) => R(u + j, v + k, w, h, c),
        bench = () => {
          b(0.22, 0.52, 1.58, 0.96, 0, 13, metal);
          b(0.1, 0.4, 1.8, 1.18, 13, 3, white);
        },
        post = () => {
          b(0.5, 0.5, 1, 1, 0, 3, dark);
          b(0.88, 0.88, 0.24, 0.24, 3, 22, metal);
        },
        board = (bg) => {
          post();
          for (let i = 0; i < 46; i++) {
            let dy = Math.floor(i / 2);
            p(i - 23, -54 + dy, 1, 32, dark);
            if (i > 1 && i < 44) p(i - 23, -52 + dy, 1, 28, bg);
          }
        },
        dot = (j, k, c) => p(j, -38 + k + Math.floor(j / 2), 4, 4, c),
        line = (j, k, w, c) => {
          for (let z = 0; z < w; z++)
            p(j + z, -38 + k + Math.floor((j + z) / 2), 1, 2, c);
        };
      switch (id) {
        // Roadmap board
        case 0:
          board(white);
          for (let i = 0; i < 3; i++) {
            line(-19 + i * 13, -11, 11, [red, a, mint][i]);
            for (let j = 0; j < 3 - i; j++)
              line(-18 + i * 13, -6 + j * 6, 8, [gold, metal, a][i]);
          }
          break;

        // Server rack
        case 1:
          b(0.32, 0.32, 1.4, 1.32, 0, 39, dark);
          for (let k = 0; k < 6; k++) {
            b(1.72, 0.41, 0.04, 1.17, 3 + 6 * k, 4, metal);
            b(1.77, 0.5, 0.04, 0.26, 4 + 6 * k, 2, k % 3 ? mint : gold);
          }
          b(0.3, 0.3, 1.44, 1.36, 39, 2, metal);
          break;

        // Microscope & samples
        case 2:
          bench();
          p(-15, -22, 19, 5, dark);
          p(-13, -37, 5, 17, dark);
          p(-10, -42, 9, 6, dark);
          p(-6, -45, 5, 6, dark);
          p(-4, -40, 6, 9, metal);
          p(-7, -30, 10, 3, a);
          for (let i = 0; i < 3; i++) {
            p(6 + 5 * i, -32, 4, 14, white);
            p(6 + 5 * i, -27, 4, 8, [a, mint, red][i]);
          }
          break;

        // Campaign billboard
        case 3:
          board("#ffdb91");
          for (let i = 0; i < 18; i++) p(i - 11, -44, 1, 5 + i, red);
          p(-13, -44, 6, 8, dark);
          p(-8, -39, 4, 10, dark);
          p(6, -46, 3, 21, dark);
          dot(13, -9, white);
          dot(15, -2, white);
          break;

        // Color swatch easel
        case 4:
          board(white);
          [red, gold, mint, a, "#9670d9", "#4479cc"].forEach((c, i) => {
            for (let k = 0; k < 8; k++)
              line(-17 + (i % 3) * 12, -10 + Math.floor(i / 3) * 12 + k, 9, c);
          });
          break;

        // Combination safe
        case 5:
          b(0.22, 0.25, 1.56, 1.5, 0, 31, metal);
          b(1.78, 0.4, 0.05, 1.2, 3, 25, dark);
          b(1.84, 0.47, 0.05, 1.07, 5, 21, "#879bb3");
          p(12, -15, 8, 8, dark);
          p(14, -13, 4, 4, gold);
          break;

        // Law library
        case 6:
        // Sample shelves
        case 15:
          b(0.1, 0.48, 1.8, 0.82, 0, 37, wood);
          for (let j = 0; j < 3; j++) {
            for (let k = 0; k < (id === 6 ? 9 : 4); k++) {
              let w = id === 6 ? 0.18 : 0.41;
              b(
                0.17 + k * w,
                1.3,
                w - 0.025,
                0.14,
                2 + j * 12,
                10 - (k % 3),
                [dark, a, red, metal][(k + j) % 4],
              );
              b(0.17 + k * w, 1.45, w - 0.04, 0.03, 4 + j * 12, 1, white);
            }
            b(0.1, 1.28, 1.8, 0.26, 12 + j * 12, 1, wood);
          }
          break;

        // Tactics board
        case 7:
          board("#344563");
          for (let j = 0; j < 30; j++)
            line(j - 16, 7 - Math.floor(j / 2), 1, white);
          dot(-16, 6, gold);
          dot(-6, -4, red);
          dot(10, -10, mint);
          dot(6, 4, red);
          break;

        // Personnel files
        case 8:
          b(0.36, 0.36, 1.28, 1.28, 0, 34, "#966946");
          for (let i = 0; i < 3; i++) {
            b(1.64, 0.42, 0.05, 1.14, 1 + 11 * i, 10, gold);
            b(1.7, 0.78, 0.06, 0.5, 6 + 11 * i, 3, white);
          }
          b(0.56, 0.66, 0.74, 0.22, 34, 7, red);
          b(0.56, 0.98, 0.74, 0.22, 34, 5, mint);
          break;

        // Headset station
        case 9:
          bench();
          p(-3, -39, 5, 22, metal);
          p(-11, -43, 22, 4, dark);
          for (let k of [-13, 9]) {
            p(k, -40, 4, 12, dark);
            p(k - 2, -34, 8, 12, a);
          }
          p(11, -23, 3, 6, dark);
          p(3, -18, 11, 3, dark);
          break;

        // Chart display
        case 10:
          board(dark);
          for (let j = 0; j < 6; j++)
            for (let k = 0; k < [6, 13, 9, 19, 15, 23][j]; k++)
              line(-18 + j * 6, 10 - k, 4, j % 2 ? mint : "#769ffa");
          break;

        // Network monitoring console
        case 11:
          b(0.2, 0.45, 1.6, 1.05, 0, 12, metal);
          b(0.1, 0.36, 1.8, 1.26, 12, 3, dark);
          for (let j = 0; j < 2; j++) {
            let left = j * 22 - 22;
            p(left + 9, -30 + j * 11, 3, 10, dark);
            for (let k = 0; k < 21; k++) {
              let yy = -49 + Math.floor((j * 22 + k) / 2);
              p(left + k, yy, 1, 21, dark);
              if (k > 1 && k < 19) p(left + k, yy + 2, 1, 16, "#17384b");
              if (!j && k >= 5 && k <= 15) {
                let dist = Math.abs(k - 10);
                p(
                  left + k,
                  yy + 5 + Math.floor(dist / 3),
                  1,
                  11 - dist,
                  "#62ecde",
                );
                if (dist < 4) p(left + k, yy + 7, 1, 7 - dist, "#267c9d");
              }
              if (j && k > 2 && k < 18) {
                let h = [3, 4, 8, 5, 7, 10, 12, 6][Math.floor((k - 3) / 2)];
                p(left + k, yy + 16 - h, 1, h, k > 12 ? gold : mint);
              }
            }
          }
          b(0.53, 1.22, 0.95, 0.32, 15, 1, metal);
          break;

        // Inspection bench
        case 12:
          bench();
          b(0.55, 0.68, 0.92, 0.76, 16, 6, a);
          p(-6, -44, 13, 14, dark);
          p(-4, -42, 9, 10, mint);
          for (let j = 0; j < 8; j++) p(j + 3, -33 + j, 4, 4, dark);
          break;

        // First aid cabinet
        case 13:
          b(0.25, 0.43, 1.5, 1.14, 0, 32, white);
          p(-13, -25, 8, 17, red);
          p(-17, -21, 16, 8, red);
          break;

        // Trophy pedestal
        case 14:
          b(0.44, 0.44, 1.12, 1.12, 0, 16, dark);
          b(0.68, 0.68, 0.64, 0.64, 16, 3, gold);
          p(-3, -33, 6, 15, gold);
          for (let j = 0; j < 14; j++)
            p(
              -10 + Math.floor(j / 2),
              -43 + j,
              20 - 2 * Math.floor(j / 2),
              1,
              gold,
            );
          for (let j of [-15, 10]) {
            p(j, -41, 6, 3, gold);
            p(j, -40, 3, 9, gold);
            p(j, -33, 6, 3, gold);
          }
          p(-6, -41, 3, 7, white);
          break;

        // Pallet & freight
        case 16:
          b(0.07, 0.07, 1.86, 1.86, 0, 4, wood);
          for (let [j, k, z] of [
            [0.15, 0.15, 4],
            [1, 0.15, 4],
            [0.15, 1, 4],
            [1, 1, 4],
            [0.55, 0.55, 17],
          ]) {
            b(j, k, 0.8, 0.8, z, 13, "#df9955");
            b(j + 0.32, k, 0.15, 0.8, z + 13, 1, white);
          }
          break;

        // Hydraulic press
        case 17:
          b(0.2, 0.4, 1.6, 1.2, 0, 6, dark);
          for (let j of [0.28, 1.48]) b(j, 0.74, 0.24, 0.4, 6, 29, metal);
          b(0.81, 0.73, 0.38, 0.54, 18, 17, dark);
          b(0.53, 0.59, 0.94, 0.82, 15, 4, gold);
          b(0.15, 0.49, 1.7, 1, 35, 8, gold);
          break;

        // Repair bench
        case 18:
          bench();
          b(0.25, 0.52, 0.88, 0.32, 16, 16, dark);
          b(0.32, 0.85, 0.73, 0.03, 18, 11, mint);
          b(1.34, 0.6, 0.4, 0.6, 16, 15, metal);
          b(1.4, 1.21, 0.24, 0.03, 26, 2, gold);
          break;

        // Studio camera on tripod
        case 19:
          for (let j = 0; j < 23; j++) {
            p(-2 - Math.floor(j * 0.52), -21 + j, 3, 2, dark);
            p(Math.floor(j * 0.52), -21 + j, 3, 2, dark);
            p(-1, -21 + j, 3, 2, metal);
          }
          p(-6, -25, 12, 6, dark);
          p(-17, -40, 26, 17, dark);
          p(-15, -38, 21, 11, metal);
          p(-12, -35, 11, 6, "#92e6fa");
          p(-19, -45, 11, 6, dark);
          p(-17, -44, 7, 3, red);
          p(7, -37, 7, 11, dark);
          p(11, -40, 9, 17, dark);
          p(14, -38, 7, 13, metal);
          p(15, -36, 5, 9, "#60d5ff");
          p(16, -35, 3, 3, white);
          break;
      }
      g.restore();
    },
    1.8,
    1.8,
    55,
  );
}
