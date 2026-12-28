# trial <step>: starts the app on the pretend iPhone, lets trial.js do that step, and waits for its report.
# Its files are read from the Mac's own disk, because some days the simulator does not answer for half an hour.
APPS="$HOME/Library/Developer/CoreSimulator/Devices/$DEVICE/data/Containers/Data/Application"
newest() { ls -t "$APPS"/*/Library/"$1" 2> /dev/null | head -1; }

# Every half minute: how far the app is, and what keeps the Mac busy. Else a stall says nothing about its cause.
busy() {
  while sleep 30; do
    SOFAR="$(newest "trial-$1.sofar")"
    echo "$(date +%T) $1 so far: $([ -z "$SOFAR" ] || tail -c 160 "$SOFAR")"
    echo "  load $(sysctl -n vm.loadavg), swap $(sysctl -n vm.swapusage), $(memory_pressure -Q | tail -1)"
    echo "  $(ps -Acr -o pcpu= -o rss= -o comm= | head -8 | awk '{ printf "%s%% %d MB %s; ", $1, $2 / 1024, $3 }')"
  done
}

trial() {
  REPORT=""
  echo "$(date +%T) $1 starts"
  busy "$1" &
  BUSY=$!
  trap 'kill "$BUSY" 2> /dev/null || true' EXIT
  xcrun simctl launch --terminate-running-process "$DEVICE" com.stackd.flora -CapacitorStorage.trial "$1"
  echo "$(date +%T) $1 is open"
  END=$((SECONDS + 1500)) # one slow day it took 19 minutes until the app could say what was wrong
  while [ "$SECONDS" -lt "$END" ]; do
    FILE="$(newest "trial-$1.txt")"
    [ -z "$FILE" ] || REPORT="$(cat "$FILE" 2> /dev/null || true)"
    [ -z "$REPORT" ] || break
    sleep 1
  done
  kill "$BUSY" 2> /dev/null || true
  DATA="${FILE%/Library/*}"
  echo "$(date +%T) $1: $REPORT"
  perl -e 'alarm 120; exec @ARGV' xcrun simctl io "$DEVICE" screenshot "pictures/$1.png" || true
  case "$REPORT" in ok*) ;; *) echo "::error::$1: ${REPORT:-the trial never finished}"; exit 1 ;; esac
}
