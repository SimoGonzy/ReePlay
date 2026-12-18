"""File based music library with one canonical copy of each track."""

import hashlib
import json
import re
import shutil
import threading
import uuid
import zipfile
from pathlib import Path


def safe_name(name: str) -> str:
    value = re.sub(r'[<>:"/\\|?*\x00-\x1f]', " ", name)
    value = re.sub(r"\s+", " ", value.replace("..", " ")).strip(" .")
    return value[:100] or "Untitled"


def _replace_file(path: Path, data: bytes) -> None:
    if path.is_symlink():
        raise ValueError("Invalid library file.")
    temporary = path.with_name(f".{uuid.uuid4().hex}.tmp")
    try:
        with temporary.open("xb") as output:
            output.write(data)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def _unused_path(folder: Path, name: str) -> Path:
    # This helper also receives names derived from imported playlist titles.
    # Require one filename component before any filesystem operation.
    if not name or name in (".", "..") or "/" in name or "\\" in name or "\x00" in name:
        raise ValueError("Invalid file name.")
    candidate = folder / name
    if not candidate.exists() and not candidate.is_symlink():
        return candidate
    stem, suffix = Path(name).stem, Path(name).suffix
    number = 2
    while (folder / f"{stem} ({number}){suffix}").exists() or (folder / f"{stem} ({number}){suffix}").is_symlink():
        number += 1
    return folder / f"{stem} ({number}){suffix}"


def prepare_content_layout(content: Path) -> tuple[Path, Path]:
    content = Path(content)
    content.mkdir(parents=True, exist_ok=True)
    library, share = content / "library", content / "share"
    for folder in (library, share):
        if folder.is_symlink() or (folder.exists() and not folder.is_dir()):
            raise ValueError(f"Invalid folder: {folder}")
        folder.mkdir(exist_ok=True)
    for item in sorted(content.iterdir(), key=lambda path: path.name.lower()):
        if item in (library, share) or item.is_symlink() or item.resolve().parent != content.resolve():
            continue
        is_song = item.is_file() and item.suffix.lower() == ".mp3"
        is_playlist = (item.is_dir() and item.name == safe_name(item.name)
                       and (item / ".info").is_file() and not (item / ".info").is_symlink())
        if is_song or is_playlist:
            item.rename(_unused_path(library, item.name))
    return library, share


