# Code scanning review

The v0.6.3 review covered the 40 open Python alerts shown on `main` on 11 December 2026. On 18 December 2026, the 46 remaining CodeQL alerts on `main`, all for `py/path-injection`, were reviewed and dismissed on GitHub as false positives with a reference to this document. The v0.7.0 pull request's 17 path alerts in changed `musicapp/storage.py` lines were among them. GitHub then showed **0 open code scanning alerts on `main`** and **4 of 4 successful pull request checks**. CodeQL analysis remains enabled; the dismissals record the assessment of these particular flows and do not disable the rule for new findings.

## Uncontrolled command line

Alert **#79** traced the `POST /api/reveal/track` request through `Library.track_file()` to the Linux `subprocess.Popen()` call in `musicapp/reveal.py`. The old call used an argument list and `shell=False`, so a shell metacharacter in a path would not by itself execute a second command. It still created an unnecessary process boundary and depended on a file manager selected from `PATH`.

In v0.6.3, the reveal helper requires the library root, verifies that the resolved item is either a canonical SHA-256 MP3 in `library/tracks/` or a direct playlist folder, and uses the platform file manager API. Windows selects tracks through Shell PIDLs and opens playlist folders through `ShellExecuteW`; Linux opens the containing folder through GIO's default URI handler. No path is passed to a shell or subprocess. The app currently targets Windows and Linux; other platforms return an unsupported-platform error.

## Binding a socket to all interfaces

Alerts **#1** and **#2** referred to the fixed-port and fallback-port binds in `NetworkManager.start()`. The old `0.0.0.0` listener could accept connections on public interfaces, even though the app only advertised private addresses and checked client addresses. Changing the default to `127.0.0.1` alone would have stopped the intended PC-to-PC sharing.

In v0.6.3, startup enumerates private and link-local IPv4 addresses actually assigned to local adapters and binds separate listeners to those addresses. Wildcard, public, unassigned, and empty explicit bind addresses are rejected. Only successfully bound non-loopback addresses are advertised through mDNS and returned in enabled status. Pairing, TLS fingerprint pinning, credentials, and host-controlled playback permissions remain in place. Private VPN and virtual interfaces remain eligible; the host firewall controls which of those networks can connect.

## User-controlled paths

The **46 reviewed alerts** have the same rule, `py/path-injection`. They trace API inputs such as a playlist ID or track filename to file operations, including validation operations such as `Path.resolve()` and `Path.is_symlink()`. They group as follows:

| Area | Reviewed alerts | Path boundary |
| --- | --- | --- |
| Library storage and export | 36 | Playlist directories, SHA-256 track files, covers, metadata, ZIP output, and deletion |
| Local HTTP API | 3 | Library cover, audio response, and export result |
| File manager reveal | 5 | Existing local track or playlist passed to the reveal helper |
| LAN cover responses | 2 | Cover file supplied to an authenticated peer |

Track filenames are accepted only in the form `<64 lowercase hexadecimal characters>.mp3`; playlist IDs must be one sanitized direct child of the library root. `Library._canonical()`, `Library.playlist_folder()`, and the cover helpers reject links or resolved paths outside the allowed folders. The local HTTP API also checks the loopback client, Host, and Origin. The LAN API checks the paired device's credential before calling the library helpers. `reveal_in_file_manager()` verifies the resolved item again and uses platform file manager APIs rather than a shell command. The source-to-sink paths reviewed here do not establish a remote path traversal. CodeQL continues to report user-controlled strings at the path checks because it does not treat the application's custom validation as a sanitizer.

The review also found places worth tightening independently of alert count. `_unused_path()` now rejects path components even if a future caller forgets to sanitize a title. Playlist metadata access checks that the folder is a direct library child. Canonical track lookup rejects a substituted `tracks` directory. Deleting a playlist removes only the enumerated, validated metadata and cover files instead of recursively removing a directory; deletion of a linked or unexpected entry fails. Track sidecars are checked before removing audio or playlist references. The reveal helper enforces its own library boundary rather than relying solely on its caller.

The library is a local, user-writable directory, so an attacker with the same user's filesystem access can still race changes to files and folders between validation and use. The application does not promise to isolate music from other processes running as that user. The security boundary addressed here is remote and web-origin input: those clients cannot choose arbitrary filesystem paths through the public routes. Keep `content/`, `config/network/`, and downloaded ZIPs out of the public repository. Review each alert's flow before dismissing it as a false positive; do not suppress the path-injection rule for the entire project.

### v0.7.0 follow-up

The 17 path alerts on pull request #2 pointed to checks in `storage.py` (`Path.is_symlink()`, `Path.resolve()`, and access to a playlist's `.info` file). The checked paths are built only after a playlist ID matches its sanitized single-component form or a track filename matches the fixed SHA-256 MP3 pattern. The same validation is used by the local API, authenticated LAN responses, and file-manager reveal. No request path that escaped the library root was reproduced. After the corresponding alerts were dismissed on GitHub, the pull request check changed from failing to passing without disabling CodeQL.

The review did find a separate path-handling bug in `server.py`: the local media helper decoded URL segments a second time after the HTTP framework had parsed them. This could reinterpret a literal `%2F` inside an otherwise valid playlist name. The extra decoding was removed, so the helper passes the exact parsed segment to `Library.track_file()`. Local regressions cover literal percent names, traversal strings, and encoded filenames. This correction is separate from the dismissed CodeQL path alerts.

## Verification

The focused local regressions cover traversal-style names, links, direct-child playlist validation, canonical track references, literal percent names, rejection of wildcard and unassigned bind addresses, loopback sharing, occupied-port fallback, and paired-client authorization. On 18 December 2026, the local, gitignored `tests/` suite (`python -m unittest discover -s tests -p 'test_*.py'`) passed 47 tests; nine link and junction cases were skipped because the sandboxed Windows session lacks the required filesystem privileges. The frontend production build passed. The Windows sidecar smoke test checks FFmpeg, ZIP export, and deletion. The Linux package smoke test also connects to the HTTPS listener through its bound private address. Windows Explorer selection and folder opening were checked in a desktop session; an isolated process without desktop access returned `Access denied` for the same shell calls. A real two-computer LAN session and the graphical Linux file manager remain useful post-install checks.
