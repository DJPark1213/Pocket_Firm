import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { studio } from "./art";

export type Team = { id: number; name: string; theme: number };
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
  create: (theme: number) => void;
  open: (item: string) => void;
};

export function Portrait({ look }: { look: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, 40, 52);
    studio(c).drawPerson(look, 20, 46, 0, false);
  }, [look]);
  return <canvas aria-hidden ref={ref} width="40" height="52" />;
}
function Walker({
  person,
  x,
  y,
  w,
  h,
  selected,
  onClick,
}: {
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
    const brush = studio(ctx);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    function paint() {
      const anim = host.current?.getAnimations()[0];
      const time = Number(anim?.currentTime ?? 0) / 1000;
      const walking = !!anim && !reduce.matches && !selected;
      ctx.clearRect(0, 0, 40, 52);
      brush.drawPerson(person.look, 20, 46, walking ? time : 0, walking);
    }
    paint();
    if (!selected) {
      const tick = setInterval(paint, 140);
      return () => clearInterval(tick);
    }
  }, [person.look, selected]);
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
const origin = (slot: number) => [
  (slot % 4) * 300 + (slot % 4 >= 2 ? 50 : 0),
  slot >= 4 ? 540 : 0,
];
const seat = (index: number) => [
  (index % 2) * 92 + (index % 4 >= 2 ? 482 : 66),
  index >= 4 ? 280 : 150,
];
export default function Board({
  office,
  room,
  page,
  selected,
  inspect,
  enter,
  create,
  open,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = room ? 640 : 1250,
    h = room ? 360 : 760;
  const ko = office.language === "ko";
  const suites = Array.from({ length: 8 }, (_, slot) =>
    office.teams.find((d) => d.id === page * 8 + slot + 1),
  );
  const members = (t: Team) => office.people.filter((p) => p.team === t.id);
  const inRoom = room ? members(room).slice(page * 8, page * 8 + 8) : [];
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
    } else {
      suites.forEach((team, i) => {
        const [x, y] = origin(i);
        brush.suite(
          x,
          y,
          team?.theme ?? i,
          team ? Math.min(4, members(team).length) : 0,
          !team,
        );
      });
      brush.center(ko);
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
        {...{ person, x, y, w, h }}
        selected={person.id === selected}
        onClick={() => inspect(person)}
      />
    );
  }
  return (
    <div className={"board " + (room ? "room" : "")}>
      <canvas className="map" ref={ref} width={w} height={h} aria-hidden />
      {room ? (
        <>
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
              {ko ? "좌석" : "Desks"} {8 * page + 2 * i + 1}–
              {8 * page + 2 * i + 2}
            </div>
          ))}
          {inRoom.map((p, i) => {
            const [x, y] = seat(i);
            return walker(p, x, y);
          })}
        </>
      ) : (
        <>
          {suites.map((team, i) => {
            const [x, y] = origin(i);
            const group = team ? members(team) : [];
            return (
              <div key={i}>
                {team ? (
                  <>
                    <button
                      style={pos(x + 28, y + 6, 244, 27)}
                      className="plate dept"
                      onClick={() => enter(team)}
                    >
                      <span>{team.name}</span>
                      <b>{group.length}</b>
                    </button>
                    {group
                      .slice(0, 4)
                      .map((p, n) => walker(p, x + 49 + 67 * n, y + 166))}
                    {!group.length && (
                      <button
                        className="plate"
                        style={pos(x + 34, y + 144, 136, 30)}
                        onClick={() => enter(team)}
                      >
                        {ko ? "부서 열기" : "Open room"} →
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      className="plate vacant"
                      style={pos(x + 54, y + 7, 192, 26)}
                      onClick={() => create(i)}
                    >
                      {ko ? "빈 사무실" : "Available suite"} · {i + 1}
                    </button>
                    <button
                      className="create"
                      style={pos(x + 55, y + 149, 190, 33)}
                      onClick={() => create(i)}
                    >
                      ＋ {ko ? "부서 만들기" : "New department"}
                    </button>
                  </>
                )}
              </div>
            );
          })}
          {[
            "Executive office",
            "Boardroom",
            "Creative Room",
            "Administration",
            "Database",
            "Operations",
          ].map((item, i) => {
            const [x, y, width] = [
              [41, 277, 218],
              [335, 277, 230],
              [685, 277, 230],
              [991, 277, 218],
              [962, 437, 134],
              [1102, 437, 134],
            ][i];
            return (
              <button
                className="plate"
                key={item}
                style={pos(x, y, width, 27)}
                onClick={() => open(item)}
              >
                {ko
                  ? [
                      "대표실",
                      "회의실",
                      "아이디어룸",
                      "관리실",
                      "데이터베이스",
                      "운영",
                    ][i]
                  : item}
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}
