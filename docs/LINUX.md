# DodoHub on Linux

DodoHub runs on Linux with the same features as on Windows. It was tested on Manjaro with KDE Plasma 6 on Wayland and PipeWire, and it is built to work on GNOME and X11 too.

## Install

Download a package from the Releases page:

- **Debian, Ubuntu, Mint, Pop!\_OS:** `DodoHub_x.y.z_amd64.deb`, then `sudo apt install ./DodoHub_x.y.z_amd64.deb`
- **Fedora, openSUSE:** `DodoHub-x.y.z-1.x86_64.rpm`, then `sudo dnf install ./DodoHub-x.y.z-1.x86_64.rpm`
- **Anything else, Arch and Manjaro included:** `DodoHub_x.y.z_amd64.AppImage`. Make it executable (`chmod +x`) and run it. Then do the one-time step below.

On first launch, the setup checks for the tools DodoHub uses (`pactl`, `wl-clipboard` or `xclip`, `xdg-utils` and a few others) and for the keyboard and mouse permission. It can install what's missing on Debian, Ubuntu, Fedora and Arch and their derivatives, asking for your password through pkexec, or show you the command to run. You can skip it.

The `.deb` and `.rpm` packages install the udev rule for you. Unplug and replug a SteelSeries headset once after installing, or restart.

### Updates

The AppImage, `.deb` and `.rpm` update themselves: DodoHub downloads a new version in the background, checks its signature, and installs it when you click **Restart to update** in Settings or in the tray menu. The `.deb` and `.rpm` ask for your password through pkexec. A copy installed with `packaging/install-linux.sh` doesn't update itself: `git pull` and run the script again.

### One-time step for the AppImage

DodoHub needs two device permissions: `/dev/uinput`, to press keys and move the mouse, and your SteelSeries headset over hidraw, to read its battery and ChatMix. Download [`70-dodohub.rules`](../packaging/linux/70-dodohub.rules) and run:

```sh
sudo install -m 644 70-dodohub.rules /etc/udev/rules.d/
sudo udevadm control --reload-rules && sudo udevadm trigger
```

The rule gives these devices to the user sitting at the computer, the way Steam's own rules do for controllers. Many systems already allow it because Steam, KDE Connect or Arctis Sound Manager is installed. If the Keyboard and Mouse actions already work, you can skip this.

### Optional: keyboard and mouse triggers

The automation triggers **A shortcut is pressed** and **A mouse button is clicked** read your keyboards and mice, on Wayland and X11 alike. Linux keeps those devices for root and the `input` group, so this needs one more rule, [`71-dodohub-triggers.rules`](../packaging/linux/71-dodohub-triggers.rules). No package installs it for you:

```sh
sudo install -m 644 71-dodohub-triggers.rules /etc/udev/rules.d/
sudo udevadm control --reload-rules && sudo udevadm trigger --subsystem-match=input
```

It lets the user sitting at the computer read keyboards and mice. Every program that user runs can then read them too, as on X11, which is why it is a separate step. Skip it if you don't use these triggers. Adding yourself to the `input` group has the same effect.

DodoHub picks up the permission within five seconds, and a keyboard or mouse plugged in later too. A tap on a touchpad is not a click for these triggers, because the desktop turns taps into clicks after DodoHub reads the device. A real press on the touchpad counts.

### Build it yourself

```sh
git clone <this repository> && cd DodoHub
python -m venv server/.venv && server/.venv/bin/pip install -r server/requirements.txt pyinstaller
server/.venv/bin/python packaging/build.py          # needs pnpm, or npx
cd desktop/src-tauri && cargo tauri build --bundles deb && cd ../..
sh packaging/install-linux.sh --udev                  # installs in ~/.local, without root (sudo only for the rule)
```

`sh packaging/build-install-linux.sh --udev` does the last three lines in one go, from the current state of the repository.

