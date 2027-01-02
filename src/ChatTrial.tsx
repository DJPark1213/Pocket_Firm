import { useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type Preview = {
  token: string;
  provider: string;
  model: string;
  prompt: string;
  maximum: number;
  remaining: number;
  pending: number;
  input: number;
  output: number;
  enabled: boolean;
};
type Receipt = {
  status: string;
  attempt?: string;
  input?: number;
  output?: number;
  cost?: number;
  basis?: string;
};
const usd = (micro: number) => "$" + (micro / 1e6).toFixed(6);
const call = <T,>(action: object) => invoke<T>("chat_trial", { action });
export function ChatTrial({
  employee,
  name,
  ko,
  refresh,
}: {
  employee: number;
  name: string;
  ko: boolean;
  refresh: () => void;
}) {
  const l = (a: string, b: string) => (ko ? b : a);
  const modal = useRef<HTMLDialogElement>(null);
  const [prompt, setPrompt] = useState(0),
    [cap, setCap] = useState(10000);
  const [plan, setPlan] = useState<Preview>(),
    [receipt, setReceipt] = useState<Receipt>();
  const [busy, setBusy] = useState(false),
    [active, run] = useState(false),
    [error, fail] = useState("");
  const [stopping, stop] = useState(false);
  const errors: Record<string, string> = {
    setup: l(
      "Set up the shared $25 development limit on this device. This creates a local ledger without adding funds.",
      "이 기기에 공용 개발 한도 $25를 설정합니다. 결제 없이 로컬 장부를 만듭니다.",
    ),
    ledger: l(
      "Spending records are missing or inconsistent. Restore them before testing.",
      "지출 기록이 없거나 일치하지 않습니다. 복원한 후 테스트하세요.",
    ),
    budget: l(
      "The remaining allowance cannot cover this request.",
      "남은 예산이 부족합니다.",
    ),
    cap: l("Choose a higher limit or cancel.", "한도를 높이거나 취소하세요."),
    connection: l(
      "Check the employee’s model and saved provider key.",
      "직원 모델 및 저장된 API 키를 확인하세요.",
    ),
    pricing: l(
      "Trial rates are available for direct GPT-5.4 mini and Claude Haiku 4.5 only.",
      "직접 연결된 GPT-5.4 mini 및 Claude Haiku 4.5만 테스트할 수 있습니다.",
    ),
    catalog: l(
      "Saved model information is stale or the output limit is too low. No refresh was sent.",
      "저장된 모델 정보가 오래되었거나 출력 한도가 낮습니다. 새로고침 요청은 전송되지 않았습니다.",
    ),
    expired: l(
      "The rate review has expired. Live testing is blocked.",
      "요금 검토 기한이 만료되었습니다. 테스트가 차단되었습니다.",
    ),
    approval: l(
      "Preview expired or the connection changed. Check again.",
      "미리보기가 만료되었거나 연결이 변경되었습니다. 다시 확인하세요.",
    ),
    trial: l(
      "Check conversation history and provider usage before retrying.",
      "재시도 전에 대화 기록과 사용량을 확인하세요.",
    ),
  };
  function reset() {
    fail("");
    setPlan(undefined);
    setReceipt(undefined);
    stop(false);
  }
  async function check(initialize = false) {
    reset();
    setBusy(true);
    try {
      if (initialize) await call({ kind: "initialize" });
      setPlan(await call<Preview>({ kind: "preview", employee, cap, prompt }));
    } catch (e) {
      fail(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function approve() {
    if (!plan?.enabled || active) return;
    run(true);
    try {
      setReceipt(await call<Receipt>({ kind: "approve", token: plan.token }));
    } catch (e) {
      fail(String(e));
    } finally {
      setPlan(undefined);
      run(false);
      refresh();
    }
  }
  return (
    <>
      <button
        className="trialLaunch"
        onClick={() => {
          reset();
          modal.current?.showModal();
        }}
      >
        {l("Check AI readiness", "AI 준비 상태 확인")}
      </button>
      <dialog
        className="materials trial"
        ref={modal}
        aria-label={l("AI readiness", "AI 준비 상태")}
        onKeyDown={(e) => e.stopPropagation()}
        onCancel={(e) => {
          if (active) e.preventDefault();
        }}
      >
        <h2>{l("AI readiness", "AI 준비 상태")}</h2>
        <p>{name}</p>
        {!receipt && (
          <>
            <label>
              {l("Test message", "테스트 메시지")}
              <select
                disabled={busy || active}
                value={prompt}
                onChange={(e) => {
                  reset();
                  setPrompt(Number(e.target.value));
                }}
              >
                <option value="0">
                  Reply with exactly: Pocket Firm ready.
                </option>
                <option value="1">
                  What is 12 plus 7? Answer with the number only.
                </option>
              </select>
            </label>
            <label>
              {l("Maximum spend for one call", "호출 1회 지출 한도")}
              <select
                disabled={busy || active}
                value={cap}
                onChange={(e) => {
                  reset();
                  setCap(Number(e.target.value));
                }}
              >
                {[5000, 6000, 10000].map((n) => (
                  <option key={n} value={n}>
                    {usd(n)}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {l(
                "Only the selected message can be sent. History, files and voice stay local.",
                "선택한 메시지만 전송할 수 있습니다. 대화 기록, 파일 및 음성은 기기에 유지됩니다.",
              )}
            </p>
          </>
        )}
        {error && (
          <p role="alert" className={error === "setup" ? "" : "overLimit"}>
            {errors[error] ?? errors.trial}
          </p>
        )}
        {plan && (
          <>
            <strong>
              {plan.provider} · {plan.model}
            </strong>
            {plan.model === "gpt-5.4-mini" && (
              <p>
                {l(
                  "Provider alias · the underlying version may change.",
                  "제공업체 별칭 · 실제 버전은 변경될 수 있습니다.",
                )}
              </p>
            )}
            <p>
              {l("Input bound / output limit", "입력 상한 / 출력 한도")} ·{" "}
              {plan.input} / {plan.output}
            </p>
            <p>
              {l("Available / pending", "사용 가능 / 미확정")} ·{" "}
              {usd(plan.remaining)} / {usd(plan.pending)}
            </p>
            <strong>
              {l("Maximum API usage", "최대 API 사용료")} · {usd(plan.maximum)}
            </strong>
            <p>
              {active
                ? l("Waiting for the provider…", "응답 대기 중…")
                : plan.enabled
                  ? l(
                      "Approval expires in two minutes. One paid request only.",
                      "승인은 2분 후 만료됩니다. 유료 요청 1회에만 적용됩니다.",
                    )
                  : l(
                      "Offline check passed. Live trials are locked.",
                      "오프라인 확인 완료. 실시간 테스트는 잠겨 있습니다.",
                    )}
            </p>
          </>
        )}
        {receipt && (
          <>
            <strong>
              {receipt.status === "completed"
                ? l("Reply saved", "응답 저장됨")
                : receipt.status === "cancelled"
                  ? l("Stopped", "중지됨")
                  : l("No completed reply", "완료된 응답 없음")}
            </strong>
            <p>
              {l("Input / output tokens", "입력 / 출력 토큰")} ·{" "}
              {receipt.input ?? "—"} / {receipt.output ?? "—"}
            </p>
            <p>
              {receipt.cost != null
                ? (receipt.basis === "confirmed"
                    ? l("Confirmed", "확정")
                    : l("Estimated", "예상")) +
                  " · " +
                  usd(receipt.cost)
                : receipt.attempt === "uncertain"
                  ? l(
                      "Charge pending. Check provider usage.",
                      "비용 미확정. 사용량을 확인하세요.",
                    )
                  : l("No confirmed cost", "확정 비용 없음")}
            </p>
          </>
        )}
        <div className="trialActions">
          {!active && (
            <button disabled={busy} onClick={() => modal.current?.close()}>
              {l("Close", "닫기")}
            </button>
          )}
          {!receipt && !active && (!plan || !plan.enabled) && (
            <button
              disabled={busy}
              onClick={() => void check(error === "setup")}
            >
              {busy
                ? l("Checking…", "확인 중…")
                : error === "setup"
                  ? l("Create local ledger", "로컬 장부 만들기")
                  : l("Check offline", "오프라인 확인")}
            </button>
          )}
          {plan?.enabled && !active && (
            <button onClick={() => void approve()}>
              {l("Approve one paid call", "유료 호출 1회 승인")}
            </button>
          )}
          {active && plan && (
            <button
              disabled={stopping}
              onClick={() => {
                stop(true);
                void call({ kind: "stop", token: plan.token }).catch(() =>
                  fail("trial"),
                );
              }}
            >
              {stopping
                ? l("Stopping…", "중지 중…")
                : l("Stop response", "응답 중지")}
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
