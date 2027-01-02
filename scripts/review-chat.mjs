import { spawn } from "node:child_process";
import { createServer } from "vite";
import { once } from "node:events";

const smoke = process.argv.includes("--smoke");
const port = smoke ? 1432 : 1431;
const server = await createServer({
  envDir: false,
  optimizeDeps: { entries: ["index.html"], include: ["react/jsx-dev-runtime"] },
  cacheDir: smoke
    ? "node_modules/.vite-chat-smoke"
    : "node_modules/.vite-chat-review",
  plugins: smoke
    ? [
        {
          name: "review-smoke",
          transformIndexHtml: () => [
            {
              tag: "script",
              attrs: { type: "module", src: "/tests/native-chat-smoke.mjs" },
            },
          ],
        },
      ]
    : [],
  server: { host: "127.0.0.1", port, strictPort: true, open: false },
});
try {
  await server.listen();
  const child = spawn(
    "cargo",
    [
      "run",
      "--manifest-path",
      "src-tauri/Cargo.toml",
      "--features",
      "chat-review",
      "--example",
      smoke ? "chat-smoke" : "chat-review",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        PF_CHAT_SMOKE: smoke ? "1" : "0",
        TAURI_CONFIG: JSON.stringify({
          identifier: smoke
            ? "com.pocketfirm.chatsmoke"
            : "com.pocketfirm.chatreview",
          build: { devUrl: "http://127.0.0.1:" + port },
          ...(smoke && { app: { windows: [{ visible: false }] } }),
        }),
      },
    },
  );
  const [code] = await once(child, "exit");
  process.exitCode = code ?? 1;
} finally {
  await server.close();
}
