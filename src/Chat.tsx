import { useEffect, useRef, useState } from "react";
import { Channel, invoke } from "@tauri-apps/api/core";
import type { Office } from "./Board";
import { ChatTrial } from "./ChatTrial";

type Draft = { body: string; files: { file: File; voice: boolean }[] };
type Recent = { recipient: string; body: string; created: number };
type Attachment = { name: string; id: number; voice: boolean; size: number };
type Message = {
  speaker?: "employee" | "owner";
  key?: string;
  status?: string;
  partial?: string;
  uncertain?: boolean;
  steered?: boolean;
  omitted?: boolean;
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
const scenarios = {
  normal: ["Normal", "일반"],
  slow: ["Slow", "느린 응답"],
  streaming: ["Streaming", "실시간 출력"],
  long: ["Long reply", "긴 응답"],
  network: ["Network failure", "연결 실패"],
  rate: ["Rate limit", "요청 제한"],
  budget: ["Budget limit", "예산 초과"],
  disconnected: ["Disconnected", "미연결"],
  interrupted: ["Interrupted", "응답 중단"],
  invalidKey: ["Invalid key", "키 오류"],
  credit: ["No credits", "잔액 부족"],
  retired: ["Retired model", "지원 종료"],
  disabled: ["Disabled", "비활성화"],
  beforeDispatch: ["Delay before dispatch", "전송 전 대기"],
  late: ["Late response", "지연 응답"],
  missingUsage: ["Missing receipt", "사용량 미확정"],
  workerLoss: ["Worker interrupted", "실행 중단"],
} as const;
type Scenario = keyof typeof scenarios;
type Progress = { key: string; employee: number; delta: string };
type Pending = {
  key: string;
  body: string;
  accepted: boolean;
  partial: string;
  interrupted?: boolean;
};
export function ScenarioSelector({ chat }: { chat: Chat }) {
  return (
    <label className="reviewPicker">
      {chat.l("REVIEW · Simulated", "검토 · 모의 응답")}
      <select
        aria-label={chat.l("Review scenario", "검토 시나리오")}
        value={chat.scenario}
        onChange={(e) => chat.setScenario(e.target.value as Scenario)}
      >
        {Object.entries(scenarios).map(([key, labels]) => (
          <option key={key} value={key}>
            {labels[chat.ko ? 1 : 0]}
          </option>
        ))}
      </select>
    </label>
  );
}
export function useChat(office?: Office, review = false) {
  const ko = office?.language === "ko",
    l = (a: string, b: string) => (ko ? b : a);
  const [capturing, capture] = useState(false);
  const [to, target] = useState("company"),
    [recent, setRecent] = useState<Recent[]>([]),
    [version, refresh] = useState(0);
  const [drafts, set] = useState<Record<string, Draft>>({});
  const [scope, bindScope] = useState("");
  const written = useRef<Record<string, string>>({});
  const ready = !!office;
  useEffect(() => {
    if (!ready) return;
    let active = true;
    request<{ scope: string; drafts: Record<string, string> }>({
      kind: "drafts",
    })
      .then((snapshot) => {
        if (!active || !snapshot?.scope) return;
        written.current = snapshot.drafts;
        set((current) => ({
          ...Object.fromEntries(
            Object.entries(snapshot.drafts).map(([id, body]) => [
              id,
              { body, files: [] },
            ]),
          ),
          ...current,
        }));
        bindScope(snapshot.scope);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ready]);
  useEffect(() => {
    if (!scope) return;
    const timers = Object.entries(drafts).map(([recipient, { body }]) => {
      if ((written.current[recipient] ?? "") === body) return;
      return window.setTimeout(
        () => {
          written.current[recipient] = body;
          request({ kind: "draft", scope, recipient, body }).catch(() => {
            setErrors((p) => ({
              ...p,
              [recipient]: l(
                "Draft could not be saved locally.",
                "임시 메시지를 저장하지 못했습니다.",
              ),
            }));
          });
        },
        body ? 250 : 0,
      );
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [drafts, scope]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [historyError, historyWarn] = useState("");
  const [saving, save] = useState(false);
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [pending, setPending] = useState<Record<string, Pending | undefined>>(
    {},
  );
  const inflight = useRef(new Map<string, string>());
  const stopping = useRef(new Set<string>());
  const retryParent = useRef(new Map<string, string>());
  const [problems, setProblems] = useState<Record<string, string>>({});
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
    const fixture = review && !!employee;
    const unavailable =
      fixture &&
      ["disabled", "disconnected", "invalidKey", "credit", "retired"].includes(
        scenario,
      );
    const blocked =
      !!employee && (!employee.assignment?.connected || unavailable);
    const pendingTurn = pending[to];
    const sending = !!pendingTurn && !pendingTurn.interrupted;
    const issue = blocked
      ? unavailable
        ? scenario
        : "disconnected"
      : problems[to] === "interrupted"
        ? ""
        : problems[to];
    const reasons: Record<string, string> = {
      disconnected: l(
        "AI not connected. Connect a model in Edit employee before sending.",
        "AI 미연결. 직원 수정에서 모델을 연결한 후 전송하세요.",
      ),
      disabled: l(
        "Model disabled. Enable it in provider settings.",
        "모델 비활성화. 제공업체 설정에서 활성화하세요.",
      ),
      invalidKey: l(
        "Invalid key. Update the provider key.",
        "키 오류. 제공업체 키를 변경하세요.",
      ),
      credit: l(
        "No credits. Review provider funding.",
        "잔액 부족. 제공업체 결제 설정을 확인하세요.",
      ),
      retired: l(
        "Model retired. Select a replacement in Edit employee.",
        "지원 종료. 직원 수정에서 새 모델을 선택하세요.",
      ),
      network: l(
        "Connection failed. Retry when online.",
        "연결 실패. 연결 후 다시 시도하세요.",
      ),
      rate: l(
        "Rate limited. Wait before retrying.",
        "요청 제한. 잠시 후 다시 시도하세요.",
      ),
      budget: l(
        "Budget reached. Review spending limits.",
        "예산 초과. 지출 한도를 확인하세요.",
      ),
      interrupted: l(
        "Incomplete reply. Review before sending again.",
        "응답 중단. 확인 후 다시 보내세요.",
      ),
      context: l(
        "Message too long for this model. Shorten it.",
        "모델 한도 초과. 메시지를 줄여 주세요.",
      ),
      storage: l(
        "Check history before retrying. Delivery is unconfirmed.",
        "전송 상태 미확인. 다시 보내기 전에 기록을 확인하세요.",
      ),
      busy: l(
        "A reply is already in progress. Check the conversation.",
        "이미 응답 중입니다. 대화 기록을 확인하세요.",
      ),
      invalid: l(
        "Check the text and local materials.",
        "텍스트와 로컬 자료를 확인하세요.",
      ),
    };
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
    async function stopReply(steer = false) {
      if (
        !employee ||
        !pendingTurn?.accepted ||
        stopping.current.has(to) ||
        inflight.current.get(to) !== pendingTurn.key
      )
        return false;
      stopping.current.add(to);
      try {
        await invoke("review_stop", {
          employee: employee.id,
          key: pendingTurn.key,
          steer,
        });
        inflight.current.delete(to);
        setPending((p) => ({ ...p, [to]: undefined }));
        return true;
      } catch {
        warn(
          l(
            "Reply changed. Check the conversation and try again.",
            "응답 상태가 변경되었습니다. 대화를 확인한 후 다시 시도하세요.",
          ),
        );
        return false;
      } finally {
        stopping.current.delete(to);
        refresh((n) => n + 1);
      }
    }
    async function send(textOnly = false, resume = false) {
      const paused =
        resume && fixture && pendingTurn?.interrupted ? pendingTurn : undefined;
      if (resume && !paused) return false;
      if (
        blocked ||
        saving ||
        stopping.current.has(to) ||
        (inflight.current.has(to) && !sending) ||
        (!paused && !draft.body.trim() && !draft.files.length)
      )
        return false;
      if (
        !paused &&
        fixture &&
        (!draft.body.trim() || (draft.files.length && !textOnly))
      )
        return false;
      const steerFrom =
        fixture && !resume
          ? (pendingTurn?.key ?? retryParent.current.get(to))
          : undefined;
      if (!paused) change({ body: "", files: [] });
      const restoreDraft = () =>
        set((all) => {
          const next = all[key];
          const body = [draft.body, next?.body].filter(Boolean).join("\n");
          return {
            ...all,
            [key]: { body, files: [...draft.files, ...(next?.files ?? [])] },
          };
        });
      if (sending && !(await stopReply(true))) {
        restoreDraft();
        return false;
      }
      const id = paused?.key ?? (fixture ? crypto.randomUUID() : "local");
      retryParent.current.delete(to);
      inflight.current.set(to, id);
      if (fixture) {
        setProblems((p) => ({ ...p, [to]: "" }));
        setPending((p) => ({
          ...p,
          [to]: paused
            ? { ...paused, interrupted: false }
            : { key: id, body: draft.body, partial: "", accepted: false },
        }));
      } else save(true);
      warn("");
      try {
        const files = await Promise.all(
          (paused ? [] : draft.files).map(async (f) => ({
            name: f.file.name,
            voice: f.voice,
            data: await encode(f.file),
          })),
        );
        if (fixture && employee) {
          const progress = new Channel<Progress>();
          progress.onmessage = (event) => {
            if (
              event.employee !== employee.id ||
              event.key !== id ||
              inflight.current.get(to) !== id
            )
              return;
            setPending((p) => {
              const turn = p[to];
              return turn?.key === id
                ? {
                    ...p,
                    [to]: {
                      ...turn,
                      accepted: true,
                      partial: turn.partial + event.delta,
                    },
                  }
                : p;
            });
          };
          if (paused) {
            await invoke("review_continue", {
              employee: employee.id,
              key: id,
              progress,
            });
            return true;
          }
          await invoke("review_send", {
            input: {
              employee: employee.id,
              key: id,
              text: draft.body,
              files,
              textOnly,
              scenario,
              steerFrom,
            },
            progress,
          });
          return true;
        }
        await request({ kind: "send", recipient: to, body: draft.body, files });
        refresh((n) => n + 1);
        return true;
      } catch (err) {
        if (fixture) {
          if (
            inflight.current.get(to) !== id ||
            stopping.current.has(to) ||
            err === "stopped"
          )
            return false;
          const code =
            typeof err === "string" && Object.hasOwn(reasons, err)
              ? err
              : "storage";
          if (code === "storage") {
            // Lost IPC acknowledgement: read by the original key, never replay.
            const rows = await request<Message[]>({
              kind: "read",
              recipient: to,
            }).catch(() => null);
            const saved = rows?.find((m) => m.key === id);
            if (saved?.status === "completed") return true;
            if (!rows || saved?.status === "running") {
              setProblems((p) => ({ ...p, [to]: "storage" }));
              return false;
            }
          }
          setProblems((p) => ({ ...p, [to]: code }));
          if (code === "interrupted") {
            setPending((p) => ({
              ...p,
              [to]: p[to] && { ...p[to]!, interrupted: true },
            }));
          } else if (paused) {
            setPending((p) => ({ ...p, [to]: paused }));
          } else {
            if (steerFrom && ["context", "budget", "network"].includes(code))
              retryParent.current.set(to, steerFrom);
            restoreDraft();
          }
          return false;
        }
        restoreDraft();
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
        if (inflight.current.get(to) === id) {
          inflight.current.delete(to);
          if (fixture) {
            setPending((p) =>
              p[to]?.interrupted ? p : { ...p, [to]: undefined },
            );
            refresh((n) => n + 1);
          } else save(false);
        }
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
      stopReply,
      generating: sending,
      saving: saving || sending,
      review,
      fixture,
      trialEmployee:
        !review && employee?.assignment?.connected ? employee.id : undefined,
      reload: () => refresh((n) => n + 1),
      scenario,
      setScenario,
      pendingTurn,
      issue,
      reason: reasons[issue],
      resetScenario: () => {
        setScenario("normal");
        setProblems((p) => ({ ...p, [to]: "" }));
        refresh((n) => n + 1);
      },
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
  const sendLocked =
    waiting || recording || (saving && !chat.pendingTurn?.accepted);
  const blocked = chat.blocked;
  const localOnly = chat.fixture && draft.files.length > 0;
  async function submit(explicit = false) {
    if (sendLocked || blocked || (localOnly && !explicit)) return;
    if (chat.fixture && draft.body.trim()) thread?.(to);
    if (
      (await send(localOnly && explicit)) &&
      alive.current &&
      current.current === to
    ) {
      if (chat.fixture) return;
      thread?.(to);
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
        {chat.generating ? (
          <button
            type="button"
            className="stopReply"
            disabled={!chat.pendingTurn?.accepted}
            aria-label={l("Stop generating", "응답 중지")}
            data-tip={l("Stop generating", "응답 중지")}
            onClick={() => {
              void chat.stopReply();
              editor.current?.focus();
            }}
          >
            <span aria-hidden="true">■</span> {l("Stop", "중지")}
          </button>
        ) : (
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
        )}
        <button
          className="send"
          disabled={
            blocked || sendLocked || (chat.fixture && !draft.body.trim())
          }
          onClick={() => void submit(true)}
        >
          {localOnly
            ? l("Send text only", "텍스트만 전송")
            : chat.personal
              ? l("Send", "보내기")
              : l("Enter", "입력") + " ↵"}
        </button>
      </div>
    </div>
  );
  return (
    <>
      {chat.reason && (
        <div className="aiWarning" role="alert" data-issue={chat.issue}>
          <i className="aiOffline" />
          {chat.reason}
          {chat.fixture && (
            <button type="button" onClick={chat.resetScenario}>
              {l("Reset simulation", "모의 설정 복원")}
            </button>
          )}
        </div>
      )}
      {localOnly && (
        <div className="localMaterial" role="status">
          {l(
            "Files and recordings stay local. Only the text will be processed.",
            "파일과 녹음은 기기에만 저장됩니다. 텍스트만 처리됩니다.",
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
  const turn = chat.pendingTurn;
  const follow = useRef(true);
  useEffect(() => {
    if (follow.current) end.current?.scrollIntoView({ block: "nearest" });
  }, [turn?.partial, turn?.key, turn?.interrupted]);
  useEffect(() => {
    let live = true;
    request<Message[]>({ kind: "read", recipient: to })
      .then((messages) => {
        if (!live) return;
        fail(false);
        list(messages);
        older(messages.length === 50);
        if (follow.current)
          requestAnimationFrame(() =>
            end.current?.scrollIntoView({ block: "nearest" }),
          );
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [to, version]);
  return (
    <>
      <p className="notice">
        {chat.fixture ? (
          <span className="simulation">
            {l(
              "Simulated · No charges · Temporary history",
              "모의 응답 · 무료 · 임시 기록",
            )}
            {!chat.issue && !turn && (
              <small className="chatReady">{l("● Ready", "● 준비됨")}</small>
            )}
            <small
              data-tip={l(
                "Only recent completed turns fit. Files, voice and legacy messages are excluded.",
                "최근 완료된 대화만 사용합니다. 파일, 음성 및 이전 기록은 제외됩니다.",
              )}
            >
              {rows.some((m) => m.omitted)
                ? l("Earlier context omitted", "이전 맥락 일부 제외")
                : l("Recent text only", "최근 텍스트만")}
            </small>
          </span>
        ) : (
          l(
            "Regular messages stay on this device. AI trials require separate approval.",
            "일반 메시지는 이 기기에 저장됩니다. AI 테스트는 별도 승인이 필요합니다.",
          )
        )}
      </p>
      {chat.trialEmployee && (
        <ChatTrial
          key={to}
          employee={chat.trialEmployee}
          name={chat.names[to]}
          ko={ko}
          refresh={chat.reload}
        />
      )}
      <div
        role="log"
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 44;
        }}
      >
        {error && l("History unavailable", "기록을 불러올 수 없습니다.")}
        {more && (
          <button
            onClick={async () => {
              follow.current = false;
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
          <div
            className={m.speaker === "employee" ? "bubble reply" : "bubble"}
            key={m.id}
          >
            <b>{m.speaker === "employee" ? chat.names[to] : l("YOU", "나")}</b>
            <div>{m.body}</div>
            {m.speaker === "owner" &&
              m.status &&
              m.status !== "completed" &&
              m.key !== turn?.key && (
                <small>
                  {m.status === "running"
                    ? l("Processing", "처리 중")
                    : m.status === "interrupted"
                      ? m.steered
                        ? l("Updated by follow-up", "추가 지시 반영")
                        : l("Interrupted · not resent", "중단됨 · 재전송 안 함")
                      : m.status === "cancelled"
                        ? l("Stopped", "중지됨")
                        : l("No completed reply", "완료된 응답 없음")}
                </small>
              )}
            {m.partial && m.key !== turn?.key && (
              <details className="partialReply">
                <summary>{l("Partial reply", "미완성 응답")}</summary>
                <div>{m.partial}</div>
              </details>
            )}
            {m.uncertain && m.speaker === "owner" && (
              <small>
                {l(
                  "Charge pending · check provider usage before retrying.",
                  "비용 미확정 · 재시도 전 사용량을 확인하세요.",
                )}
              </small>
            )}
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
        {turn && !rows.some((m) => m.key === turn.key) && (
          <div className="bubble">
            <b>{turn.accepted ? l("YOU", "나") : l("Sending…", "전송 중…")}</b>
            {turn.body}
          </div>
        )}
        {turn && (turn.accepted || turn.interrupted) && (
          <div className="bubble reply">
            <b>{chat.names[to]}</b>
            {turn.partial || l("Preparing reply…", "응답 준비 중…")}
            {turn.interrupted ? (
              <div className="resumeReply">
                <span>{l("Reply paused", "응답이 중단되었습니다")}</span>
                <button
                  disabled={chat.blocked || chat.saving}
                  onClick={() => void chat.send(false, true)}
                >
                  <span aria-hidden="true">▶ </span>
                  {l("Continue generating", "이어서 생성")}
                </button>
              </div>
            ) : (
              <span className="chatPulse" aria-hidden="true">
                {" "}
                ●
              </span>
            )}
          </div>
        )}
        <div ref={end} />
      </div>
    </>
  );
}
