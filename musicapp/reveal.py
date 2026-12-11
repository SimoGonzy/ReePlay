"""Open a validated library path in the platform file manager."""

import platform
import shutil
import subprocess
from pathlib import Path


def reveal_in_file_manager(path: Path, select_file: bool) -> None:
    path = Path(path)
    if not path.is_absolute() or not path.exists() or path.is_symlink():
        raise ValueError("Invalid library path.")
    system = platform.system()
    if system == "Windows":
        command = ["explorer.exe", "/select,", str(path)] if select_file else ["explorer.exe", str(path)]
    elif system == "Darwin":
        command = ["open", "-R", str(path)] if select_file else ["open", str(path)]
    else:
        opener = shutil.which("xdg-open") or shutil.which("gio")
        if not opener:
            raise OSError("No file manager opener is installed.")
        folder = path.parent if select_file else path
        command = [opener, str(folder)] if Path(opener).name != "gio" else [opener, "open", str(folder)]
    subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
