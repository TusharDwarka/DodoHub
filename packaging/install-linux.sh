#!/bin/sh
# Installs DodoHub, built from this repository, into ~/.local for the current user, without root.
# Requires: python packaging/build.py, then cargo tauri build (or --bundles deb) in desktop/src-tauri.
# --udev also installs the udev rule (SteelSeries headsets over hidraw, /dev/uinput), with sudo.
# --uninstall removes the app (settings stay in ~/.local/share/com.dodohub.desktop).
set -eu

repo=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
prefix=${PREFIX:-$HOME/.local}
binary="$repo/desktop/src-tauri/target/release/dodohub"
server="$repo/desktop/src-tauri/resources/server"
rules="$repo/packaging/linux/70-dodohub.rules"

stop_running() {
    if pgrep -x dodohub >/dev/null 2>&1; then
        echo "Stopping the running DodoHub"
        pkill -x dodohub || true
        sleep 2
        pkill -x dodohub-server || true
    fi
}

if [ "${1:-}" = "--uninstall" ]; then
    stop_running
    rm -rf "$prefix/lib/DodoHub" "$prefix/bin/dodohub" "$prefix/share/applications/dodohub.desktop" \
        "$prefix/share/icons/hicolor/128x128/apps/dodohub.png" "$prefix/share/icons/hicolor/scalable/apps/dodohub.svg" \
        "$HOME/.config/autostart/DodoHub.desktop"
    echo "DodoHub removed."
    exit 0
fi

[ -x "$binary" ] || { echo "Missing $binary: run cargo tauri build in desktop/src-tauri." >&2; exit 1; }
[ -x "$server/dodohub-server" ] || { echo "Missing $server: run python packaging/build.py." >&2; exit 1; }

stop_running
mkdir -p "$prefix/bin" "$prefix/lib/DodoHub" "$prefix/share/applications" "$prefix/share/icons/hicolor/128x128/apps" \
    "$prefix/share/icons/hicolor/scalable/apps"
rm -rf "$prefix/lib/DodoHub/server"
cp -a "$server" "$prefix/lib/DodoHub/server"
install -m 755 "$binary" "$prefix/bin/dodohub"
install -m 644 "$repo/desktop/src-tauri/icons/128x128.png" "$prefix/share/icons/hicolor/128x128/apps/dodohub.png"
install -m 644 "$repo/docs/media/logo.svg" "$prefix/share/icons/hicolor/scalable/apps/dodohub.svg"
cat > "$prefix/share/applications/dodohub.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=DodoHub
Comment=A touch control deck for your PC, on a Nest Hub or in any browser
Comment[fr]=Un Stream Deck tactile pour le PC, sur un Nest Hub ou dans un navigateur
Exec=$prefix/bin/dodohub
Icon=$prefix/share/icons/hicolor/scalable/apps/dodohub.svg
Terminal=false
Categories=Utility;
StartupWMClass=dodohub
EOF
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database -q "$prefix/share/applications" || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -q -t -f "$prefix/share/icons/hicolor" || true

if [ "${1:-}" = "--udev" ]; then
    sudo install -m 644 "$rules" /etc/udev/rules.d/70-dodohub.rules
    sudo udevadm control --reload-rules
    sudo udevadm trigger --subsystem-match=hidraw --subsystem-match=misc
    echo "udev rule installed."
fi

echo "DodoHub installed in $prefix. Start it from the application menu, or with: $prefix/bin/dodohub"
case ":$PATH:" in *":$prefix/bin:"*) ;; *) echo "Note: $prefix/bin is not in your PATH." ;; esac
