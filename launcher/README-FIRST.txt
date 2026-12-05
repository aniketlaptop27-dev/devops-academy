DEVOPS ACADEMY  ·  PORTABLE WINDOWS VERSION
===========================================

START
  1. Unzip this folder somewhere you can write to (e.g. Documents\DevOps-Academy).
     Do not run it from inside the zip.
  2. Double-click "DevOps Academy.exe".
  3. Windows may show "Windows protected your PC" because this personal build
     is not code-signed. Click "More info" → "Run anyway". (Only once.)
  4. A small window opens, then the app opens in Brave (or your default browser)
     at http://localhost:4317
  5. Click "Create account". The first account is the admin.

STOP
  Close the small black window (or press Ctrl+C in it).
  Opening the .exe again while it is running just reopens the browser tab.

AI MENTOR (optional)
  Open settings.txt (created next to the .exe on first run), set
      GEMINI_API_KEY=your-key
  Get a free key at https://aistudio.google.com/apikey . Then restart the app.

YOUR DATA
  Everything you do is saved in the "data" folder next to the .exe
  (devops-academy.db). Back up that folder to keep your progress.
  To start completely fresh, close the app and delete the "data" folder.

NOTHING TO INSTALL
  Node.js is bundled (runtime\node.exe), so you do not need Node, npm or Docker.
  The app only listens on your own computer (127.0.0.1); nothing is exposed to
  your network.

VIDEOS
  Every lesson has a narrated video. These are AI-generated: slides plus an AI
  voice, with English captions (CC button in the player).

TROUBLESHOOTING
  - Window closes immediately / error shown: read the message; the last lines of
    data\server.log are printed too.
  - "Ports ... are all in use": set PORT=4400 (any free number) in settings.txt.
  - Browser shows "can't be reached": wait a few seconds and refresh, and keep the
    black window open.
  - Want a different browser: set BROWSER=C:\path\to\browser.exe in settings.txt.
