#!/bin/bash
# Double click this on a Mac to run the game.
# It serves this folder on this computer only and opens Chrome.
cd "$(dirname "$0")" || exit 1
PORT=8228
echo "Game:    http://localhost:$PORT/GAMEGAME/"
echo "Trainer: http://localhost:$PORT/TRAINER/"
echo "Leave this window open while you play. Press Control C to stop."
(sleep 1; open -a "Google Chrome" "http://localhost:$PORT/GAMEGAME/" 2>/dev/null || open "http://localhost:$PORT/GAMEGAME/") &
# Same as python3 -m http.server, but tells the browser not to keep old
# copies of files, so a newly trained model shows up on reload.
python3 - "$PORT" <<'PY'
import http.server, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), NoCache).serve_forever()
PY
