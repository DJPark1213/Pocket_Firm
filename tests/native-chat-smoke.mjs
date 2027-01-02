import { Channel, invoke } from "@tauri-apps/api/core";

let passed = false;
try {
  for (let i = 0; i < 80 && !document.querySelector(".reviewPicker"); i++)
    await new Promise((resolve) => setTimeout(resolve, 100));
  const options = document.querySelectorAll(".reviewPicker option");
  const progress = new Channel();
  let text = "";
  const key = crypto.randomUUID();
  progress.onmessage = (event) => {
    if (event.key === key && event.employee === 1) text += event.delta;
  };
  await invoke("review_send", {
    input: {
      employee: 1,
      key,
      text: "hello",
      files: [],
      textOnly: false,
      scenario: "streaming",
    },
    progress,
  });
  const rows = await invoke("conversation", {
    request: { kind: "read", recipient: "person:1" },
  });
  passed =
    options.length === 17 &&
    rows.length === 2 &&
    rows[0].key === key &&
    text.length > 0 &&
    rows[1].body === text;
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  const stream = new Channel();
  let replacement;
  stream.onmessage = ({ delta }) => {
    if (!delta || replacement) return;
    replacement = invoke("review_stop", {
      employee: 1,
      key: first,
      steer: true,
    }).then(() =>
      invoke("review_send", {
        input: {
          employee: 1,
          key: second,
          steerFrom: first,
          text: "include pricing",
          files: [],
          textOnly: false,
          scenario: "streaming",
        },
        progress: new Channel(),
      }),
    );
  };
  const stopped = await invoke("review_send", {
    input: {
      employee: 1,
      key: first,
      text: "compare editors",
      files: [],
      textOnly: false,
      scenario: "streaming",
    },
    progress: stream,
  }).then(
    () => false,
    (error) => error === "stopped",
  );
  const previous = passed;
  passed = false;
  await replacement;
  const updated = await invoke("conversation", {
    request: { kind: "read", recipient: "person:1" },
  });
  passed =
    previous &&
    stopped &&
    updated.length === 5 &&
    updated[2].status === "interrupted" &&
    updated[4].body.includes("compare editors") &&
    updated[4].body.includes("include pricing");
} catch {
  passed = false;
} finally {
  await invoke("finish_smoke", { passed });
}
