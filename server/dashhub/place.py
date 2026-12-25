"""Where this computer is, from its own time zone. Nothing is asked of the network: it only picks what someone starts with."""
import ctypes
import os
import sys

HOME = "Paris"  # when the time zone names no city
# Zones named after a country, or after a town most people there don't live in.
CITIES = {"Indian/Mauritius": "Port Louis, Port Louis District, Mauritius", "Asia/Calcutta": "New Delhi", "Asia/Kolkata": "New Delhi",
          "Pacific/Auckland": "Auckland", "Asia/Katmandu": "Kathmandu", "Asia/Saigon": "Ho Chi Minh City", "Asia/Rangoon": "Yangon"}


def _windows():
    import winreg

    with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Control\TimeZoneInformation") as key:
        name = winreg.QueryValueEx(key, "TimeZoneKeyName")[0].split("\0")[0]
    region, found, status = ctypes.create_unicode_buffer(8), ctypes.create_unicode_buffer(64), ctypes.c_int(0)
    # One Windows zone covers several countries: the region of the account says which.
    ctypes.windll.kernel32.GetUserDefaultGeoName(region, 8)
    ctypes.windll.icu.ucal_getTimeZoneIDForWindowsID(name, -1, region.value.encode("ascii", "ignore"), found, 64, ctypes.byref(status))
    return found.value if status.value <= 0 else ""


def zone():
    """The IANA name, like "Europe/Lisbon", or "" when the system does not tell."""
    try:
        if sys.platform == "win32":
            return _windows()
        name = os.environ.get("TZ", "").lstrip(":") or os.path.realpath("/etc/localtime").partition("zoneinfo/")[2]
        return name.removeprefix("posix/").removeprefix("default/")
    except (OSError, AttributeError, ValueError):
        return ""


def city(name):
    area, _, town = name.partition("/")
    return CITIES.get(name) or (HOME if not town or area == "Etc" else town.rsplit("/", 1)[-1].replace("_", " "))


ZONE = zone()
CITY = city(ZONE)
MAURITIUS = ZONE == "Indian/Mauritius"
