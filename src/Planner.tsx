import { useRef, useState, useLayoutEffect, type PointerEvent } from "react";
import type { Office, Team } from "./Board";
import { initialFloors, paintOffice } from "./isometric";
import "./planner.css";

export type Floor = { name: string; tiles: number[]; turns: number[] };
export const floorsOf = (o: Office): Floor[] =>
  o.floors ?? initialFloors(o.teams);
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
type Draft = { floors: Floor[]; added: Team[]; page: number };
type Props = {
  office: Office;
  start: number;
  creating: boolean;
  themes: string[];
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
  busy,
  error,
  cancel,
  apply,
}: Props) {
  const ko = office.language === "ko",
    l = (a: string, b: string) => (ko ? b : a);
  const initial = (): Draft => ({
    floors: floorsOf(office),
    page: start,
    added: [],
  });
  const [draft, set] = useState(initial),
    [history, remember] = useState<{ draft: Draft; pending?: Team }[]>([]);
  const { page, floors, added } = draft,
    f = floors[page],
    m = f.tiles;
  const teams = [...office.teams, ...added],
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
  const title = (k: number) =>
    special[k] ??
    teams.find((t) => t.slot + 20 === k)?.name ??
    l("New department", "새 부서");
  const trim = l(
    "Right-drag to trim any room. Keep at least four connected tiles.",
    "오른쪽 드래그로 모든 방을 줄일 수 있습니다. 연결된 4칸 이상을 유지하세요.",
  );
  const access = l(
    "Keep a route from the elevator to every room, desk and station.",
    "엘리베이터에서 모든 방, 책상 및 시설로 가는 통로를 확보하세요.",
  );
  const drawing = room(tool),
    fresh = tool === next;
  const pending: Team = {
    id: -next,
    slot: next - 20,
    name: name.trim(),
    theme: Math.max(0, theme),
  };
  const displayTeams = fresh ? [...teams, pending] : teams;
  const backing = useRef<HTMLCanvasElement | null>(null);
  function choose(k = 0, j = -1) {
    select(k);
    pick(j);
    rotate(j < 0 ? 0 : f.turns[j]);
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
      { draft, pending: fresh ? pending : undefined },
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
  function change(j: number, k: number, t = 0) {
    const tiles = m.slice(),
      turns = f.turns.slice();
    if (station(k)) {
      tiles[tiles.indexOf(k)] = -1;
    }
    tiles[j] = k;
    turns[j] = t;
    if (k !== -1 && !valid({ ...f, tiles, turns })) {
      warn(access);
      return false;
    }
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
  function finish(exit: boolean) {
    if (fresh && (!checkNew() || !m.includes(tool))) {
      if (!m.includes(tool)) warn(trim);
      return;
    }
    for (const [index, floor] of floors.entries()) {
      if (!floor.name.trim()) {
        warn(
          l("Enter a name for floor ", "층 이름을 입력하세요 · ") + (index + 1),
        );
        return;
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
          return;
        }
      }
    }
    if (!floors.every(valid)) {
      warn(
        l(
          "Check floor names and room shapes. ",
          "층 이름과 방 모양을 확인하세요. ",
        ) + access,
      );
      return;
    }
    const d = {
      ...draft,
      added: (fresh ? [...added, pending] : added).filter((t) =>
        floors.some((v) => v.tiles.includes(t.slot + 20)),
      ),
    };
    if (exit) apply(d);
    else {
      if (fresh) save(d);
      choose();
    }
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
        if (tiles.filter((n) => n === v).length <= 4) {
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
  function down(e: PointerEvent<HTMLCanvasElement>) {
    const j = locate(e);
    if (j < 0 || busy) return;
    if (!drawing && !tool && m[j] === -1) {
      const r = e.currentTarget.getBoundingClientRect(),
        x = ((e.clientX - r.left) * 1000) / r.width,
        y = ((e.clientY - r.top) * 590) / r.height;
      const object = m.findIndex((k, i) => {
        if (k >= -1 && !station(k)) return false;
        const [u, v] = center(i);
        return Math.abs(x - u) < 18 && y < v && y >= v - 34;
      });
      if (object >= 0) {
        tabTo(0);
        choose(m[object], station(m[object]) ? -1 : object);
        return;
      }
    }
    warn("");
    if (tab === 1) tabTo(0);
    if (drawing) {
      e.currentTarget.setPointerCapture(e.pointerId);
      stroke.current = {
        last: -1,
        trim: e.button === 2 || erase,
      };
      remember((h) => [
        ...h.slice(-79),
        { draft, pending: fresh ? pending : undefined },
      ]);
      drawTo(j);
      return;
    }
    const k = m[j];
    if (k < -1) {
      choose(k, j);
      return;
    }
    if (station(k)) {
      choose(k);
      return;
    }
    if (tool && j !== 4 && k === -1) {
      if (!change(j, tool, turn)) return;
      if (station(tool)) choose();
      else pick(j);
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
    if (hover >= 0 && hover !== 4 && tool < -1 && m[hover] === -1) {
      const [x, y] = center(hover),
        ghost = document.createElement("canvas");
      ghost.width = 60;
      ghost.height = 60;
      paintOffice(ghost, 0, [], [], null, { icon: tool, turn });
      ctx.globalAlpha = 0.75;
      ctx.drawImage(ghost, x - 30, y - 48);
      ctx.globalAlpha = 1;
    }
  }, [draft, tool, hover, picked, erase, theme, turn]);
  function switchPage(i: number) {
    set({ ...draft, page: i });
    choose();
  }
  const unavailable = busy || fresh;
  const cn = (active: boolean) => (active ? "chosen" : "");
  const catalog = ko ? piecesKo : pieces;
  const rooms = [...new Set(m.filter(room))];
  const unplaced = teams.filter(
    (t) => !floors.some((v) => v.tiles.includes(t.slot + 20)),
  );
  return (
    <main className="planner">
      <div className="workspace">
        <div className="planMap">
          <canvas
            ref={canvas}
            width="1000"
            height="590"
            title={
              drawing
                ? trim
                : tool
                  ? l("Click open space to place", "빈 공간을 클릭해 배치")
                  : l("Select a room or object", "방 또는 물건 선택")
            }
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={down}
            onPointerMove={(e) => {
              const j = locate(e);
              over(j);
              drawTo(j);
            }}
            onPointerLeave={() => over(-1)}
            onLostPointerCapture={() => (stroke.current = null)}
            onPointerUp={() => (stroke.current = null)}
          />
          {picked >= 0 && (
            <div
              className="pickMenu"
              style={{
                left: center(picked)[0] / 10 + "%",
                top: center(picked)[1] / 5.9 + "%",
              }}
            >
              <button
                title={l("Rotate", "회전")}
                onClick={() => {
                  const t = (turn + 1) % 4;
                  change(picked, tool, t);
                  rotate(t);
                }}
              >
                ↻
              </button>
              <button
                onClick={() => {
                  change(picked, -1);
                  choose();
                }}
              >
                {l("Remove", "제거")}
              </button>
            </div>
          )}
        </div>
        <div className="catalog">
          {catalog.map((text, i) => (
            <button
              key={i}
              disabled={unavailable}
              title={text}
              aria-label={text}
              className={cn(tool === -2 - i)}
              onClick={() => choose(-2 - i)}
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
              disabled={unavailable}
              className={cn(i === tab)}
              onClick={() => {
                choose();
                tabTo(i);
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
                  {i + 1} · {v.name}
                </button>
              ))}
              <button
                onClick={() => {
                  const tiles = Array(144).fill(-1);
                  tiles[112] = 16;
                  tiles[113] = 17;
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
              {fresh && (
                <>
                  <select
                    aria-label={l("Department preset", "부서 유형")}
                    value={theme}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      style(t);
                      rename(themes[t] ?? "");
                    }}
                  >
                    <option value={-1}>
                      {l("Custom department", "사용자 지정 부서")}
                    </option>
                    {themes.map((v, i) => (
                      <option key={i} value={i}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <input
                    maxLength={36}
                    placeholder={l("Department name", "부서 이름")}
                    value={name}
                    onChange={(e) => rename(e.target.value)}
                  />
                </>
              )}
              <div className="planTabs">
                {[l("Brush", "브러시"), l("Eraser", "지우개")].map((v, i) => (
                  <button
                    key={i}
                    title={v + " · " + trim}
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
              <button onClick={() => finish(false)}>{l("Done", "완료")}</button>
              {tool !== 14 && (
                <button
                  className="danger"
                  title={l(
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
                  {title(k)} <small>{m.filter((v) => v === k).length} ◇</small>
                </button>
              ))}
              {[12, 13]
                .filter((k) => !m.includes(k))
                .map((k) => (
                  <button key={k} onClick={() => choose(k)}>
                    ＋ {title(k)}
                  </button>
                ))}
              {unplaced.map((t) => (
                <button key={t.slot} onClick={() => choose(t.slot + 20)}>
                  ＋ {t.name}
                </button>
              ))}
              <div className="planTabs">
                {[16, 17].map((k) => (
                  <button
                    key={k}
                    title={l(
                      "Click open space to relocate",
                      "빈 공간을 클릭해 이동",
                    )}
                    className={cn(tool === k)}
                    onClick={() => choose(k)}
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
              const { draft: d, pending: restore } = history.at(-1)!;
              set(d);
              remember(history.slice(0, -1));
              if (restore) {
                tabTo(0);
                choose(restore.slot + 20);
                rename(restore.name);
                style(restore.theme);
              } else choose();
              warn("");
            }}
          >
            ↶ {l("Undo", "실행 취소")}
          </button>
          <button
            disabled={busy}
            onClick={() => {
              set(initial());
              remember([]);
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
