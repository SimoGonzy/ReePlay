# Sharing a playlist as a ZIP

## Exporting

Open a playlist and click **Share**. Choose **ReePlay format** or **Audio files only**. ReePlay creates an archive in `Documents/ReePlay/content/share/` and shows its path. If an archive with the same name exists, ReePlay adds a number and keeps the previous one. You can transfer it with a USB drive, shared folder, or file transfer service.

**ReePlay format** contains a folder with `.info`, all MP3s referenced by that playlist, their small `.json` metadata files, and its custom cover if present. The metadata files preserve fallback title, artist, and duration when an MP3 has no embedded tags. This is the option for moving a playlist to another ReePlay installation.

**Audio files only** contains only MP3s named `01 - Song title.mp3`, `02 - Song title.mp3`, and so on. It has no `.info`, JSON, or cover file. Use it with another music player or when you want ordinary named audio files. ReePlay follows playlist references to collect each song from `content/library/tracks/`; it does not duplicate files inside your library.

Both options use ZIP_STORED, so the original MP3 bytes are unchanged. ZIP cannot improve audio quality and neither option converts MP3 to MP4.

Export is independent of the **Local Network** tab. The LAN service supports authorized streaming, while ZIP creates a portable copy. Archives in `content/share/` are not served over the LAN.

## Opening on another PC with ReePlay

1. Transfer the **ReePlay format** ZIP to the second PC.
2. Extract **the folder inside the ZIP** into `Documents/ReePlay/content/library/` on that PC. The extracted playlist folder contains `.info` and MP3 files.
3. Restart ReePlay. On startup it imports those MP3s into `content/library/tracks/`, updates the playlist references, and removes the now redundant extracted copies. If a folder with the same name already exists on the second PC, rename the new folder before extracting it.

There is currently no **Import ZIP** button; extraction is manual. Do not extract archives from unknown sources into the app's data folder. The audio-only ZIP is for ordinary players and will not recreate a ReePlay playlist. The extracted MP3 files in either archive can be played in another compatible player.

## Deletion

**Delete** offers two choices: keep the referenced tracks in the Library, or remove audio files that are not referenced by any other playlist. A song shared by two playlists is retained when one playlist is deleted. Previously exported ZIPs remain in `content/share/` in both cases and can be removed manually when no longer needed.
