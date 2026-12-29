// Routes run from a workstation to the corridor. Reserve the whole round trip
// so a selected employee can pause anywhere without stranding a coworker.
export function idleWalks(actors) {
  const reserved = new Set();
  let active = 0;
  const walkers = actors.map((a, index) => ({
    ...a,
    homeX: a.x,
    homeY: a.y,
    delay: 0.45 + index * 0.82,
    progress: 0,
    moving: false,
    trips: 0,
  }));
  function advance(dt, paused) {
    let changed = false;
    // Give waiting employees priority over repeat trips.
    for (const w of [...walkers].sort((a, b) => a.delay - b.delay)) {
      if (paused(w.hit.person.id)) continue;
      if (!w.moving) {
        w.delay -= dt;
        if (w.delay > 0 || active >= 3 || w.route.length < 2) continue;
        if (w.route.some((n) => reserved.has(n))) continue;
        for (const n of w.route) reserved.add(n);
        active++;
        w.moving = true;
      }
      changed = true;
      const end = w.route.length - 1;
      w.progress += dt * (1.35 + (w.hit.person.id % 5) * 0.08);
      const back = w.progress > end;
      const distance = Math.max(0, back ? 2 * end - w.progress : w.progress);
      const k = Math.min(end - 1, Math.floor(distance));
      const a = w.route[k],
        b = w.route[k + 1],
        t = distance - k;
      w.x = (a % 24) + ((b % 24) - (a % 24)) * t + 0.5;
      w.y =
        Math.floor(a / 24) +
        (Math.floor(b / 24) - Math.floor(a / 24)) * t +
        0.5;
      // Connected desks can center a chair between navigation cells.
      if (k === 0 && w.homeX != null && w.homeY != null) {
        w.x += (w.homeX - (a % 24) - 0.5) * (1 - t);
        w.y += (w.homeY - Math.floor(a / 24) - 0.5) * (1 - t);
      }
      w.side = (b - a === 1 || b - a === -24 ? 1 : -1) * (back ? -1 : 1);
      if (back && distance === 0) {
        for (const n of w.route) reserved.delete(n);
        active--;
        w.moving = false;
        w.progress = 0;
        w.side = w.homeSide;
        w.delay = 9 + ((w.hit.person.id * 7 + ++w.trips * 3) % 13);
      }
    }
    return changed;
  }
  return { walkers, advance };
}
