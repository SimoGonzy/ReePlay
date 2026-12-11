# Code scanning review (v0.6.3)

This review covers the 40 open Python alerts shown on the `main` branch on 11 December 2026. The alerts were raised against v0.6.2. A new scan of the v0.6.3 commit is required to determine which findings GitHub closes; this document does not claim that a local code change has already closed a remote alert.

## Uncontrolled command line

Alert **#79** traced the `POST /api/reveal/track` request through `Library.track_file()` to the Linux `subprocess.Popen()` call in `musicapp/reveal.py`. The old call used an argument list and `shell=False`, so a shell metacharacter in a path would not by itself execute a second command. It still created an unnecessary process boundary and depended on a file manager selected from `PATH`.

In v0.6.3, the reveal helper requires the library root, verifies that the resolved item is either a canonical SHA-256 MP3 in `library/tracks/` or a direct playlist folder, and uses the platform file manager API. Windows selects tracks through Shell PIDLs and opens playlist folders through `ShellExecuteW`; Linux opens the containing folder through GIO's default URI handler. No path is passed to a shell or subprocess. The app currently targets Windows and Linux; other platforms return an unsupported-platform error.

## Binding a socket to all interfaces

Alerts **#1** and **#2** referred to the fixed-port and fallback-port binds in `NetworkManager.start()`. The old `0.0.0.0` listener could accept connections on public interfaces, even though the app only advertised private addresses and checked client addresses. Changing the default to `127.0.0.1` alone would have stopped the intended PC-to-PC sharing.

In v0.6.3, startup enumerates private and link-local IPv4 addresses actually assigned to local adapters and binds separate listeners to those addresses. Wildcard, public, unassigned, and empty explicit bind addresses are rejected. Only successfully bound non-loopback addresses are advertised through mDNS and returned in enabled status. Pairing, TLS fingerprint pinning, credentials, and host-controlled playback permissions remain in place. Private VPN and virtual interfaces remain eligible; the host firewall controls which of those networks can connect.

## User-controlled paths

The remaining **37 alerts** have the same rule, `py/path-injection`. They trace API inputs such as a playlist ID or track filename to file operations. They group as follows:

| Area | Alert IDs | Path boundary |
| --- | --- | --- |
| Library storage and export | #84, #83, #78–#60, #46, #44–#41, #26, #18–#16 | Playlist directories, SHA-256 track files, covers, metadata, ZIP output, and deletion |
| Local HTTP API | #82, #10, #5 | Library cover, audio response, and export result |
| File manager reveal | #81, #80 | Existing local track or playlist passed to the reveal helper |
| LAN cover responses | #4, #3 | Cover file supplied to an authenticated peer |

Track filenames are accepted only in the form `<64 lowercase hexadecimal characters>.mp3`; playlist IDs must be one sanitized direct child of the library root. `Library._canonical()`, `Library.playlist_folder()`, and the cover helpers reject links or resolved paths outside the allowed folders. Both HTTP APIs call these helpers before returning files. Many reported flows therefore show tainted strings reaching a file operation but do not show a working path traversal. A static analyzer may not recognize the checks in the called Python helpers.

The review also found places worth tightening independently of alert count. `_unused_path()` now rejects path components even if a future caller forgets to sanitize a title. Playlist metadata access checks that the folder is a direct library child. Canonical track lookup rejects a substituted `tracks` directory. Deleting a playlist removes only the enumerated, validated metadata and cover files instead of recursively removing a directory; deletion of a linked or unexpected entry fails. Track sidecars are checked before removing audio or playlist references. The reveal helper enforces its own library boundary rather than relying solely on its caller.

The library is a local, user-writable directory, so an attacker with the same user's filesystem access can still race changes to files and folders between validation and use. The application does not promise to isolate music from other processes running as that user. The security boundary addressed here is remote and web-origin input: those clients cannot choose arbitrary filesystem paths through the public routes. Keep `content/`, `config/network/`, and downloaded ZIPs out of the public repository.

## Verification

The focused local regressions cover traversal-style names, links, direct-child playlist validation, canonical track references, rejection of wildcard and unassigned bind addresses, loopback sharing, occupied-port fallback, and paired-client authorization. The Windows sidecar smoke test checks FFmpeg, ZIP export, and deletion. The Linux package smoke test also connects to the HTTPS listener through its bound private address. Windows Explorer selection and folder opening were checked in a desktop session; an isolated process without desktop access returned `Access denied` for the same shell calls. A real two-computer LAN session and the graphical Linux file manager remain useful post-install checks.
