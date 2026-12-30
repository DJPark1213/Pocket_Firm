import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";
import type { Office } from "./Board";
import "./assignments.css";

type Assignment = {
  id: number;
  name: string;
  retired: boolean;
  objective: string;
  status: string;
  events: { kind: string; created: number }[];
};
type Request =
  | { kind: "list" }
  | { kind: "draft"; employee: number; objective: string }
  | { kind: "archive"; id: number };
const request = (request: Request) =>
  invoke<Assignment[]>("runtime", { request });

export default function Assignments({ office }: { office: Office }) {
  const ko = office.language === "ko";
  const l = (en: string, kr: string) => (ko ? kr : en);
  const [items, setItems] = useState<Assignment[]>([]);
  const [employee, choose] = useState("");
  const blocked =
    !!employee &&
    !office.people.find((p) => p.id === Number(employee))?.assignment
      ?.connected;
  const [objective, write] = useState("");
  const [busy, setBusy] = useState(true);
  const [lost, setLost] = useState(false);
  const [error, fail] = useState(false);
  const [archive, showArchive] = useState(false);
  const states: Record<string, string> = {
    waiting: l("Waiting", "대기 중"),
    connection_lost: l(
      "AI disconnected · work paused",
      "AI 연결 끊김 · 작업 일시 중지",
    ),
    draft: l("Draft", "초안"),
    archived: l("Archived", "보관됨"),
    interrupted: l("Interrupted", "중단됨"),
  };
  useEffect(() => {
    let live = true;
    request({ kind: "list" })
      .then((rows) => {
        if (live) setItems(rows);
      })
      .catch(() => {
        if (live) fail(true);
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, []);
  async function update(action: Request) {
    if (busy) return;
    setBusy(true);
    fail(false);
    try {
      setItems(await request(action));
      if (action.kind === "draft") {
        write("");
        showArchive(false);
      }
    } catch (e) {
      if (e === "notConnected") setLost(true);
      else fail(true);
    } finally {
      setBusy(false);
    }
  }
  const visible = items.filter(
    (item) => (item.status === "archived") === archive,
  );
  return (
    <div className="assignments">
      <p className="notice">
        {l(
          "Drafts stay on this device. Saving a draft starts no work and uses no AI credits.",
          "초안은 이 기기에만 저장됩니다. 저장해도 작업이 시작되거나 AI 비용이 발생하지 않습니다.",
        )}
      </p>
      {office.people.length ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (blocked) return;
            void update({
              kind: "draft",
              employee: Number(employee),
              objective,
            });
          }}
        >
          <label>
            {l("Employee", "직원")}
            <select
              required
              disabled={busy}
              value={employee}
              onChange={(e) => {
                setLost(false);
                choose(e.target.value);
              }}
            >
              <option value="">{l("Choose an employee", "직원 선택")}</option>
              {office.people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {office.teams.find((t) => t.id === p.team)?.name} ·{" "}
                  {l("Desk", "좌석")} {p.seat + 1}
                  {!p.assignment?.connected &&
                    l(" · AI not connected", " · AI 미연결")}
                </option>
              ))}
            </select>
          </label>
          {(blocked || lost) && (
            <p role="alert">
              <i className="aiOffline" />
              {l(
                "AI not connected. Connect a model in Edit employee or choose another employee.",
                "AI 미연결. 직원 수정에서 모델을 연결하거나 다른 직원을 선택하세요.",
              )}
            </p>
          )}
          <label>
            {l("Objective", "목표")}
            <textarea
              rows={3}
              maxLength={2000}
              required
              disabled={busy}
              value={objective}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button
            className="wide primary"
            disabled={blocked || lost || busy || !employee || !objective.trim()}
          >
            {l("Save draft", "초안 저장")}
          </button>
        </form>
      ) : (
        <p>
          {l(
            "Add an employee in a department to start a draft.",
            "초안을 작성하려면 부서에 직원을 추가하세요.",
          )}
        </p>
      )}
      {error && (
        <p role="alert">
          {l(
            "Could not update assignments. Reopen this tab and check the employee.",
            "배정 정보를 갱신하지 못했습니다. 탭을 다시 열고 직원을 확인하세요.",
          )}
        </p>
      )}
      <div className="line">
        <b>
          {archive ? states.archived : l("Assignments", "배정")} ·{" "}
          {visible.length}
        </b>
        <button onClick={() => showArchive(!archive)}>
          {archive ? l("Back", "뒤로") : l("View archive", "보관함")}
        </button>
      </div>
      {visible.map((item) => (
        <article key={item.id}>
          <strong>{item.name}</strong>
          {item.retired && l(" · Former employee", " · 퇴사자")}
          <small>{states[item.status] ?? item.status}</small>
          <p>{item.objective}</p>
          <details>
            <summary>{l("History", "기록")}</summary>
            {item.events.map((ev, i) => (
              <small key={i}>
                {states[ev.kind] ?? ev.kind} ·{" "}
                {new Date(ev.created * 1000).toLocaleString(
                  ko ? "ko-KR" : "en-US",
                )}
              </small>
            ))}
          </details>
          {item.status === "draft" && (
            <button
              disabled={busy}
              onClick={() => update({ kind: "archive", id: item.id })}
            >
              {l("Archive draft", "초안 보관")}
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
