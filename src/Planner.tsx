import { useViewport } from "./Viewport";
import { useRef, useState, useLayoutEffect, type PointerEvent } from "react";
import type { Office, Team } from "./Board";
import { initialFloors, paintOffice, seatTurn } from "./isometric";
import "./planner.css";

export type Floor = {
  korean?: string;
  name: string;
  tiles: number[];
  turns: number[];
};
export function floorsOf(o: Office): Floor[] {
  if (!o.floors) return initialFloors(o.teams);
  // Only adapt the old Research/Design boundary, preserving other room edits.
  const first = o.floors[0];
  if (first?.tiles[58] !== 23 || first.tiles[57] !== -1) return o.floors;
  const research = [10, 11, 22, 23, 34, 35, 46, 47],
    design = [58, 59, 70, 71, 82, 83, 94, 95];
  if (
    !first.tiles.every(
      (v, j) =>
        (v === 22) === research.includes(j) &&
        (v === 23) === design.includes(j),
    )
  )
    return o.floors;
  const tiles = first.tiles.slice();
  tiles[58] = -1;
  if (!connected(tiles, 4).has(58)) return o.floors;
  return [{ ...first, tiles }, ...o.floors.slice(1)];
}
export function groupsFor(o: Office, teams: Team[]) {
  return teams.map((team) => ({
    team,
    people: o.people.filter((p) => p.team === team.id),
  }));
}
const pieces =
  "Potted tree|Reading bench|Bookcase|Floor lamp|Coffee table|Planter box|Aquarium|Vending machine|Sofa|Art easel|Water cooler|Coffee bar|Arcade|Flowers|Printer|Floor clock".split(
    "|",
  );
const piecesKo =
  "화분|벤치|책장|플로어 램프|커피 테이블|화단|수족관|자판기|소파|이젤|정수기|커피 바|오락기|꽃|프린터|괘종시계".split(
    "|",
  );
