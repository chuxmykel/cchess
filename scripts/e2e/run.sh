#!/bin/sh
# The Maestro e2e suite on one platform: the backend, the device, Metro and
# the bot server brought up, the flows run, and everything taken down again
# (.maestro/README.md, "Running").
set -eu
cd "$(dirname "$0")/../.."
ROOT=$(pwd)
# shellcheck source=lib.sh
. scripts/e2e/lib.sh

usage() {
  cat <<'EOF'
usage: scripts/e2e/run.sh --platform ios|android [--backend docker|native]
                          [--shard I/N] [flow.yaml ...]

Runs every flow under .maestro/ but the screenshot tour, those given, or
shard I of N's share of them. KEEP=1 leaves the backend up afterwards.
Logs and reports: $E2E_LOG_DIR (.e2e-logs/).
EOF
}

# Sets platform, backend, shard and flows_given.
parse_options() {
  platform='' backend=docker shard=''
  while [ $# -gt 0 ]; do
    case $1 in
      --platform) platform=${2:-}; shift 2 ;;
      --backend) backend=${2:-}; shift 2 ;;
      --shard) shard=${2:-}; shift 2 ;;
      -h | --help) usage; exit 0 ;;
      --) shift; break ;;
      -*) die "unknown option: $1" ;;
      *) break ;;
    esac
  done
  flows_given=$*
}

# The host as the device sees it: the emulator's own 127.0.0.1 is itself.
set_platform() {
  case $platform in
    ios) APP_ID=host.exp.Exponent HOST=127.0.0.1 ;;
    android) APP_ID=host.exp.exponent HOST=10.0.2.2 ;;
    *) usage >&2; exit 2 ;;
  esac
}

log() {
  printf '\n== %s\n' "$*"
}

all_flows() {
  for flow in .maestro/*.yaml; do
    case $flow in */screens-tour.yaml) ;; *) echo "$flow" ;; esac
  done
}

# Every Nth flow, starting at the Ith.
shard_of() {
  awk -v i="${1%/*}" -v n="${1#*/}" '(NR - 1) % n == i - 1'
}

choose_flows() {
  # shellcheck disable=SC2086 # one flow a word
  if [ -n "$flows_given" ]; then printf '%s\n' $flows_given; else all_flows; fi |
    if [ -n "$shard" ]; then shard_of "$shard"; else cat; fi | tr '\n' ' '
}

port_free() {
  ! lsof -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1
}

check_ports_free() {
  for port in "$E2E_API_PORT" "$E2E_METRO_PORT" "$((E2E_METRO_PORT + 2))" "$E2E_BOT_PORT"; do
    port_free "$port" || die "port $port is in use - is another e2e run going?"
  done
}

e2e_stack() {
  "$CCHESS_INFRA_DIR/test/e2e-stack.sh" "$@"
}

start_backend() {
  log "backend ($backend) on 127.0.0.1:$E2E_API_PORT"
  if [ "$backend" = docker ]; then
    e2e_stack up
    e2e_stack check
  else
    scripts/e2e/backend-native.sh up
  fi
}

stop_backend() {
  if [ "$backend" = docker ]; then
    e2e_stack logs >"$E2E_LOG_DIR/backend.log" 2>&1 || true
    e2e_stack down >/dev/null 2>&1 || true
  else
    scripts/e2e/backend-native.sh down >/dev/null 2>&1 || true
  fi
}

running_emulator() {
  adb devices | awk '/^emulator-[0-9]+\tdevice$/ {print $1; exit}'
}

