import Assignments from "./Assignments";
import { roleLabel } from "./Roles";
import { useState, type ReactNode } from "react";
import { Portrait, type Person, type Office, type Team } from "./Board";
import type { Chat } from "./Chat";
export function Tabs({
  labels,
  active,
  change,
}: {
  labels: string[];
  active: number;
  change: (i: number) => void;
}) {
  return (
    <nav className="teamNav">
      {labels.map((v, i) => (
        <button
          key={i}
          aria-current={i === active ? "page" : undefined}
          onClick={() => change(i)}
        >
          {v}
        </button>
      ))}
    </nav>
  );
}
type Props = {
  data: Office;
  chat: Chat;
  open: (key: string) => void;
  inspect: (p: Person) => void;
  thread: (key: string) => void;
  enter: (team: Team) => void;
};
export function History({
  chat,
  thread,
  limit,
}: {
  chat: Chat;
  thread: (key: string) => void;
  limit?: number;
}) {
  return (
    <>
      {!chat.recent.length && (
        <p>{chat.l("No saved conversations.", "저장된 대화가 없습니다.")}</p>
      )}
      {chat.recent.slice(0, limit).map((m) => (
        <button
          key={m.recipient}
          className="row"
          onClick={() => thread(m.recipient)}
        >
          <span>
            {chat.names[m.recipient]}
            <small>{m.body || chat.l("Attachment", "첨부 자료")}</small>
          </span>
          ›
        </button>
      ))}
    </>
  );
}
export function Owner({
  data,
  chat,
  open,
  inspect,
  thread,
  enter,
  tab,
  change,
  children,
}: Props & { tab: number; change: (i: number) => void; children: ReactNode }) {
  const { l, ko } = chat;
  const attending = new Set(data.meetings.flatMap((m) => m.attendees));
  const items =
    tab === 2
      ? ko
        ? ["규칙", "예외", "시뮬레이션"]
        : ["Rules", "Exceptions", "Simulation"]
      : ko
        ? ["접근 권한", "제한", "자격 증명", "사고", "복구"]
        : ["Access", "Restrictions", "Credentials", "Incidents", "Recovery"];
  return (
    <>
      <Tabs
        labels={
          ko
            ? ["현재", "직원", "규정집", "보안"]
            : ["Now", "People", "Rulebook", "Security"]
        }
        active={tab}
        change={change}
      />
      {tab === 0 && (
        <>
          <div className="counts">
            {[
              data.teams.length,
              data.people.length - attending.size,
              attending.size,
            ].map((n, i) => (
              <div key={i}>
                <b>{n}</b>
                {
                  (ko
                    ? ["부서", "대기", "회의 중"]
                    : ["Departments", "Idle", "In meetings"])[i]
                }
              </div>
            ))}
          </div>
          {!data.teams.length ? (
            <button
              className="primary wide"
              onClick={() => open("Organization")}
            >
              {l("Create your first department", "첫 부서 만들기")} →
            </button>
          ) : (
            <>
              <div className="subhead">
                {l("Departments", "부서")}
                <button onClick={() => open("Organization")}>
                  {l("Manage", "관리")}
                </button>
              </div>
              {data.teams.map((t) => (
                <button key={t.id} className="deskRow" onClick={() => enter(t)}>
                  {t.name}
                  <small>
                    {data.people.filter((p) => p.team === t.id).length} ›
                  </small>
                </button>
              ))}
            </>
          )}
          <div className="subhead">
            {l("Conversations", "대화")}
            <button onClick={() => open("history")}>
              {l("View all", "전체 보기")}
            </button>
          </div>
          <History chat={chat} thread={thread} limit={3} />
          <details>
            <summary>
              {l("CEO appearance and availability", "대표 외모 및 상태")}
            </summary>
            {children}
          </details>
        </>
      )}
      {tab === 1 && (
        <>
          <button className="wide" onClick={() => open("Organization")}>
            {l("Manage departments", "부서 관리")} →
          </button>
          {data.teams.map((t) => (
            <details open key={t.id}>
              <summary>{t.name}</summary>
              {data.people
                .filter((p) => p.team === t.id)
                .map((p) => (
                  <button key={p.id} className="row" onClick={() => inspect(p)}>
                    <Portrait look={p.look} theme={t.theme} />
                    <span>
                      {p.name}
                      <small>
                        {roleLabel(p.role, data.language === "ko")} ·{" "}
                        {attending.has(p.id)
                          ? l("In meeting", "회의 중")
                          : l("Idle", "대기")}
                      </small>
                    </span>
                    ›
                  </button>
                ))}
              <button className="wide" onClick={() => thread("team:" + t.id)}>
                {l("Team chat", "팀 대화")}
              </button>
            </details>
          ))}
        </>
      )}
      {tab >= 2 && (
        <>
          <p className="notice">
            {l(
              "Policy controls are unavailable in this build.",
              "이 버전에서는 정책 제어를 사용할 수 없습니다.",
            )}
          </p>
          {items.map((item, i) => (
            <details key={item} open={i === 0}>
              <summary>{item}</summary>
              <p>
                {tab === 3 && i === 0
                  ? l(
                      "This build stores messages locally. No external assistant or AI provider is connected.",
                      "메시지는 이 기기에 저장됩니다. 외부 비서 또는 AI 제공자가 연결되지 않았습니다.",
                    )
                  : l("Not connected.", "연결되지 않았습니다.")}
              </p>
            </details>
          ))}
        </>
      )}
    </>
  );
}
export function Workspace({
  panel,
  chat,
  data,
  thread,
  enter,
}: Props & { panel: string }) {
  const { ko, l } = chat;
  const [tab, select] = useState(0);
  const labels: Record<string, string[]> = {
    Operations: ko
      ? ["프로젝트", "배정", "작업 공간"]
      : ["Projects", "Assignments", "Workspaces"],
    Review: ko
      ? ["검토", "승인", "기록"]
      : ["Attention", "Approvals", "History"],
    Database: ko
      ? ["개요", "메모", "대화"]
      : ["Overview", "Notes", "Conversations"],
    Resources: ko ? ["자산", "앱", "컴퓨팅"] : ["Assets", "Apps", "Computing"],
  };
  return (
    <>
      <Tabs labels={labels[panel]} active={tab} change={select} />
      {panel === "Operations" && tab === 1 ? (
        <Assignments office={data} />
      ) : panel === "Database" ? (
        tab === 2 ? (
          <History chat={chat} thread={thread} />
        ) : tab === 1 ? (
          <>
            {!data.notes.length && (
              <p>{l("No team notes.", "메모가 없습니다.")}</p>
            )}
            {data.notes.map((n) => {
              const t = data.teams.find((t) => t.id === n.team)!;
              return (
                <button className="row" key={n.id} onClick={() => enter(t)}>
                  <span>
                    {t.name}
                    <small>{n.body}</small>
                  </span>
                  ›
                </button>
              );
            })}
          </>
        ) : (
          <article>
            SQLite · {l("This device", "이 기기")}
            <p>
              {data.notes.length} {l("notes", "메모")} · {chat.recent.length}{" "}
              {l("conversations", "대화")}
            </p>
          </article>
        )
      ) : panel === "Resources" && tab === 0 ? (
        <article>
          {l("16 furnishings in Plan office", "사무실 설계에 가구 16종")}
        </article>
      ) : panel === "Review" && tab === 2 ? (
        <History chat={chat} thread={thread} />
      ) : (
        <article>
          {l(
            "Unavailable in this build.",
            "현재 버전에서는 사용할 수 없습니다.",
          )}
        </article>
      )}
    </>
  );
}
