// Pixel art adapted from the supplied PocketFirm-Office-Reference.html.
export function studio(ctx) {
  const c = ctx,
    ink = "#30243c",
    cream = "#fff3cd";
  let t = 0;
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
  function plant(x, y) {
    box(x - 7, y - 10, 14, 12, "#d37d59");
    for (let j = -1; j <= 1; j++) {
      rect(x + j * 6 - 4, y - 23 + Math.abs(j) * 6, 9, 10, "#336354");
      rect(x + j * 6 - 3, y - 24 + Math.abs(j) * 6, 6, 7, "#82b665");
    }
  }
  function sprite(a) {
    const x = Math.round(a.x),
      y = Math.round(a.y),
      walk = a.path.length > 0,
      step = Math.floor(t * 7) % 2;
    const bob = walk ? step * 2 : Math.round(Math.sin(t * 3 + a.i)),
      hair = [
        ink,
        "#73432f",
        "#c85c61",
        "#453253",
        "#84482f",
        "#342435",
        "#ad673d",
        "#543747",
      ][a.i % 8];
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
    box(x - 10, v - 15, 21, 15, colors[a.i % 8]);
    for (let j of [-1, 1])
      rect(x + j * 11 - 2, v - 10 + (step ? 2 : 0), 5, 7, "#ffbc89");
    box(x - 11, v - 33, 23, 21, a.i % 3 === 1 ? "#ce875c" : "#ffcc9c");
    rect(x - 12, v - 32, 25, 8, hair);
    rect(x - 8, v - 36, 17, 6, hair);
    rect(x - 11, v - 27, 5, 9, hair);
    if (a.i % 2 === 0) rect(x - 13, v - 39, 10, 9, hair);
    if (a.i === 2 || a.i === 6) rect(x - 13, v - 33, 27, 7, colors[a.i % 8]);
    for (let j of [-1, 1]) {
      if (a.i % 3 === 1) box(x + j * 5 - 4, v - 24, 9, 9, cream);
      rect(x + j * 5 - 1, v - 22, 3, 4, ink);
    }
    rect(x - 1, v - 16, 4, 1, ink);
  }
  const palette = [
    "#cc7763",
    "#5580aa",
    "#9272ad",
    "#d19b42",
    "#c06994",
    "#558f78",
    "#904850",
    "#488f9c",
  ];
  function sign(x, y, w, text) {
    box(x, y, w, 26, "#38263f");
    rect(x + 2, y + 2, w - 4, 2, "#996679");
    ctx.font = "bold 14px system-ui";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff1c9";
    ctx.fillText(text, x + w / 2, y + 18, w - 10);
  }
  function shell(x, y, col) {
    box(x, y, 300, 220, col);
    for (let i = 0; i < 8; i++)
      rect(x + 5, y + 6 + i * 10, 290, 1, "#ffffff19");
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 6; j++)
        rect(
          x + 5 + j * 49,
          y + 77 + 14 * i,
          j === 5 ? 45 : 48,
          13,
          i % 2 ? "#cb916c" : "#dca57a",
        );
    rect(x + 5, y + 73, 290, 6, "#633c46");
    rect(x + 7, y + 5, 286, 4, "#ffffff40");
    rect(x + 22, y + 89, 256, 104, col);
    rect(x + 26, y + 93, 248, 96, "#ffffff1c");
    for (let dx of [16, 282]) {
      rect(x + dx, y + 8, 2, 24, ink);
      rect(x + dx - 5, y + 29, 12, 8, "#ffe09b");
    }
  }
  function decor(x, y, d) {
    for (const side of [31, 211]) {
      box(x + side, y + 35, 58, 36, "#ffedc9");
      for (let j = 0; j < 5; j++) {
        const h = 6 + ((j * 13 + d * 5) % 21);
        if (d % 4 === 0)
          rect(
            x + side + 5 + j * 10,
            y + 40 + (j % 2) * 13,
            8,
            10,
            colors[(j + d) % 8],
          );
        if (d % 4 === 1)
          rect(x + side + 6 + j * 9, y + 66 - h, 7, h, colors[(j + d) % 8]);
        if (d % 4 === 2) {
          rect(x + side + 6 + j * 10, y + 44, 8, 23, colors[(j + d) % 8]);
          rect(x + side + 6 + j * 10, y + 49, 8, 2, ink);
        }
        if (d % 4 === 3)
          rect(
            x + side + 4 + j * 6,
            y + 39 + j * 6,
            22,
            4,
            colors[(j + d) % 8],
          );
      }
    }
    box(x + 105, y + 34, 90, 38, "#94c8d9");
    rect(x + 108, y + 52, 84, 17, "#ffcda2");
    for (let j = 0; j < 10; j++)
      rect(
        x + 109 + j * 8,
        y + 58 - (j % 4) * 3,
        8,
        11 + (j % 4) * 3,
        "#917c9f",
      );
    rect(x + 148, y + 35, 4, 35, ink);
    plant(x + 16, y + 184);
    plant(x + 284, y + 184);
  }
  function desk(x, y) {
    box(x - 28, y - 32, 56, 27, "#a8604e");
    rect(x - 26, y - 30, 52, 17, "#ffca91");
    box(x - 18, y - 53, 36, 24, "#2f3c59");
    for (let j = 0; j < 4; j++)
      rect(
        x - 15,
        y - 49 + j * 4,
        8 + ((j * 7 + Math.floor(t * 3)) % 19),
        2,
        j % 2 ? "#eca868" : "#7aded1",
      );
  }
  function avatar(a, x, y) {
    ctx.save();
    ctx.translate(x - 300, y - 150);
    sprite({ ...a, x: 300, y: 150 });
    ctx.restore();
  }
  function corridors() {
    rect(600, 0, 50, 760, "#876c77");
    for (let y = 0; y < 760; y += 25) {
      rect(607, y, 36, 24, "#705775");
      rect(610, y, 2, 25, "#dbab80");
      rect(638, y, 2, 25, "#dbab80");
      rect(623, y + 10, 4, 4, "#af8393");
    }

    for (const y of [220, 490]) {
      rect(0, y, 1250, 50, "#675367");
      for (let x = 0; x < 1250; x += 25) {
        rect(x, y + 3, 24, 43, "#876c77");
        rect(x, y + 8, 24, 33, "#705775");
        rect(x, y + 10, 25, 2, "#dbab80");
        rect(x, y + 37, 25, 2, "#dbab80");
        rect(x + 10, y + 23, 4, 4, "#af8393");
      }
      for (const x of [150, 450, 800, 1100]) {
        for (let side of [0, 1]) {
          const dy = y + (side ? 48 : -3);
          rect(x - 31, dy - 4, 62, 14, "#eac29a");
          rect(x - 24, dy, 48, 3, "#ba7357");
          for (let k of [-30, 25]) box(x + k, dy - 8, 7, 22, "#cd8862");
          rect(x - 23, dy + 2, 46, 2, "#926353");
        }
        plant(x - 112, y + 39);
        plant(x + 118, y + 38);
      }
    }
  }
  function shelves(x, y) {
    box(x, y, 108, 94, "#9b5e49");
    for (let r = 0; r < 3; r++) {
      rect(x + 5, y + 5 + 28 * r, 98, 26, "#563646");
      for (let j = 0; j < 11; j++) {
        const h = 14 + ((j * 7 + r * 5) % 11),
          bx = x + 7 + j * 9,
          by = y + 30 + 28 * r - h;
        rect(bx, by, 7, h, colors[(j + r) % 8]);
        rect(bx, by + 3, 7, 2, "#ffe6a5");
      }
    }
  }
  function furniture(x, y, d, n) {
    if (n >= 4) return;
    const u = x + 252,
      v = y + 149;
    if (d === 1) {
      box(u - 23, v - 58, 46, 76, "#45516b");
      for (let k = 0; k < 6; k++) {
        box(u - 19, v - 54 + 11 * k, 38, 10, "#252642");
        rect(u - 15, v - 50 + 11 * k, 5, 3, "#69efcb");
      }
    } else if (d === 2 || d === 6) {
      ctx.save();
      ctx.translate(u - 32, v - 42);
      ctx.scale(0.63, 0.63);
      shelves(0, 0);
      ctx.restore();
      if (d === 2) {
        box(u - 85, v - 26, 43, 38, "#a2d8d5");
        plant(u - 64, v + 9);
      } else {
        box(u - 89, v - 38, 49, 47, "#915a4e");
        box(u - 80, v - 32, 31, 28, cream);
        rect(u - 69, v - 3, 8, 12, "#e5a253");
      }
    } else if (d === 4) {
      rect(u - 21, v - 16, 5, 36, ink);
      rect(u + 16, v - 16, 5, 36, ink);
      box(u - 30, v - 50, 60, 50, "#fff4db");
      rect(u - 26, v - 46, 52, 38, "#9cceec");
      rect(u + 5, v - 42, 11, 11, "#ffbf54");
      for (let k = 0; k < 6; k++)
        rect(u - 25 + k * 5, v - 13 - k * 4, 29, 6, "#468276");
    } else if (d === 5) {
      box(u - 30, v - 45, 61, 61, "#4a5166");
      box(u - 21, v - 37, 42, 45, "#8993a4");
      box(u - 7, v - 22, 15, 15, "#f6cf71");
      for (let k = 0; k < 3; k++)
        box(u - 84 + k * 8, v - 5 - k * 8, 31, 10, "#efbc57");
    } else if (d === 3) {
      box(u - 97, v - 45, 50, 60, "#ffdf84");
      rect(u - 88, v - 35, 32, 26, "#ed8163");
      rect(u - 85, v - 3, 26, 5, ink);
      box(u - 20, v - 35, 40, 25, "#49546c");
      box(u - 9, v - 30, 19, 16, "#a3e1e7");
      rect(u - 2, v - 11, 4, 30, ink);
    } else {
      box(u - 89, v - 53, 108, 62, "#fff6db");
      for (let j = 0; j < 4; j++)
        rect(u - 82 + j * 9, v - 46 + j * 13, 44, 6, colors[j]);
    }
  }

  function accent(x, y, d) {
    const u = x + 106,
      v = y + 35;
    if (d === 0) {
      box(u, v, 88, 36, "#edcc9e");
      for (let j = 0; j < 6; j++)
        rect(u + 6 + j * 13, v + 6 + (j % 2) * 8, 10, 15, colors[j]);
    }
    if (d === 1) {
      box(u, v, 88, 36, "#213145");
      for (let j = 0; j < 6; j++)
        rect(
          u + 7 + (j % 2) * 8,
          v + 5 + j * 5,
          23 + j * 8,
          2,
          j % 2 ? "#73efcf" : "#c2a0ff",
        );
    }
    if (d === 2) {
      box(u, v, 88, 36, "#e5deec");
      for (let j = 0; j < 4; j++) {
        rect(u + 10 + j * 18, v + 4, 9, 24, ink);
        rect(u + 11 + j * 18, v + 10 + j, 7, 17 - j, colors[j]);
      }
    }
    if (d === 3) {
      box(u, v, 88, 36, "#fbebc9");
      for (let j = 0; j < 4; j++)
        rect(u + 14 + j * 10, v + 14 - j * 3, 11, 8 + j * 6, "#ce604c");
      rect(u + 24, v + 22, 6, 9, ink);
    }
    if (d === 4) {
      box(u, v, 88, 36, "#fff1d6");
      for (let j = 0; j < 8; j++) rect(u + 5 + j * 10, v + 5, 9, 26, colors[j]);
    }
    if (d === 5) {
      box(u, v, 88, 36, "#ddf3d4");
      for (let j = 0; j < 7; j++)
        rect(u + 7 + j * 11, v + 28 - j * 4, 8, 4 + j * 4, "#2a785a");
    }
    if (d === 6) {
      box(u, v, 88, 36, "#602b4b");
      rect(u + 43, v + 4, 3, 26, cream);
      rect(u + 22, v + 9, 46, 2, cream);
      for (let j of [23, 63]) {
        rect(u + j, v + 10, 2, 11, cream);
        rect(u + j - 7, v + 20, 16, 4, cream);
      }
    }
    if (d === 7) {
      box(u, v, 88, 36, "#32647b");
      for (let j = 0; j < 4; j++) {
        rect(u + 8 + j * 19, v + 5 + (j % 2) * 12, 13, 10, cream);
        rect(u + 13 + j * 19, v + 10, 2, 12, cream);
      }
    }
  }
  function themes(x, y, k) {
    const shade = [
      "#e26e4b",
      "#32649a",
      "#8360ac",
      "#eea526",
      "#de72a5",
      "#317955",
      "#7d3446",
      "#257f8d",
    ][k];
    rect(x + 6, y + 76, 288, 5, shade);
    for (const u of [x + 31, x + 211]) {
      box(u, y + 35, 58, 36, ink);
      const v = y + 35;
      if (k === 0) {
        rect(u + 2, v + 2, 54, 32, "#ffdeb1");
        for (let j = 0; j < 4; j++)
          rect(u + 5 + j * 12, v + 5 + (j % 2) * 10, 10, 14, colors[j]);
      }
      if (k === 1) {
        for (let j = 0; j < 4; j++) {
          rect(u + 4, v + 3 + j * 8, 50, 6, "#485773");
          rect(u + 42, v + 5 + j * 8, 8, 2, "#6cffc9");
        }
      }
      if (k === 2 || k === 6) {
        for (let j = 0; j < 7; j++) {
          const h = 19 + ((j * 7) % 12);
          rect(
            u + 4 + j * 7,
            v + 32 - h,
            6,
            h,
            k === 6 ? ["#863d35", "#cd8d56", "#734251"][j % 3] : colors[j],
          );
          rect(u + 4 + j * 7, v + 26, 6, 2, cream);
        }
      }
      if (k === 3) {
        rect(u + 3, v + 3, 52, 30, "#fff1b1");
        for (let j = 0; j < 4; j++)
          rect(u + 6 + j * 11, v + 7 + j * 5, 13, 7, shade);
      }
      if (k === 4) {
        rect(u + 3, v + 3, 52, 30, "#b6dcf8");
        rect(u + 30, v + 6, 9, 9, "#ffb95e");
        for (let j = 0; j < 5; j++)
          rect(u + 4 + j * 6, v + 26 - j * 4, 25, 6, "#609684");
      }
      if (k === 5) {
        rect(u + 2, v + 2, 54, 32, "#25453f");
        for (let j = 0; j < 9; j++)
          rect(u + 5 + j * 5, v + 27 - j * 2 - (j % 3) * 4, 4, 4, "#9be8be");
      }
      if (k === 7) {
        rect(u + 3, v + 3, 52, 30, "#e5f4ef");
        for (let j = 0; j < 4; j++)
          rect(u + 6 + j * 6, v + 5 + j * 7, 24, 5, colors[j]);
      }
    }
  }
  function room(wing) {
    rect(0, 0, 640, 360, "#664355");
    for (let y = 55; y < 360; y += 13)
      for (let x = -40 + (y % 2) * 30; x < 640; x += 61)
        rect(
          x,
          y,
          60,
          12,
          ["#dc9d71", "#e7ae7c", "#e0a274"][Math.abs(x + y) % 3],
        );
    rect(0, 0, 640, 50, "#b97262");
    for (let x = 12; x < 640; x += 105) {
      box(x, 4, 92, 42, "#91c8d4");
      rect(x + 3, 24, 86, 19, "#ffcc95");
      for (let j = 0; j < 9; j++) {
        let h = 6 + ((j * 7 + x) % 14);
        rect(x + 3 + j * 9, 43 - h, 9, h, "#977e99");
      }
      rect(x + 44, 5, 4, 40, ink);
      rect(x, 44, 93, 4, "#ffc285");
    }
    for (let j = 0; j < 4; j++) {
      const x = j % 2 ? 426 : 10,
        y = j < 2 ? 62 : 192;
      box(
        x,
        y,
        204,
        114,
        [
          "#ba7364",
          "#506c9a",
          "#8571a1",
          "#be8d44",
          "#b36588",
          "#50816c",
          "#924255",
          "#4f8793",
        ][(wing % 10000) % 8],
      );
      rect(x + 5, y + 5, 194, 104, "#ffffff1a");
      rect(x + 42, y - 4, 120, 15, ink);
    }
    box(244, 60, 152, 163, "#668f85");
    rect(250, 66, 140, 151, "#86aca0");
    box(278, 77, 84, 132, "#b96f53");
    rect(282, 81, 76, 120, "#f3bf80");
    for (let j = 0; j < 4; j++)
      for (let x of [286, 338]) {
        box(x, 90 + j * 31, 16, 12, cream);
        rect(x + 3, 93 + j * 31, 10, 2, "#928188");
      }
    rect(205, 12, 230, 22, ink);
    rect(273, 54, 94, 15, ink);
    plant(320, 145);
    box(242, 235, 156, 95, "#bd7866");
    box(260, 244, 120, 34, "#397075");
    for (let x = 265; x < 375; x += 28) box(x, 248, 27, 23, "#74aaa0");
    rect(282, 229, 76, 15, ink);
    plant(252, 272);
    plant(389, 272);
    for (let x of [20, 195, 445, 620]) plant(x, 340);
  }
  function station(x, y, i) {
    box(x - 39, y - 59, 78, 39, "#a15c49");
    rect(x - 37, y - 57, 74, 30, "#ffc28b");
    box(x - 21, y - 70, 42, 28, "#29354e");
    for (let j = 0; j < 5; j++)
      rect(
        x - 17,
        y - 66 + 4 * j,
        6 + ((j * 7 + i) % 26),
        2,
        j % 2 ? "#efb083" : "#7adac1",
      );
    rect(x - 4, y - 42, 8, 5, ink);
    box(x - 14, y - 36, 28, 8, "#dacbc1");
    box(x + 23, y - 44, 9, 10, cream);
    box(x - 15, y - 13, 30, 19, "#574d68");
  }
  function suite(x, y, d, n, empty) {
    shell(x, y, palette[d]);
    decor(x, y, d);
    accent(x, y, d);
    themes(x, y, d);
    if (empty) {
      for (const xx of [x + 83, x + 217]) {
        box(xx - 18, y + 105, 36, 29, "#b37b57");
        rect(xx - 4, y + 107, 8, 25, "#f3cd91");
        rect(xx - 16, y + 113, 32, 2, ink);
      }
    } else {
      if (n <= 2) furniture(x, y, d, n);
      for (let i = 0; i < n; i++) desk(x + 49 + i * 67, y + 141);
    }
  }
  function center(ko) {
    ctx.save();
    ctx.translate(0, 50);
    shell(0, 220, "#b58151");
    decor(0, 220, 0);
    desk(150, 370);
    avatar({ i: 34, path: [] }, 150, 378);
    sign(85, 391, 130, ko ? "대표" : "Owner");
    for (let r = 0; r < 2; r++) {
      const x = 300 + 350 * r;
      shell(x, 220, r ? "#577e87" : "#89618d");
      if (r) {
        box(x + 14, 312, 272, 57, "#78486b");
        plant(x + 14, 307);
        plant(x + 286, 307);
      }
      box(x + 24, 318, 252, 45, "#b57152");
      rect(x + 28, 321, 244, 33, "#f6bf80");
      for (let j = 0; j < 4; j++) {
        box(x + 42 + j * 66, 329, 20, 13, cream);
        box(x + 38 + j * 69, 292, 21, 15, "#695475");
        box(x + 38 + j * 69, 379, 21, 15, "#695475");
      }
    }
    ctx.translate(50, 0);
    shell(900, 220, "#526682");
    for (let k = 0; k < 3; k++) {
      box(931 + k * 35, 285, 33, 84, "#38415a");
      for (let j = 0; j < 7; j++) {
        rect(935 + k * 35, 291 + j * 11, 24, 7, ink);
        rect(
          937 + k * 35,
          292 + j * 11,
          5,
          4,
          (j + Math.floor(t * 2)) % 3 ? "#72e7be" : "#ffab65",
        );
      }
    }
    shelves(1065, 279);
    ctx.restore();
    corridors();
    for (const y of [245, 515]) {
      rect(607, y - 25, 36, 50, "#705775");
      box(613, y - 12, 24, 24, "#dca571");
      rect(618, y - 7, 14, 14, "#72556e");
    }
  }
  function drawPerson(i, x, y, time, walking) {
    t = time;
    avatar({ i, path: walking ? [1] : [] }, x, y);
  }
  return { suite, center, room, station, drawPerson };
}
