// Exercise the dev-client cold launch path, including its activity restart.
const { execFileSync } = require("node:child_process");
const { setTimeout: wait } = require("node:timers/promises");

const [serial, port, count] = process.argv.slice(2);
if (
  !/^emulator-\d+$/.test(serial) ||
  !/^\d+$/.test(port) ||
  +port < 1 ||
  +port > 65535 ||
  !/^\d+$/.test(count) ||
  +count < 1 ||
  +count > 200
) {
  throw Error(
    "Usage: node scripts/android-cold-start.cjs emulator-5554 8081 10",
  );
}
const app = "com.squadbeacon.app";
const server = encodeURIComponent("http://127.0.0.1:" + port);
const link = "exp+squad-beacon://expo-development-client/?url=" + server;
function adb(...args) {
  return execFileSync("adb", ["-s", serial, ...args], {
    encoding: "utf8",
    timeout: 30000,
    maxBuffer: 8 * 1024 * 1024,
  }).trim();
}
function pid() {
  return adb("shell", "pidof " + app + " || true");
}

async function launch(previous) {
  adb("shell", "am", "force-stop", app);
  adb(
    "shell",
    "am",
    "start",
    "-a",
    "android.intent.action.VIEW",
    "-d",
    link,
    app,
  );
  // Allow slow emulators to finish loading the development bundle.
  const deadline = Date.now() + 240000;
  let current;
  let reactStarted = false;
  while (Date.now() < deadline) {
    await wait(1200);
    const next = pid();
    if (current && next !== current)
      throw Error("App process exited during startup");
    if (!next || next === previous) continue;
    current = next;
    const logs = adb(
      "logcat",
      "-d",
      "--pid=" + current,
      "ReactNativeJS:I",
      "libc:F",
      "AndroidRuntime:E",
      "*:S",
    );
    if (/Fatal signal|FATAL EXCEPTION/.test(logs))
      throw Error("Native crash in process " + current);
    reactStarted ||= logs.includes('Running "main"');
    if (!reactStarted) continue;
    const tree = adb("exec-out", "uiautomator", "dump", "/dev/tty");
    if (
      !tree.includes('package="' + app + '"') ||
      !tree.includes("Create account") ||
      !tree.includes("Sign in")
    )
      continue;
    await wait(1500);
    if (pid() !== current) throw Error("Process exited after rendering");
    return current;
  }
  throw Error(
    reactStarted
      ? "No welcome controls. Check for dialogs and make sure the app is signed out."
      : "React did not start. Check Metro, ADB forwarding and the Android crash log.",
  );
}

async function main() {
  let last = pid();
  for (let run = 1; run <= +count; run++) {
    last = await launch(last);
    console.log(`Cold launch ${run}/${count} passed (PID ${last})`);
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
