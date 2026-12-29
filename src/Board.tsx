import { floorsOf, groupsFor, type Floor } from "./Planner";
import { actor, paintOffice, uniformFor } from "./isometric";
import { useState, useLayoutEffect, useRef, type CSSProperties } from "react";
import { studio } from "./art";

export type Team = { slot: number; id: number; name: string; theme: number };
export type Person = {
  id: number;
  name: string;
  role: string;
  team: number;
  seat: number;
  look: number;
};
export type Office = {
  teams: Team[];
  floors: Floor[] | null;
  revision: number;
  executives: { role: "ceo" | "assistant"; look: number }[];
  people: Person[];
  name: string;
  language: "en" | "ko";
};
type Props = {
  office: Office;
  room?: Team;
  page: number;
  selected?: number;
  inspect: (p: Person) => void;
  enter: (t: Team) => void;
  away: boolean;
  open: (item: string) => void;
};

export function Portrait({ look, slot }: { look: number; slot?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, 40, 52);
    actor(c, uniformFor(slot), 0)({ i: look, x: 20, y: 46, path: [] });
  }, [look, slot]);
  return <canvas aria-hidden ref={ref} width="40" height="52" />;
}
function Walker({
  person,
  uniform,
  x,
  y,
  w,
  h,
  selected,
  onClick,
}: {
  uniform: string;
  person: Person;
  x: number;
  y: number;
  w: number;
  h: number;
  selected: boolean;
  onClick: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const host = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    function paint() {
      const anim = host.current?.getAnimations()[0];
      const time = Number(anim?.currentTime ?? 0) / 1000;
      if (document.hidden) return;
      const walking =
        !!anim && anim.playState === "running" && !reduce.matches && !selected;
      ctx.clearRect(0, 0, 40, 52);
      actor(
        ctx,
        uniform,
        walking ? time : 0,
      )({ i: person.look, x: 20, y: 46, path: walking ? [1] : [] });
    }
    paint();
    if (!selected) {
      const tick = setInterval(paint, 140);
      return () => clearInterval(tick);
    }
  }, [person.look, selected, uniform]);
  return (
    <button
      ref={host}
      className="walker"
      aria-label={person.name + " · " + person.role}
      aria-pressed={selected}
      style={
        {
          left: (x / w) * 100 + "%",
          top: ((y - 44) / h) * 100 + "%",
          width: ((w === 640 ? 72 : 52) / w) * 100 + "%",
          animationDuration: 3 + (person.id % 4) + "s",
          animationDirection: person.id % 2 ? "alternate" : "alternate-reverse",
        } as CSSProperties
      }
      onClick={onClick}
    >
      <canvas ref={ref} width="40" height="52" />
      <span>{person.name}</span>
    </button>
  );
}
const seat = (index: number) => [
  (index % 2) * 92 + (index % 4 >= 2 ? 482 : 66),
  index >= 4 ? 280 : 150,
];

