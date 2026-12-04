#!/bin/sh
# The README's demo GIFs and screenshots, recorded afresh from the flows in
# .maestro/demo/ on the iOS Simulator (.maestro/README.md, "The README's
# demo"). Signs the simulator out of any account, as the e2e suite does.
#
#   scripts/demo/record.sh
set -eu
cd "$(dirname "$0")/../.."
ROOT=$(pwd)
# shellcheck source=../e2e/lib.sh
. scripts/e2e/lib.sh

out=$ROOT/docs/media
logs=${E2E_LOG_DIR:-$ROOT/.e2e-logs/demo}

dress_simulator() {
  xcrun simctl ui "$device" appearance dark
  xcrun simctl status_bar "$device" override --time 9:41 --dataNetwork wifi \
    --wifiBars 3 --cellularMode active --cellularBars 4 \
    --batteryState charged --batteryLevel 100
}

# iOS 27's lock screen crashes over and over on the simulator, each crash a
# macOS dialog over the recording.
turn_off_posterboard() {
  xcrun simctl spawn "$device" launchctl disable "user/$(id -u)/com.apple.PosterBoard" 2>/dev/null || true
  xcrun simctl spawn "$device" launchctl bootout "user/$(id -u)/com.apple.PosterBoard" 2>/dev/null || true
}

# play first: review is of the game it wins. The first Maestro session on a
# freshly booted simulator can take minutes to start its driver.
run_demo_flows() {
  MAESTRO_DRIVER_STARTUP_TIMEOUT=${MAESTRO_DRIVER_STARTUP_TIMEOUT:-240000} \
    E2E_LOG_DIR=$logs scripts/e2e/run.sh --platform ios \
    .maestro/demo/play.yaml \
    .maestro/demo/review.yaml \
    .maestro/demo/analysis.yaml \
    .maestro/demo/shots-account.yaml \
    .maestro/demo/shots-social.yaml \
    .maestro/demo/shots-tools.yaml
}

# Sorted, so a flow run again (run.sh retries a failure) leaves its newest.
artifacts() {
  find "$logs/maestro" -path "*/$1/*" | sort
}

save_gifs() {
  artifacts startRecording | grep '\.mp4$' | while read -r video; do
    gif="$out/$(basename "$video" .mp4).gif"
    scripts/demo/to-gif.sh "$video" "$gif"
    echo "$gif"
  done
}

save_screenshots() {
  mkdir -p "$out/screenshots"
  artifacts takeScreenshot | grep '\.png$' | while read -r shot; do
    png="$out/screenshots/$(basename "$shot")"
    sips --resampleWidth 600 "$shot" --out "$png" >/dev/null
    echo "$png"
  done
}

rm -rf "$logs"
device=$(boot_simulator "${IOS_DEVICE:-iPhone 18 Pro}")
dress_simulator
turn_off_posterboard
run_demo_flows
save_gifs
save_screenshots
