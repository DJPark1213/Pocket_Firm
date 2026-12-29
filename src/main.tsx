import { Planner, floorsOf } from "./Planner";
import { useState, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import Board, { Portrait, type Office, type Person, type Team } from "./Board";
import "./office.css";

const themes = [
  "Product",
  "Engineering",
  "Research",
  "Marketing & Growth",
  "Design",
  "Finance",
  "Legal & Ethics",
  "Strategy & Planning",
];
const themesKo = [
  "제품",
  "엔지니어링",
  "연구",
  "마케팅 및 성장",
  "디자인",
  "재무",
  "법률 및 윤리",
  "전략 및 기획",
];
const unavailable: Record<string, string> = {
  Boardroom: "회의실",
  "Creative Room": "아이디어룸",
  Database: "데이터베이스",
};
function App() {
  const [data, setData] = useState<Office>();
  const [panel, setPanel] = useState("");
  const [roomId, setRoom] = useState<number>();
  const [away, setAway] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const change = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  const [planning, plan] = useState<"new" | "plan" | null>(null);
  const [floor, setFloor] = useState(0);
  const [page, setPage] = useState(0);
  const [slot, setSlot] = useState(0);
  const [look, setLook] = useState(0);
  const [selected, select] = useState<Person>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ko = data?.language === "ko";
  const l = (en: string, kr: string) => (ko ? kr : en);
  const themeNames = ko ? themesKo : themes;
  async function save(action: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const next = await invoke<Office>("office", { action });
      setData(next);
      document.documentElement.lang = next.language;
      return next;
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void save({ kind: "load" });
  }, []);
  const open = (name: string, p?: Person) => {
    setPanel(name);
    select(p);
    setError("");
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) open("");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy]);
  const message =
    error === "duplicate"
      ? l(
          "That name or suite is already taken.",
          "이미 사용 중인 이름 또는 사무실입니다.",
        )
      : error === "invalid"
        ? l(
            "Check the name and role. Blank fields are not allowed.",
            "이름과 직무를 확인하세요. 빈칸은 허용되지 않습니다.",
          )
        : l(
            "Could not confirm local changes. Reload before retrying.",
            "변경 사항을 확인할 수 없습니다. 다시 불러온 후 시도하세요.",
          );
  if (!data)
    return (
      <main className="loading">
        {error ? (
          <div role="alert">
            Could not open the local office. / 사무실을 열 수 없습니다.{" "}
            <button onClick={() => location.reload()}>Retry · 재시도</button>
          </div>
        ) : (
          "Pocket Firm"
        )}
      </main>
    );
  const { teams, people, language, name } = data;
  const room = teams.find((d) => d.id === roomId);
  const members = people.filter((p) => p.team === roomId);
  const floors = floorsOf(data);
  const maxFloor = floors.length - 1;
  const last = room ? Math.max(0, Math.ceil(members.length / 8) - 1) : maxFloor;
  const current = room ? page : floor;
  const navigate = room ? setPage : setFloor;
  const firstFree = () => {
    let i = 0;
    while (teams.some((d) => d.slot === i)) i++;
    return i;
  };
  const enter = (d: Team) => {
    setRoom(d.id);
    const location = floors.findIndex((f) => f.tiles.includes(d.slot + 20));
    if (location >= 0) setFloor(location);
    setPage(0);
    open("roster");
  };
  const lobby = () => {
    setRoom(undefined);
    open("");
  };
  const hire = () => {
    setLook(people.length % 8);
    open("hire");
  };
  function inspect(person: Person) {
    open("employee", person);
    if (room) setPage(Math.floor(person.seat / 8));
  }
  const pageTitle = room ? room.name : l("Office lobby", "사무실 로비");
  const org = l("Organization", "조직도");
  const settings = l("Office settings", "사무실 설정");
  const add = l("New department", "부서 만들기");
  const employee = l("Add employee", "직원 추가");
  const titles: Record<string, string> = {
    roster: room?.name ?? "",
    employee: selected?.name ?? "",
    hire: employee,
    department: add,
    Administration: settings,
    "Executive office": l("Executive office", "대표실"),
    ceo: l("Owner desk", "대표 데스크"),
    assistant: l("Personal assistant", "개인 비서"),
    Operations: org,
  };
  const membersOf = (id: number) => people.filter((p) => p.team === id).length;
  const teamName = (id: number) => teams.find((d) => d.id === id)?.name;
  const caption = (p: Person) => l("Desk ", "좌석 ") + (p.seat + 1);
  const heading = titles[panel] ?? (ko ? unavailable[panel] : panel);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = f.get("name");
    if (panel === "department") {
      const next = await save({
        kind: "department",
        name,
        theme: Number(f.get("theme")),
        slot,
      });
      const added = next?.teams.find((d) => d.slot === slot);
      if (added) {
        enter(added);
        setFloor(Math.floor(added.slot / 5));
      }
    } else if (panel === "hire" && room) {
      const next = await save({
        kind: "employee",
        team: room.id,
        name,
        role: f.get("role"),
        look,
      });
      const added = next?.people.at(-1);
      if (added) inspect(added);
    } else if (
      await save({ kind: "settings", name, language: f.get("language") })
    )
      open("");
  };
  const field = (title: string, key: string, initial = "") => (
    <label>
      {title}
      <input
        name={key}
        required
        maxLength={36}
        defaultValue={initial}
        autoFocus={key === "name"}
      />
    </label>
  );
  const action = (label: string) => (
    <button type="submit" className="primary wide" disabled={busy}>
      {label}
    </button>
  );
  if (planning)
    return (
      <Planner
        office={data}
        start={floor}
        creating={planning === "new"}
        themes={themeNames}
        busy={busy}
        error={error}
        cancel={() => {
          plan(null);
          open("");
        }}
        apply={async (d) => {
          const result = await save({
            kind: "plan",
            floors: d.floors,
            revision: data.revision,
            additions: d.added,
          });
          if (result) {
            setFloor(d.page);
            plan(null);
            open("");
          }
        }}
      />
    );
  return (
    <>
      <header>
        <button className="brand" onClick={lobby}>
          <img
            src={new URL("../src-tauri/icon.svg", import.meta.url).href}
            width="24"
            height="24"
            alt=""
          />
          <strong>{name}</strong>
        </button>
        <button className="stats" onClick={() => open("Operations")}>
          <b>{teams.length}</b> {l("Departments", "부서")} <em />{" "}
          <b>{people.length}</b> {l("Employees", "직원")}
        </button>
        <span className="local">● {l("Local", "로컬")}</span>
        <button
          disabled={busy}
          onClick={() =>
            save({ kind: "settings", name, language: ko ? "en" : "ko" })
          }
        >
          {ko ? "English" : "한국어"}
        </button>
        <button onClick={() => open("Administration")} aria-label={settings}>
          ⚙
        </button>
      </header>
      <main>
        <section>
          <div className="toolbar">
            {room && <button onClick={lobby}>← {l("Lobby", "로비")}</button>}
            <strong>{pageTitle}</strong>
            {last > 0 && (
              <button
                disabled={!current}
                aria-label={l("Previous", "이전")}
                onClick={() => navigate(current - 1)}
              >
                ‹
              </button>
            )}
            <small>
              {room ? l("Room ", "방 ") + (current + 1) : floors[current]?.name}
            </small>
            {last > 0 && (
              <button
                disabled={current === last}
                aria-label={l("Next", "다음")}
                onClick={() => navigate(current + 1)}
              >
                ›
              </button>
            )}
            <button onClick={() => open(room ? "roster" : "Operations")}>
              {room ? l("Team", "직원 목록") : org}
            </button>
            {!room && (
              <button
                className="planLaunch"
                disabled={busy}
                onClick={() => {
                  open("");
                  plan("plan");
                }}
              >
                {l("Plan office", "사무실 설계")}
              </button>
            )}
          </div>
          <Board
            office={data}
            room={room}
            page={current}
            selected={selected?.id}
            away={away || hidden}
            {...{ enter, inspect, open }}
          />
        </section>
        {panel && (
          <aside key={panel + slot + selected?.id}>
            <div className="line">
              <span />
              <button aria-label={l("Close", "닫기")} onClick={() => open("")}>
                ×
              </button>
            </div>
            <h1>{heading}</h1>
            {panel === "Executive office" &&
              data.executives.map((e) => (
                <button
                  className="row"
                  key={e.role}
                  onClick={() => open(e.role)}
                >
                  <Portrait look={e.look} />
                  {titles[e.role]} ›
                </button>
              ))}
            {data.executives
              .filter((e) => e.role === panel)
              .map((e) => (
                <div key={e.role}>
                  {panel === "ceo" ? (
                    <button
                      className="row"
                      aria-pressed={away}
                      onClick={() => setAway(!away)}
                    >
                      {away
                        ? l("Away · Return to desk", "자리 비움 · 복귀")
                        : l("At desk · Set away", "근무 중 · 자리 비우기")}
                    </button>
                  ) : (
                    <article>
                      {l("No assistant connected.", "연결된 비서가 없습니다.")}
                    </article>
                  )}
                  <h3>{l("Appearance", "외모")}</h3>
                  <div className="looks">
                    {Array.from({ length: 8 }, (_, look) => (
                      <button
                        key={look}
                        aria-label={l("Style ", "스타일 ") + (look + 1)}
                        disabled={busy}
                        aria-pressed={e.look === look}
                        onClick={() =>
                          save({ kind: "appearance", role: panel, look })
                        }
                      >
                        <Portrait look={look} />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            {panel === "Administration" && (
              <form onSubmit={submit}>
                {field(l("Company name", "회사 이름"), "name", name)}
                <label>
                  {l("Language", "언어")}
                  <select name="language" defaultValue={language}>
                    <option value="en">English</option>
                    <option value="ko">한국어</option>
                  </select>
                </label>
                {action(l("Save settings", "설정 저장"))}
                <article>
                  {l(
                    "This computer stores your office in SQLite. AI and external connections are unavailable in this build.",
                    "이 컴퓨터의 SQLite에 사무실을 저장합니다. 현재 버전은 AI와 외부 연결을 지원하지 않습니다.",
                  )}
                </article>
              </form>
            )}
            {panel === "department" && (
              <form onSubmit={submit}>
                <small>
                  {l("Floor", "층")} {Math.floor(slot / 5) + 1} ·{" "}
                  {l("Suite", "사무실")} {(slot % 5) + 1}
                </small>
                {field(l("Department name", "부서 이름"), "name")}
                <label>
                  {l("Room style", "공간 스타일")}
                  <select defaultValue={[1, 3, 2, 4, 5][slot % 5]} name="theme">
                    {themeNames.map((s, i) => (
                      <option key={i} value={i}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                {action(l("Create department", "부서 생성"))}
              </form>
            )}
            {panel === "Operations" && (
              <>
                <button
                  className="primary wide"
                  onClick={() => {
                    if (data.floors) {
                      open("");
                      plan("new");
                    } else {
                      setSlot(firstFree());
                      open("department");
                    }
                  }}
                >
                  ＋ {add}
                </button>
                {teams.map((d) => (
                  <button className="row" key={d.id} onClick={() => enter(d)}>
                    <span>
                      {d.name}
                      <small>{themeNames[d.theme]}</small>
                    </span>
                    <b>{membersOf(d.id)} ›</b>
                  </button>
                ))}
                {!teams.length && (
                  <p>
                    {l(
                      "Create your first department above.",
                      "위에서 첫 부서를 만드세요.",
                    )}
                  </p>
                )}
              </>
            )}
            {panel === "roster" && room && (
              <>
                <small>
                  {themeNames[room.theme]} · {l("Employees", "직원")}{" "}
                  {members.length}
                </small>
                <button className="primary wide" onClick={hire}>
                  ＋ {employee}
                </button>
                {members.map((p) => (
                  <button key={p.id} className="row" onClick={() => inspect(p)}>
                    <Portrait look={p.look} slot={room.slot} />
                    <span>
                      {p.name}
                      <small>
                        {p.role} · {caption(p)}
                      </small>
                    </span>
                    ›
                  </button>
                ))}
                {!members.length && (
                  <p>
                    {l(
                      "This room is ready for its first employee.",
                      "첫 직원을 추가해 주세요.",
                    )}
                  </p>
                )}
              </>
            )}
            {panel === "hire" && (
              <form onSubmit={submit}>
                <small>{room?.name}</small>
                {field(l("Name", "이름"), "name")}
                {field(l("Role", "직무"), "role")}
                <fieldset>
                  <legend>{l("Appearance", "외모")}</legend>
                  {themes.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setLook(i)}
                      aria-label={l("Style ", "스타일 ") + (i + 1)}
                      aria-pressed={i === look}
                    >
                      <Portrait look={i} slot={room?.slot} />
                    </button>
                  ))}
                </fieldset>
                {action(l("Save employee", "직원 저장"))}
              </form>
            )}
            {panel === "employee" && selected && (
              <>
                <article className="row">
                  <Portrait
                    look={selected.look}
                    slot={teams.find((t) => t.id === selected.team)?.slot}
                  />
                  <span>
                    {selected.role}
                    <small>
                      {teamName(selected.team)} · {caption(selected)}
                    </small>
                  </span>
                </article>
                <article>
                  <b>{l("Idle", "대기 중")}</b>
                  <p>
                    {l(
                      "No assignment. This local profile has no AI provider connected.",
                      "배정된 업무가 없습니다. 이 로컬 프로필에 연결된 AI 제공자가 없습니다.",
                    )}
                  </p>
                </article>
                <button
                  className="wide"
                  onClick={() => {
                    const t = teams.find((d) => d.id === selected.team)!;
                    enter(t);
                    setPage(Math.floor(selected.seat / 8));
                  }}
                >
                  {l("Show department", "부서 보기")} →
                </button>
              </>
            )}
            {unavailable[panel] && (
              <article>
                {l(
                  "This feature is unavailable in the office preview.",
                  "사무실 미리보기에서는 아직 지원하지 않는 기능입니다.",
                )}
              </article>
            )}
          </aside>
        )}
      </main>
      {error && (
        <div role="alert">
          {message}{" "}
          <button onClick={() => location.reload()}>
            {l("Reload", "다시 불러오기")}
          </button>
        </div>
      )}
      <footer>
        <span>{room ? room.name : name}</span>
        <button
          className="primary"
          onClick={() => {
            if (room) hire();
            else {
              if (data.floors) {
                open("");
                plan("new");
              } else {
                setSlot(firstFree());
                open("department");
              }
            }
          }}
        >
          ＋ {room ? employee : add}
        </button>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
