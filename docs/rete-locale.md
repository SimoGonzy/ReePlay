# Local Network

A PC running ReePlay can share tracks in `content/library/` with other PCs running the app on the same network. Sharing is **disabled at every launch**: open the **Local Network** tab and click **Share library** to enable it. Files stay on the host PC; other computers stream them without downloading a copy. ZIPs in `content/share/` are not exposed by the LAN server.

## Connecting two PCs

1. On the PC with the music, open **Local Network**, click **Share library**, then **Generate pairing code**. The screen shows a code valid for five minutes, an address and port, and the certificate fingerprint.
2. On the other PC, open **Local Network** and click **Search**. If the host does not appear, enter the IP address and port shown on the first PC.
3. Click **Connect**. **Compare the fingerprints** shown on both PCs, select **The fingerprints match**, and enter the code. Pairing is valid for one PC and consumes the code.
4. Open the paired computer. The remote player shows what it is playing. To stream a separate track on your own PC, open **Listen on this PC · Browse shared library** and select a playlist or track. Your local library remains available.

Use **Rename** to change the name shown to other PCs. The host's **Authorized devices** list lets you revoke a client. **Stop sharing** shuts down the service. On a client, **Remove** deletes its saved credential. A new code is required to pair it again. The server prefers TCP port `38473`; if occupied, it chooses an available port and displays it.

## Viewing and controlling host playback

After pairing, open the host PC in **Local Network**. The remote player shows its current track, cover when available, collection, progress, Shuffle, Loop, and volume. The host refreshes its status every five seconds; the client reads it every three seconds. Paused playback keeps the track visible. If the connection fails, the panel reports that separately from an idle player.

On the host PC, enable **Allow paired computers to control playback**. Paired clients can then play or pause, go to the previous or next track, stop, set Shuffle and Loop, and change the host player's volume. This single permission applies to every already paired PC; it starts **off at each launch** and resets when sharing stops. Disable it at any time to reject new commands. Revoking a device also removes its access. Next moves through the host's manual queue and then its playing collection; Stop pauses and returns the current track to its beginning. Clients cannot choose an arbitrary host track, change playlists, edit the library, import media, or start a Jam. For the full set of controls, use v0.6.1 or later on both computers; older hosts retain only their existing Skip and Stop behavior.

## Firewall and networks

Automatic discovery uses mDNS. Some corporate or guest networks and routers isolate devices and block discovery; enter the address manually in that case. On Windows, enabling sharing for the first time may show a Firewall prompt for `musicapp_backend`. Allow access only on **private networks**. The current NSIS installer runs per user without administrator privileges, so it cannot reliably create an inbound rule before the app starts. A future elevated installer could offer an explicit rule limited to the binary, Private profile, and local subnet, then remove it on uninstall. For now, use the Windows prompt. On other systems, check local firewall rules if another PC cannot connect.

When sharing is enabled, the HTTPS listener binds only to detected private or link-local IPv4 addresses assigned to this computer. It opens a separate socket for each usable adapter and advertises only the addresses successfully bound. A VPN or virtual adapter with a private address can still be included; review your network configuration if that is undesirable. If port `38473` is unavailable across the selected adapters, the server selects another port. The server rejects clients whose source address is not a loopback, link-local, or private IPv4 address; catalog and media requests also require a paired device credential. These checks do not replace firewall rules: use a private-network firewall profile, avoid forwarding the port, and stop sharing when you no longer need it.

## How it works and limitations

- The app's local API remains on `127.0.0.1`. A second HTTPS service opens on the LAN only after **Share library**. It exposes identity and pairing, then catalog, covers, audio, and playback status to authenticated peers. The control endpoint accepts only named player actions and bounded values, checks the host's permission switch, and limits pending commands to 16. Repeated volume and mode settings replace pending settings of the same kind. It does not expose imports, downloads, playlist edits, or arbitrary files.
- The loopback API checks the client address, `Host`, and `Origin` to block requests from untrusted websites and DNS rebinding. Audio paths are resolved and restricted to regular MP3 files in the library; symbolic links are not served. Playlist covers are restricted to the library root.
- A self-signed certificate is generated when sharing first starts. The client checks its fingerprint **before sending a pairing code or credential** and pins it for future connections. If the certificate changes, the connection is blocked. Visual comparison during initial pairing matters: the code alone does not protect against an active attacker on the same network.
- Credentials are random, unique per PC, and revocable. The server stores only their hashes; the client stores its credential in its personal data folder. Do not publish or share `config/network/` files.
- Audio supports HTTP `Range` requests and passes through the client's local backend. The token is not placed in a URL read by the WebView. Embedded MP3 art and playlist covers appear when available.
- This version does not copy remote tracks, synchronize playlist changes, or offer an Internet streaming feature. Network routing and firewall rules determine whether the listener is reachable beyond the intended LAN. Remote tracks become unavailable when the host shuts down. Click **Refresh** to reload the catalog. If the host player stops reporting, its playback status expires after 60 seconds.

## Bundled dependencies

The Python engine uses `cryptography` for the TLS certificate, `zeroconf` for mDNS, and `ifaddr` to detect local addresses. They are listed in `requirements.txt` and bundled by PyInstaller through `frontend/scripts/build-sidecar.mjs`. Windows and Linux installers include them with the rest of the engine. Installer users do not need to install Python or these libraries separately.