emulator_booted() {
  [ "$(adb -s "$device" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]
}

emulator_online() {
  [ "$(adb -s "$device" get-state 2>/dev/null)" = device ]
}

# The emulator open, or else cchess-e2e booted without a window.
prepare_android() {
  device=$(running_emulator)
  if [ -z "$device" ]; then
    emulator -avd "$AVD" -no-window -no-snapshot-save -no-boot-anim -no-audio \
      >"$E2E_LOG_DIR/emulator.log" 2>&1 &
    started_emulator=1
    adb wait-for-device
    device=$(running_emulator)
  fi
  until emulator_booted; do sleep 2; done
  # A slow emulator's "isn't responding" dialogs cover the app.
  adb -s "$device" shell settings put global hide_error_dialogs 1
}

prepare_ios() {
  device=$(boot_simulator "$IOS_DEVICE")
  turn_off_password_autofill
  turn_off_push_service
}

# Its "Save Password?" sheets are iOS's own, which Maestro can't see to close.
turn_off_password_autofill() {
  xcrun simctl spawn "$device" defaults write com.apple.WebUI AutoFillPasswords -bool NO
  [ "$(xcrun simctl spawn "$device" defaults read com.apple.WebUI AutoFillPasswords)" = 0 ] ||
    die "couldn't turn password AutoFill off on $device"
}

# A fresh simulator's apsd logs hundreds of thousands of lines a minute,
# starving the app and Maestro on a hosted runner.
turn_off_push_service() {
  xcrun simctl spawn "$device" launchctl disable system/com.apple.apsd 2>/dev/null || true
  xcrun simctl spawn "$device" launchctl bootout system/com.apple.apsd 2>/dev/null || true
}

has_expo_go() {
  if [ "$platform" = android ]; then
    adb -s "$device" shell pm list packages "$APP_ID" | grep -q "$APP_ID"
  else
    xcrun simctl get_app_container "$device" "$APP_ID" >/dev/null 2>&1
  fi
}

# Expo's CLI installs Expo Go as it opens a project: from an instance of
# its own, stopped once it's in, since that opening can time out on a slow
# simulator and take Metro down with it.
install_expo_go() {
  CI=1 npx expo start --"$platform" --port "$((E2E_METRO_PORT + 1))" \
    >>"$E2E_LOG_DIR/expo-go-install.log" 2>&1 &
  installer_pid=$!
  installed=
  if wait_until 150 2 "$installer_pid" has_expo_go; then installed=1; fi
  pkill -P "$installer_pid" 2>/dev/null || true
  stop_process "$installer_pid"
  installer_pid=
  [ -n "$installed" ]
}

# Three tries: its download can time out on a hosted runner.
ensure_expo_go() {
  has_expo_go && return
  log "Expo Go onto $device"
  for attempt in 1 2 3; do
    install_expo_go && return
    echo "Expo Go didn't install (try $attempt of 3)"
  done
  echo "Expo Go never installed on $device:" >&2
  tail -30 "$E2E_LOG_DIR/expo-go-install.log" >&2
  exit 1
}

# A production bundle, not minified, behind metro-cache.js, on the port
# after Expo Go's installer's (.maestro/README.md, "In CI").
start_metro() {
  log "metro on $E2E_METRO_PORT"
  if [ -n "${E2E_METRO_TMPDIR:-}" ]; then
    mkdir -p "$E2E_METRO_TMPDIR"
    export TMPDIR="$E2E_METRO_TMPDIR" # where Metro keeps its cache
  fi
  metro_port=$((E2E_METRO_PORT + 2))
  CI=1 npx expo start --no-dev --port "$metro_port" >"$E2E_LOG_DIR/metro.log" 2>&1 &
  metro_pid=$!
  METRO_PORT="$metro_port" node scripts/e2e/metro-cache.js >"$E2E_LOG_DIR/metro-cache.log" 2>&1 &
  cache_pid=$!
}

# From the manifest Expo Go reads: its bundle has settings of its own
# (lazy, Hermes bytecode), and any other address is another bundle.
launch_bundle_url() {
  curl -fsS -H "expo-platform: $platform" \
    -H "Accept: application/expo+json,application/json" \
    "http://127.0.0.1:$E2E_METRO_PORT/" 2>/dev/null | python3 -I -c '
import json, sys
from urllib.parse import urlsplit, urlunsplit
url = urlsplit(json.load(sys.stdin)["launchAsset"]["url"])
print(urlunsplit(url._replace(netloc="127.0.0.1:" + str(url.port))))' 2>/dev/null
}

bundle_built() {
  url=$(launch_bundle_url) && curl -fsS -o /dev/null "$url" 2>/dev/null
}

# Ahead of the first flow, which would otherwise wait minutes on it.
build_bundle() {
  wait_until 150 2 "$metro_pid" bundle_built && return
  echo "Metro never bundled the app:" >&2
  tail -30 "$E2E_LOG_DIR/metro.log" >&2
  exit 1
}

bot_server_up() {
  curl -s -o /dev/null "http://127.0.0.1:$E2E_BOT_PORT/"
}

# The simulator too: it opens the app's link there for the iOS flows.
start_bot_server() {
  log "bot server on $E2E_BOT_PORT"
  EXPO_PUBLIC_SERVER_URL="http://127.0.0.1:$E2E_API_PORT" E2E_SIMULATOR="$device" \
    node scripts/e2e/bot-server.js >"$E2E_LOG_DIR/bot-server.log" 2>&1 &
  bot_pid=$!
  wait_until 30 1 "$bot_pid" bot_server_up || die "the bot server never answered: $(tail -5 "$E2E_LOG_DIR/bot-server.log")"
}

# with_deadline <seconds> <command...>: a Maestro session that hangs fails
# its own batch, not the job's whole hour.
with_deadline() {
  limit=$1
  shift
  "$@" &
  pid=$!
  # Its output kept off the run's: a CI step waits for that to close.
  (sleep "$limit" && kill "$pid" 2>/dev/null &&
    echo "stopped after ${limit}s: $*" >>"$E2E_LOG_DIR/stopped.log") \
    </dev/null >/dev/null 2>&1 &
  watcher=$!
  wait "$pid"
  code=$?
  pkill -P "$watcher" 2>/dev/null || true
  stop_process "$watcher"
  [ ! -s "$E2E_LOG_DIR/stopped.log" ] || cat "$E2E_LOG_DIR/stopped.log" >&2
  : >"$E2E_LOG_DIR/stopped.log"
  return "$code"
}

report_prefix() {
  echo "$E2E_LOG_DIR/report-$platform${shard:+-${shard%/*}}-$1"
}

# Two minutes a flow, at least twenty.
batch_timeout() {
  limit=$(($1 * 120))
  [ "$limit" -ge 1200 ] || limit=1200
  echo "${E2E_BATCH_TIMEOUT:-$limit}"
}

# run_batch <attempt> <batch> <flow...>
run_batch() {
  attempt=$1 batch=$2
  shift 2
  with_deadline "$(batch_timeout $#)" maestro --device "$device" test "$@" \
    -e "APP_ID=$APP_ID" \
    -e "METRO_URL=exp://$HOST:$E2E_METRO_PORT" \
    -e "BOT_URL=http://127.0.0.1:$E2E_BOT_PORT" \
    --format junit \
    --output "$(report_prefix "$attempt")-$batch.xml" \
    --test-output-dir "$E2E_LOG_DIR/maestro"
}

# run_flows <attempt> <flow...>: $E2E_MAESTRO_BATCH flows (all, unless set)
# to a Maestro session - on a hosted runner a long one stops answering.
run_flows() {
  attempt=$1
  shift
  batch_size=${E2E_MAESTRO_BATCH:-0}
  [ "$batch_size" -gt 0 ] || batch_size=$#
  batch=0 status=0
  while [ $# -gt 0 ]; do
    batch=$((batch + 1)) these='' n=0
    while [ $# -gt 0 ] && [ "$n" -lt "$batch_size" ]; do
      these="$these $1" n=$((n + 1))
      shift
    done
    # The emulator can drop off adb for a moment.
    if [ "$platform" = android ]; then wait_until 60 2 "" emulator_online || true; fi
    # shellcheck disable=SC2086 # one flow a word
    run_batch "$attempt" "$batch" $these || status=1
  done
  return "$status"
}

# not_passed <attempt> <flow...>: those the attempt's reports don't show
# passed - failed, or never run.
not_passed() {
  reports="$(report_prefix "$1")-"
  shift
  python3 -I - "$reports" "$@" <<'PY'
import glob, sys, xml.etree.ElementTree as ET
prefix, *flows = sys.argv[1:]
passed = set()
for report in glob.glob(prefix + "*.xml"):
    for case in ET.parse(report).iter("testcase"):
        if not any(child.tag in ("failure", "error") for child in case):
            passed.add(case.get("file"))
print(" ".join(flow for flow in flows if flow not in passed))
PY
}

# A flow that failed runs once more, and fails the run only if it fails
# again (.maestro/README.md, "In CI"). Nothing to run again means Maestro
# failed apart from any flow.
rerun_failed_flows() {
  [ "${E2E_RERUN:-1}" = 1 ] || exit 1
  # shellcheck disable=SC2086 # one flow a word
  again=$(not_passed 1 $flows)
  [ -n "$again" ] || exit 1
  log "running again, once: $again"
  # shellcheck disable=SC2086
  run_flows 2 $again
}

started_emulator='' installer_pid='' metro_pid='' cache_pid='' bot_pid='' device=''
cleanup() {
  for pid in "$bot_pid" "$installer_pid" "$metro_pid" "$cache_pid"; do stop_process "$pid"; done
  if [ -n "$started_emulator" ]; then adb -s "$device" emu kill >/dev/null 2>&1 || true; fi
  [ "${KEEP:-}" = 1 ] || stop_backend
}

parse_options "$@"
set_platform
export E2E_API_PORT="${E2E_API_PORT:-3100}"
export E2E_METRO_PORT="${E2E_METRO_PORT:-8091}"
export E2E_BOT_PORT="${E2E_BOT_PORT:-4100}"
export E2E_LOG_DIR="${E2E_LOG_DIR:-$ROOT/.e2e-logs}"
export CCHESS_INFRA_DIR="${CCHESS_INFRA_DIR:-$ROOT/../cchess-infra}"
export CCHESS_BE_DIR="${CCHESS_BE_DIR:-$ROOT/../cchess-be}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$HOME/.maestro/bin:$PATH"
export EXPO_PUBLIC_SERVER_URL="http://$HOST:$E2E_API_PORT" # built into the app
AVD="${E2E_AVD:-cchess-e2e}"
IOS_DEVICE="${E2E_IOS_DEVICE:-iPhone 18 Pro}"
mkdir -p "$E2E_LOG_DIR"

flows=$(choose_flows)
case $flows in
  *[!\ ]*) ;;
  *) echo "no flows in ${shard:+shard $shard of }this run" && exit 0 ;;
esac

trap cleanup EXIT
trap 'exit 130' INT TERM
check_ports_free
start_backend
log "device ($platform)"
"prepare_$platform"
echo "using $device"
ensure_expo_go
start_metro
build_bundle
start_bot_server
log "flows on $platform${shard:+, shard $shard}"
# shellcheck disable=SC2086 # one flow a word
run_flows 1 $flows || rerun_failed_flows