const station = (v: number) => v === 16 || v === 17;
const room = (v: number) => v >= 12 && !station(v);
function near(j: number) {
  return [
    j - 12,
    j + 12,
    j % 12 ? j - 1 : -1,
    j % 12 === 11 ? -1 : j + 1,
  ].filter((k) => k >= 0 && k < 144);
}
function connected(m: number[], start: number) {
  const set = new Set([start]);
  for (const j of set)
    for (const k of near(j)) if (m[k] === m[start]) set.add(k);
  return set;
}
function locate(e: PointerEvent<HTMLCanvasElement>) {
  const b = e.currentTarget.getBoundingClientRect(),
    a = (((e.clientX - b.left) * 1000) / b.width - 500) / 80,
    d = (((e.clientY - b.top) * 590) / b.height - 65) / 40;
  const x = Math.floor(d + a),
    y = Math.floor(d - a);
  return x < 0 || y < 0 || x >= 12 || y >= 12 ? -1 : x + y * 12;
}
const center = (j: number) => [
  500 + 40 * ((j % 12) - Math.floor(j / 12)),
  85 + 20 * ((j % 12) + Math.floor(j / 12)),
];
function Icon({ kind, turn }: { kind: number; turn: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!;
    c.width = 60;
    paintOffice(c, 0, [], [], null, { icon: kind, turn });
  }, [kind, turn]);
  return <canvas width="60" height="60" ref={ref} />;
}
type Draft = {
  edits: Record<number, Team>;
  floors: Floor[];
  added: Team[];
  page: number;
};
type Props = {
  office: Office;
  start: number;
  creating: boolean;
  themes: string[];
  themesKo: string[];
  busy: boolean;
  error: string;
  cancel: () => void;
  apply: (draft: Draft) => void;
};
export function Planner({
  office,
  start,
  creating,
  themes,
  themesKo,
  busy,
  error,
  cancel,
  apply,
}: Props) {
  const ko = office.language === "ko",
    l = (a: string, b: string) => (ko ? b : a);
  const camera = useViewport(ko, false);
  const initial = (): Draft => ({
    floors: floorsOf(office),
    page: start,
    added: [],
    edits: {},
  });
  const [draft, set] = useState(initial),
    [history, remember] = useState<
      { draft: Draft; pending?: Team; roomTool?: number; baseline?: Draft }[]
    >([]);
  const { page, floors, added } = draft,
    f = floors[page],
    m = f.tiles;
  const teams = [
      ...office.teams.map(
        (t) => draft.edits[t.slot] ?? { ...t, name: t.original ?? t.name },
      ),
      ...added,
    ],
    next = Math.max(-1, ...teams.map((t) => t.slot)) + 21;
  const [tab, tabTo] = useState(0),
    [tool, select] = useState(creating ? next : 0),
    [erase, eraser] = useState(false);
  const [name, rename] = useState(""),
    [theme, style] = useState(-1),
    [picked, pick] = useState(-1),
    [turn, rotate] = useState(0);
  const [hover, over] = useState(-1),
    [notice, warn] = useState(""),
    [confirm, ask] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    stroke = useRef<{ last: number; trim: boolean } | null>(null);
  const special: Record<number, string> = {
    12: l("Meeting room", "회의실"),
    13: l("Creative room", "아이디어룸"),
    14: l("Exec Office", "대표실"),
    16: l("Database", "데이터베이스"),
    17: l("Operations", "운영"),
  };
  const current = teams.find((t) => t.slot + 20 === tool);
  const localized = (t: Team) =>
    ko ? t.korean || themesKo[themes.indexOf(t.name)] || t.name : t.name;
  function revise(patch: Partial<Team>) {
    if (!current) return;
    const changed = { ...current, ...patch };
    save(
      current.id < 0
        ? { ...draft, added: added.map((t) => (t === current ? changed : t)) }
        : { ...draft, edits: { ...draft.edits, [current.slot]: changed } },
    );
  }
  function title(k: number) {
    const team = teams.find((t) => t.slot + 20 === k);
    return (
      special[k] ?? (team ? localized(team) : l("New department", "새 부서"))
    );
  }
  const trim = l(
    "Double-click to confirm. Click another room or furniture to switch. Right-drag to trim, keeping four connected tiles.",
    "더블 클릭으로 확정하고 다른 공간이나 가구를 클릭해 전환하세요. 우클릭 드래그로 줄이되 연결된 4칸 이상을 유지하세요.",
  );
  const access = l(
    "Keep entrances apart on two different sides of each department, meeting room and creative room. Leave a path to desks and stations.",
    "부서, 회의실, 아이디어룸의 서로 다른 두 면에 출입구를 떨어뜨려 배치하고 책상과 시설로 가는 통로를 확보하세요.",
  );
  const drawing = room(tool),
    fresh = tool === next;
  const pending: Team = {
    id: -next,
    slot: next - 20,
    name: ko && name.trim() === themesKo[theme] ? themes[theme] : name.trim(),
    korean: ko && theme >= 0 ? name.trim() : (themesKo[theme] ?? null),
    theme: Math.max(0, theme),
  };
  const displayTeams = fresh ? [...teams, pending] : teams;
  const backing = useRef<HTMLCanvasElement | null>(null);
  const drag = useRef(-1);
  const dragStart = useRef([0, 0]);
  const checkpoint = useRef({ draft, history });
  function choose(k = 0, j = -1) {
    if (room(k)) checkpoint.current = { draft, history };
    select(k);
    pick(j);
    rotate(j < 0 ? 0 : Math.max(0, seatTurn(m, j, f.turns[j])));
    eraser(false);
    warn("");
    ask(false);
    if (k === next) {
      rename("");

      style(-1);
    }
  }
  function save(d: Draft) {
    remember((h) => [
      ...h.slice(-79),
      {
        draft,
        pending: fresh ? pending : undefined,
        roomTool: drawing ? tool : undefined,
        baseline: drawing ? checkpoint.current.draft : undefined,
      },
    ]);
    set(d);
    warn("");
  }
  function update(floor: Floor, base = draft) {
    return {
      ...base,
      floors: base.floors.map((v, i) => (i === base.page ? floor : v)),
    };
  }
  function change(j: number, k: number, t = 0, source = -1) {
    const tiles = m.slice(),
      turns = f.turns.slice();
    if (station(k)) source = tiles.indexOf(k);
    if (source >= 0) {
      tiles[source] = -1;
      turns[source] = 0;
    }
    tiles[j] = k;
    turns[j] = seatTurn(tiles, j, t);
    if (turns[j] < 0) {
      warn(access);
      return false;
    }
    if (k !== -1 && !valid({ ...f, tiles, turns })) {
      warn(access);
      return false;
    }
    if (k === -3 || k === -10) rotate(turns[j]);
    save(update({ ...f, tiles, turns }));
    return true;
  }
  function valid(floor: Floor) {
    const tiles = floor.tiles,
      hall = connected(tiles, 4);
    for (const k of new Set(tiles)) {
      if (station(k) && !near(tiles.indexOf(k)).some((j) => hall.has(j)))
        return false;
      if (room(k)) {
        const n = tiles.filter((v) => v === k).length;
        if (n < 4 || connected(tiles, tiles.indexOf(k)).size !== n)
          return false;
      }
    }
    return (
      paintOffice(
        canvas.current!,
        page,
        groupsFor(office, displayTeams),
        office.executives,
        floor,
        { check: true },
      ) === true
    );
  }
  function checkNew() {
    if (
      !pending.name ||
      teams.some((t) => t.name.toLowerCase() === pending.name.toLowerCase())
    ) {
      warn(
        l("Enter a unique department name.", "고유한 부서 이름을 입력하세요."),
      );
      return false;
    }
    return true;
  }
  function finish(exit: boolean, destination = 0, index = -1): boolean {
    if (fresh && (!checkNew() || !m.includes(tool))) {
      if (!m.includes(tool)) warn(trim);
      return false;
    }
    const proposed = fresh ? [...teams, pending] : teams;
    for (const key of [
      (t: Team) => t.name,
      (t: Team) => t.korean || themesKo[themes.indexOf(t.name)] || t.name,
    ]) {
      const labels = proposed.map((t) => key(t).trim().toLowerCase());
      if (labels.includes("") || new Set(labels).size !== labels.length) {
        warn(
          l(
            "Use unique department names in both languages.",
            "각 언어별로 고유한 부서 이름을 입력하세요.",
          ),
        );
        return false;
      }
    }
    for (const [index, floor] of floors.entries()) {
      if (!floor.name.trim()) {
        warn(
          l("Enter a name for floor ", "층 이름을 입력하세요 · ") + (index + 1),
        );
        return false;
      }
      for (const v of new Set(floor.tiles.filter(room))) {
        const n = floor.tiles.filter((t) => t === v).length;
        if (
          n < 4 ||
          connected(floor.tiles, floor.tiles.indexOf(v)).size !== n
        ) {
          warn(
            floor.name +
              " · " +
              title(v) +
              l(
                " needs at least four connected tiles.",
                "에 연결된 4칸 이상이 필요합니다.",
              ),
          );
          return false;
        }
      }
    }
    const aligned = floors.map((floor) => ({
      ...floor,
      turns: floor.turns.map((t, j) => seatTurn(floor.tiles, j, t)),
    }));
    if (aligned.some((floor) => floor.turns.includes(-1))) {
      warn(
        l(
          "Leave one side of each sofa or bench free of walls.",
          "소파나 벤치의 한쪽은 벽이 없도록 배치하세요.",
        ),
      );
      return false;
    }
    if (!floors.every(valid)) {
      warn(
        l(
          "Check floor names and room shapes. ",
          "층 이름과 방 모양을 확인하세요. ",
        ) + access,
      );
      return false;
    }
    const d = {
      ...draft,
      floors: aligned,
      added: (fresh ? [...added, pending] : added).filter((t) =>
        floors.some((v) => v.tiles.includes(t.slot + 20)),
      ),
    };
    if (exit) apply(d);
    else {
      if (fresh) save(d);
      choose(destination, index);
      if (room(destination))
        checkpoint.current = {
          draft: d,
          history: fresh
            ? [...history.slice(-79), { draft, pending }]
            : history,
        };
    }
    return true;
  }
  function drawTo(j: number) {
    const s = stroke.current;
    if (!s || j < 0 || s.last === j) return;
    let tiles = m.slice(),
      x = s.last < 0 ? j % 12 : s.last % 12,
      y = Math.floor((s.last < 0 ? j : s.last) / 12);
    const endX = j % 12,
      endY = Math.floor(j / 12);
    function paint(i: number) {
      if (i === 4) return;
      const v = tiles[i];
      if (s!.trim && room(v)) {
        if (
          checkpoint.current.draft.floors[page]?.tiles.includes(v) &&
          tiles.filter((n) => n === v).length <= 4
        ) {
          warn(trim);
          return;
        }
        tiles[i] = -1;
      } else if (!s!.trim && v === -1) tiles[i] = tool;
    }
    if (s.last < 0) paint(j);
    while (x !== endX || y !== endY) {
      if (Math.abs(endX - x) >= Math.abs(endY - y)) x += Math.sign(endX - x);
      else y += Math.sign(endY - y);
      paint(x + 12 * y);
    }
    s.last = j;
    set(update({ ...f, tiles }));
  }
  function release(e: PointerEvent<HTMLCanvasElement>) {
    stroke.current = null;
    const from = drag.current,
      to = locate(e);
    drag.current = -1;
    if (
      from < 0 ||
      from === to ||
      to < 0 ||
      Math.hypot(
        e.clientX - dragStart.current[0],
        e.clientY - dragStart.current[1],
      ) < 5
    )
      return;
    if (to === 4 || m[to] !== -1) {
      warn(l("Choose an empty corridor tile.", "복도의 빈 칸을 선택하세요."));
      return;
    }
    if (change(to, m[from], f.turns[from], from)) {
      pick(to);
    }
  }
  function switchTool(k = 0, j = -1) {
    if (drawing) return finish(false, k, j);
    choose(k, j);
    return true;
  }
  const lastTap = useRef<{
    j: number;
    button: number;
    time: number;
    x: number;
    y: number;
  } | null>(null);
  function down(e: PointerEvent<HTMLCanvasElement>) {
    const j = locate(e);
    if (busy) return;
    const prev = lastTap.current;
    if (
      drawing &&
      prev &&
      prev.j === j &&
      j >= 0 &&
      prev.button === e.button &&
      e.timeStamp - prev.time < 460 &&
      Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 6
    ) {
      lastTap.current = null;
      finish(false);
      return;
    }
    lastTap.current = {
      j,
      button: e.button,
      time: e.timeStamp,
      x: e.clientX,
      y: e.clientY,
    };
    function grab(index: number) {
      tabTo(0);
      if (!switchTool(m[index], index)) return;
      drag.current = index;
      dragStart.current = [e.clientX, e.clientY];
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (
      (!tool || (drawing && !erase && e.button === 0)) &&
      !(m[j] < -1 || station(m[j]))
    ) {
      const r = e.currentTarget.getBoundingClientRect(),
        x = ((e.clientX - r.left) * 1000) / r.width,
        y = ((e.clientY - r.top) * 590) / r.height;
      const object = m.findIndex((k, i) => {
        if (k >= -1 && !station(k)) return false;
        const [u, v] = center(i);
        return Math.abs(x - u) < 21 && y < v && y >= v - (station(k) ? 44 : 34);
      });
      if (object >= 0) {
        grab(object);
        return;
      }
    }
    if (j < 0) return;
    warn("");
    if (tab === 1) tabTo(0);
    if (drawing && e.button === 0 && !erase) {
      if (room(m[j]) && m[j] !== tool) {
        switchTool(m[j]);
        return;
      }
      if (m[j] < -1 || station(m[j])) {
        grab(j);
        return;
      }
    }
    if (drawing) {
      e.currentTarget.setPointerCapture(e.pointerId);
      stroke.current = {
        last: -1,
        trim: e.button === 2 || erase,
      };
      remember((h) => [
        ...h.slice(-79),
        {
          draft,
          pending: fresh ? pending : undefined,
          roomTool: drawing ? tool : undefined,
          baseline: drawing ? checkpoint.current.draft : undefined,
        },
      ]);
      drawTo(j);
      return;
    }
    const k = m[j];
    if (k < -1 || station(k)) {
      grab(j);
      return;
    }
    if (tool && j !== 4 && k === -1) {
      if (!change(j, tool, turn, picked)) return;
      pick(j);
    } else if (room(k)) {
      tabTo(0);
      choose(k);
    } else choose();
  }
  useLayoutEffect(() => {
    const c = canvas.current!;
    const base = backing.current ?? document.createElement("canvas");
    base.width = c.width;
    base.height = c.height;
    paintOffice(
      base,
      page,
      groupsFor(office, displayTeams),
      office.executives,
      f,
    );
    backing.current = base;
  }, [draft, theme, tool]);
  useLayoutEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(backing.current!, 0, 0);
    m.forEach((v, j) => {
      const [x, y] = center(j);
      ctx.beginPath();
      ctx.moveTo(x - 40, y);
      ctx.lineTo(x, y - 20);
      ctx.lineTo(x + 40, y);
      ctx.lineTo(x, y + 20);
      ctx.closePath();
      ctx.strokeStyle = "#34254033";
      ctx.stroke();
      if (
        (tool && v === tool && drawing) ||
        picked === j ||
        hover === j ||
        j === 4
      ) {
        ctx.fillStyle =
          j === 4
            ? "#33234077"
            : hover === j
              ? v === -1 || (room(v) && erase)
                ? "#47efac99"
                : "#ed744e88"
              : "#fff4a955";
        ctx.fill();
        ctx.strokeStyle = "#fffcdf";
        ctx.stroke();
      }
    });
    if (
      hover >= 0 &&
      hover !== 4 &&
      (tool < -1 || station(tool)) &&
      m[hover] === -1
    ) {
      const [x, y] = center(hover),
        ghost = document.createElement("canvas");
      ghost.width = 60;
      ghost.height = 60;
      paintOffice(ghost, 0, [], [], null, {
        icon: tool,
        turn: Math.max(0, seatTurn(m, hover, turn, tool)),
      });
      ctx.globalAlpha = 0.75;
      ctx.drawImage(ghost, x - 30, y - 48);
      ctx.globalAlpha = 1;
    }
  }, [draft, tool, hover, picked, erase, theme, turn]);
  function switchPage(i: number) {
    set({ ...draft, page: i });
    choose();
  }

  const cn = (active: boolean) => (active ? "chosen" : "");
  const catalog = ko ? piecesKo : pieces;
  const [query, search] = useState(""),
    [sort, orderBy] = useState("plan");
  const options = [
    ["plan", l("Floor order", "기본 순서")],
    ["az", l("Name A–Z", "이름 가나다순")],
    ["za", l("Name Z–A", "이름 역순")],
    ["area", l("Most space", "넓은 공간순")],
    ["-area", l("Least space", "좁은 공간순")],
    ["staff", l("Most employees", "직원 많은 순")],
    ["-staff", l("Fewest employees", "직원 적은 순")],
    ["tokens", l("Most tokens used", "토큰 사용량 높은 순")],
    ["-tokens", l("Fewest tokens used", "토큰 사용량 낮은 순")],
  ];
  const staff = (k: number) =>
    office.people.filter(
      (p) => p.team === teams.find((t) => t.slot + 20 === k)?.id,
    ).length;
  const area = (k: number) => m.filter((v) => v === k).length;
  const tokens = (k: number) =>
    teams.find((t) => t.slot + 20 === k)?.tokensUsed;
  const recorded = teams.some((t) => t.tokensUsed != null);
  const compare = (a: number, b: number) => {
    const byName = title(a).localeCompare(title(b), office.language);
    if (sort === "plan") return 0;
    if (sort.endsWith("tokens")) {
      const x = tokens(a),
        y = tokens(b);
      if (x == null || y == null) return Number(x == null) - Number(y == null);
      return (y - x) * (sort.startsWith("-") ? -1 : 1) || byName;
    }
    if (sort === "az" || sort === "za") return sort === "az" ? byName : -byName;
    const value = sort.endsWith("area") ? area : staff;
    return (value(b) - value(a)) * (sort.startsWith("-") ? -1 : 1) || byName;
  };
  const matches = (k: number) =>
    title(k).toLowerCase().includes(query.trim().toLowerCase());
  const rooms = [...new Set(m.filter(room))].filter(matches).sort(compare);
  const unplaced = teams.filter(
    (t) => !floors.some((v) => v.tiles.includes(t.slot + 20)),
  );
  const available = [12, 13, ...unplaced.map((t) => t.slot + 20)]
    .filter((k) => !m.includes(k) && matches(k))
    .sort(compare);
  return (
    <main className="planner">
      <div className="workspace">
        {camera.controls}
        <div className="planViewport" {...camera.viewport}>
          <div className="planMap" style={camera.style}>
            <canvas
              ref={canvas}
              width="1000"
              height="590"
              data-tip={
                drawing
                  ? trim
                  : tool
                    ? l("Click open space to place", "빈 공간을 클릭해 배치")
                    : l(
                        "Click a room to reshape it. Double-click to confirm. Click furniture, then click its destination.",
                        "방을 선택해 모양을 바꾸거나 가구와 시설을 클릭한 다음 옮길 위치를 클릭하세요.",
                      )
              }
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={down}
              onPointerMove={(e) => {
                const j = locate(e);
                over(j);
                drawTo(j);
              }}
              onPointerLeave={() => over(-1)}
              onLostPointerCapture={() => {
                stroke.current = null;
                drag.current = -1;
              }}
              onPointerUp={release}
            />
            {picked >= 0 && (
              <div
                className="pickMenu"
                style={{
                  left:
                    "min(calc(" +
                    center(picked)[0] / 10 +
                    "% + 18px), 100% - 96px)",
                  top:
                    "max(0px, calc(" + center(picked)[1] / 5.9 + "% - 78px))",
                }}
              >
                <button
                  aria-label={l("Rotate", "회전")}
                  data-tip={l("Rotate", "회전")}
                  onClick={() => {
                    const t = (turn + 1) % 4;
                    const next = seatTurn(m, picked, t);
                    if (next === turn) {
                      warn(
                        l(
                          "Other directions face a wall.",
                          "다른 방향은 벽을 향합니다.",
                        ),
                      );
                      return;
                    }
                    if (change(picked, tool, t)) rotate(next);
                  }}
                >
                  <svg viewBox="0 0 24 24">
                    <path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6" />
                  </svg>
                </button>
                {!station(tool) && (
                  <button
                    aria-label={l("Remove", "제거")}
                    data-tip={l("Remove", "제거")}
                    onClick={() => {
                      change(picked, -1);
                      choose();
                    }}
                  >
                    <svg viewBox="0 0 24 24">
                      <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7" />
                    </svg>
                  </button>
                )}
                <button
                  aria-label={l("Confirm placement", "배치 확정")}
                  data-tip={l("Confirm placement", "배치 확정")}
                  onClick={() => choose()}
                >
                  <svg viewBox="0 0 24 24">
                    <path d="M4 12l5 5L20 6" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="catalog">
          {catalog.map((text, i) => (
            <button
              key={i}
              disabled={busy}
              data-tip={text}
              aria-label={text}
              className={cn(tool === -2 - i)}
              onClick={() => {
                if (switchTool(-2 - i)) tabTo(0);
              }}
            >
              <Icon kind={-2 - i} turn={tool === -2 - i ? turn : 0} />
            </button>
          ))}
        </div>
      </div>
      <div className="planSide">
        <h1>{l("Plan office", "사무실 설계")}</h1>
        <div className="planTabs">
          {[l("Rooms", "공간"), l("Floors", "층")].map((v, i) => (
            <button
              key={i}
              disabled={busy}
              className={cn(i === tab)}
              onClick={() => {
                if (switchTool()) tabTo(i);
              }}
            >
              {v}
            </button>
          ))}
        </div>
        <div className="planBody">
          {tab === 1 ? (
            <>
              <label>
                {l("Floor name", "층 이름")}
                <input
                  maxLength={36}
                  value={f.name}
                  onChange={(e) => save(update({ ...f, name: e.target.value }))}
                />
              </label>

              {floors.map((v, i) => (
                <button
                  className={cn(i === page)}
                  key={i}
                  onClick={() => switchPage(i)}
                >
                  {i + 1} · {(ko && v.korean) || v.name}
                </button>
              ))}
              <button
                onClick={() => {
                  const tiles = Array(144).fill(-1);
                  tiles[137] = 16;
                  tiles[138] = 17;
                  save({
                    ...draft,
                    page: floors.length,
                    floors: [
                      ...floors,
                      {
                        name: floors.length + 1 + "F",
                        tiles,
                        turns: Array(144).fill(0),
                      },
                    ],
                  });
                  choose();
                }}
              >
                ＋ {l("Add floor", "층 추가")}
              </button>
              <button
                data-tip={l(
                  "Keep teams, elevator, stations and Exec Office",
                  "부서, 엘리베이터, 시설 및 대표실 유지",
                )}
                onClick={() => {
                  const tiles = m.map((v) => (v === 14 || station(v) ? v : -1));
                  save(
                    update({
                      ...f,
                      tiles,
                      turns: f.turns.map((v, j) => (station(tiles[j]) ? v : 0)),
                    }),
                  );
                  choose();
                }}
              >
                {l("Empty floor", "층 비우기")}
              </button>
              {page > 0 && (
                <button
                  className="danger"
                  onClick={() => {
                    if (!confirm) {
                      ask(true);
                      return;
                    }
                    save({
                      ...draft,
                      floors: floors.filter((_, i) => i !== page),
                      page: page - 1,
                    });
                    choose();
                  }}
                >
                  {confirm
                    ? l("Confirm removal · Keep teams", "삭제 확인 · 부서 유지")
                    : l("Delete floor", "층 삭제")}
                </button>
              )}
            </>
          ) : drawing ? (
            <>
              <strong>
                {title(tool)} · {m.filter((v) => v === tool).length} ◇
              </strong>
              {(fresh || current) && (
                <>
                  <select
                    aria-label={l("Department preset", "부서 유형")}
                    value={current?.theme ?? theme}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      if (current) {
                        revise({
                          theme: Math.max(0, t),
                          ...(t >= 0
                            ? { name: themes[t], korean: themesKo[t] }
                            : { korean: null }),
                        });
                        return;
                      }
                      style(t);

                      rename((ko ? themesKo : themes)[t] ?? "");
                    }}
                  >
                    <option value={-1}>
                      {l("Custom department", "사용자 지정 부서")}
                    </option>
                    {(ko ? themesKo : themes).map((v, i) => (
                      <option key={i} value={i}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <label>
                    {l("Department name", "부서 이름")}
                    <input
                      maxLength={36}
                      placeholder={l("Department name", "부서 이름")}
                      value={
                        current
                          ? ko
                            ? (current.korean ??
                              themesKo[themes.indexOf(current.name)] ??
                              current.name)
                            : current.name
                          : name
                      }
                      onChange={(e) =>
                        current
                          ? revise(
                              ko &&
                                (current.korean != null ||
                                  themes.includes(current.name))
                                ? { korean: e.target.value }
                                : {
                                    name: e.target.value,
                                    korean:
                                      current.korean ??
                                      themesKo[themes.indexOf(current.name)] ??
                                      null,
                                  },
                            )
                          : rename(e.target.value)
                      }
                    />
                  </label>
                </>
              )}
              <div className="planTabs">
                {[l("Brush", "브러시"), l("Eraser", "지우개")].map((v, i) => (
                  <button
                    key={i}
                    data-tip={v + " · " + trim}
                    aria-label={v}
                    className={cn(erase === !!i)}
                    onClick={() => eraser(!!i)}
                  >
                    <svg
                      width="21"
                      height="21"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path
                        d={
                          i
                            ? "M3 15L14 3l7 7-11 11H8zM8 10l7 7M9 21h13"
                            : "M9 14L19 3q4-1 2 3L12 17zM9 14Q4 13 4 18l-2 3q10 2 10-4z"
                        }
                      />
                    </svg>
                  </button>
                ))}
              </div>
              <button
                className="chosen"
                data-tip={trim}
                onClick={() => finish(false)}
              >
                {l("Done", "완료")}
              </button>
              {!fresh &&
                tool !== 14 &&
                checkpoint.current.draft.floors[page]?.tiles.includes(tool) && (
                  <button
                    className="danger"
                    data-tip={l(
                      "Keep the department and all employees",
                      "부서와 직원 유지",
                    )}
                    onClick={() => {
                      save(
                        update({
                          ...f,
                          tiles: m.map((v) => (v === tool ? -1 : v)),
                        }),
                      );
                      choose();
                    }}
                  >
                    {l("Remove space", "공간 삭제")}
                  </button>
                )}
            </>
          ) : (
            <>
              <button className="chosen" onClick={() => choose(next)}>
                ＋ {l("New department", "새 부서")}
              </button>
              <input
                type="search"
                placeholder={l("Search rooms", "공간 검색")}
                aria-label={l("Search rooms", "공간 검색")}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label={l("Sort rooms", "공간 정렬")}
                value={sort}
                onChange={(e) => orderBy(e.target.value)}
              >
                {options.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              {sort.endsWith("tokens") && !recorded && (
                <small>
                  {l(
                    "No token usage recorded. Showing floor order.",
                    "토큰 사용 기록이 없어 기본 순서로 표시합니다.",
                  )}
                </small>
              )}
              {!rooms.length && !available.length && (
                <span>
                  {l("No matching rooms", "일치하는 공간이 없습니다")}
                </span>
              )}
              {tool !== 0 && (
                <button onClick={() => choose()}>
                  {station(tool) ? title(tool) : catalog[-tool - 2]} ×
                </button>
              )}
              {tool < -1 && picked < 0 && (
                <button onClick={() => rotate((turn + 1) % 4)}>
                  ↻ {l("Rotate", "회전")}
                </button>
              )}
              {rooms.map((k) => (
                <button key={k} onClick={() => choose(k)}>
                  {title(k)}{" "}
                  <small>
                    {sort.endsWith("tokens")
                      ? (tokens(k)?.toLocaleString() ?? "—")
                      : sort.endsWith("staff")
                        ? staff(k) + l(" people", "명")
                        : area(k) + " ◇"}
                  </small>
                </button>
              ))}
              {available.map((k) => (
                <button key={k} onClick={() => choose(k)}>
                  ＋ {title(k)}
                </button>
              ))}
              <div className="planTabs">
                {[16, 17].map((k) => (
                  <button
                    key={k}
                    data-tip={l(
                      "Click open space to relocate",
                      "빈 공간을 클릭해 이동",
                    )}
                    className={cn(tool === k)}
                    onClick={() => choose(k, m.indexOf(k))}
                  >
                    {title(k)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        {(notice || error) && (
          <div role="status">
            {notice ||
              (error === "duplicate"
                ? l("Name already in use", "이미 사용 중인 이름")
                : error === "stale"
                  ? l(
                      "Company changed. Reopen the app.",
                      "회사가 변경되었습니다. 앱을 다시 여세요.",
                    )
                  : access)}
          </div>
        )}
        <div className="planTabs">
          <button
            disabled={!history.length || busy}
            onClick={() => {
              const {
                draft: d,
                pending: restore,
                roomTool,
                baseline,
              } = history.at(-1)!;
              set(d);
              remember(history.slice(0, -1));
              if (roomTool && baseline) {
                const start = history.findIndex(
                  (entry) => entry.draft === baseline,
                );
                checkpoint.current = {
                  draft: baseline,
                  history: history.slice(0, Math.max(0, start)),
                };
                tabTo(0);
                select(roomTool);
                pick(-1);
                eraser(false);
                if (restore) {
                  rename(ko ? restore.korean || restore.name : restore.name);

                  style(restore.theme);
                }
              } else choose();
              warn("");
            }}
          >
            ↶ {l("Undo", "실행 취소")}
          </button>
          <button
            disabled={busy}
            onClick={() => {
              set(drawing ? checkpoint.current.draft : initial());
              remember(drawing ? checkpoint.current.history : []);
              choose();
            }}
          >
            {l("Reset", "초기화")}
          </button>
        </div>
        <div className="planTabs">
          <button disabled={busy} onClick={cancel}>
            {l("Cancel", "취소")}
          </button>
          <button
            className="chosen"
            disabled={busy}
            onClick={() => finish(true)}
          >
            {l("Apply", "적용")}
          </button>
        </div>
      </div>
    </main>
  );
}
