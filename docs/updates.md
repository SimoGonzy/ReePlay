# Releases and in-app updates

ReePlay 0.7.0 introduces signed in-app updates. The app checks for a newer published GitHub Release when it opens. The sidebar shows the result; **Settings → Updates** has **Check for updates**. It never installs an update without the listener choosing **Update now**.

## Supported packages

| Package | First installation | Later versions |
| --- | --- | --- |
| Windows NSIS `.exe` | Download and run the installer | Install inside ReePlay; Tauri runs the new NSIS installer and restarts the app |
| Linux AppImage | Download and run the AppImage; optionally use `install-appimage.sh` for a menu entry | Install inside ReePlay; the signed AppImage replaces the running one and ReePlay relaunches |
| Linux `.deb` | Install with APT | Download and install the new `.deb` manually; Tauri's updater does not replace APT-managed packages |

Existing 0.6.x installations need **one manual installation of 0.7.0**. Earlier versions do not include the updater. Future versions can be installed from within an eligible 0.7.0 or later app. The AppImage must be writable by the current user for automatic replacement; the menu installer stores it in the user's home directory. ReePlay keeps music under `Documents/ReePlay`, separately from the program files.

## Set up the signing key once

Tauri uses a private key to sign update packages and a public key embedded in the app to verify them. The public key is in `frontend/src-tauri/tauri.conf.json`. **Never commit or share the private key or its password.** Back both up outside this repository. Losing the private key prevents already installed versions from accepting future updates without another manual installation.

The maintainer generates this key pair locally; GitHub and Tauri do not supply a reusable private key. Before the first signed release, run the Tauri CLI from `frontend`, writing the key outside the checkout. For example, in Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$HOME\.tauri" | Out-Null
npx tauri signer generate -w "$HOME\.tauri\reeplay-updater.key"
```

Choose a password and copy the generated `.key.pub` value into `plugins.updater.pubkey` in `tauri.conf.json`. Store the `.key` file and password securely outside the checkout. The configured public key and the private key used by GitHub Actions must belong to the same pair. If the private key is lost after release, existing installations cannot accept a replacement key through the updater.

In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**. Add:

1. `TAURI_SIGNING_PRIVATE_KEY`: the complete text of the `.key` file, including its comment line.
2. `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: the password used when that key was generated.

Use the corresponding private key for the public key already configured in this source tree. The workflow cannot build signed updater files until both secrets exist. This signature verifies ReePlay updates; it is **not** a Windows Authenticode certificate, so Windows may still show its normal publisher warning.

## Publish a version

1. Merge the reviewed release branch into `main` and verify `frontend/package.json`, `frontend/src-tauri/Cargo.toml`, and `frontend/src-tauri/tauri.conf.json` have the same version.
2. Push a tag such as `v0.7.0` on that commit. `.github/workflows/release.yml` runs only for tags beginning with `v` and checks that the tag matches all three version files.
3. GitHub Actions builds the bundled Python engine and download tools on Windows and Linux, creates a draft GitHub Release, uploads NSIS, `.deb`, and AppImage packages, adds signatures, and generates `latest.json` for the updater. The optional Linux menu installer and icon are uploaded too.
4. Open the **draft** Release. Test the Windows installer and Linux AppImage, inspect `latest.json` for both `windows-x86_64` and `linux-x86_64`, replace the draft description with the final release notes, and publish it. The app's update check uses `releases/latest/download/latest.json`, so a draft cannot be offered to users.

The build configuration `frontend/src-tauri/tauri.updater.conf.json` enables signed updater artifacts only in the release workflow. Local builds with `scripts/build-windows.bat` or `scripts/build-linux.sh` do not require the private key. The app always verifies signatures before installing a downloaded update. No GitHub account or Git installation is required on the listener's computer.

## Test and troubleshooting

- **No update shown:** The Release must be published (not draft or prerelease), newer than the running version, and contain `latest.json` plus the appropriate signed package. An Internet connection is required to check and download. The app checks on startup and can be checked manually from the sidebar.
- **Linux `.deb` shows an update:** Install the new `.deb` manually or switch to the AppImage. A `.deb` remains owned by APT.
- **Signature failure:** Do not bypass it. Confirm the GitHub Actions secrets match the public key embedded in the installed app and rebuild the release artifacts.
- **Installation interrupted:** Start the existing app again. Local music and playlists stay in `Documents/ReePlay`.

See the [desktop architecture](desktop.md) for the updater plugins and [interface guide](interface.md) for the sidebar control.
