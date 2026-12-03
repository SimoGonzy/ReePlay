# ReePlay v0.5.0 — Shuffle and Loop

ReePlay 0.5 adds collection playback modes to the desktop player on Windows and Linux.

## What's new

- **Shuffle:** Play every track in the current library or playlist once in a random order. The order stays stable for the current playback session, including Previous and Next.
- **Loop:** When the final track ends, start the same collection again. Turn Loop off to stop automatically at the end. A one-track playlist also loops correctly.
- **Playback context:** Opening another view does not interrupt the playing collection. Starting playback in a different playlist or a paired computer changes the queue.
- **Player controls:** Shuffle and Loop icons in the playback bar now show a clear active state across the included themes and expose their state to assistive technology.
- **Now playing highlight:** The playing track stands out in both the Library and playlist views with a speaker icon and theme-colored row. The highlight clears when playback pauses or stops.
- **Linux dependency update:** Tauri 2.13 updates the GTK/WebKit stack. `Cargo.lock` now resolves `glib` to 0.22.11, addressing the previously reported [VariantStrIter advisory](https://github.com/advisories/GHSA-wrw7-89jp-8q8g).

## Downloads

| Platform | Release asset |
| --- | --- |
| Windows x64 | `ReePlay_0.5.0_x64-setup.exe` |
| Debian/Ubuntu x64 | `ReePlay_0.5.0_amd64.deb` |
| Other Linux x64 distributions | `ReePlay_0.5.0_amd64.AppImage` |

Download `SHA256SUMS.txt` to verify the installer files. The AppImage can run directly after `chmod +x`; `install-appimage.sh` and `ReePlay.png` are provided for an application-menu entry.

Install over the previous version to keep your local library. ReePlay continues to use `Documents/MusicApp` as its data directory for compatibility. No ReePlay account is needed. The installers include the tools used for searching and downloading tracks.

See the [README](https://github.com/SimoGonzy/ReePlay#readme) for setup, download behavior, local network pairing, and limitations. Download only content you have the right to download and keep.
