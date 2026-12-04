# shellcheck shell=sh
# Sourced by the e2e and demo scripts.

die() {
  echo "$*" >&2
  exit 1
}

# wait_until <tries> <seconds apart> <pid, or ""> <command...>: runs the
# command until it succeeds. Fails after <tries>, or once the process
# it's waiting on has exited.
wait_until() {
  wait_tries=$1 wait_pause=$2 wait_pid=$3
  shift 3
  while ! "$@"; do
    wait_tries=$((wait_tries - 1))
    [ "$wait_tries" -gt 0 ] || return 1
    [ -z "$wait_pid" ] || kill -0 "$wait_pid" 2>/dev/null || return 1
    sleep "$wait_pause"
  done
}

stop_process() {
  [ -z "$1" ] || kill "$1" 2>/dev/null || true
}

booted_simulator() {
  xcrun simctl list devices booted -j | python3 -I -c '
import json, sys
booted = [d for ds in json.load(sys.stdin)["devices"].values() for d in ds if d["state"] == "Booted"]
print(booted[0]["udid"] if booted else "")'
}

# On the newest iOS that has one: CI's image has the same phone on several.
simulator_named() {
  xcrun simctl list devices available -j | python3 -I -c '
import json, re, sys
devices = json.load(sys.stdin)["devices"]
def version(runtime):
    return [int(n) for n in re.findall(r"\d+", runtime.rsplit(".", 1)[-1])]
found = [d for runtime in sorted(devices, key=version, reverse=True)
         for d in devices[runtime] if d["name"] == sys.argv[1]]
print(found[0]["udid"] if found else "")' "$1"
}

# Prints the booted simulator's UDID, booting one named $1 if none is.
boot_simulator() {
  sim=$(booted_simulator)
  if [ -z "$sim" ]; then
    sim=$(simulator_named "$1")
    [ -n "$sim" ] || die "no booted simulator, and no '$1' to boot"
    xcrun simctl boot "$sim" >/dev/null
  fi
  xcrun simctl bootstatus "$sim" -b >/dev/null
  echo "$sim"
}
