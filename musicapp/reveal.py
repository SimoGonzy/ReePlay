"""Reveal only library entries, using the platform file manager API."""

import ctypes
import ctypes.util
import platform
import re
from pathlib import Path

from .storage import safe_name


_TRACK_NAME = re.compile(r"[0-9a-f]{64}\.mp3\Z")


def _windows_reveal(path: Path, select_file: bool) -> None:
    shell = ctypes.windll.shell32
    if not select_file:
        shell.ShellExecuteW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p, ctypes.c_wchar_p,
                                       ctypes.c_wchar_p, ctypes.c_wchar_p, ctypes.c_int]
        shell.ShellExecuteW.restype = ctypes.c_void_p
        result = shell.ShellExecuteW(None, "open", str(path), None, None, 1)
        if not result or result <= 32:
            raise OSError(f"Could not open the playlist folder (ShellExecuteW: {result}).")
        return

    # Select the MP3 through shell PIDLs without constructing a command line.
    from ctypes import wintypes

    shell.SHParseDisplayName.argtypes = [wintypes.LPCWSTR, ctypes.c_void_p,
                                         ctypes.POINTER(ctypes.c_void_p), wintypes.DWORD, ctypes.c_void_p]
    shell.SHParseDisplayName.restype = ctypes.c_long
    shell.ILFindLastID.argtypes = [ctypes.c_void_p]
    shell.ILFindLastID.restype = ctypes.c_void_p
    shell.SHOpenFolderAndSelectItems.argtypes = [ctypes.c_void_p, wintypes.UINT,
                                                 ctypes.POINTER(ctypes.c_void_p), wintypes.DWORD]
    shell.SHOpenFolderAndSelectItems.restype = ctypes.c_long
    ole = ctypes.windll.ole32
    ole.CoInitializeEx.argtypes = [ctypes.c_void_p, ctypes.c_ulong]
    ole.CoInitializeEx.restype = ctypes.c_long
    ole.CoUninitialize.argtypes = []
    ole.CoUninitialize.restype = None
    ole.CoTaskMemFree.argtypes = [ctypes.c_void_p]
    ole.CoTaskMemFree.restype = None
    initialized = ole.CoInitializeEx(None, 2)  # COINIT_APARTMENTTHREADED
    if initialized < 0:
        raise OSError(f"Could not initialize the Windows shell (HRESULT: 0x{initialized & 0xffffffff:08x}).")
    folder_id, file_id = ctypes.c_void_p(), ctypes.c_void_p()
    try:
        if shell.SHParseDisplayName(str(path.parent), None, ctypes.byref(folder_id), 0, None) < 0:
            raise OSError("Could not locate the track folder.")
        if shell.SHParseDisplayName(str(path), None, ctypes.byref(file_id), 0, None) < 0:
            raise OSError("Could not locate the track.")
        child = (ctypes.c_void_p * 1)(shell.ILFindLastID(file_id))
        result = shell.SHOpenFolderAndSelectItems(folder_id, 1, child, 0)
        if result < 0:
            raise OSError(f"Could not select the track in the file manager (HRESULT: 0x{result & 0xffffffff:08x}).")
    finally:
        if folder_id:
            ole.CoTaskMemFree(folder_id)
        if file_id:
            ole.CoTaskMemFree(file_id)
        ole.CoUninitialize()


def _linux_reveal(folder: Path) -> None:
    library = ctypes.util.find_library("gio-2.0")
    if not library:
        raise OSError("GIO is required to open the file manager.")
    gio = ctypes.CDLL(library)
    gio.g_app_info_launch_default_for_uri.argtypes = [ctypes.c_char_p, ctypes.c_void_p,
                                                       ctypes.POINTER(ctypes.c_void_p)]
    gio.g_app_info_launch_default_for_uri.restype = ctypes.c_int
    error = ctypes.c_void_p()
    if not gio.g_app_info_launch_default_for_uri(folder.as_uri().encode("utf-8"), None, ctypes.byref(error)):
        if error:
            glib = ctypes.CDLL(ctypes.util.find_library("glib-2.0"))
            glib.g_error_free.argtypes = [ctypes.c_void_p]
            glib.g_error_free(error)
        raise OSError("Could not open the folder in the file manager.")


def reveal_in_file_manager(path: Path, select_file: bool, library_root: Path) -> None:
    root = Path(library_root).resolve(strict=True)
    path = Path(path)
    if not path.is_absolute() or path.is_symlink() or not path.exists():
        raise ValueError("Invalid library path.")
    resolved = path.resolve(strict=True)
    if select_file:
        if (resolved.parent != root / "tracks" or not resolved.is_file()
                or not _TRACK_NAME.fullmatch(resolved.name)):
            raise ValueError("Invalid library track.")
    elif (resolved.parent != root or not resolved.is_dir()
          or resolved.name != safe_name(resolved.name) or resolved.name == "tracks"):
        raise ValueError("Invalid playlist folder.")

    system = platform.system()
    if system == "Windows":
        _windows_reveal(resolved, select_file)
    elif system == "Linux":
        _linux_reveal(resolved.parent if select_file else resolved)
    else:
        raise OSError("This platform has no supported file manager integration.")
