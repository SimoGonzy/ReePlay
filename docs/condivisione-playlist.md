# Sharing a playlist as a ZIP

## Exporting

Open a playlist and click **Share ZIP**. ReePlay creates `Documents/MusicApp/content/share/Playlist name.zip` and shows the path in the interface. If a ZIP with the same name exists, ReePlay adds a number and leaves the existing archive intact. You can copy the path and transfer the archive using a USB drive, shared folder, or file transfer service.

The archive contains a folder with `.info`, all MP3s referenced by that playlist, their small `.json` metadata files, and its custom cover if present. The metadata files preserve fallback title, artist, and duration when an MP3 has no embedded tags. ReePlay stores one audio copy per song in `content/library/tracks/`; export gathers the referenced files into a portable ZIP. It uses ZIP_STORED, so the MP3 bytes are unchanged. ZIP cannot improve the original audio quality.

Export is independent of the **Local Network** tab. The LAN service supports authorized streaming, while ZIP creates a portable copy. Archives in `content/share/` are not served over the LAN.

## Opening on another PC with ReePlay

1. Transfer the ZIP to the second PC.
2. Extract **the folder inside the ZIP** into `Documents/MusicApp/content/library/` on that PC. The extracted playlist folder contains `.info` and MP3 files.
3. Restart ReePlay. On startup it imports those MP3s into `content/library/tracks/`, updates the playlist references, and removes the now redundant extracted copies. If a folder with the same name already exists on the second PC, rename the new folder before extracting it.

There is currently no **Import ZIP** button; extraction is manual. Do not extract archives from unknown sources into the app's data folder. The extracted MP3 files can also be played in another compatible player; `.info` lets ReePlay recognize the playlist.

## Deletion

**Delete** offers two choices: keep the referenced tracks in the Library, or remove audio files that are not referenced by any other playlist. A song shared by two playlists is retained when one playlist is deleted. Previously exported ZIPs remain in `content/share/` in both cases and can be removed manually when no longer needed.
