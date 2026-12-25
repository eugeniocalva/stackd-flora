# trial <step>: starts the app on the pretend iPhone, lets trial.js do that step, and waits for its report.
trial() {
  REPORT=""
  echo "$(date +%T) $1 starts"
  xcrun simctl launch --terminate-running-process "$DEVICE" com.stackd.flora -CapacitorStorage.trial "$1"
  # Asked once, because some days one question to the simulator takes minutes. An update moves this folder.
  DATA="$(xcrun simctl get_app_container "$DEVICE" com.stackd.flora data)"
  END=$((SECONDS + 1500)) # one slow day it took 19 minutes until the app could say what was wrong
  while [ "$SECONDS" -lt "$END" ]; do
    REPORT="$(cat "$DATA/Library/trial-$1.txt" 2> /dev/null || true)"
    [ -z "$REPORT" ] || break
    sleep 1
  done
  xcrun simctl io "$DEVICE" screenshot "pictures/$1.png" || true
  echo "$(date +%T) $1: $REPORT"
  case "$REPORT" in ok*) ;; *) echo "::error::$1: ${REPORT:-the trial never finished}"; exit 1 ;; esac
}
