# Desktop architecture

ReePlay uses a Tauri window containing the compiled React/TypeScript frontend. Images for **Vaporwave**, **Memphis Shapes**, **Stereo 2000**, and **Coastal Sunset** are stored in `frontend/public/images/`; Vite includes them in `frontend/dist/images/`.

On Windows, `frontend/src-tauri/tauri.windows.conf.json` disables the native title bar. `frontend/src/WindowFrame.tsx` displays ReePlay's title bar, uses theme variables, and handles dragging, double-click to maximize or restore, minimizing, and closing. The bar remains available if the Python engine fails to start. Linux retains the desktop's native title bar.

The Python process in `backend_entry.py` is compiled with PyInstaller and packaged as a sidecar. At launch, it selects a free port on `127.0.0.1` and prints `MUSICAPP_PORT=<port>`; `frontend/src/backend.ts` waits for the API before mounting the interface. The API accepts requests only from local Tauri and development server origins. Closing the window requests the sidecar to shut down. On demand, the Local Network section starts a separate HTTPS service managed by `musicapp/network.py`.

## Playback queue

`frontend/src/App.tsx` records the collection that started playback: the local Library, a local playlist, or a peer's library/playlist. Browsing elsewhere does not change it. The player tracks which collection songs have already played and excludes them until the cycle finishes, including when a library refresh adds new downloads. Manual additions are a separate FIFO queue that takes priority after the current track. On a collection change with manual songs pending, the user chooses whether to keep or clear them. The right panel shows manual additions separately from unplayed collection tracks. Shuffle randomizes unplayed tracks without repetition in a cycle; Loop begins a new cycle. `aria-pressed` marks playback modes, and the currently audible song is highlighted wherever it appears. Playback dialogs keep keyboard focus inside, close with Escape, and restore focus to the previous control. The player publishes its status every five seconds and polls for authorized remote player commands.

The desktop package stores canonical MP3s and fallback metadata in `~/Documents/MusicApp/content/library/tracks/`. Each playlist folder contains `.info` with an ordered `tracks` array of SHA-256 MP3 filenames and an optional cover. ZIP exports go to `content/share`, themes to `themes/plugins`, and the certificate and pairings to `config/network`. At launch, `prepare_content_layout()` migrates old `content/` paths, then `Library` hashes and deduplicates older MP3s, commits references, and removes redundant copies. `MUSICAPP_DATA_DIR` selects another data root. The technical name `musicapp` and Tauri identifier `dev.musicapp.desktop` are retained for compatibility; the visible name and main executable are `ReePlay` and `reeplay`. Personal data is not part of the repository.

## Building

- Windows: Install the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/), run `.\scripts\setup-windows.bat`, then `.\scripts\build-windows.bat`.
- Linux: Install the Tauri prerequisites for your distribution, run `sh scripts/setup-linux.sh`, then `sh scripts/build-linux.sh`.
- Docker Desktop on Windows: `powershell -ExecutionPolicy Bypass -File scripts/build-linux-docker.ps1` produces x64 `.deb` and AppImage packages in `dist-linux/`.

`frontend/scripts/build-sidecar.mjs` creates the binary with the suffix required by Tauri and copies Python LAN library licenses into `frontend/src-tauri/python-licenses/`. The `prepare-windows-tools` and `prepare-linux-tools` scripts download Node.js, FFmpeg, and FFprobe, verify SHA-256 hashes, and prepare `frontend/src-tauri/bundled-tools/`. Both Tauri configurations include these folders as resources. The Python engine adds `bundled-tools` to its `PATH` so yt-dlp finds the tools without a separate installation.

Windows and Linux x64 packages include the download tools. Since 0.5.0, ReePlay has used Tauri 2.13 and its updated Linux GTK/WebKit stack, which resolves `glib` to the patched 0.22 series. Version 0.5.1 also pins `cookie` 0.18.3 for both platforms. Versions and licenses are documented in [third-party binaries](third-party-binaries.md). The `.venv/`, `frontend/node_modules/`, `frontend/.vendor-cache/`, `frontend/src-tauri/binaries/`, `frontend/src-tauri/bundled-tools/`, and `frontend/src-tauri/target/` folders are generated locally and excluded from Git.
