import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const python = process.env.API_PYTHON || `${root}apps/api/.venv/bin/python`;
if (!existsSync(python)) {
  console.error(
    "Set up the Python environment first. See README.md → Quick start.",
  );
  process.exit(1);
}
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  process.exitCode = code;
}
function launch(command, args, options) {
  const child = spawn(command, args, { stdio: "inherit", ...options });
  children.push(child);
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => stop(code || 0));
  return child;
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
launch(
  python,
  [
    "-m",
    "uvicorn",
    "bizbrain_api.main:app",
    "--host",
    "127.0.0.1",
    "--port",
    "8000",
  ],
  {
    cwd: `${root}apps/api`,
    env: { ...process.env, DATA_SOURCE: "sample" },
  },
);
launch(
  process.execPath,
  [`${root}node_modules/next/dist/bin/next`, "dev", "--hostname", "127.0.0.1"],
  {
    cwd: root,
    env: { ...process.env, BIZBRAIN_API_URL: "http://127.0.0.1:8000" },
  },
);
