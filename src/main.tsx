import { Finance } from "./LiveChat";
import { Tooltip } from "./Tooltip";
import Providers, { ConnectionAlert, EmployeeModel } from "./Providers";
import { useViewport } from "./Viewport";
import { Roles, roleLabel } from "./Roles";
import { Tabs, Owner, Workspace, History } from "./Workspace";
import { useChat, Composer, Thread, ScenarioSelector } from "./Chat";

import { DepartmentPanel } from "./DepartmentPanel";
import { Planner, floorsOf } from "./Planner";
import { useState, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import Board, { Portrait, type Office, type Person, type Team } from "./Board";
import "./office.css";
import "./shell.css";

const themes = [
  "Product",
  "Engineering",
  "Research",
  "Marketing & Growth",
  "Design",
  "Finance",
  "Legal & Ethics",
  "Strategy & Planning",
  "Human Resources",
  "Customer Support",
  "Data Analytics",
  "Information Security",
  "Quality Assurance",
  "Health, Safety & Environment",
  "Sales",
  "Procurement",
  "Logistics",
  "Manufacturing",
  "IT Services",
  "Communications",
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
  "인사",
  "고객 지원",
  "데이터 분석",
  "정보 보안",
  "품질 보증",
  "보건·안전·환경",
  "영업",
  "구매",
  "물류",
  "생산",
  "IT 서비스",
  "홍보",
];
const unavailable: Record<string, string> = {
  Boardroom: "회의실",
  "Creative Room": "아이디어룸",
};
function Styles({
  look,
  theme,
  ko,
  choose,
  busy = false,
}: {
  look: number;
  theme?: number;
  ko: boolean;
  choose: (i: number) => void;
  busy?: boolean;
}) {
  const [page, show] = useState(() => Math.floor(look / 20));
  return (
    <>
      <div className="looks">
        {Array.from({ length: 20 }, (_, offset) => {
          const i = page * 20 + offset;
          return (
            <button
              key={i}
              type="button"
              aria-label={(ko ? "스타일 " : "Style ") + (i + 1)}
              disabled={busy}
              aria-pressed={look === i}
              onClick={() => choose(i)}
            >
              <Portrait look={i} theme={theme} />
            </button>
          );
        })}
      </div>
      <div className="stylePages">
        <button
          type="button"
          aria-label={ko ? "이전 스타일" : "Previous styles"}
          disabled={!page}
          onClick={() => show(page - 1)}
        >
          ‹
        </button>
        <span>{page + 1} / 3</span>
        <button
          type="button"
          aria-label={ko ? "다음 스타일" : "Next styles"}
          disabled={page === 2}
          onClick={() => show(page + 1)}
        >
          ›
        </button>
      </div>
    </>
  );
}
import { Login, languages } from "./Login";
function App({
  lock,
  providers,
  review = false,
}: {
  lock: () => void;
  providers: boolean;
  review?: boolean;
}) {
  const [data, setData] = useState<Office>();
  const [panel, setPanel] = useState(providers ? "Administration" : "owner");
  const chat = useChat(data, review);
  const [tab, setTab] = useState(providers ? 1 : 0);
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
  const [slot, setSlot] = useState(0);
  const [look, setLook] = useState(0);
  const [selected, select] = useState<Person>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ko = data?.language === "ko";
  const camera = useViewport(ko);
  const l = (en: string, kr: string) => (ko ? kr : en);
  const themeNames = ko ? themesKo : themes;
  async function save(action: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const next = await invoke<Office>(review ? "review_office" : "office", {
        action,
      });
      next.teams = next.teams.map((team) => {
        const match = themesKo.indexOf(team.name);
        const original = match >= 0 ? themes[match] : team.name;
        const korean = team.korean || themesKo[themes.indexOf(original)];
        return {
          ...team,
          original,
          name: next.language === "ko" && korean ? korean : original,
        };
      });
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
    setTab(name === "profile" ? 1 : 0);
    setPanel(name === "profile" ? "employee" : name);
    if (name === "assistant") chat.choose("assistant");
    else if (name === "Boardroom") chat.choose("meeting");
    else if (name === "Creative Room") chat.choose("creative");
    select(p);
    setError("");
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !busy &&
        !planning &&
        !document.querySelector(":popover-open")
      )
        open("");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, planning]);
  const message =
    error === "model"
      ? l(
          "Check the model connection or choose None.",
          "모델 연결을 확인하거나 없음을 선택하세요.",
        )
      : error === "full"
        ? l("Department full · 32 seats", "정원 마감 · 32석")
        : error === "stale"
          ? l(
              "This record changed. Reload the office.",
              "정보가 변경되었습니다. 다시 불러오세요.",
            )
          : error === "duplicate"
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
  const disconnected = people.filter((p) => !p.assignment?.connected);
  const room = teams.find((d) => d.id === roomId);
  const editing = panel === "edit";
  const targetTeam = editing
    ? teams.find((t) => t.id === selected?.team)
    : room;
  const session =
    selected && data.meetings.find((m) => m.attendees.includes(selected.id));
  const members = people.filter((p) => p.team === roomId);
  const floors = floorsOf(data);
  const maxFloor = floors.length - 1;
  const last = room ? 0 : maxFloor;
  const current = floor;
  const navigate = setFloor;
  const firstFree = () => {
    let i = 0;
    while (teams.some((d) => d.slot === i)) i++;
    return i;
  };
  const enter = (d: Team) => {
    chat.choose("team:" + d.id);
    setRoom(d.id);
    const location = floors.findIndex((f) => f.tiles.includes(d.slot + 20));
    if (location >= 0) setFloor(location);
    open("roster");
  };
  const lobby = () => {
    chat.choose("company");
    setRoom(undefined);
    open("");
  };
  const hire = () => {
    if (members.length >= 32) return;
    setLook(people.length % 60);
    open("hire");
  };
  function inspect(person: Person) {
    open("employee", person);
  }
  const pageTitle = room ? room.name : l("Company overview", "회사 전경");
  const org = l("Organization", "조직도");
  const settings = l("Office settings", "사무실 설정");
  const add = l("New department", "부서 만들기");
  const employee = l("Add employee", "직원 추가");
  const titles: Record<string, string> = {
    roster: room?.name ?? "",
    meetings: room?.name ?? "",
    board: room?.name ?? "",
    employee: selected?.name ?? "",
    hire: employee,
    edit: l("Edit employee", "직원 수정"),
    fire: l("Fire employee", "직원 해고"),
    department: add,
    Administration: settings,
    "Executive office": l("Executive office", "대표실"),
    ceo: l("Owner desk", "대표 데스크"),
    assistant: l("Personal assistant", "개인 비서"),
    Organization: org,
    Operations: l("Operations", "운영"),
    Database: l("Database", "데이터베이스"),
    Review: l("Review", "검토"),
    Resources: l("Resources", "리소스"),
    owner: l("Owner desk", "대표 데스크"),
    history: l("Conversations", "대화"),
    chat: chat.names[chat.to],
    alerts: l("Alerts", "알림"),
  };
  const thread = (key: string) => {
    const person = people.find((p) => "person:" + p.id === key);
    if (person) {
      open("employee", person);
      setTab(2);
    } else open("chat");
    chat.choose(key);
  };
  const props = { chat, data, open, inspect, thread, enter };
  const newTeam = () => {
    if (data.floors) {
      setRoom(undefined);
      open("");
      plan("new");
    } else {
      setSlot(firstFree());
      open("department");
    }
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
    } else if ((panel === "hire" || editing) && targetTeam) {
      if (f.has("loadingModels")) return;
      const assignment = f.get("assignment");
      const next = await save({
        assignment: assignment ? JSON.parse(String(assignment)) : undefined,
        kind: editing ? "edit" : "employee",
        id: editing ? selected?.id : undefined,
        team: targetTeam.id,
        name,
        role: f.get("customRole") ?? f.get("role"),
        look,
      });
      const added = editing
        ? next?.people.find((p) => p.id === selected?.id)
        : next?.people.at(-1);
      if (added) open(editing ? "profile" : "employee", added);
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
  const action = (label: string, cancel: () => void) => (
    <div className="formActions">
      <button type="button" disabled={busy} onClick={cancel}>
        {l("Cancel", "취소")}
      </button>
      <button type="submit" className="primary" disabled={busy}>
        {label}
      </button>
    </div>
  );
  if (planning)
    return (
      <Planner
        office={data}
        start={floor}
        creating={planning === "new"}
        themes={themes}
        themesKo={themesKo}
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
            edits: Object.values(d.edits),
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
        <button
          className="plain"
          aria-label={l("Menu", "메뉴")}
          popoverTarget="drawer"
        >
          ☰
        </button>
        <nav popover="auto" id="drawer">
          {[
            "Office",
            "Organization",
            "Operations",
            "Database",
            "Resources",
            "history",
            "Review",
            "Rulebook",
            "Security",
          ].map((k, i) => (
            <button
              key={k}
              onClick={() => {
                document.getElementById("drawer")?.hidePopover();
                if (i === 0) lobby();
                else if (i > 6) {
                  open("owner");
                  setTab(i - 5);
                } else open(k);
              }}
            >
              {titles[k] ??
                (ko
                  ? (
                      {
                        Office: "사무실",
                        Rulebook: "규정집",
                        Security: "보안",
                      } as Record<string, string>
                    )[k]
                  : k)}
            </button>
          ))}
        </nav>
        <button className="brand" onClick={lobby}>
          <img
            src={new URL("../src-tauri/icon.svg", import.meta.url).href}
            width="24"
            height="24"
            alt=""
          />
          <strong>{name}</strong>
        </button>
        {review ? (
          <ScenarioSelector chat={chat} />
        ) : (
          <button className="stats" onClick={() => open("Organization")}>
            <b>{teams.length}</b>{" "}
            {l(teams.length === 1 ? "Department" : "Departments", "부서")}{" "}
            <em /> <b>{people.length}</b>{" "}
            {l(people.length === 1 ? "Employee" : "Employees", "직원")}
          </button>
        )}
        <span className="local">
          ● {review ? l("Offline", "오프라인") : l("Local", "로컬")}
        </span>
        <select
          aria-label={l("Interface language", "화면 언어")}
          value={language}
          disabled={busy}
          onChange={(e) =>
            save({ kind: "settings", name, language: e.target.value })
          }
        >
          {Object.entries(languages).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        {!review && (
          <small className="usage">
            {l("Tokens —　 Spent — · Earned —", "토큰 —　지출 — · 수익 —")}
          </small>
        )}
        <button
          className="ownerButton"
          aria-expanded={panel === "owner"}
          onClick={() => open(panel === "owner" ? "" : "owner")}
        >
          {titles.owner}
        </button>
        <button
          className="plain"
          aria-label={titles.alerts}
          data-tip={titles.alerts}
          onClick={() => open("alerts")}
        >
          {disconnected.length > 0 && (
            <i
              className="aiOffline"
              data-tip={l("AI not connected", "AI 미연결")}
            />
          )}
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M5 10a7 7 0 1 1 14 0v4l2 4H3l2-4zM10 21h4" />
          </svg>
        </button>
        {!review && (
          <button
            className="plain"
            onClick={() => open("Administration")}
            aria-label={settings}
            data-tip={settings}
          >
            ⚙
          </button>
        )}
        <button
          type="button"
          className="plain"
          disabled={busy}
          onClick={lock}
          aria-label={
            review ? l("Close review", "검토 종료") : l("Log out", "로그아웃")
          }
          data-tip={
            review
              ? l("Close review", "검토 종료")
              : l(
                  "Log out and turn off automatic sign-in",
                  "로그아웃 및 자동 로그인 해제",
                )
          }
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 7V3H4v18h10v-4M10 12h12m-4-4 4 4-4 4" />
          </svg>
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
              {room
                ? members.length + " / 32"
                : (ko && floors[current]?.korean) || floors[current]?.name}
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
            {camera.controls}
            {room && (
              <button
                className="teamToggle"
                data-tip={l("Department sidebar", "부서 사이드바")}
                aria-label={l("Team", "직원 목록")}
                aria-expanded={["roster", "meetings", "board"].includes(panel)}
                onClick={() =>
                  open(
                    ["roster", "meetings", "board"].includes(panel)
                      ? ""
                      : "roster",
                  )
                }
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  fill="none"
                >
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="M15 4v16" />
                  <path d="M17 7h2v10h-2z" fill="currentColor" stroke="none" />
                </svg>
              </button>
            )}
            {!room && !review && (
              <button
                className="planLaunch"
                disabled={busy || chat.saving || chat.capturing}
                onClick={() => {
                  open("");
                  plan("plan");
                }}
              >
                {l("Plan office", "사무실 설계")}
              </button>
            )}
          </div>
          <div className="stage" {...camera.viewport}>
            <Board
              style={camera.style}
              quiet={camera.hidden}
              office={data}
              room={room}
              page={current}
              selected={selected?.id}
              away={away || hidden}
              {...{ enter, inspect, open }}
            />
          </div>
          <Composer chat={chat} thread={thread} />
        </section>
        {panel && (
          <aside
            key={
              panel + slot + selected?.id + (panel === "chat" ? chat.to : "")
            }
            className={
              panel === "chat" || (panel === "employee" && tab === 2)
                ? "thread"
                : ""
            }
          >
            <div className="line">
              {panel === "chat" ? (
                <>
                  <div className="threadTitle">
                    <small>{l("Conversation", "대화")}</small>
                    <h1>{heading}</h1>
                  </div>
                  {selected && (
                    <Portrait
                      look={selected.look}
                      theme={teams.find((t) => t.id === selected.team)?.theme}
                    />
                  )}
                </>
              ) : (
                <h1>{heading}</h1>
              )}
              <button aria-label={l("Close", "닫기")} onClick={() => open("")}>
                ×
              </button>
            </div>
            {panel === "owner" && (
              <Owner {...props} tab={tab} change={setTab}>
                <button className="row" onClick={() => open("ceo")}>
                  {l("CEO settings", "대표 설정")} ›
                </button>
              </Owner>
            )}
            {panel === "history" && <History chat={chat} thread={thread} />}
            {panel === "alerts" && (
              <>
                {!disconnected.length ? (
                  <p>{l("No local alerts.", "알림이 없습니다.")}</p>
                ) : (
                  <ConnectionAlert
                    ko={ko}
                    people={disconnected}
                    teamName={teamName}
                    edit={(p) => {
                      setLook(p.look);
                      open("edit", p);
                    }}
                  />
                )}
                <button onClick={() => open("Review")}>{titles.Review}</button>
              </>
            )}
            {["Database", "Resources", "Operations", "Review"].includes(
              panel,
            ) && <Workspace {...props} panel={panel} />}
            {panel === "chat" && (
              <>
                <div className="teamNav">
                  <button onClick={() => open("history")}>
                    {titles.history}
                  </button>
                  {selected && (
                    <button onClick={() => open("profile", selected)}>
                      {l("Employee profile", "직원 프로필")}
                    </button>
                  )}
                </div>
                <Thread chat={chat} />
              </>
            )}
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
                  <Styles
                    key={e.role}
                    look={e.look}
                    ko={ko}
                    busy={busy}
                    choose={(look) =>
                      save({ kind: "appearance", role: panel, look })
                    }
                  />
                </div>
              ))}
            {panel === "Administration" && (
              <Tabs
                labels={
                  ko
                    ? ["일반", "시스템", "데이터"]
                    : ["General", "Systems", "Data"]
                }
                active={tab}
                change={setTab}
              />
            )}
            {panel === "Administration" && tab > 0 && (
              <>
                {(tab === 1
                  ? ko
                    ? ["AI 제공자", "재무", "리소스", "연동"]
                    : ["AI providers", "Finance", "Resources", "Integrations"]
                  : ko
                    ? ["저장소", "데이터베이스", "보안"]
                    : ["Storage", "Database", "Security"]
                ).map((text, i) => (
                  <details key={text} open={!i}>
                    <summary>{text}</summary>
                    {tab === 1 && i === 1 && !review ? (
                      <Finance office={data} />
                    ) : tab === 1 && i === 0 ? (
                      <Providers
                        ko={ko}
                        onChange={() => void save({ kind: "load" })}
                      />
                    ) : (
                      <p>
                        {tab === 2 && i === 0
                          ? l("SQLite on this device", "이 기기의 SQLite")
                          : l(
                              "Configuration unavailable in this build.",
                              "현재 버전에서 설정할 수 없습니다.",
                            )}
                      </p>
                    )}
                  </details>
                ))}
              </>
            )}
            {panel === "Administration" && tab === 0 && (
              <form onSubmit={submit}>
                {field(l("Company name", "회사 이름"), "name", name)}
                <label>
                  {l("Language", "언어")}
                  <select name="language" defaultValue={language}>
                    {Object.entries(languages).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <article>
                  {l(
                    "This computer stores your office in SQLite. Manage API keys under Systems. Manage live chat in Finance.",
                    "이 컴퓨터의 SQLite에 사무실을 저장합니다. 시스템에서 API 키를 관리하세요. 재무에서 실시간 대화를 관리하세요.",
                  )}
                </article>
                {action(l("Save settings", "설정 저장"), () => open(""))}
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
                {action(l("Create department", "부서 생성"), () =>
                  open("Organization"),
                )}
              </form>
            )}
            {panel === "Organization" && (
              <>
                <button
                  className="primary wide"
                  disabled={busy || chat.capturing || chat.saving}
                  onClick={newTeam}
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
            {room && ["roster", "meetings", "board"].includes(panel) && (
              <DepartmentPanel
                office={data}
                {...{ room, members, panel, busy, open, inspect, hire, save }}
              />
            )}
            {(panel === "hire" || editing) && targetTeam && (
              <form className="personForm" onSubmit={submit}>
                {field(
                  l("Name", "이름"),
                  "name",
                  editing ? selected?.name : "",
                )}
                <Roles
                  office={data}
                  team={targetTeam}
                  initial={editing ? selected?.role : ""}
                />
                <EmployeeModel
                  ko={ko}
                  editing={editing}
                  saved={editing ? selected?.assignment : undefined}
                />
                <fieldset>
                  <legend>{l("Appearance", "외모")}</legend>
                  <Styles
                    look={look}
                    theme={targetTeam.theme}
                    ko={ko}
                    choose={setLook}
                  />
                </fieldset>
                {action(
                  editing
                    ? l("Save changes", "변경 사항 저장")
                    : l("Save employee", "직원 저장"),
                  () => (editing ? open("profile", selected) : open("roster")),
                )}
              </form>
            )}
            {panel === "fire" && selected && (
              <article>
                <h3>
                  {selected.name} · {teamName(selected.team)} ·{" "}
                  {caption(selected)}
                </h3>
                <p>
                  {l(
                    "This will free the desk and remove this employee from the roster. Notes and read-only conversations will remain. This cannot be undone.",
                    "직원을 명단에서 제외하고 좌석을 비웁니다. 메모와 읽기 전용 대화 기록은 유지됩니다. 되돌릴 수 없습니다.",
                  )}
                </p>
                {session && (
                  <p>
                    {session.attendees.length === 1
                      ? l("This ends the meeting", "다음 회의가 종료됩니다")
                      : l(
                          "This employee will leave the meeting",
                          "다음 회의에서 나갑니다",
                        )}{" "}
                    · {session.topic}
                  </p>
                )}
                <div className="formActions">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => open("profile", selected)}
                  >
                    {l("Cancel", "취소")}
                  </button>
                  <button
                    className="fire"
                    disabled={busy || chat.capturing || chat.saving}
                    onClick={async () => {
                      if (
                        await save({
                          kind: "fire",
                          id: selected.id,
                          team: selected.team,
                        })
                      ) {
                        chat.choose(room ? "team:" + room.id : "company");
                        open(room ? "roster" : "owner");
                      }
                    }}
                  >
                    {l("Confirm firing", "해고 확정")}
                  </button>
                </div>
              </article>
            )}
            {panel === "employee" && selected && (
              <>
                <Tabs
                  labels={
                    ko
                      ? ["업무", "프로필", "대화"]
                      : ["Work", "Profile", "Chat"]
                  }
                  active={tab}
                  change={(i) => {
                    setTab(i);
                    if (i === 2) {
                      requestAnimationFrame(() =>
                        document
                          .querySelector<HTMLTextAreaElement>(
                            ".employeeComposer textarea",
                          )
                          ?.focus(),
                      );
                    }
                  }}
                />
                <article className="row">
                  <Portrait
                    look={selected.look}
                    theme={teams.find((t) => t.id === selected.team)?.theme}
                  />
                  <span>
                    {!selected.assignment?.connected && (
                      <small role="status">
                        <i className="aiOffline" />
                        {l("AI not connected", "AI 미연결")}
                      </small>
                    )}
                    {roleLabel(selected.role, ko)}
                    <small>
                      {teamName(selected.team)} · {caption(selected)}
                    </small>
                  </span>
                  <div className="employeeActions">
                    <button
                      aria-label={titles.edit}
                      data-tip={titles.edit}
                      onClick={() => {
                        setLook(selected.look);
                        open("edit", selected);
                      }}
                    >
                      <svg viewBox="0 0 24 24">
                        <path d="m4 16 12-12q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4" />
                      </svg>
                    </button>
                    <button
                      className="fire"
                      aria-label={titles.fire}
                      data-tip={titles.fire}
                      onClick={() => open("fire", selected)}
                    >
                      <svg viewBox="0 0 24 24">
                        <circle cx="9" cy="7" r="4" />
                        <path d="M2 20v-2a7 5 0 0 1 13-2m0-5h7" />
                      </svg>
                    </button>
                  </div>
                </article>
                {tab === 2 ? (
                  <>
                    <Thread
                      key={selected.id}
                      chat={chat.employee(selected.id)}
                    />
                    <Composer chat={chat.employee(selected.id)} />
                  </>
                ) : tab === 0 ? (
                  <article>
                    <b>
                      {session
                        ? l("In meeting", "회의 중")
                        : l("Idle", "대기 중")}
                    </b>
                    <p>
                      {session
                        ? session.topic
                        : l("No assignment.", "배정된 업무가 없습니다.")}
                    </p>
                  </article>
                ) : (
                  <>
                    <EmployeeModel
                      ko={ko}
                      editing
                      saved={selected.assignment}
                      readOnly
                    />
                    {(ko
                      ? ["기술", "접근 권한", "경험"]
                      : ["Skills", "Access", "Experience"]
                    ).map((text) => (
                      <details key={text}>
                        <summary>{text}</summary>
                        <p>
                          {l(
                            "No connected records.",
                            "연결된 기록이 없습니다.",
                          )}
                        </p>
                      </details>
                    ))}
                  </>
                )}
                {tab === 0 &&
                  (ko
                    ? ["업무 대기열", "마일스톤"]
                    : ["Queue", "Milestones"]
                  ).map((text) => (
                    <details key={text}>
                      <summary>{text}</summary>
                      <p>{l("No linked work.", "연결된 업무가 없습니다.")}</p>
                    </details>
                  ))}
                {tab !== 2 && (
                  <button
                    className="wide"
                    onClick={() => {
                      const t = teams.find((d) => d.id === selected.team)!;
                      enter(t);
                    }}
                  >
                    {l("Show department", "부서 보기")} →
                  </button>
                )}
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
        <div className="officeError" role="alert">
          {message}{" "}
          <button onClick={() => location.reload()}>
            {l("Reload", "다시 불러오기")}
          </button>
        </div>
      )}
    </>
  );
}
async function startDesktop() {
  const review = await invoke<boolean>("chat_review_mode").catch(() => false);
  createRoot(document.getElementById("root")!).render(
    <>
      <Tooltip />
      {review ? (
        <App review lock={() => window.close()} providers={false} />
      ) : (
        <Login>
          {(lock, providers) => <App lock={lock} providers={providers} />}
        </Login>
      )}
    </>,
  );
}
void startDesktop();
