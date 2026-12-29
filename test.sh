set -eu
ffmpeg -loglevel error -f lavfi -i anullsrc -t 2 /tmp/silence.wav -y
ffmpeg -loglevel error -f lavfi -i testsrc2=size=320x240:rate=15 -t 2 /tmp/test.webm -y
python3 -m http.server 8181 -d public >/dev/null 2>&1 &
pid=$!
trap 'kill "$pid"' EXIT
node test.cjs
node scripts/test-reopen.cjs
for f in /tmp/out{1,3}.webm; do
  ffprobe -v error -show_entries stream=codec_type "$f" | grep audio
  ffprobe -v error -show_entries stream=codec_type "$f" | grep video
done
