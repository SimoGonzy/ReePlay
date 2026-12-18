# ReePlay

<img src="frontend/public/images/reeplay-wordmark.svg" alt="ReePlay logo" width="320">

**Desktop music player for Windows and Linux.** Organize local tracks, import public playlists, listen offline, and share your library with other computers on the same network. The interface is built with React and TypeScript inside a Tauri window; the local engine uses Python. No ReePlay account or database is required.

**Current source version: 0.7.0.**

Download the latest published package and its release notes from [GitHub Releases](https://github.com/SimoGonzy/ReePlay/releases). The source tree can contain changes that have not yet been packaged.

![Illustrative Vaporwave theme preview with sample tracks](docs/theme-previews/vaporwave.png)

> This repository contains the **source code and documentation**. Download installers from [GitHub Releases](https://github.com/SimoGonzy/ReePlay/releases). Theme previews use sample data and show the palettes before the 0.6.4 control refresh.

## Features

- **Import:** Paste a link to a public Spotify track, album, or playlist, or a YouTube video or playlist. ReePlay reads the track list, searches for matches on YouTube, and shows how many it found **before** downloading. Public Spotify pages are read without an account; this method may break if Spotify changes its website.
- **Download and playback:** yt-dlp and FFmpeg create MP3 files with title, artist, album, and cover art when available. Downloads continue in the background while you use the app. Saved files play offline. Importing the same source again reuses its existing audio file.
- **Playlists:** Create playlists, change their names and covers, and add or move tracks between playlists. Every playlist refers to the same stored MP3, so adding a song to several playlists does not duplicate its audio. Deleting a playlist can retain its songs in the Library or remove songs unused by other playlists.
- **Playback queue:** Add any local or network track with the row's **Add to queue** button. Manually queued tracks play in insertion order immediately after the current track. Open the queue button on the player bar to inspect, remove, or clear them; the panel separates these from the remaining tracks in the playing collection and shows cover art and duration. Starting another collection asks whether to keep or clear the manual queue.
- **Playback modes:** Shuffle plays every track in the current collection once per cycle; Loop restarts the collection after its last track. With Loop off, playback stops at the end. Browsing another view does not change playback. The playing track is highlighted in the Library and its playlists.
- **Full-screen player:** While a track is playing, open the listening view from the player bar or press **F**. It shows the current cover and vinyl record beside a live audio spectrum. The same spectrum appears subtly behind the bottom player controls only while music is playing. Playback continues without loading a second player. Press **Esc** or select **Exit full screen** to return.
- **Accessibility:** All player buttons and track actions have keyboard labels and visible focus. Settings has options for larger text, higher contrast, and reduced motion. Keyboard playback shortcuts are listed under [Quick start](#quick-start).
- **ZIP sharing:** **Share** offers a ReePlay archive with referenced MP3 files, `.info`, fallback metadata, and the cover, or an audio-only archive with title-named MP3 files and no JSON. Both use ZIP_STORED, so MP3 bytes are unchanged. The app shows the archive path in `content/share`.
- **Receiving a ReePlay ZIP:** On another PC, extract the formatted archive's folder into `content/library` to make the playlist appear in ReePlay. The audio-only ZIP is for ordinary players. The [playlist sharing guide](docs/condivisione-playlist.md) explains both formats and deletion.
- **Local network:** Another PC running ReePlay can stream your library after pairing with a code and verifying the certificate fingerprint. The remote player shows the host's current track, playback progress, Shuffle, Loop, and volume. The host can optionally enable one shared permission for paired PCs to control playback; it is off by default. Browsing the shared library is available in a collapsed section. Sharing must be enabled at each launch.
- **Appearance:** **Dark** is the default theme. The collection actions and navigation use Liquid Glass UI controls. Version 0.7.0 keeps the page sweep as an effect when starting a playlist from its collection header; playback controls respond immediately. Glass search and playlist creation and editing dialogs are also included. Settings offers Graphite 90, Vaporwave, Memphis Shapes, Stereo 2000, Coastal Sunset, and custom JSON themes. A playlist can have its own theme in the collection view; the sidebar, queue, and player bar keep one translucent glass style. On Windows, the compact import field is integrated into the app's title bar. See [Themes and plugins](docs/themes.md) and the [interface guide](docs/interface.md).
- **Updates:** ReePlay checks GitHub Releases when it opens and shows an available update in the sidebar. Windows NSIS and Linux AppImage installations can update inside the app after the user chooses **Update now**. Linux `.deb` installations continue to use APT. See [Releases and in-app updates](docs/updates.md).
- **File actions:** Right-click a track to add it to a playlist or queue, remove it, or reveal its MP3 in the file manager. Right-click a sidebar playlist to open it, inspect its `.info` properties and audio size, remove it, or open its folder. The same menus are available with the keyboard Context Menu key or Shift+F10.

ReePlay is independent of Spotify, YouTube, and yt-dlp. A Spotify link identifies tracks; the audio is found on YouTube and may be a different version. Download only content you have the right to download and keep.

## Installation

| System                        | Package                                                         | Launch                                                                                                                                                                                                            |
| ----------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows x64                   | NSIS `.exe` installer from GitHub Releases | Install and launch **ReePlay** from the Start menu.                                                                                                                                                         |
| Debian/Ubuntu x64             | `.deb` from GitHub Releases                  | Run `sudo apt install ./ReePlay_*.deb`, then use the application menu or `reeplay`. If APT returns `404`, run `sudo apt update` and try again.                                                            |
| Other Linux x64 distributions | `.AppImage` from GitHub Releases             | Run `chmod +x ReePlay_*.AppImage`, then launch the file. To add a command and menu icon, download `ReePlay.png` and `install-appimage.sh` from the same Release, keep all three files together, and run `sh install-appimage.sh`. |

Packages built with this repository's scripts include **Python, yt-dlp, Node.js, FFmpeg, FFprobe**, and the libraries needed for local network sharing. End users do not need to install these separately. The `.deb` installs the system graphics libraries required by Tauri; the AppImage may require FUSE. An Internet connection is needed to search for and download new tracks.

Install version 0.7.0 once using the package for your system to enable the built-in updater. Later published releases can be installed from the app on Windows and AppImage Linux. Updates are signed and verified before installation; music files remain in `Documents/ReePlay`. The `.deb` is updated manually. [Update and release guide](docs/updates.md).

On Windows, enabling **Local Network** for the first time may trigger a Firewall prompt. Allow access **only on private networks**. The current installer works without administrator privileges and does not create an inbound rule; see [Firewall and networks](docs/rete-locale.md#firewall-and-networks).

## Quick start

1. Paste a link in the top bar and click **Import**.
2. Review the preview and click **Download**. The **Imports** panel shows results, progress, and errors while you continue using the app.
3. Open **Library** or a playlist. Search is available within the open collection. Use **Shuffle**, **Loop**, and the queue icon in the player bar. A track's **Add to queue** icon queues it with one click. The queue panel distinguishes manual additions from upcoming collection tracks.
4. Use **+** to create an empty playlist in ReePlay's name dialog, then **Edit** to change its name and cover. **Edit library** changes the main collection heading. Right-click a track for file actions; adding it to another playlist does not copy its audio.
5. In a playlist, click **Share** and choose ReePlay format or audio files only. Use **Delete** to choose whether to keep its tracks.
6. To listen from another PC, follow the [local network guide](docs/rete-locale.md#connecting-two-pcs). The sharing PC can enable remote Skip and Stop for its paired devices.

When focus is outside an input or button: **Space** plays or pauses, **N** skips forward, **P** goes back, **Q** opens the queue, **S** toggles Shuffle, **L** toggles Loop, **F** opens or closes the full-screen player, and **←/→** seek five seconds. **Esc** closes the full-screen player. Standard Tab and Shift+Tab navigation remain available. Change text size, contrast, or motion in **Settings** in the sidebar.

## Files and migration

Installed desktop packages use `~/Documents/ReePlay` as their data root (on Windows, `Documents\ReePlay` in the user's profile). On first launch, if `Documents/MusicApp` exists and the new folder does not, ReePlay renames the old folder to preserve music, themes, and pairings. If the rename is blocked by another running process, it uses the old folder for that launch and tries again next time. If both folders already contain data, ReePlay uses `Documents/ReePlay` and leaves the other folder untouched. Set `MUSICAPP_DATA_DIR` before launch to choose a different root.

```text
Documents/ReePlay/
├─ content/
│  ├─ library/
│  │  ├─ .library.info            # optional custom Library heading
│  │  ├─ .library-cover.png       # optional Library cover
│  │  ├─ Playlist name/
│  │  │  ├─ .info                  # JSON metadata and ordered MP3 references
│  │  │  └─ cover.png              # optional; JPEG and WebP also supported
│  │  └─ tracks/
│  │     ├─ <SHA-256>.mp3          # one canonical audio file
│  │     └─ <SHA-256>.json         # fallback title/artist/duration metadata
│  └─ share/
│     └─ Playlist name.zip
├─ config/network/                 # LAN identity and pairings
└─ themes/plugins/                 # custom JSON themes
```

At startup, ReePlay moves recognized older files from `content/` into `content/library/`, then migrates playlist and loose MP3s into `tracks/`. It hashes the file bytes, stores one copy of matching files, writes playlist references, and only then removes the older per-playlist MP3. An interrupted migration can run again; existing unknown files are left untouched. **Back up your library** before a significant upgrade.

`.info` is JSON with `titolo`, `numero_canzoni`, `lunghezza_minuti`, `link_spotify`, and an ordered `tracks` array of canonical MP3 filenames. Changing the displayed name does not rename the folder. A ZIP captures the referenced MP3 bytes at export time. Personal data, ZIP archives, and `config/network/` are excluded from Git.

## Themes and previews

Graphite 90 evokes a 1990s tech music player with a graphite frame, turquoise display, and amber indicators. Vaporwave and Memphis Shapes use original illustrations. Coastal Sunset uses no official game assets. The following previews use fictional tracks.

| Vaporwave                                             | Memphis Shapes                                           |
| ----------------------------------------------------- | -------------------------------------------------------- |
| ![Vaporwave theme](docs/theme-previews/vaporwave.png) | ![Memphis Shapes theme](docs/theme-previews/memphis.png) |

See [Themes and plugins](docs/themes.md) to create or install a JSON theme.

## Local network and security

The window uses an HTTP API bound to `127.0.0.1`. Optional sharing starts a separate **HTTPS** service on the LAN. It exposes the catalog, covers, audio, and playback status to paired PCs. Its only remote write actions are Skip and Stop, gated by the host's single permission switch. Each PC has a revocable credential; initial pairing requires certificate fingerprint verification. The loopback API checks the client address, `Host`, and `Origin`; audio paths are confined to validated library files.

The [local network guide](docs/rete-locale.md) explains pairing, remote controls, firewall behavior, and limitations. The [code scanning review](docs/security-code-scanning.md) records the v0.6.3 findings and mitigations. The `tests/` folder is excluded from the public repository at the project's request.

## Building from source

**Prerequisites:** Python 3.10+, Node.js 22+, npm, Rust, and the system-specific [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). To test downloads during development, FFmpeg and FFprobe must be on `PATH`.

```text
musicapp/                    API, files, imports, and LAN
frontend/src/               React, TypeScript, themes, and player
frontend/src-tauri/         Desktop window and installers
frontend/public/images/     Theme illustrations
logos/                      Original ReePlay brand artwork (SVG and PNG)
packaging/                   Linux packaging
scripts/                     Setup and build
themes/examples/             Example JSON themes
docs/                        Guides and previews
backend_entry.py             Packaged Python engine entry point
```

On Windows, run `scripts\setup-windows.bat` and `scripts\build-windows.bat`. On Linux, run `sh scripts/setup-linux.sh` and `sh scripts/build-linux.sh`. On Windows with Docker Desktop for Linux, run `powershell -ExecutionPolicy Bypass -File scripts/build-linux-docker.ps1`. Installers are produced in `frontend/src-tauri/target/release/bundle/` or, with Docker, `dist-linux/`. For a public release, the tag-triggered [GitHub Actions workflow](docs/updates.md) builds signed packages, a draft Release, and `latest.json`. Builds download external tools with verified SHA-256 hashes; see [provenance and licenses](docs/third-party-binaries.md).

To check the frontend after cloning:

```bash
cd frontend
npm ci
npm run build
```


After a Windows build, `powershell -ExecutionPolicy Bypass -File scripts/smoke-windows.ps1` launches the packaged sidecar with temporary data and checks FFmpeg, folders, ZIP export, and deletion. On Linux, `packaging/linux/smoke-test.sh` performs a similar check on the `.deb` and verifies that local network sharing starts.

To run the desktop in development, complete setup and install `requirements-build.txt` in the Python environment, then run `npm run sidecar:build` and `npm run desktop:dev` in `frontend/`. On Linux, add `-- --config src-tauri/tauri.linux.conf.json`. See the [desktop architecture](docs/desktop.md) and [contribution guide](CONTRIBUTING.md).

## Limitations and common issues

- **Spotify:** Only public pages work. ReePlay reads data exposed by the website, so service changes may break this method.
- **Matches:** YouTube search may select a live version, remix, or similar video. A found result may later fail to download because of removal or restrictions.
- **Quality:** yt-dlp selects `bestaudio/best`, and MP3 conversion uses VBR quality `0`, FFmpeg's highest setting. This cannot restore detail missing from the source. It may increase file size and conversion time; existing MP3 files do not change. ZIP preserves the bytes of already downloaded files.
- **JavaScript runtime:** If yt-dlp reports that Node is missing, check `bundled-tools/node` (`node.exe` on Windows) in the package. During development, run `node --version` in the same terminal. ReePlay enables Node for yt-dlp.
- **Covers:** If a remote image is unavailable, the audio file remains playable.
- **LAN:** The router may block mDNS discovery; enter the IP address and port manually. Sharing does not synchronize files. The HTTPS listener binds private and link-local addresses assigned to this PC while sharing is enabled; firewall and routing rules still determine which peers can reach it. See the [local network guide](docs/rete-locale.md#firewall-and-networks).

## Licenses

The code is available under the [MIT license](LICENSE). Third-party components retain their own licenses; see [third-party binaries](docs/third-party-binaries.md). The [ReePlay logo](docs/brand/README.md) appears in the app, system icon, and installers.
