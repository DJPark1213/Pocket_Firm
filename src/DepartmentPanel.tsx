import { roleLabel } from "./Roles";
import { useState } from "react";
import { Portrait, type Office, type Person, type Team } from "./Board";
type Props = {
  office: Office;
  room: Team;
  members: Person[];
  panel: string;
  busy: boolean;
  open: (panel: string) => void;
  inspect: (p: Person) => void;
  hire: () => void;
  save: (action: Record<string, unknown>) => Promise<Office | undefined>;
};
export function DepartmentPanel({
  office,
  room,
  members,
  panel,
  busy,
  open,
  inspect,
  hire,
  save,
}: Props) {
  const ko = office.language === "ko",
    l = (a: string, b: string) => (ko ? b : a);
  const [guests, setGuests] = useState<number[]>([]);
  const [body, setBody] = useState("");
  const team = room.id;
  const notes = office.notes.filter((n) => n.team === team);
  const meeting = office.meetings.find((m) => m.team === team);
  const person = (id: number) =>
    members.find((p) => p.id === id)?.name ??
    office.former.find((p) => p.id === id)?.name ??
    "—";
  return (
    <>
      <nav className="teamNav">
        {[
          ["roster", l("Team", "팀")],
          ["meetings", l("Meetings", "회의")],
          ["board", l("Board", "게시판")],
        ].map(([id, text]) => (
          <button
            key={id}
            aria-current={panel === id ? "page" : undefined}
            onClick={() => open(id)}
          >
            {text}
          </button>
        ))}
      </nav>
      {panel === "roster" && (
        <>
          <div className="line">
            <small>{l("Employees", "직원")}</small>
            <strong>{members.length} / 32</strong>
          </div>
          <meter min={0} max={32} value={Math.min(32, members.length)} />
          <button
            className="primary wide"
            disabled={busy || members.length >= 32}
            onClick={hire}
          >
            {members.length >= 32
              ? l("Department full", "정원 마감")
              : "＋ " + l("Add employee", "직원 추가")}
          </button>
          {members.length > 32 && (
            <p>
              {l(
                "The first 32 desks are shown. All profiles remain available here.",
                "32개 좌석만 표시됩니다. 전체 직원은 아래에서 확인하세요.",
              )}
            </p>
          )}
          {members.map((p) => (
            <button key={p.id} className="row" onClick={() => inspect(p)}>
              <Portrait look={p.look} theme={room.theme} />
              <span>
                {!p.assignment?.connected && (
                  <i
                    className="aiOffline"
                    data-tip={l("AI not connected", "AI 미연결")}
                  />
                )}
                {p.name}
                <small>
                  {roleLabel(p.role, ko)} ·{" "}
                  {meeting?.attendees.includes(p.id)
                    ? l("In meeting", "회의 중")
                    : l("Desk ", "좌석 ") + (p.seat + 1)}
                </small>
              </span>
              ›
            </button>
          ))}
          {!members.length && (
            <p>
              {l(
                "Add the first employee to furnish a desk.",
                "직원을 추가하면 책상이 배치됩니다.",
              )}
            </p>
          )}
        </>
      )}
      {panel === "meetings" && (
        <>
          <h3>{l("Meeting room", "회의실")}</h3>
          <p>
            {l(
              "Local seating only. No AI calls or messages.",
              "좌석 배치만 저장합니다. AI 호출 및 메시지 전송은 없습니다.",
            )}
          </p>
          {meeting ? (
            <>
              <article>
                <strong>{meeting.topic}</strong>
                <p>{meeting.attendees.map(person).join(", ")}</p>
              </article>
              <button
                disabled={busy}
                className="primary wide"
                onClick={() => save({ kind: "end", team })}
              >
                {l("End meeting", "회의 종료")}
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const topic = new FormData(e.currentTarget).get("topic");
                void save({ kind: "meet", team, topic, attendees: guests });
              }}
            >
              <input
                name="topic"
                maxLength={100}
                required
                pattern=".*\S.*"
                placeholder={l("Meeting topic", "회의 주제")}
              />
              <div className="line">
                <small>{l("Choose participants", "참석자 선택")}</small>
                <b>{guests.length} / 8</b>
              </div>
              <div className="attendees">
                {members.map((p) => {
                  const checked = guests.includes(p.id);
                  return (
                    <label key={p.id}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!checked && guests.length >= 8}
                        onChange={() =>
                          setGuests(
                            checked
                              ? guests.filter((id) => id !== p.id)
                              : [...guests, p.id],
                          )
                        }
                      />
                      {p.name}
                      <small>
                        {l("Desk ", "좌석 ")}
                        {p.seat + 1}
                      </small>
                    </label>
                  );
                })}
              </div>
              <button
                className="primary wide"
                disabled={busy || !guests.length}
              >
                {l("Start meeting", "회의 시작")}
              </button>
            </form>
          )}
        </>
      )}
      {panel === "board" && (
        <>
          <h3>{l("Bulletin board", "게시판")}</h3>
          <p>
            {l(
              "Informal notes for this team. Posting a note creates no task.",
              "팀 전용 메모입니다. 글을 올려도 업무가 생성되지 않습니다.",
            )}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const author =
                Number(new FormData(e.currentTarget).get("author")) || null;
              if (await save({ kind: "post", team, author, body })) setBody("");
            }}
          >
            <label>
              {l("Post as", "작성자")}
              <select name="author">
                <option value="">{l("Owner", "대표")}</option>
                {members.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <textarea
              rows={3}
              value={body}
              disabled={busy}
              onChange={(e) => setBody(e.target.value)}
              maxLength={500}
              placeholder={l("Leave a note…", "메모 남기기…")}
            />
            <button className="primary wide" disabled={busy || !body.trim()}>
              {l("Post note", "게시")}
            </button>
          </form>
          {notes.map((n) => (
            <article className="memo" key={n.id}>
              <div className="line">
                <strong>
                  {n.author ? person(n.author) : l("Owner", "대표")}
                </strong>
                <small>
                  {new Date(n.created * 1000).toLocaleString(
                    ko ? "ko-KR" : "en-US",
                    { dateStyle: "short", timeStyle: "short" },
                  )}
                </small>
              </div>
              <p>{n.body}</p>
              <button
                disabled={busy}
                onClick={() => save({ kind: "remove", team, id: n.id })}
              >
                {l("Remove", "삭제")}
              </button>
            </article>
          ))}
        </>
      )}
    </>
  );
}
