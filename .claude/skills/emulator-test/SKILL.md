---
name: emulator-test
description: Build the debug APK, boot the local Android emulator and test a feature or fix in the running app, step by step against its acceptance criteria, with screenshots as evidence. Use when asked to test, verify or check a change, issue or PR on the emulator or "on device".
argument-hint: "[issue-number | what to test] [--no-build]"
allowed-tools: Bash(.claude/skills/emulator-test/scripts/emu.sh *), Bash(adb *), Bash(git diff*), Bash(git log*), Bash(git status*), Read, mcp__forgejo__issue__get_by_index, mcp__forgejo__issue__comment_list, mcp__mobile__*
---

# Test a feature or fix on the Android emulator

Target: $ARGUMENTS

Every device action goes through `.claude/skills/emulator-test/scripts/emu.sh <command>`, run from the repo root.
Set `EMU_OUT` to the session scratchpad on each call so screenshots land there, e.g.
`EMU_OUT=<scratchpad>/emu .claude/skills/emulator-test/scripts/emu.sh shot dark-home`. Run `emu.sh help` for the
full command list. The defaults (AVD `pixel36` on Android 16, Homebrew SDK, JDK 21 for Gradle) suit this Mac; override
them with `EMU_AVD`, `EMU_ANDROID_HOME` and `EMU_JAVA_HOME`.

## 1. Work out what to test

- **Issue number**: read the issue and all its comments from Forgejo (owner `braxton`, repo `Paras`). Its "Done when"
  checklist is the test plan; keep only the items you can see on a device. Unit-test, lint and build items belong to the
  normal checks.
- **Description**: turn it into concrete cases.
- **Nothing given**: use the current branch's change (`git log master..HEAD`, `git diff master...HEAD`, plus any
  uncommitted diff) and work out what a user would see differently.

Write the cases down before touching the device. For each case note the starting state, the action and the expected
result. Always add a case confirming that the unchanged path still behaves as before (light mode while testing a
dark-mode fix, online while testing offline handling, and so on).

## 2. Build and install

1. `emu.sh boot`: starts the emulator if it isn't running and waits for boot. It can take a minute or two.
2. `emu.sh build`: production web build, `cap sync android`, `assembleDebug`. It prints any native files the sync
   changed; report those. Skip this step when `--no-build` was passed and the APK is newer than the change.
3. `emu.sh install`, then `emu.sh launch`. Launch is a cold start that waits until the splash is gone. If it reports
   the app never appeared, check `emu.sh logs` before retrying.

## 3. Drive the app and check each case

- Find what to tap with `emu.sh ui [filter]` (labels with tap centers), then `emu.sh tap-text "<label>"` or `emu.sh tap X Y`.
  The mobile MCP (device id `pixel36`) also works: `mobile_list_elements_on_screen` and `mobile_batch_commands`.
- **Let a page settle before tapping it.** Wait about 5 s after navigating before tapping a form control. Settings
  fills in its values from the stored settings after the page opens, and an earlier tap races with that: it can toggle
  against a stale value or be overwritten.
  - The `checked` column from `emu.sh ui` isn't reliable for Ionic controls inside the WebView. Confirm a toggle took
    effect with `emu.sh prefs` or `emu.sh logs`, and with a screenshot.
- **Evidence for every case:** take `emu.sh shot <case-name>`, then **Read the PNG** and judge it yourself.
  - If a screenshot shows something unexpected, wait 2–3 s and shoot again before concluding anything. Transitions,
    rotations and theme changes are often caught mid-frame.
- Read the state behind the UI:
  - `emu.sh prefs [key]` for persisted Preferences, such as `darkMode` or `intro`.
  - `emu.sh logs [filter]` for WebView console errors and the plugin calls that were made, e.g. `SystemBars`.
  - A plugin call in the logs is stronger evidence than a screenshot alone.
- Useful setups:
  - `emu.sh night yes|no` sets the *system* theme, which is separate from the app's own Dark Mode toggle.
  - `emu.sh rotate` forces a configuration change.
  - `emu.sh offline enable|disable` toggles airplane mode.
  - `emu.sh launch` again gives a cold start, which checks that persisted state is applied.

### Don't
- Don't tap **Support Development** or **Rate Us**. They open Play Billing or the Play Store, which can't be completed
  on the emulator and leave the app in the background.
- Don't clear app data (`pm clear`) unless the case needs a first-run state. It creates a new anonymous Firebase user
  and drops the push token. Say so if you do it.
- Anything done through the app's own UI is allowed, including actions that save to Firestore, such as toggling a
  setting. Mention those writes in the report. Writing production data or sending notifications from outside the app,
  through the Firebase MCP or scripts, still needs asking first.
- Don't treat the emulator as proof of Play Billing, Rate Us, notch or gesture edge-to-edge layout, or on-time FCM
  delivery. Those need a real phone; list them as not tested. If FCM messages don't arrive after a fresh boot, run
  `emu.sh offline enable`, wait, then `emu.sh offline disable` to reconnect the stale socket.

## 4. Clean up

Put back anything you changed so the next run starts clean:
- system night mode (`emu.sh night no`)
- the app's own settings you toggled, through the UI
- airplane mode
- display density

Leave the emulator running unless asked to shut it down.

## 5. Report

A table with one row per case: what was checked, pass or fail, and the absolute screenshot path. Then:
- failures with the evidence: screenshot, logs, prefs
- anything that looked wrong but recovered, such as a one-frame flash
- what couldn't be tested on the emulator, and the Android version tested

Don't commit, push or open a PR from this skill. Visual changes need the user's OK on the screenshots first.