On Arch and Manjaro, the build needs `webkit2gtk-4.1 libayatana-appindicator librsvg rust nodejs`. `sh packaging/install-linux.sh --uninstall` removes the app.

## What each integration uses

| Integration                                        | On Linux                                                                                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| PC volume and mute                                 | PipeWire or PulseAudio, through `pactl`                                                                                          |
| Apps                                               | the `.desktop` entries of your menu, Flatpak included. An app shows as open when its process runs                                |
| Lock, sleep, shut down, restart, sign out          | systemd-logind, and KDE or GNOME for a clean sign-out                                                                            |
| Screen off, show desktop, close window, screenshot | KDE (KWin, Spectacle, kscreen-doctor), or GNOME and X11 equivalents                                                              |
| Move windows, window layouts, open windows         | X11, and KDE, Sway or Hyprland on Wayland. GNOME on Wayland needs the [Window Calls](https://extensions.gnome.org/extension/4724/window-calls/) extension. See [Windows and layouts](INTEGRATIONS.md#windows-and-layouts) |
| Keyboard and mouse                                 | a virtual device on `/dev/uinput`, so it works on Wayland. Shortcuts follow your keyboard layout (AZERTY, QWERTZ…)               |
| Keyboard and mouse triggers                        | the event devices in `/dev/input`, with the optional rule above. Not tried on a real desktop yet, only the reading code was tested |
| Now playing                                        | MPRIS: Spotify, Firefox, Chrome, VLC and any other player that shows up in your desktop's media controls                         |
| Notifications                                      | every notification your desktop shows                                                                                            |
| Batteries                                          | UPower: Bluetooth devices, PlayStation and Xbox controllers, Logitech devices supported by the kernel, plus SteelSeries headsets |
| Hardware                                           | CPU, RAM, disks, network, and NVIDIA (NVML) or AMD GPUs                                                                          |
| Profile that follows the app in front              | X11 (`xdotool` or `xprop`), Hyprland, Sway and KDE on Wayland. GNOME on Wayland needs the Focused Window D-Bus extension. Only the X11 parsers were tested, no desktop was tried yet |
| SteelSeries                                        | see below                                                                                                                        |
| Discord, weather, AI agents, API requests          | the same as on Windows                                                                                                           |

## SteelSeries headsets

SteelSeries GG and Sonar don't exist on Linux. DodoHub works with what you have:

- **With [Arctis Sound Manager](https://github.com/loteran/Arctis-Sound-Manager)** running, DodoHub uses its Game, Chat, Media and Aux channels as Sonar's, its microphone chain for the mic, and reads the headset's battery, ChatMix and dial through it. The **Change a headset setting** action sends a setting to the headset through it. Volumes you change from the Hub are saved where Arctis Sound Manager restores them.
- **Without it**, DodoHub reads the battery, ChatMix and dial straight from the headset, for the Arctis 1, 7, 7+, 9 and the Nova 3, 4, 5, 7 and Pro families. It only sends the status request the headset already answers to, and never changes a setting. The Master, Game and Chat faders drive the headset's own PipeWire outputs, and Mic its microphone.

## Known limits

- Logitech G HUB doesn't exist on Linux. Logitech batteries come from the kernel, which knows most Unifying and Lightspeed receivers but not every recent one. Solaar shows the same devices.
- On GNOME under Wayland, Screen off has no direct command and turns on the screen saver instead.
- Open apps are matched by process name. If a launcher starts a process with another name, set it in the button's advanced options.

## Where things are

- Settings, pages and log: `~/.local/share/com.dodohub.desktop/` (`dashhub.log` there)
- Start at login: `~/.config/autostart/DodoHub.desktop`, managed by the **Start with the computer** setting
- If the window stays blank on an NVIDIA card, DodoHub already sets `WEBKIT_DISABLE_DMABUF_RENDERER=1`. Try `WEBKIT_DISABLE_COMPOSITING_MODE=1 dashhub` too.