class Library:
    """Store MP3s under tracks/ and ordered references in each playlist .info."""

    _ref = re.compile(r"[0-9a-f]{64}\.mp3\Z")

    def __init__(self, root: Path):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        self.tracks_root = self.root / "tracks"
        if self.tracks_root.is_dir() and not self.tracks_root.is_symlink() and (self.tracks_root / ".info").is_file():
            self.tracks_root.rename(_unused_path(self.root, "tracks (playlist)"))
        if (self.tracks_root.is_symlink() or (self.tracks_root.exists() and not self.tracks_root.is_dir())
                or (self.tracks_root.exists() and self.tracks_root.resolve().parent != self.root.resolve())):
            raise ValueError("Invalid tracks folder.")
        self.tracks_root.mkdir(exist_ok=True)
        self._lock = threading.RLock()
        self._source_index: dict[str, str] | None = None
        self._migrate_legacy()

    def _inside(self, path: Path) -> bool:
        return (not path.is_symlink() and not self.tracks_root.is_symlink()
                and path.resolve().is_relative_to(self.root.resolve()))

    def _playlist_dirs(self):
        for folder in sorted(self.root.iterdir(), key=lambda path: path.name.casefold()):
            if (folder == self.tracks_root or folder.is_symlink() or not folder.is_dir()
                    or folder.resolve().parent != self.root.resolve()
                    or folder.name != safe_name(folder.name) or folder.name == "_singles"
                    or (folder / ".info").is_symlink() or not (folder / ".info").is_file()):
                continue
            yield folder

    def _info(self, folder: Path) -> dict:
        if folder.is_symlink() or folder.resolve().parent != self.root.resolve():
            raise ValueError("Invalid playlist folder.")
        file = folder / ".info"
        if file.is_symlink() or not file.resolve().is_relative_to(self.root.resolve()):
            raise ValueError("Invalid playlist metadata.")
        data = json.loads(file.read_text(encoding="utf-8")) if file.exists() else {}
        if not isinstance(data, dict):
            raise ValueError("Invalid playlist metadata.")
        refs = data.get("tracks", [])
        if not isinstance(refs, list) or any(not isinstance(ref, str) or not self._ref.fullmatch(ref) for ref in refs):
            raise ValueError("Invalid playlist references.")
        data["tracks"] = list(dict.fromkeys(refs))
        return data

    def _save_info(self, folder: Path, data: dict) -> None:
        if folder.is_symlink() or folder.resolve().parent != self.root.resolve():
            raise ValueError("Invalid playlist.")
        _replace_file(folder / ".info", json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8"))

    def _canonical(self, filename: str) -> Path:
        if not isinstance(filename, str) or not self._ref.fullmatch(filename):
            raise ValueError("Invalid track.")
        path = self.tracks_root / filename
        if (self.tracks_root.resolve().parent != self.root.resolve()
                or not self._inside(path) or path.resolve().parent != self.tracks_root.resolve()
                or not path.is_file()):
            raise FileNotFoundError("Track not found.")
        return path

    def _sidecar(self, track: Path) -> Path:
        path = track.with_suffix(".json")
        if path.is_symlink() or path.resolve().parent != self.tracks_root.resolve():
            raise ValueError("Invalid track metadata.")
        return path

    def _read_track(self, path: Path, playlist: str, fallback: str | None = None) -> dict:
        title, artist, duration = fallback or path.stem, "", 0
        try:
            from mutagen.mp3 import MP3
            audio = MP3(path)
            title = str(audio.get("TIT2", title))
            artist = str(audio.get("TPE1", ""))
            duration = round(audio.info.length)
        except Exception:
            pass
        return {"title": title, "artist": artist, "duration": duration, "file": path.name, "playlist": playlist}

    def _track(self, filename: str, playlist: str) -> dict:
        path = self._canonical(filename)
        metadata = path.with_suffix(".json")
        if metadata.is_file() and self._inside(metadata):
            try:
                saved = json.loads(metadata.read_text(encoding="utf-8"))
                if (isinstance(saved, dict) and isinstance(saved.get("title"), str)
                        and isinstance(saved.get("artist"), str) and isinstance(saved.get("duration"), (int, float))):
                    return {"title": saved["title"], "artist": saved["artist"], "duration": saved["duration"],
                            "file": filename, "playlist": playlist}
            except (OSError, ValueError, TypeError):
                pass
        return self._read_track(path, playlist)

    def _ingest(self, source: Path, source_url: str = "") -> str:
        if (source.is_symlink() or not source.is_file() or source.suffix.lower() != ".mp3"
                or not source.resolve().is_relative_to(self.root.resolve())):
            raise ValueError("Invalid source track.")
        digest = hashlib.sha256()
        with source.open("rb") as stream:
            while chunk := stream.read(1024 * 1024):
                digest.update(chunk)
        filename = digest.hexdigest() + ".mp3"
        target = self.tracks_root / filename
        if target.is_symlink() or (target.exists() and not self._inside(target)):
            raise ValueError("Invalid track destination.")
        if not target.exists():
            temporary = self.tracks_root / f".{uuid.uuid4().hex}.tmp"
            try:
                with source.open("rb") as input_file, temporary.open("xb") as output:
                    shutil.copyfileobj(input_file, output)
                check = hashlib.sha256()
                with temporary.open("rb") as stream:
                    while chunk := stream.read(1024 * 1024):
                        check.update(chunk)
                if check.digest() != digest.digest():
                    raise OSError("Track changed while importing.")
                temporary.replace(target)
            finally:
                temporary.unlink(missing_ok=True)
        metadata = target.with_suffix(".json")
        if metadata.is_symlink():
            raise ValueError("Invalid track metadata.")
        if not metadata.exists():
            portable = source.with_suffix(".json")
            saved = None
            if portable.is_file() and self._inside(portable):
                try:
                    candidate = json.loads(portable.read_text(encoding="utf-8"))
                    if (isinstance(candidate, dict) and isinstance(candidate.get("title"), str)
                            and isinstance(candidate.get("artist"), str) and isinstance(candidate.get("duration"), (int, float))
                            and len(candidate["title"]) <= 250 and len(candidate["artist"]) <= 250
                            and 0 <= candidate["duration"] <= 86400):
                        saved = {key: candidate[key] for key in ("title", "artist", "duration")}
                except (OSError, ValueError, TypeError):
                    pass
            if saved is None:
                track = self._read_track(source, "", source.stem)
                saved = {key: track[key] for key in ("title", "artist", "duration")}
            if source_url:
                saved["source_url"] = source_url
            _replace_file(metadata, json.dumps(saved, ensure_ascii=False).encode("utf-8"))
        elif source_url:
            saved = json.loads(metadata.read_text(encoding="utf-8"))
            if isinstance(saved, dict) and not saved.get("source_url"):
                saved["source_url"] = source_url
                _replace_file(metadata, json.dumps(saved, ensure_ascii=False).encode("utf-8"))
        if source_url and self._source_index is not None:
            self._source_index[source_url] = filename
        return filename

    def _recount(self, info: dict) -> None:
        refs = [ref for ref in info["tracks"] if self._ref.fullmatch(ref) and (self.tracks_root / ref).is_file()]
        info["numero_canzoni"] = len(refs)
        info["lunghezza_minuti"] = round(sum(self._track(ref, "")["duration"] for ref in refs) / 60, 2)

    def _migrate_legacy(self) -> None:
        """Copy, save reference, then remove old file so an interrupted run is retryable."""
        with self._lock:
            for folder in self._playlist_dirs():
                try:
                    info = self._info(folder)
                except (OSError, ValueError):
                    continue
                for source in sorted(folder.glob("*.mp3")):
                    if not self._inside(source) or not source.is_file():
                        continue
                    filename = self._ingest(source)
                    if filename not in info["tracks"]:
                        info["tracks"].append(filename)
                        self._recount(info)
                        self._save_info(folder, info)
                    source.unlink()
                    sidecar = source.with_suffix(".json")
                    if sidecar.is_file() and self._inside(sidecar) and self._ref.fullmatch(source.name):
                        sidecar.unlink()
            for source in sorted(self.root.glob("*.mp3")):
                if self._inside(source) and source.is_file():
                    self._ingest(source)
                    source.unlink()

    def ingest_download(self, source: Path, playlist: str | None = None, source_url: str = "") -> str:
        with self._lock:
            filename = self._ingest(source, source_url)
            if playlist:
                folder = self.playlist_folder(playlist)
                info = self._info(folder)
                if filename not in info["tracks"]:
                    info["tracks"].append(filename)
                    self._recount(info)
                    self._save_info(folder, info)
            source.unlink()
            return filename

    def find_by_source(self, source_url: str) -> str | None:
        if not source_url:
            return None
        with self._lock:
            if self._source_index is None:
                self._source_index = {}
                for metadata in self.tracks_root.glob("*.json"):
                    if not self._inside(metadata):
                        continue
                    try:
                        saved = json.loads(metadata.read_text(encoding="utf-8"))
                        filename = metadata.stem + ".mp3"
                        if isinstance(saved, dict) and isinstance(saved.get("source_url"), str) and self._ref.fullmatch(filename):
                            self._canonical(filename)
                            self._source_index[saved["source_url"]] = filename
                    except (OSError, ValueError, TypeError):
                        continue
            filename = self._source_index.get(source_url)
            if filename:
                try:
                    self._canonical(filename)
                    return filename
                except FileNotFoundError:
                    self._source_index.pop(source_url, None)
            return None

    def create_playlist(self, title: str, spotify_link: str = "") -> Path:
        with self._lock:
            folder = _unused_path(self.root, safe_name(title))
            folder.mkdir(parents=True)
            self._save_info(folder, {"titolo": title.strip()[:120] or folder.name,
                                     "numero_canzoni": 0, "lunghezza_minuti": 0,
                                     "link_spotify": spotify_link, "tracks": []})
            return folder

    def playlist_folder(self, playlist: str) -> Path:
        if not isinstance(playlist, str):
            raise ValueError("Invalid playlist.")
        name = safe_name(playlist)
        if (playlist != name
                or playlist in ("_singles", "tracks", ".", "..")):
            raise ValueError("Invalid playlist.")
        folder = self.root / name
        if folder.is_symlink() or folder.resolve().parent != self.root.resolve() or (folder / ".info").is_symlink():
            raise ValueError("Invalid playlist.")
        if not (folder / ".info").is_file():
            raise FileNotFoundError("Playlist not found.")
        return folder

    def track_file(self, playlist: str, filename: str) -> Path:
        path = self._canonical(filename)
        if playlist != "_singles" and filename not in self._info(self.playlist_folder(playlist))["tracks"]:
            raise FileNotFoundError("Track not found in playlist.")
        return path

    def finish_playlist(self, folder: Path, count: int, minutes: float, spotify_link: str | None = None) -> None:
        with self._lock:
            if folder.is_symlink() or folder.resolve().parent != self.root.resolve():
                raise ValueError("Invalid playlist.")
            info = self._info(folder)
            info.setdefault("titolo", folder.name)
            info.setdefault("link_spotify", "")
            if spotify_link is not None:
                info["link_spotify"] = spotify_link
            self._recount(info)
            self._save_info(folder, info)

    def list_playlists(self) -> list[dict]:
        result = []
        with self._lock:
            for folder in self._playlist_dirs():
                try:
                    data = self._info(folder)
                    data["id"] = folder.name
                    data["tracks"] = [self._track(ref, folder.name) for ref in data["tracks"] if (self.tracks_root / ref).is_file()]
                    try:
                        data["cover_version"] = self.cover_file(folder.name).stat().st_mtime_ns
                    except FileNotFoundError:
                        data["cover_version"] = None
                    result.append(data)
                except (OSError, ValueError):
                    continue
        return result

    def list_singles(self) -> list[dict]:
        with self._lock:
            tracks = [self._track(path.name, "") for path in self.tracks_root.glob("*.mp3")
                      if path.is_file() and self._inside(path) and self._ref.fullmatch(path.name)]
            return sorted(tracks, key=lambda track: (track["title"].casefold(), track["artist"].casefold()))

    def library_preferences(self) -> dict:
        with self._lock:
            title = "Your music"
            path = self.root / ".library.info"
            if path.exists():
                if not self._inside(path):
                    raise ValueError("Invalid library preferences.")
                try:
                    saved = json.loads(path.read_text(encoding="utf-8"))
                    if isinstance(saved, dict) and isinstance(saved.get("title"), str) and saved["title"].strip():
                        title = saved["title"].strip()[:120]
                except (OSError, ValueError):
                    pass
            try:
                cover_version = self.library_cover_file().stat().st_mtime_ns
            except FileNotFoundError:
                cover_version = None
            return {"title": title, "cover_version": cover_version}

    def set_library_title(self, title: str) -> None:
        if not title.strip():
            raise ValueError("Enter a library name.")
        with self._lock:
            _replace_file(self.root / ".library.info", json.dumps({"title": title.strip()[:120]}, ensure_ascii=False).encode("utf-8"))

    def set_library_cover(self, data: bytes) -> None:
        if not data or len(data) > 4 * 1024 * 1024:
            raise ValueError("Choose an image up to 4 MB.")
        if data.startswith(b"\x89PNG\r\n\x1a\n"):
            suffix = ".png"
        elif data.startswith(b"\xff\xd8\xff"):
            suffix = ".jpg"
        elif data.startswith(b"RIFF") and data[8:12] == b"WEBP":
            suffix = ".webp"
        else:
            raise ValueError("PNG, JPEG, and WebP images are supported.")
        with self._lock:
            target = self.root / f".library-cover{suffix}"
            _replace_file(target, data)
            for old in self.root.glob(".library-cover.*"):
                if old != target and old.suffix.lower() in (".png", ".jpg", ".webp"):
                    old.unlink()

    def library_cover_file(self) -> Path:
        for suffix in (".png", ".jpg", ".webp"):
            path = self.root / f".library-cover{suffix}"
            if path.is_file() and self._inside(path):
                return path
        raise FileNotFoundError("Library cover not found.")

    def transfer_track(self, source_playlist: str, filename: str, destination_playlist: str, move: bool) -> None:
        with self._lock:
            if source_playlist == destination_playlist:
                raise ValueError("Choose a different destination.")
            self.track_file(source_playlist, filename)
            if destination_playlist != "_singles":
                target = self.playlist_folder(destination_playlist)
                info = self._info(target)
                if filename in info["tracks"] and not move:
                    raise FileExistsError("The track is already in this playlist.")
                if filename not in info["tracks"]:
                    info["tracks"].append(filename)
                    self._recount(info)
                    self._save_info(target, info)
            if move and source_playlist != "_singles":
                source = self.playlist_folder(source_playlist)
                info = self._info(source)
                info["tracks"].remove(filename)
                self._recount(info)
                self._save_info(source, info)

    def delete_playlist(self, playlist: str, keep_tracks: bool = True) -> None:
        with self._lock:
            folder = self.playlist_folder(playlist)
            refs = self._info(folder)["tracks"]
            children = list(folder.iterdir())
            unexpected = [path.name for path in children if path.name not in (".info", "cover.png", "cover.jpg", "cover.webp")
                          or path.is_symlink() or not path.is_file() or path.resolve().parent != folder.resolve()]
            if unexpected:
                raise ValueError("The playlist contains unsupported files: " + ", ".join(unexpected[:3]))
            orphans = []
            if not keep_tracks:
                used = {ref for other in self._playlist_dirs() if other != folder
                        for ref in self._info(other)["tracks"]}
                orphans = [(self._canonical(ref), ref) for ref in refs if ref not in used]
                for track, _ in orphans:
                    self._sidecar(track)
            for path in children:
                path.unlink()
            folder.rmdir()
            for track, _ in orphans:
                sidecar = self._sidecar(track)
                track.unlink()
                sidecar.unlink(missing_ok=True)

    def playlist_properties(self, playlist: str) -> dict:
        with self._lock:
            folder = self.playlist_folder(playlist)
            info = self._info(folder)
            size = sum(self._canonical(ref).stat().st_size for ref in info["tracks"]
                       if (self.tracks_root / ref).is_file())
            return {"info": {key: value for key, value in info.items() if key != "tracks"}, "size_bytes": size}

    def remove_track(self, playlist: str, filename: str) -> None:
        with self._lock:
            path = self.track_file(playlist, filename)
            if playlist != "_singles":
                folder = self.playlist_folder(playlist)
                info = self._info(folder)
                info["tracks"].remove(filename)
                self._recount(info)
                self._save_info(folder, info)
                return
            sidecar = self._sidecar(path)
            for folder in self._playlist_dirs():
                info = self._info(folder)
                if filename in info["tracks"]:
                    info["tracks"].remove(filename)
                    self._recount(info)
                    self._save_info(folder, info)
            path.unlink()
            sidecar.unlink(missing_ok=True)
            if self._source_index is not None:
                self._source_index = {url: ref for url, ref in self._source_index.items() if ref != filename}

    def export_playlist(self, playlist: str, share_root: Path, mode: str = "formatted") -> Path:
        if mode not in ("formatted", "audio_only"):
            raise ValueError("Invalid sharing format.")
        with self._lock:
            folder = self.playlist_folder(playlist)
            refs = self._info(folder)["tracks"]
            files = [self.track_file(playlist, ref) for ref in refs]
            sidecars = [path.with_suffix(".json") for path in files if path.with_suffix(".json").is_file()]
            covers = [folder / name for name in ("cover.png", "cover.jpg", "cover.webp") if (folder / name).is_file()]
            if any(not self._inside(path) for path in [*sidecars, *covers]):
                raise ValueError("Invalid playlist file.")
            share_root = Path(share_root)
            if share_root.is_symlink():
                raise ValueError("Invalid sharing folder.")
            share_root.mkdir(parents=True, exist_ok=True)
            archive = _unused_path(share_root, f"{playlist}{' - audio' if mode == 'audio_only' else ''}.zip")
            temporary = share_root / f".{uuid.uuid4().hex}.partial"
            try:
                with zipfile.ZipFile(temporary, "w", compression=zipfile.ZIP_STORED, allowZip64=True) as zipped:
                    if mode == "formatted":
                        zipped.writestr(f"{playlist}/.info", json.dumps(self._info(folder), ensure_ascii=False, indent=2))
                        for path in [*files, *sidecars, *covers]:
                            zipped.write(path, arcname=f"{playlist}/{path.name}")
                    else:
                        for number, path in enumerate(files, 1):
                            title = safe_name(self._track(path.name, playlist)["title"])
                            zipped.write(path, arcname=f"{playlist}/{number:02d} - {title}.mp3")
                temporary.rename(archive)
            finally:
                temporary.unlink(missing_ok=True)
            return archive

    def rename_playlist(self, playlist: str, title: str) -> None:
        if not title.strip():
            raise ValueError("Enter a playlist name.")
        with self._lock:
            folder = self.playlist_folder(playlist)
            info = self._info(folder)
            info["titolo"] = title.strip()[:120]
            self._save_info(folder, info)

    def set_playlist_theme(self, playlist: str, theme_id: str | None) -> None:
        if theme_id is not None and theme_id not in {"dark", "retro", "vaporwave", "memphis", "aero", "sunset"}:
            if not re.fullmatch(r"plugin:[a-z0-9][a-z0-9_-]{0,63}", theme_id):
                raise ValueError("Invalid playlist theme.")
        with self._lock:
            folder = self.playlist_folder(playlist)
            info = self._info(folder)
            if theme_id is None:
                info.pop("theme_id", None)
            else:
                info["theme_id"] = theme_id
            self._save_info(folder, info)

    def set_playlist_cover(self, playlist: str, data: bytes) -> None:
        folder = self.playlist_folder(playlist)
        if not data or len(data) > 4 * 1024 * 1024:
            raise ValueError("Choose an image up to 4 MB.")
        if data.startswith(b"\x89PNG\r\n\x1a\n"):
            suffix = ".png"
        elif data.startswith(b"\xff\xd8\xff"):
            suffix = ".jpg"
        elif data.startswith(b"RIFF") and data[8:12] == b"WEBP":
            suffix = ".webp"
        else:
            raise ValueError("PNG, JPEG, and WebP images are supported.")
        target = folder / f"cover{suffix}"
        _replace_file(target, data)
        for old in folder.glob("cover.*"):
            if old != target and old.suffix.lower() in (".png", ".jpg", ".webp"):
                old.unlink()

    def cover_file(self, playlist: str) -> Path:
        folder = self.playlist_folder(playlist)
        for suffix in (".png", ".jpg", ".webp"):
            file = folder / f"cover{suffix}"
            if file.is_file() and self._inside(file):
                return file
        raise FileNotFoundError("Cover not found.")
