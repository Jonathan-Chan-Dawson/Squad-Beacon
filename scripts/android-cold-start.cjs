// Exercise either a standalone APK or a dev client (including its activity restart).
const { execFileSync } = require("node:child_process");
const { setTimeout: wait } = require("node:timers/promises");

const [serial, port, count, mode = "guest"] = process.argv.slice(2);
const standalone = port === "release";
const member = mode === "member";
if (
  !/^emulator-\d+$/.test(serial) ||
  (!member && mode !== "guest") ||
  (!standalone && (!/^\d+$/.test(port) || +port < 1 || +port > 65535)) ||
  !/^\d+$/.test(count) ||
  +count < 1 ||
  +count > 200
) {
  throw Error(
    "Usage: node scripts/android-cold-start.cjs emulator-5554 <release|metro-port> 10 [guest|member]",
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

function reportDeviceState() {
  try {
    console.error(adb("shell", "uptime"));
    // Report process names only. Android's event details can include intent data.
    const events = adb("logcat", "-b", "events", "-d", "-t", "1500", "-s", "am_anr", "am_crash");
    const issues = [...events.matchAll(/(am_anr|am_crash)\s*:\s*\[\d+,\d+,([^,\]]+)/g)];
    for (const [, event, name] of issues.slice(-6)) {
      console.error("Recent Android event", event === "am_anr" ? "unresponsive" : "crash", name);
    }
  } catch {
    console.error("Android diagnostics unavailable. Check the emulator connection.");
  }
}

async function launch(previous) {
  adb("shell", "am", "force-stop", app);
  const intent = standalone
    ? [
        "-a", "android.intent.action.MAIN",
        "-c", "android.intent.category.LAUNCHER",
        "-n", app + "/.MainActivity",
      ]
    : ["-a", "android.intent.action.VIEW", "-d", link, app];
  const result = adb("shell", "am", "start", ...(standalone ? ["-W"] : []), ...intent);
  if (/Error:|Error type/.test(result)) throw Error(result);
  const displayTime = result.match(/TotalTime:\s*(\d+)/)?.[1];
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
    const missing = logs.match(/Cannot find native module ['"]([^'"]+)['"]/);
    if (missing) throw Error("Missing native module: " + missing[1]);
    // Production Hermes builds may omit the React startup log. Verify the
    // rendered controls and process lifetime directly in that case.
    if (!standalone && !reactStarted) continue;
    const tree = adb("exec-out", "uiautomator", "dump", "/dev/tty");
    const ready = member
      ? tree.includes("Find overlap") && /See all [1-9]\d* friends?\b/.test(tree)
      : tree.includes("Create account") && tree.includes("Sign in");
    if (!ready || !tree.includes('package="' + app + '"')) continue;
    await wait(1500);
    if (pid() !== current) throw Error("Process exited after rendering");
    return { current, displayTime };
  }
  throw Error(
    standalone || reactStarted
      ? member
        ? "No friend controls. Check for dialogs and sign in with a test account that has friends."
        : "No welcome controls. Check for dialogs and make sure the app is signed out."
      : "React did not start. Check Metro, ADB forwarding and the Android crash log.",
  );
}

async function main() {
  if (adb("shell", "getprop sys.boot_completed") !== "1")
    throw Error("Android is still booting. Wait for the launcher before checking app startup.");
  const focus = adb("shell", "dumpsys window | grep mCurrentFocus || true");
  if (/FallbackHome|Application Not Responding/.test(focus))
    throw Error("Android is stuck on its startup screen or an unresponsive app dialog. Resolve it before measuring launch.");
  console.log(adb("shell", "uptime"));
  let last = pid();
  for (let run = 1; run <= +count; run++) {
    const { current, displayTime } = await launch(last);
    last = current;
    const timing = displayTime ? `, Android display time ${displayTime}ms` : "";
    console.log(`Cold launch ${run}/${count} passed (PID ${last}${timing})`);
  }
}
main().catch((error) => {
  console.error(error.message);
  reportDeviceState();
  process.exitCode = 1;
});
