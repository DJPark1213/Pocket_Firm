import { useEffect, useState, useRef } from "react";
import { Channel, invoke } from "@tauri-apps/api/core";
import type { Office } from "./Board";
import type { Chat } from "./Chat";
import "./liveChat.css";

export const liveCall = <T,>(action: object) =>
  invoke<T>("live_chat", { action, progress: new Channel() });
type Limits = {
  enabled: boolean;
  threshold: number;
  daily: number;
  monthly: number;
  disabled: number[];
  usage: number[];
};
const money = (n: number) => "$" + (n / 1e6).toFixed(6).replace(/0{1,4}$/, "");
export function useLimits(enabled: boolean) {
  const [limits, set] = useState<Limits>();
  useEffect(() => {
    if (!enabled) {
      set(undefined);
      return;
    }
    let current = true;
    function load() {
      liveCall<Limits>({ kind: "settings" })
        .then((v) => {
          if (current) set(v);
        })
        .catch(() => {
          if (current) set(undefined);
        });
    }
    load();
    window.addEventListener("chat-policy", load);
    return () => {
      current = false;
      window.removeEventListener("chat-policy", load);
    };
  }, [enabled]);
  return limits;
}
export function RouteSetup({
  employee,
  provider,
  model,
  ko,
  rates,
  done,
}: {
  employee: number;
  provider: string;
  model: string;
  ko: boolean;
  rates: boolean;
  done: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, fail] = useState(false);
  const l = (a: string, b: string) => (ko ? b : a);
  return (
    <>
      <button onClick={() => ref.current?.showModal()}>
        {l("Configure", "설정")}
      </button>
      <dialog className="chatDialog" ref={ref}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              await liveCall({
                kind: "rate",
                employee,
                provider,
                model,
                upstream: String(f.get("upstream") || "").trim(),
                values: ["input", "output", "fee"].map((k) =>
                  Math.ceil(Number(f.get(k) || 0) * 1e6),
                ),
              });
              ref.current?.close();
              done();
            } catch {
              fail(true);
            }
          }}
        >
          <h3>
            {provider} · {model}
          </h3>
          {provider === "openrouter" && (
            <label>
              {l(
                "OpenRouter provider slug (from the model’s Providers page)",
                "OpenRouter 제공자 ID (모델의 Providers 페이지)",
              )}
              <input
                name="upstream"
                required
                maxLength={100}
                placeholder="e.g. deepinfra"
              />
            </label>
          )}
          {rates && (
            <>
              <p>
                {l(
                  "Use the highest applicable text rates, including cache writes. Estimates only. Actual provider charges can differ. Each send requires approval.",
                  "캐시 쓰기를 포함한 최고 적용 요금을 사용하세요. 실제 비용은 다를 수 있습니다. 전송마다 승인이 필요합니다.",
                )}
              </p>
              {["input", "output", "fee"].map((key, i) => (
                <label key={key}>
                  {
                    [
                      l("Input $ / million", "입력 $ / 백만"),
                      l("Output $ / million", "출력 $ / 백만"),
                      l("Request fee $", "요청당 수수료 $"),
                    ][i]
                  }
                  <input
                    name={key}
                    type="number"
                    min={i === 2 ? 0 : 0.000001}
                    step=".000001"
                    required
                    defaultValue={i === 2 ? 0 : undefined}
                  />
                </label>
              ))}
            </>
          )}
          <p>
            {l(
              "Applies to this model in this company for 30 days. Review and resend your draft after saving.",
              "이 회사의 해당 모델에 30일간 적용됩니다. 저장 후 초안을 확인하고 다시 전송하세요.",
            )}
          </p>
          {error && (
            <p role="alert">
              {l("Check the route and rates.", "경로와 요금을 확인하세요.")}
            </p>
          )}
          <button type="button" onClick={() => ref.current?.close()}>
            {l("Cancel", "취소")}
          </button>
          <button type="submit" className="primary">
            {l("Save", "저장")}
          </button>
        </form>
      </dialog>
    </>
  );
}
export function Finance({ office }: { office: Office }) {
  const l = (a: string, b: string) => (office.language === "ko" ? b : a);
  const saved = useLimits(true);
  const [feedback, set] = useState(""),
    [busy, wait] = useState(false);
  if (!saved)
    return <p>{l("Loading spending controls…", "지출 설정 로딩 중…")}</p>;
  return (
    <form
      className="chatFinance"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        wait(true);
        set("");
        try {
          await liveCall({
            kind: "save",
            enabled: f.has("enabled"),
            disabled: office.people
              .filter((p) => !f.has("p" + p.id))
              .map((p) => p.id),
            ...Object.fromEntries(
              ["threshold", "daily", "monthly"].map((k) => [
                k,
                Math.round(Number(f.get(k)) * 1e6),
              ]),
            ),
          });
          window.dispatchEvent(new Event("chat-policy"));
          set(l("Saved", "저장됨"));
        } catch {
          set(
            l(
              "Cannot save. Check the spending ledger and limits.",
              "저장 실패. 지출 원장과 한도를 확인하세요.",
            ),
          );
        } finally {
          wait(false);
        }
      }}
    >
      <label>
        <input type="checkbox" name="enabled" defaultChecked={saved.enabled} />
        {l("Enable paid employee chat", "직원 유료 대화 사용")}
      </label>
      <small>
        {l(
          "Sends your text, employee role and eligible history to the assigned provider. Existing local messages stay private. No automatic recharge.",
          "입력한 글, 직원 역할과 허용된 대화 기록을 지정 제공자에 전송합니다. 기존 로컬 대화는 비공개이며 자동 충전되지 않습니다.",
        )}
      </small>
      {(["threshold", "daily", "monthly"] as const).map((k, i) => (
        <label key={k}>
          {
            [
              l("Ask above", "승인 기준"),
              l("Daily limit", "일일 한도"),
              l("Monthly limit", "월 한도"),
            ][i]
          }{" "}
          $
          <input
            type="number"
            required
            min=".000001"
            max="25"
            step=".000001"
            name={k}
            defaultValue={saved[k] / 1e6}
          />
        </label>
      ))}
      <small>
        {l("Used or reserved · UTC", "사용 또는 예약 · UTC")}
        <br />
        {l("Today", "오늘")} {money(saved.usage[0])} · {l("Month", "이번 달")}{" "}
        {money(saved.usage[1])}
      </small>
      <small>
        {l(
          "Text chat is enabled by default. Jev is excluded. OpenRouter requires a selected upstream provider.",
          "텍스트 대화는 기본 활성화되며 Jev는 제외됩니다. OpenRouter는 제공자를 지정해야 합니다.",
        )}
      </small>
      <h4>{l("Allowed employees", "허용된 직원")}</h4>
      {office.people.map((p) => (
        <label key={p.id}>
          <input
            type="checkbox"
            name={"p" + p.id}
            defaultChecked={!saved.disabled.includes(p.id)}
          />
          {p.name}{" "}
          <small>
            {p.assignment && p.assignment.provider + " · " + p.assignment.model}
          </small>
        </label>
      ))}
      <button disabled={busy} className="primary">
        {l("Save spending controls", "지출 설정 저장")}
      </button>
      <p role="status">{feedback}</p>
    </form>
  );
}
type Quote = {
  token: string;
  maximum: number;
  ask: boolean;
  upstream?: string;
  manual?: boolean;
  model: string;
  provider: string;
};
export async function authorize(input: object, l: Chat["l"]) {
  const q = await liveCall<Quote>({ ...input, kind: "prepare" });
  if (!q.ask) return q.token;
  return new Promise<string>((resolve, reject) => {
    const dialog = document.createElement("dialog");
    dialog.className = "chatDialog";
    const title = document.createElement("h2"),
      detail = document.createElement("p"),
      accept = document.createElement("button"),
      cancel = document.createElement("button");
    title.textContent = l("Approve one message?", "이 메시지만 승인할까요?");
    detail.textContent =
      q.provider +
      (q.upstream ? " / " + q.upstream : "") +
      " · " +
      q.model +
      " — " +
      (q.manual
        ? l("Estimate using your rates ", "입력 요금 기준 예상 비용 ")
        : l("Maximum charge ", "최대 비용 ")) +
      money(q.maximum);
    accept.textContent = l("Approve once", "한 번 승인");
    accept.className = "primary";
    cancel.textContent = l("Cancel", "취소");
    cancel.onclick = () => dialog.close();
    accept.onclick = () => dialog.close("yes");
    dialog.onclose = () => {
      dialog.remove();
      if (dialog.returnValue === "yes") resolve(q.token);
      else reject("declined");
    };
    dialog.append(title, detail, cancel, accept);
    document.body.append(dialog);
    dialog.showModal();
  });
}
type ReceiptData = {
  model: string;
  cost: number | null;
  basis: string;
  input: number | null;
  output: number | null;
  cached: number | null;
  seconds: number | null;
};
export function Receipt({ data, l }: { data?: ReceiptData; l: Chat["l"] }) {
  if (!data) return null;
  return (
    <details>
      <summary>
        {data.cost == null
          ? l("Cost pending", "비용 확인 중")
          : money(data.cost)}{" "}
        · {data.basis}
      </summary>
      <small>
        {data.model} · {data.seconds ?? "—"}s<br />
        {l("Input", "입력")} {data.input ?? "—"} · {l("Output", "출력")}{" "}
        {data.output ?? "—"} · {l("Cached", "캐시")} {data.cached ?? "—"}
      </small>
    </details>
  );
}
type Item = {
  receipt?: ReceiptData;
  id: number;
  body: string;
  pin: boolean;
  excluded: boolean;
  correction?: string;
};
type Info = {
  topics: { title: string; id: number; empty?: boolean; archived: boolean }[];
  items: Item[];
};
export function useTopics(chat: Chat) {
  const { employeeId: employee, l, version } = chat;
  const [info, set] = useState<Info>(),
    [page, show] = useState(""),
    [id, select] = useState(0),
    [error, fail] = useState(""),
    [preview, view] = useState<{ role: string; text: string }[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const request = (op: string, id = 0, body = "") => ({
    kind: "manage",
    employee,
    op,
    id,
    body,
  });
  useEffect(() => {
    let current = true;
    set(undefined);
    if (!employee) return;
    liveCall<Info>(request("list"))
      .then((x) => {
        if (current) set(x);
      })
      .catch(() => {
        if (current)
          fail(l("History unavailable", "기록을 불러올 수 없습니다."));
      });
    return () => {
      current = false;
    };
  }, [employee, version]);
  useEffect(() => {
    if (page) dialog.current?.showModal();
    else dialog.current?.close();
  }, [page]);
  const [expanded, expand] = useState(false);
  useEffect(() => {
    const aside = dialog.current?.closest("aside");
    aside?.classList.toggle("chatExpanded", expanded);
    return () => aside?.classList.remove("chatExpanded");
  }, [expanded, employee]);
  const count = (key: string) =>
    info?.items.filter((x) =>
      key === "pins"
        ? x.pin && !x.excluded
        : key === "excluded"
          ? x.excluded
          : key === "changes"
            ? x.correction
            : true,
    ).length ?? 0;
  const item = info?.items.find((m) => m.id === id);
  const topic = info?.topics[0];
  const deleting = info?.topics.find((x) => x.id === id);
  const visible = info?.topics.filter((x) => !x.empty) ?? [];
  async function run(op: string, target = 0, body = "") {
    if (["new", "open", "archive", "delete"].includes(op) && chat.hasDraft) {
      fail(
        l(
          "Send or clear both drafts before switching chats.",
          "대화를 변경하기 전에 두 입력창의 초안을 전송하거나 지우세요.",
        ),
      );
      return;
    }
    try {
      if (op === "preview") {
        view(await liveCall(request(op, 0, chat.draft.body)));
        show("preview");
        return;
      }
      set(await liveCall<Info>(request(op, target, body)));
      if (op === "delete" || op === "deleteOther") {
        view([]);
        select(0);
      }
      fail("");
      show(page === "listDelete" ? "threads" : "");
      if (op !== "deleteOther") chat.reload();
    } catch (e) {
      fail(
        e === "pinned"
          ? l(
              "Pinned information exceeds the limit. Unpin or shorten it.",
              "고정한 내용이 너무 깁니다.",
            )
          : l(
              "Cannot update this conversation. Check the current reply and try again.",
              "대화를 변경할 수 없습니다. 응답 상태를 확인하세요.",
            ),
      );
    }
  }
  function actions(key: number) {
    select(key);
    show("actions");
  }
  const btn = (label: string, fn: () => void) => (
    <button type="button" onClick={fn}>
      {label}
    </button>
  );
  const list =
    info?.items.filter((m) =>
      page === "pins"
        ? m.pin && !m.excluded
        : page === "excluded"
          ? m.excluded
          : page === "changes"
            ? !!m.correction
            : page === "recent"
              ? !m.excluded
              : true,
    ) ?? [];
  const controls = employee && (
    <div className="chatTools">
      <button onClick={() => show("threads")}>
        {topic?.title || l("New chat", "새 대화")} ⌄
      </button>
      <button
        aria-label={l("Conversation options", "대화 옵션")}
        onClick={() => show("menu")}
      >
        ⋯
      </button>
      {error && !page && <small role="alert">{error}</small>}
      <dialog className="chatDialog" ref={dialog} onClose={() => show("")}>
        <button className="closeLive" onClick={() => show("")}>
          ×
        </button>
        <h3>
          {page === "context"
            ? l("Manage context", "맥락 관리")
            : page === "preview"
              ? l("Next AI request", "다음 AI 요청")
              : chat.names[chat.to]}
        </h3>
        {page === "menu" && (
          <>
            {btn(
              expanded
                ? l("Compact chat", "대화 축소")
                : l("Expand chat", "대화 확대"),
              () => {
                expand(!expanded);
                show("");
              },
            )}
            {btn(l("New chat", "새 대화"), () => void run("new"))}
            {btn(l("Rename", "이름 변경"), () => show("rename"))}
            {btn(
              l("Pinned messages", "고정 메시지") + " · " + count("pins"),
              () => show("pins"),
            )}
            {btn(l("Manage context", "맥락 관리"), () => show("context"))}
            {btn(l("Start fresh", "새로 시작"), () => show("fresh"))}
            {btn(l("Archive", "보관"), () => void run("archive"))}
            <button
              type="button"
              className="deleteTopic"
              disabled={!topic || topic.empty || chat.saving}
              onClick={() => {
                select(topic!.id);
                show("delete");
              }}
            >
              {l("Delete conversation", "대화 삭제")}
            </button>
          </>
        )}
        {(page === "delete" || page === "listDelete") && (
          <>
            <h4>{l("Delete this conversation?", "이 대화를 삭제할까요?")}</h4>
            <strong>{deleting?.title || l("New chat", "새 대화")}</strong>
            <p>
              {l(
                "Messages, attachments, pins and corrections will be permanently removed from this company on this device. Billing records and provider copies are unaffected.",
                "이 기기의 회사에서 메시지, 첨부 파일, 고정 및 수정 사항이 영구 삭제됩니다. 비용 기록과 제공자 측 사본은 유지됩니다.",
              )}
            </p>
            {btn(l("Cancel", "취소"), () => {
              fail("");
              show(page === "listDelete" ? "threads" : "");
            })}
            <button
              type="button"
              className="deleteTopic"
              disabled={chat.saving || !deleting}
              onClick={() =>
                void run(id === topic?.id ? "delete" : "deleteOther", id)
              }
            >
              {l("Delete permanently", "영구 삭제")}
            </button>
          </>
        )}
        {page === "fresh" && (
          <>
            <p>
              {l(
                "Open a blank chat and keep this history?",
                "기록을 유지하고 빈 대화를 열까요?",
              )}
            </p>
            {btn(l("Start fresh", "새로 시작"), () => void run("new"))}
          </>
        )}
        {page === "threads" && !visible.length && (
          <p>{l("No saved conversations yet.", "저장된 대화가 없습니다.")}</p>
        )}
        {page === "threads" &&
          visible.map((x) => (
            <div className="topicRow" key={x.id}>
              <button onClick={() => void run("open", x.id)}>
                {x.title || l("New chat", "새 대화")}{" "}
                {x.archived && l("· Reopen", "· 다시 열기")}
              </button>
              <button
                type="button"
                className="trashTopic"
                disabled={chat.saving}
                aria-label={
                  l("Delete ", "삭제 ") + (x.title || l("New chat", "새 대화"))
                }
                data-tip={l("Delete conversation", "대화 삭제")}
                onClick={() => {
                  select(x.id);
                  fail("");
                  show("listDelete");
                }}
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18M9 6V3h6v3M5 6l1.5 15h11L19 6M10 10v7M14 10v7" />
                </svg>
              </button>
            </div>
          ))}
        {page === "context" && (
          <>
            <p>
              {l(
                "Recent messages, pins and corrections are included automatically. Excluded messages stay local. Company rules and employee instructions always apply.",
                "최근 메시지, 고정 내용, 수정 사항이 자동으로 포함됩니다. 제외된 내용은 로컬에 유지됩니다. 회사 규칙 및 직원 지침은 항상 적용됩니다.",
              )}
            </p>
            {btn(
              l("Pinned messages", "고정 메시지") + " · " + count("pins"),
              () => show("pins"),
            )}
            {btn(
              l("Recent & earlier messages", "최근 및 이전 메시지") +
                " · " +
                count("all"),
              () => show("all"),
            )}
            {btn(
              l("Excluded messages", "제외된 메시지") +
                " · " +
                count("excluded"),
              () => show("excluded"),
            )}
            {btn(l("Corrections", "수정 사항") + " · " + count("changes"), () =>
              show("changes"),
            )}
            <p>
              {l("Local attachments", "로컬 첨부 자료")} ·{" "}
              {chat.draft.files.length}
            </p>
            {btn(
              l("View next AI request", "다음 AI 요청 보기"),
              () => void run("preview"),
            )}
          </>
        )}
        {page === "preview" && (
          <>
            <small>
              {chat.model} ·{" "}
              {chat.live
                ? l("Text preview", "텍스트 미리보기")
                : l("Local only · no request", "로컬 전용 · 전송 안 함")}
            </small>
            {preview.map((m, i) => (
              <p key={i}>
                <strong>{m.role}</strong>
                <br />
                {m.text}
              </p>
            ))}
          </>
        )}
        {["all", "pins", "excluded", "changes"].includes(page) &&
          (list.length ? (
            list.map((m) => (
              <button key={m.id} onClick={() => actions(m.id)}>
                {m.correction || m.body}
              </button>
            ))
          ) : (
            <p>{l("No messages here yet.", "아직 메시지가 없습니다.")}</p>
          ))}
        {page === "actions" && item && (
          <>
            <p>{item.body}</p>
            {!chat.hasDraft &&
              btn(l("Use as draft", "초안으로 복사"), () => {
                chat.change({ body: item.correction || item.body });
                show("");
              })}
            {item.excluded ? (
              btn(l("Restore", "복원"), () => show("restore"))
            ) : (
              <>
                {btn(
                  item.pin ? l("Unpin", "고정 해제") : l("Pin", "고정"),
                  () => void run(item.pin ? "unpin" : "pin", id),
                )}
                {btn(l("Exclude", "제외"), () => void run("exclude", id))}
                {btn(l("Correct", "수정"), () => show("correct"))}
              </>
            )}
            {btn(l("Copy", "복사"), () => {
              void navigator.clipboard.writeText(item.body);
              show("");
            })}
            {btn(l("Start fresh", "새로 시작"), () => show("fresh"))}
          </>
        )}
        {page === "restore" && (
          <>
            <p>
              {l(
                "Allow this text in future requests to",
                "이 내용을 다음 모델에 공유할까요?",
              )}{" "}
              {chat.model}?
            </p>
            <p>{item?.correction || item?.body}</p>
            {btn(l("Restore", "복원"), () => void run("restore", id))}
          </>
        )}
        {(page === "rename" || page === "correct") && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                page,
                id,
                String(new FormData(e.currentTarget).get("body")),
              );
            }}
          >
            <textarea
              name="body"
              rows={5}
              required={page === "rename"}
              defaultValue={page === "rename" ? topic?.title : item?.correction}
              placeholder={l(
                "Use this instead of the original",
                "원본 대신 사용할 내용",
              )}
            />
            <button className="primary">{l("Save", "저장")}</button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
        {page !== "menu" &&
          page !== "delete" &&
          page !== "listDelete" &&
          btn(l("← Back", "← 뒤로"), () =>
            show(
              ["preview", "all", "excluded", "changes", "pins"].includes(page)
                ? "context"
                : "menu",
            ),
          )}
      </dialog>
    </div>
  );
  return {
    controls,
    actions,
    item: (key: number) => info?.items.find((x) => x.id === key),
  };
}
