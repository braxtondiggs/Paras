#!/usr/bin/env bash
# Drive the Paras debug build on the local Android emulator.
# Usage: emu.sh <command> [args]   (run from the repo root; see SKILL.md for the workflow)
set -euo pipefail

PKG=com.cymbit.paras
ACTIVITY=.MainActivity
AVD=${EMU_AVD:-pixel36}
OUT=${EMU_OUT:-${TMPDIR:-/tmp}/paras-emu}
export ANDROID_HOME=${EMU_ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}
# Gradle 8.14 fails on the default JDK 27 ("Unsupported class file major version 71"); build with 21.
GRADLE_JAVA_HOME=${EMU_JAVA_HOME:-/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home}
APK=android/app/build/outputs/apk/debug/app-debug.apk
ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT"
mkdir -p "$OUT"

die() { echo "error: $*" >&2; exit 1; }
booted() { [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; }

# Prints "text|content-desc|centerX|centerY|checked" for every app node that has a label.
# uiautomator dump fails now and then while the WebView is animating ("could not get idle state"), so retry.
ui_nodes() {
  local out
  for _ in 1 2 3 4; do
    out=$(ui_nodes_once 2>/dev/null || true)
    [ -n "$out" ] && { echo "$out"; return 0; }
    sleep 1
  done
  return 1
}

ui_nodes_once() {
  adb shell rm -f /sdcard/ui.xml
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || return 1
  adb shell cat /sdcard/ui.xml | python3 -I -c '
import re, sys, xml.etree.ElementTree as ET
root = ET.fromstring(sys.stdin.read())
for n in root.iter("node"):
    if n.get("package") != "'"$PKG"'": continue
    text, desc = n.get("text", ""), n.get("content-desc", "")
    if not (text or desc): continue
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds", "[0,0][0,0]")))
    if x2 <= x1 or y2 <= y1: continue  # hidden or off-screen
    checked = n.get("checked")
    print(f"{text}|{desc}|{(x1+x2)//2}|{(y1+y2)//2}|{checked}")
'
}

cmd=${1:-help}; shift || true
case "$cmd" in
  build)
    # Production web build -> cap sync -> debug APK. Reports native files that sync changed.
    npx ng build --configuration production
    npx cap sync android
    git status --short -- android
    (cd android && JAVA_HOME=$GRADLE_JAVA_HOME ./gradlew assembleDebug -q)
    ls -l "$APK"
    ;;
  boot)
    if ! adb devices | grep -q '^emulator-'; then
      nohup "$ANDROID_HOME/emulator/emulator" -avd "$AVD" -no-audio -no-boot-anim -gpu auto >"$OUT/emulator.log" 2>&1 &
    fi
    for _ in $(seq 1 100); do booted && break; sleep 3; done
    booted || die "emulator did not boot (see $OUT/emulator.log)"
    echo "booted: $(adb shell getprop ro.build.version.release | tr -d '\r') (API $(adb shell getprop ro.build.version.sdk | tr -d '\r'))"
    ;;
  install)
    [ -f "$APK" ] || die "no APK at $APK; run: emu.sh build"
    adb install -r "$APK" | tail -1
    ;;
  launch)
    # Cold start, then wait until the WebView shows labelled app content (the splash has none).
    adb shell am force-stop "$PKG"
    adb logcat -c
    adb shell am start -W -n "$PKG/$ACTIVITY" >/dev/null
    for _ in $(seq 1 30); do
      if ui_nodes_once 2>/dev/null | grep -q .; then sleep 2; echo "app ready"; exit 0; fi
      sleep 1
    done
    die "app content never appeared (still on the splash?); check: emu.sh logs"
    ;;
  shot)
    # Screenshot to $OUT/<name>.png and print the absolute path to Read.
    name=${1:-shot-$(date +%H%M%S)}
    adb exec-out screencap -p >"$OUT/$name.png"
    echo "$OUT/$name.png"
    ;;
  ui)
    # Labelled elements with tap centers; optional case-insensitive filter.
    if [ $# -gt 0 ]; then ui_nodes | grep -i -- "$1" || true; else ui_nodes; fi
    ;;
  tap)
    adb shell input tap "$1" "$2"
    ;;
  tap-text)
    # Tap the first element whose text or content-desc contains the argument (case-insensitive).
    [ $# -gt 0 ] || die "usage: emu.sh tap-text <text>"
    line=$(ui_nodes | grep -i -m1 -- "$1" || true)
    [ -n "$line" ] || die "no element matching '$1' (try: emu.sh ui)"
    IFS='|' read -r text desc x y _ <<<"$line"
    adb shell input tap "$x" "$y"
    echo "tapped '${text:-$desc}' at $x,$y"
    ;;
  back)
    adb shell input keyevent KEYCODE_BACK
    ;;
  prefs)
    # Capacitor Preferences (darkMode, intro, token, settings...). Optional key filter.
    xml=$(adb shell run-as "$PKG" cat shared_prefs/CapacitorStorage.xml)
    if [ $# -gt 0 ]; then grep -- "name=\"$1\"" <<<"$xml" || echo "(no $1)"; else echo "$xml"; fi
    ;;
  logs)
    # WebView console + Capacitor plugin calls since the last launch; optional extra filter.
    if [ $# -gt 0 ]; then
      adb logcat -d | grep -E 'Capacitor/Console|Capacitor: callback|AndroidRuntime' | grep -i -- "$1" || true
    else
      adb logcat -d | grep -E 'Capacitor/Console|Capacitor: callback|AndroidRuntime' | tail -60
    fi
    ;;
  night)
    # System (not app) dark mode: yes | no
    adb shell cmd uimode night "${1:?usage: emu.sh night yes|no}"
    ;;
  rotate)
    # Landscape and back: forces a configuration change, then restores auto-rotate.
    adb shell settings put system accelerometer_rotation 0
    adb shell settings put system user_rotation 1; sleep 3
    adb shell settings put system user_rotation 0; sleep 5  # the WebView repaints the lower half late
    adb shell settings put system accelerometer_rotation 1
    ;;
  offline)
    adb shell cmd connectivity airplane-mode "${1:?usage: emu.sh offline enable|disable}"
    ;;
  help|*)
    sed -n '2,3p' "$0"
    echo "commands: build boot install launch shot [name] ui [filter] tap X Y tap-text TEXT back prefs [key] logs [filter] night yes|no rotate offline enable|disable"
    echo "screenshots go to \$EMU_OUT (now: $OUT)"
    ;;
esac
