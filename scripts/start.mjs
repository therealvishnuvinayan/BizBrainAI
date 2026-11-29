import { cpSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = `${root}.next/standalone`;
if (!existsSync(`${output}/server.js`)) {
  console.error("Run npm run build before starting the production server.");
  process.exit(1);
}
// Next's standalone output deliberately excludes these static directories.
cpSync(`${root}public`, `${output}/public`, { recursive: true });
cpSync(`${root}.next/static`, `${output}/.next/static`, { recursive: true });
const args = process.argv.slice(2);
function option(flag, fallback) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : fallback;
}
const child = spawn(process.execPath, [`${output}/server.js`], {
  stdio: "inherit",
  env: {
    ...process.env,
    HOSTNAME: option("--hostname", "127.0.0.1"),
    PORT: option("--port", process.env.PORT || "3000"),
  },
});
child.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code || 0;
});
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
