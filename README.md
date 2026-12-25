<p align="center">
  <img src="docs/media/logo.svg" alt="" width="112">
</p>

<h1 align="center">DodoHub</h1>

<p align="center">
  <strong>A glass control deck for your PC, on any spare screen.</strong><br>
  Put it on an old phone, a tablet, a Nest Hub or any browser on your network.
</p>

<p align="center">
  <a href="https://github.com/TusharDwarka/DodoHub/releases/latest"><strong>Download</strong></a> ·
  <a href="https://dodohub.pages.dev">Website</a> ·
  <a href="docs/ANDROID.md">Android app</a> ·
  <a href="docs/README.md">Guides</a> ·
  <a href="https://github.com/TusharDwarka/DodoHub/issues">Report a problem</a>
</p>

<img src="docs/media/hero.webp" alt="A DodoHub page behind glass: a flip clock, a record turning with the song that plays, the weather, water, a note, every monitor with its windows and the month" width="100%">

DodoHub runs on your PC (Windows, Linux or macOS) and shows pages of widgets and buttons on another screen over your local network. You build the pages in a desktop editor. It speaks 16 languages and needs no account.

It is built on [DashHub](https://github.com/alexistb2904/DashHub) by Alexis Thierry-Bellefond and keeps its features. DodoHub adds the glass themes and the widgets below.

## A screen worth leaving on

<img src="docs/media/looks.webp" alt="Four looks: a white desk page with a car and a record, a flip clock that fills the screen, a grey control panel with round keys and faders, and an amber tape deck" width="100%">

- **A flip clock that fills the screen**, upright or on its side. Tap any clock to open it, or make it the screensaver
- **A record that turns** while a song plays, with its tonearm. Previous, pause and next work for Spotify and for the video or song playing in Chrome, Opera, Edge or Firefox
- **Notes** typed or written with a finger, on sticky, lined, squared or black paper
- **Your own pictures without a tile**, such as your car on a transparent background, with a caption
- **The day, week, month or year in dots**, filling up as time goes by
- **Water, eye and movement breaks, and calm breathing**, with reminders you choose
- **Every monitor with its windows**: drag a window to another screen from your tablet
- **Notifications** that drop in over whatever page is open

Every one of them moves and resizes like the other widgets.

## Glass themes you can adjust

<img src="docs/media/themes.webp" alt="The same page in four glass themes: Lagoon, Northern Lights, Fuji and Dunes in light mode" width="100%">

Eighteen themes come with it. Lagoon, Northern Lights, Fuji and Dunes are glass. Field, Tape, Cockpit and Departures look like hardware, and Noir and Desk stay out of the way. In **Settings → Appearance → Customize** you can change the colours, the background behind the glass, the blur, the gloss, the transparency, the corners and the font, and your screens follow as you move each slider.

<img src="docs/media/theme-editor.webp" alt="The theme editor with its preview, five colours and the choice of backgrounds" width="100%">

## What else it does

<img src="docs/media/phone.webp" alt="The same page on a phone" width="220" align="right">

- **Lyrics** in time with the song, **Discord** voice and mute, and your **audio mixer** as faders
- **AI coding agents**: see what Claude Code, Codex, Cursor and others are doing, and allow or deny a request with a tap
- **Buttons and macros**: a hotkey, an app, a command, or several actions in a row
- **Streaming**: OBS, Streamlabs, Twitch, Kick and YouTube
- **Smart home**: Home Assistant, Google Home, Hue, Sonos and many more
- **Automations** that run at a set time, on a shortcut or when a condition turns true
- **Clips** of the last seconds of your game, and live dashes for sim racing
- More than 50 extensions, and DashHub's community store for the rest

[Apps and devices](docs/INTEGRATIONS.md) has the full list.

<br clear="right">

## Where you live

The weather starts with the city of your PC's time zone, and you can pick another one. A PC in Mauritius also gets the [Mauritius extension](docs/INTEGRATIONS.md#mauritius): the Meteorological Services' cyclone warnings, planned power cuts, rupee rates, public holidays, and local news and radio. Anyone else can turn it on under **Extensions**. An extension for another country is a small Python folder, and [Writing a plugin](docs/PLUGINS.md) shows how.

## Build your pages

<img src="docs/media/editor.webp" alt="The DodoHub editor: the widget library on the left, a live preview in the middle, the page settings on the right" width="100%">

Drag a widget in, resize it, and the screen updates while you edit. The catalogue has ready-made pages for gaming, streaming, office work, studying, music and the smart home. See [The editor](docs/EDITOR.md).

Only the PC and the screens you allow can connect, each one as view only or with control. [Privacy and security](docs/PRIVACY.md) says what leaves the PC and where it goes.

## Get started

On Windows, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/TusharDwarka/DodoHub/main/install.ps1 | iex
```

On Linux or macOS, in a terminal:

```sh
curl -fsSL https://raw.githubusercontent.com/TusharDwarka/DodoHub/main/install.sh | bash
```

The script downloads the latest release, checks its SHA-256 checksum and installs it for your account. Run it again to update. You can also download an installer from the [Releases page](https://github.com/TusharDwarka/DodoHub/releases/latest): `DodoHub_x.y.z_x64-setup.exe` for Windows, or a `.deb`, a `.rpm` or an AppImage for Linux. A macOS build exists too, with fewer integrations.

On first launch, an assistant finds your screen, connects the apps you pick and builds your first pages. If DashHub is installed on the same PC, DodoHub copies its pages and settings and leaves DashHub as it was. [Install and first launch](docs/SETUP.md) walks through it and lists the install script's options.

The installers are not signed with a paid certificate, so Windows SmartScreen and macOS warn you the first time.

Then put it on a screen: install the [Android app](docs/ANDROID.md), cast to a Nest Hub, or open the address DodoHub shows in a browser.

## Documentation

| Guide                                             | What's in it                                                                                       |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [Install and first launch](docs/SETUP.md)         | The setup assistant, themes, where your data lives, what works on each platform                    |
| [Screens](docs/SCREENS.md)                        | Cast displays, browsers, Echo Show, and what happens when the PC sleeps                            |
| [Android Companion](docs/ANDROID.md)              | Pairing a phone or tablet, the dedicated tablet mode, USB and ADB, managing it from the PC         |
| [AI agents](docs/AI_AGENTS.md)                    | What the Hub shows for each agent, and how to install the hooks                                    |
| [Link Discord](docs/DISCORD.md)                   | Creating the small Discord app DodoHub needs, step by step                                         |
| [Apps and devices](docs/INTEGRATIONS.md)          | OBS, Twitch, Kick, YouTube, Spotify, Home Assistant, lights, work apps, sim racing, windows, NAS   |
| [The editor](docs/EDITOR.md)                      | Pages, profiles, sequences, importing and exporting a profile                                      |
| [Privacy and security](docs/PRIVACY.md)           | Who can connect, view or control access, and what data leaves the PC                               |
| [Linux](docs/LINUX.md) and [macOS](docs/MACOS.md) | Installing on each, permissions and limits                                                         |
| [DodoHub Server](docs/SERVER.md)                  | Hosting DodoHub 24/7 on a Linux box or in Docker, with your PCs linked to it                       |
| [Writing a plugin](docs/PLUGINS.md)               | Your own extension, with the reference in [PLUGIN_API.md](docs/PLUGIN_API.md)                      |
| [Webhooks](docs/WEBHOOKS.md)                      | Values, banners, page changes and sequences sent by scripts, Home Assistant or a CI job            |
| [Build from source](docs/BUILD.md)                | Running the server alone, building the desktop app and the installers                              |

[docs/](docs/README.md) lists everything.

## Contributing

Bug reports, ideas, translations and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to run DodoHub from source, which checks to run and how the code is written. Report a security problem privately, as [SECURITY.md](SECURITY.md) explains.

## Credits and licence

DodoHub is based on [DashHub](https://github.com/alexistb2904/DashHub) v0.4.8, copyright (c) 2026 Alexis Thierry-Bellefond, under the [MIT licence](LICENSE). The extension store and the public guides are DashHub's. If you like the app, [sponsor its author](https://github.com/sponsors/alexistb2904). DodoHub is a separate project: please report its problems here and not to DashHub.

Rupee rates by [Exchange Rate API](https://www.exchangerate-api.com).
