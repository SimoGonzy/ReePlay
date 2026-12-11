"""Choose the branded data folder without hiding an existing library."""

from pathlib import Path
from typing import MutableMapping


def default_data_root(documents: Path) -> Path:
    documents = Path(documents)
    current = documents / "ReePlay"
    legacy = documents / "MusicApp"
    if current.is_symlink() or (current.exists() and not current.is_dir()):
        raise ValueError("Invalid ReePlay data folder.")
    if not current.exists() and legacy.is_dir() and not legacy.is_symlink():
        try:
            legacy.rename(current)
        except OSError:
            # A running older version may have the folder open on Windows.
            return legacy
    return current


def configure_data_root(environ: MutableMapping[str, str], documents: Path) -> None:
    if "MUSICAPP_DATA_DIR" not in environ:
        environ["MUSICAPP_DATA_DIR"] = str(default_data_root(documents))
