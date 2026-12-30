import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { Office } from "./Board";

type Draft = { body: string; files: { file: File; voice: boolean }[] };
type Recent = { recipient: string; body: string; created: number };
type Attachment = { name: string; id: number; voice: boolean; size: number };
type Message = {
  body: string;
  id: number;
  files: Attachment[];
  created: number;
};
const request = <T,>(request: object) => invoke<T>("conversation", { request });
function encode(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
export function useChat(office?: Office) {
  const ko = office?.language === "ko",
    l = (a: string, b: string) => (ko ? b : a);
  const [capturing, capture] = useState(false);
  const [to, target] = useState("company"),
    [recent, setRecent] = useState<Recent[]>([]),
    [version, refresh] = useState(0);
  const [drafts, set] = useState<Record<string, Draft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [historyError, historyWarn] = useState("");
  const [saving, save] = useState(false);
  const names: Record<string, string> = {
    company: l("Company", "회사"),
    assistant: l("Personal assistant", "개인 비서"),
    meeting: l("Meeting room", "회의실"),
    creative: l("Creative room", "아이디어룸"),
  };
  for (const t of office?.teams ?? []) names["team:" + t.id] = t.name;
  for (const p of office?.people ?? [])
    names["person:" + p.id] =
      p.name +
      " · " +
      names["team:" + p.team] +
      (office?.people.some(
        (other) =>
          other.id !== p.id && other.team === p.team && other.name === p.name,
      )
        ? " · #" + (p.seat + 1)
        : "");
  const former = new Set((office?.former ?? []).map((p) => "person:" + p.id));
  for (const p of office?.former ?? [])
    names["person:" + p.id] = p.name + l(" · Former employee", " · 퇴사자");

  useEffect(() => {
    let live = true;
    request<Recent[]>({ kind: "recent" })
      .then((rows) => {
        if (live) setRecent(rows);
      })
      .catch(() => {
        if (live)
          historyWarn(l("History unavailable", "기록을 불러올 수 없습니다."));
      });
    return () => {
      live = false;
    };
  }, [version]);
  function channel(to: string, personal = false) {
    const employee = office?.people.find((p) => "person:" + p.id === to);
    const blocked = !!employee && !employee.assignment?.connected;
    const key = personal ? "sidebar:" + to : to;
    const draft = drafts[key] ?? { body: "", files: [] };
    const error = errors[key] || (!personal ? historyError : "");
    const warn = (message: string) =>
      setErrors((prev) => ({ ...prev, [key]: message }));
    function change(part: Partial<Draft>) {
      set((all) => ({ ...all, [key]: { ...(all[key] ?? draft), ...part } }));
    }
    function attach(files: File[], voice = false) {
      const list = [...draft.files, ...files.map((file) => ({ file, voice }))];
      if (
        list.length > 8 ||
        list.reduce((n, f) => n + f.file.size, 0) > 10485760
      ) {
        warn(
          l(
            "Up to 8 files and 10 MiB per message.",
            "메시지당 파일 8개, 총 10 MiB까지 가능합니다.",
          ),
        );
        return;
      }
      warn("");
      change({ files: list });
    }
    async function send() {
      if (blocked || saving || (!draft.body.trim() && !draft.files.length))
        return false;
      save(true);
      warn("");
      try {
        const files = await Promise.all(
          draft.files.map(async (f) => ({
            name: f.file.name,
            voice: f.voice,
            data: await encode(f.file),
          })),
        );
        await request({ kind: "send", recipient: to, body: draft.body, files });
        change({ body: "", files: [] });
        refresh((n) => n + 1);
        return true;
      } catch (err) {
        warn(
          err === "notConnected"
            ? l(
                "AI not connected. Reconnect before sending.",
                "AI 미연결. 연결 후 전송하세요.",
              )
            : l(
                "Could not save locally. Your draft is still here.",
                "저장 실패. 입력 내용을 유지했습니다.",
              ),
        );
        return false;
      } finally {
        save(false);
      }
    }
    return {
      to,
      personal,
      blocked,
      names,
      former,
      version,
      recent,
      draft,
      change,
      attach,
      send,
      saving,
      warn,
      error,
      l,
      ko,
      capturing,
      capture,
      choose: (key: string) => {
        warn("");
        target(key);
      },
    };
  }
  return {
    ...channel(to),
    employee: (id: number) => channel("person:" + id, true),
  };
}
export type Chat = ReturnType<ReturnType<typeof useChat>["employee"]>;
export function Composer({
  chat,
  thread,
}: {
  chat: Chat;
  thread?: (key: string) => void;
}) {
  const { to, names, draft, change, attach, send, saving, warn, error, l } =
    chat;
  const editor = useRef<HTMLTextAreaElement>(null);
  const current = useRef(to);
  current.current = to;
  const picker = useRef<HTMLInputElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [files, stage] = useState<File[]>([]);
  const all = [...draft.files.map((f) => f.file), ...files];
  const bytes = all.reduce((n, f) => n + f.size, 0);
  const tooMany = all.length > 8 || bytes > 10 * 1024 * 1024;
  const [recording, status] = useState(false),
    [waiting, pending] = useState(false);
  useEffect(() => {
    return () => {
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, [to]);
  const recorder = useRef<MediaRecorder | null>(null),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  async function voice() {
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
      return;
    }
    pending(true);
    chat.capture(true);
    warn("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current || current.current !== to) {
        chat.capture(false);
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const rec = new MediaRecorder(stream, { mimeType: "audio/webm" }),
        chunks: Blob[] = [];
      recorder.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => {
        clearTimeout(timer);
        rec.stream.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        chat.capture(false);
        if (alive.current) status(false);
        if (chunks.length)
          attach(
            [
              new File(chunks, "voice-" + Date.now() + ".webm", {
                type: "audio/webm",
              }),
            ],
            true,
          );
        else warn(l("No audio captured.", "녹음된 소리가 없습니다."));
      };
      rec.start();
      status(true);
      const timer = setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 120000);
    } catch {
      chat.capture(false);
      stream?.getTracks().forEach((t) => t.stop());
      warn(
        l(
          "Microphone unavailable. Check device permissions.",
          "마이크 사용 권한과 장치를 확인하세요.",
        ),
      );
    } finally {
      pending(false);
    }
  }
  if (chat.former.has(to))
    return (
      <div className="composer">
        <button onClick={() => thread?.("company")}>
          {l(
            "Read-only history · Return to company chat",
            "읽기 전용 기록 · 회사 대화로 돌아가기",
          )}
        </button>
      </div>
    );
  const locked = saving || waiting || recording;
  const blocked = chat.blocked;
  async function submit() {
    if (!locked && (await send()) && alive.current && current.current === to) {
      thread?.(to);
      requestAnimationFrame(() => editor.current?.focus());
    }
  }
  const composer = (
    <div className={chat.personal ? "composer employeeComposer" : "composer"}>
      {(draft.files.length > 0 || error || recording) && (
        <div className="chips">
          {error && <span role="status">{error}</span>}
          {recording && l("Recording · 2 min max", "녹음 중 · 최대 2분")}
          {draft.files.map(({ file }, i) => (
            <button
              disabled={locked}
              key={i}
              onClick={() =>
                change({ files: draft.files.filter((_, j) => i !== j) })
              }
            >
              {file.name} ×
            </button>
          ))}
        </div>
      )}
      <dialog
        ref={modal}
        className="materials"
        aria-label={l("Add material", "자료 추가")}
        onClose={() => stage([])}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <h2>{l("Add material", "자료 추가")}</h2>
        <p>{names[to]}</p>
        <input
          hidden
          multiple
          type="file"
          ref={picker}
          onChange={(e) => {
            const added = Array.from(e.target.files ?? []);
            stage((prev) => [...prev, ...added]);
            e.target.value = "";
          }}
        />
        <button className="browse" onClick={() => picker.current?.click()}>
          {l("Choose files", "파일 선택")}
        </button>
        {files.map((file, i) => (
          <div className="materialItem" key={i}>
            <span>{file.name}</span>
            <small>{Math.ceil(file.size / 1024)} KB</small>
            <button
              aria-label={l("Remove ", "삭제 ") + file.name}
              onClick={() => stage(files.filter((_, j) => j !== i))}
            >
              ×
            </button>
          </div>
        ))}
        <p role="status" className={tooMany ? "overLimit" : ""}>
          {all.length}/8 {l("files", "개")} · {(bytes / 1048576).toFixed(2)} /
          10 MiB {tooMany && l("Limit exceeded", "한도 초과")}
        </p>
        <footer>
          <button onClick={() => modal.current?.close()}>
            {l("Cancel", "취소")}
          </button>
          <button
            className="primary"
            disabled={locked || !files.length || tooMany}
            onClick={() => {
              attach(files);
              modal.current?.close();
              editor.current?.focus();
            }}
          >
            {l("Attach", "첨부")}
          </button>
        </footer>
      </dialog>
      <div className="composeRow">
        {!chat.personal && (
          <select
            aria-label={l("Recipient", "받는 사람")}
            value={to}
            disabled={locked}
            onChange={(e) => thread?.(e.target.value)}
          >
            {Object.entries(names)
              .filter(([key]) => !chat.former.has(key))
              .map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
          </select>
        )}
        <button
          disabled={blocked || locked}
          data-tip={l(
            "Attach local files · 10 MiB total",
            "파일 첨부 · 총 10 MiB",
          )}
          onClick={() => {
            stage([]);
            modal.current?.showModal();
          }}
        >
          ＋ {l("Material", "자료")}
        </button>
        <textarea
          ref={editor}
          rows={chat.personal ? 2 : 1}
          aria-label={
            chat.personal
              ? l("Message employee", "직원에게 메시지")
              : l("Shared message", "공용 메시지")
          }
          maxLength={8000}
          disabled={blocked || saving}
          placeholder={l("Write a message…", "메시지 작성…")}
          value={draft.body}
          onChange={(e) => change({ body: e.target.value })}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void submit();
            }
          }}
        />
        <button
          disabled={
            (blocked && !recording) ||
            saving ||
            waiting ||
            (chat.capturing && !recording)
          }
          className={recording ? "recording" : ""}
          onClick={voice}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            strokeWidth="2"
          >
            <rect x="9" y="2" width="6" height="13" rx="3" />
            <path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8" />
          </svg>
          {recording ? l("Stop", "중지") : l("Voice", "음성")}
        </button>
        <button className="send" disabled={blocked || locked} onClick={submit}>
          {chat.personal ? l("Send", "보내기") : l("Enter", "입력") + " ↵"}
        </button>
      </div>
    </div>
  );
  return (
    <>
      {blocked && (
        <div className="aiWarning" role="alert">
          <i className="aiOffline" />
          {l(
            "AI not connected. Connect a model in Edit employee before sending.",
            "AI 미연결. 직원 수정에서 모델을 연결한 후 전송하세요.",
          )}
        </div>
      )}
      {composer}
    </>
  );
}
function Material({ file, ko }: { file: Attachment; ko: boolean }) {
  const [url, set] = useState(""),
    [failed, fail] = useState(false);
  useEffect(() => {
    let live = true,
      object = "";
    invoke<ArrayBuffer>("material", { id: file.id })
      .then((bytes) => {
        if (live)
          set(
            (object = URL.createObjectURL(
              new Blob([bytes], {
                type: file.voice ? "audio/webm" : "application/octet-stream",
              }),
            )),
          );
      })
      .catch(() => fail(true));
    return () => {
      live = false;
      if (object) URL.revokeObjectURL(object);
    };
  }, [file.id, file.voice]);
  if (!url)
    return (
      <small>{failed ? (ko ? "파일 오류" : "File unavailable") : "…"}</small>
    );
  return file.voice ? (
    <audio src={url} controls />
  ) : (
    <a href={url} download={file.name}>
      ↓ {ko ? "다운로드" : "Download"} · {file.name}
    </a>
  );
}
function FileLink({ file, ko }: { file: Attachment; ko: boolean }) {
  const [show, open] = useState(false);
  return show ? (
    <Material file={file} ko={ko} />
  ) : (
    <button className="fileLink" onClick={() => open(true)}>
      ↳ {file.name} · {Math.ceil(file.size / 1024)} KB
    </button>
  );
}
export function Thread({ chat }: { chat: Chat }) {
  const { to, version, ko, l } = chat;
  const [rows, list] = useState<Message[]>([]),
    [more, older] = useState(false),
    [error, fail] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    request<Message[]>({ kind: "read", recipient: to })
      .then((messages) => {
        if (!live) return;
        list(messages);
        older(messages.length === 50);
        requestAnimationFrame(() =>
          end.current?.scrollIntoView({ block: "nearest" }),
        );
      })
      .catch(() => fail(true));
    return () => {
      live = false;
    };
  }, [to, version]);
  return (
    <>
      <p className="notice">
        {l(
          "Saved on this device only. No delivery or AI replies.",
          "이 기기에만 저장됩니다. 전송 및 AI 응답은 없습니다.",
        )}
      </p>
      <div role="log">
        {error && l("History unavailable", "기록을 불러올 수 없습니다.")}
        {more && (
          <button
            onClick={async () => {
              try {
                const items = await request<Message[]>({
                  kind: "read",
                  recipient: to,
                  before: rows[0].id,
                });
                list([...items, ...rows]);
                older(items.length === 50);
              } catch {
                fail(true);
              }
            }}
          >
            {l("Earlier messages", "이전 메시지")}
          </button>
        )}
        {rows.map((m) => (
          <div className="bubble" key={m.id}>
            <b>{l("YOU", "나")}</b>
            <div>{m.body}</div>
            {m.files.map((f) => (
              <FileLink key={f.id} file={f} ko={ko} />
            ))}
            <time>
              {new Date(m.created * 1000).toLocaleString(
                ko ? "ko-KR" : "en-US",
                { dateStyle: "short", timeStyle: "short" },
              )}
            </time>
          </div>
        ))}
        <div ref={end} />
      </div>
    </>
  );
}
