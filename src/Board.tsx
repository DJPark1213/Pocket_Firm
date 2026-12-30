import { floorsOf, groupsFor, type Floor } from "./Planner";
import { actor, paintOffice, uniformFor } from "./isometric";
import { useState, useLayoutEffect, useRef } from "react";

export type Team = {
  original?: string;
  tokensUsed?: number | null;
  korean?: string | null;
  slot: number;
  id: number;
  name: string;
  theme: number;
};
export type Person = {
  assignment?: import("./Providers").EmployeeAssignment;
  id: number;
  name: string;
  role: string;
  team: number;
  seat: number;
  look: number;
};
export type Office = {
  meetings: { team: number; topic: string; attendees: number[] }[];
  notes: {
    team: number;
    author: number | null;
    body: string;
    id: number;
    created: number;
  }[];
  teams: Team[];
  floors: Floor[] | null;
  revision: number;
  executives: { role: "ceo" | "assistant"; look: number }[];
  people: Person[];
  former: { id: number; name: string; role: string; team: number }[];
  name: string;
  language: "en" | "ko";
};
type Props = {
  style: React.CSSProperties;
  quiet: boolean;
  office: Office;
  room?: Team;
  page: number;
  selected?: number;
  inspect: (p: Person) => void;
  enter: (t: Team) => void;
  away: boolean;
  open: (item: string) => void;
};

export function Portrait({ look, theme }: { look: number; theme?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, 40, 52);
    actor(c, uniformFor(theme), 0)({ i: look, x: 20, y: 46, path: [] });
  }, [look, theme]);
  return <canvas aria-hidden ref={ref} width="40" height="52" />;
}
type Hit = {
  x: number;
  y: number;
  key?: number;
  team?: Team;
  color?: string;
  person?: Person | Office["executives"][number];
};
export default function Board({
  style,
  quiet,
  room,
  office,
  page,
  enter,
  inspect,
  open,
  away,
  selected,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ x: number; y: number; label: string }>();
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
  if (room) {
    labels[12] = ["meetings", ko ? "회의실" : "Meeting room"];
    const count = office.notes.filter((n) => n.team === room.id).length;
    labels[13] = [
      "board",
      (ko ? "게시판" : "Bulletin board") + (count ? " · " + count : ""),
    ];
  }
  useLayoutEffect(() => {
    const plan = floorsOf(office)[page];
    if (!plan) return;
    const scene = paintOffice(
      ref.current!,
      page,
      groupsFor(office, office.teams),
      office.executives,
      plan,
      {
        animate: true,
        inMeeting: new Set(office.meetings.flatMap((m) => m.attendees)),
        room,
        attendees: office.meetings.find((m) => m.team === room?.id)?.attendees,
      },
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
  }, [office, page, room]);
  function go(h?: Hit) {
    if (h?.person)
      return "id" in h.person ? inspect(h.person) : open(h.person.role);
    if (h?.team) return enter(h.team);
    if (h?.key !== undefined) open(labels[h.key][0]);
  }
  return (
    <div
      style={style}
      className={"board iso" + (room ? " room" : "") + (quiet ? " quiet" : "")}
    >
      {" "}
      {quiet && hover && (
        <span
          className="hoverLabel"
          style={{ left: hover.x / 10 + "%", top: hover.y / 5.9 + "%" }}
        >
          {hover.label}
        </span>
      )}
      <canvas
        width="1000"
        height="590"
        className="map"
        onMouseLeave={() => setHover(undefined)}
        onMouseMove={(e) => {
          if (!quiet) return;
          const r = e.currentTarget.getBoundingClientRect(),
            x = ((e.clientX - r.left) * 1000) / r.width,
            y = ((e.clientY - r.top) * 590) / r.height;
          const h = scene?.roomAt(x, y);
          const label =
            h?.team?.name ??
            (h?.key !== undefined ? labels[h.key]?.[1] : undefined);
          setHover(
            label
              ? { x: Math.min(910, Math.max(90, x)), y: Math.max(35, y), label }
              : undefined,
          );
        }}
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
            data-tip={
              p && "id" in p && !p.assignment?.connected
                ? label + (ko ? " · AI 미연결" : " · AI not connected")
                : label
            }
            aria-label={label}
            aria-pressed={p && "id" in p ? p.id === selected : undefined}
            style={{ left: h.x / 10 + "%", top: h.y / 5.9 + "%" }}
            onClick={() => go(h)}
          >
            {p && "id" in p && !p.assignment?.connected && (
              <i className="aiOffline" aria-hidden="true" />
            )}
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
