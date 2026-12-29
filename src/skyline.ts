export function drawSky(canvas: HTMLCanvasElement) {
  const g = canvas.getContext("2d")!;
  let seed = 129;
  const rand = (n: number) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  function box(x: number, y: number, w: number, h: number, c: string) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 300; i++) {
    const k = Math.min(i / 220, 1);
    box(
      0,
      i,
      480,
      1,
      "rgb(" + [36 + 185 * k, 27 + 86 * k, 65 + 78 * k].join(",") + ")",
    );
  }
  for (let j = 0; j < 125; j++) {
    let x = rand(480),
      y = rand(150);
    box(x, y, 1, 1, "#ffedccaa");
    if (j % 12 === 0) {
      box(x - 1, y, 3, 1, "#ffedcc");
      box(x, y - 1, 1, 3, "#ffedcc");
    }
  }
  for (let i = -16; i <= 16; i++) {
    let w = Math.floor(Math.sqrt(270 - i * i));
    box(388 - w, 63 + i, 2 * w, 1, "#ffe3a7");
  }
  for (let j = 0; j < 28; j++) {
    let x = rand(480),
      y = 78 + rand(89);
    box(x, y, 18 + rand(35), 2, "#ffbe9a44");
    box(x + 8, y - 2, rand(19), 2, "#ffbe9a44");
  }
  for (let z = 0; z < 3; z++)
    for (let x = -5; x < 480;) {
      const w = 14 + rand(24),
        y = 168 + z * 34 - rand(63),
        c = ["#77507a", "#493660", "#271f3a"][z];
      box(x, y, w, 300 - y, c);
      box(x + 4, y - 5, w - 10, 6, c);
      if (rand(2)) box(x + 6, y - 13, 1, 12, c);
      box(x, y, 3, 300 - y, "#f2a79429");
      for (let i = x + 5; i < x + w - 3; i += 5)
        for (let j = y + 5; j < 300; j += 7)
          box(
            i,
            j,
            3,
            3,
            rand(5) ? "#b492c12a" : rand(2) ? "#ffcb83" : "#d59b89",
          );
      x += w + rand(5);
    }
}
