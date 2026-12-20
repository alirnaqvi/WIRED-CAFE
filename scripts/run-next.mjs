import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "./load-env.mjs";

loadEnvFile();

const command = process.argv[2];
if (command !== "dev" && command !== "start") {
  console.error("Use: node scripts/run-next.mjs dev|start");
  process.exit(1);
}

const env = { ...process.env };
if (command === "dev") delete env.DATABASE_URL;

if (command === "start") {
  const url = env.DATABASE_URL?.trim() ?? "";
  if (!url) {
    console.error("Add the Neon connection string to a file named .env in this folder:");
    console.error("DATABASE_URL=postgresql://...");
    process.exit(1);
  }
  const code = await new Promise((resolve) => {
    const child = spawn(process.execPath, [fileURLToPath(new URL("./migrate.mjs", import.meta.url))], {
      stdio: "inherit",
      env,
    });
    child.on("exit", (status) => resolve(status ?? 1));
  });
  if (code !== 0) process.exit(code);
}

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, command, "-H", "127.0.0.1", "-p", "4471"], {
  stdio: "inherit",
  env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