type Hit = {
  x: number;
  y: number;
  key?: number;
  team?: Team;
  color?: string;
  person?: Person | Office["executives"][number];
};
export default function Board(props: Props) {
  return props.room ? (
    <Interior {...props} room={props.room} />
  ) : (
    <Overview {...props} />
  );
}
function Overview({
  office,
  page,
  enter,
  inspect,
  open,
  away,
  selected,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const targets = useRef(new Map<number, HTMLButtonElement>());
  const [scene, setScene] = useState<{
    hits: Hit[];
    roomAt: (x: number, y: number) => Hit | undefined;
  }>();
  const ko = office.language === "ko";
  const labels: Record<number, string[]> = {
    12: ["Boardroom", ko ? "회의실" : "Meeting room"],
    13: ["Creative Room", ko ? "아이디어룸" : "Creative room"],
    14: ["Executive office", ko ? "대표실" : "Exec Office"],
    16: ["Database", ko ? "데이터베이스" : "Database"],
    17: ["Operations", ko ? "운영" : "Operations"],
  };
  useLayoutEffect(() => {
    const plan = floorsOf(office)[page];
    if (!plan) return;
    const scene = paintOffice(
      ref.current!,
      page,
      groupsFor(office, office.teams),
      office.executives,
      plan,
      { animate: true },
    );
    if (!scene || typeof scene === "boolean") return;
    setScene(scene);
    const hits: Hit[] = scene.hits;
    if (!hits.some((h) => h.person && "id" in h.person)) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let last = performance.now();
    function paused(id: number) {
      const node = targets.current.get(id);
      return (
        !node ||
        node.getAttribute("aria-pressed") === "true" ||
        node.matches(":hover,:focus-visible")
      );
    }
    const clock = setInterval(() => {
      const now = performance.now(),
        dt = Math.min(0.12, (now - last) / 1000);
      last = now;
      if (document.hidden || reduced.matches || !scene.tick(dt, paused)) return;
      for (const h of hits) {
        if (!h.person || !("id" in h.person)) continue;
        const el = targets.current.get(h.person.id);
        if (el) {
          el.style.left = h.x / 10 + "%";
          el.style.top = h.y / 5.9 + "%";
        }
      }
    }, 65);
    return () => clearInterval(clock);
  }, [office, page]);
  function go(h?: Hit) {
    if (h?.person)
      return "id" in h.person ? inspect(h.person) : open(h.person.role);
    if (h?.team) return enter(h.team);
    if (h?.key !== undefined) open(labels[h.key][0]);
  }
  return (
    <div className="board iso">
      <canvas
        width="1000"
        height="590"
        className="map"
        ref={ref}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          go(
            scene?.roomAt(
              ((e.clientX - r.left) * 1000) / r.width,
              ((e.clientY - r.top) * 590) / r.height,
            ),
          );
        }}
      />
      {scene?.hits.map((h, i) => {
        const p = h.person;
        const label = p
          ? "id" in p
            ? p.name
            : p.role === "ceo"
              ? ko
                ? "대표"
                : "CEO"
              : ko
                ? "개인 비서"
                : "Personal assistant"
          : h.team
            ? h.team.name +
              " · " +
              office.people.filter((p) => p.team === h.team!.id).length
            : labels[h.key!][1];
        return (
          <button
            key={i}
            ref={(node) => {
              if (p && "id" in p) {
                if (node) targets.current.set(p.id, node);
                else targets.current.delete(p.id);
              }
            }}
            className={p ? "sprite" : "sign"}
            title={label}
            aria-label={label}
            aria-pressed={p && "id" in p ? p.id === selected : undefined}
            style={{ left: h.x / 10 + "%", top: h.y / 5.9 + "%" }}
            onClick={() => go(h)}
          >
            {p ? (
              <span hidden={"id" in p}>
                {label}
                {away && p.role === "ceo"
                  ? ko
                    ? " · 자리 비움"
                    : " · Away"
                  : ""}
              </span>
            ) : (
              <>
                {h.color && <i style={{ background: h.color }} />}
                <span>{label}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
function Interior({
  office,
  room,
  page,
  selected,
  inspect,
}: Props & { room: Team }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = 640,
    h = 360,
    ko = office.language === "ko";
  const inRoom = office.people
    .filter((p) => p.team === room.id)
    .slice(page * 8, page * 8 + 8);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const brush = studio(ctx);
    ctx.clearRect(0, 0, w, h);
    if (room) {
      brush.room(room.theme);
      inRoom.forEach((p, i) => {
        const [x, y] = seat(i);
        brush.station(x, y, p.look);
      });
    }
  }, [office, room, page]);
  const pos = (
    x: number,
    y: number,
    width: number,
    height: number,
  ): CSSProperties => ({
    left: (x / w) * 100 + "%",
    top: (y / h) * 100 + "%",
    width: (width / w) * 100 + "%",
    height: (height / h) * 100 + "%",
  });
  function walker(person: Person, x: number, y: number) {
    return (
      <Walker
        key={person.id}
        uniform={uniformFor(room.slot)}
        {...{ person, x, y, w, h }}
        selected={person.id === selected}
        onClick={() => inspect(person)}
      />
    );
  }
  return (
    <div className={"board " + (room ? "room" : "")}>
      <canvas className="map" ref={ref} width={w} height={h} aria-hidden />
      <div className="roomLabel" style={pos(205, 12, 230, 22)}>
        {room.name} · {ko ? "방" : "Room"} {page + 1}
      </div>
      <div className="roomLabel" style={pos(273, 54, 94, 15)}>
        {ko ? "회의실" : "Meeting room"}
      </div>
      <div className="roomLabel" style={pos(282, 229, 76, 15)}>
        {ko ? "휴게실" : "Lounge"}
      </div>
      {[0, 1, 2, 3].map((i) => (
        <div
          className="roomLabel"
          key={i}
          style={pos(i % 2 ? 468 : 52, i < 2 ? 58 : 188, 120, 15)}
        >
          {ko ? "좌석" : "Desks"} {8 * page + 2 * i + 1}–{8 * page + 2 * i + 2}
        </div>
      ))}
      {inRoom.map((p, i) => {
        const [x, y] = seat(i);
        return walker(p, x, y);
      })}
    </div>
  );
}
