import { spawn } from "node:child_process";
import process from "node:process";

function run(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: options.cwd ?? process.cwd(),
      stdio: "inherit",
      shell: false,
      env: { ...process.env, ...(options.env ?? {}) },
    });

    let timedOut = false;
    let timer = null;
    if (options.timeoutMs) {
      timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGTERM");
      }, options.timeoutMs);
    }

    child.on("exit", (code, signal) => {
      if (timer) clearTimeout(timer);
      resolve({ code, signal, timedOut });
    });
  });
}

async function main() {
  console.log("==> installing rust target");
  let result = await run("rustup", ["target", "add", "wasm32-wasip1-threads"]);
  if (result.code !== 0) {
    process.exit(result.code ?? 1);
  }

  console.log("==> building via napi-rs cli");
  result = await run("npm", ["run", "build:wasm"]);
  if (result.code !== 0) {
    process.exit(result.code ?? 1);
  }

  const controlArgs = [
    "scripts/stress.mjs",
    "--modules",
    "16384",
    "--items-per-module",
    "64",
    "--unique-values",
    "16384",
    "--repeat",
    "2",
    "--runs",
    "1",
  ];

  const flakyArgs = [
    "scripts/stress.mjs",
    "--modules",
    "16384",
    "--items-per-module",
    "64",
    "--unique-values",
    "16384",
    "--repeat",
    "2",
    "--runs",
    "10",
  ];

  console.log("==> control case: single-threaded");
  result = await run("node", controlArgs, {
    timeoutMs: 15_000,
    env: {
      NODE_NO_WARNINGS: "1",
      RAYON_NUM_THREADS: "1",
    },
  });
  if (result.code !== 0 || result.timedOut) {
    console.error("expected single-threaded control case to complete successfully");
    process.exit(1);
  }

  console.log("==> flaky case: multi-threaded");
  result = await run("node", flakyArgs, {
    timeoutMs: 45_000,
    env: {
      NODE_NO_WARNINGS: "1",
      RAYON_NUM_THREADS: "32",
    },
  });

  if (result.code !== 0 || result.timedOut) {
    console.log(
      `==> reproduced (code=${result.code ?? "null"}, signal=${result.signal ?? "null"}, timedOut=${result.timedOut})`,
    );
    return;
  }

  console.error("did not observe the flaky failure");
  process.exit(1);
}

await main();
