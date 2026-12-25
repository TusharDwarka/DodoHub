# Plugin template

A working DodoHub plugin to copy and change. It shows every part a plugin can have:

| File | What it shows |
|---|---|
| `plugin.py` | settings, polling, state, actions, a lit on/off button, a slider control, ready-made buttons, an HTTP route |
| `widget.js` | a custom widget that reads the state and runs the plugin's actions |
| `widget.css` | its style, built on the theme variables |
| `locales/en.json`, `locales/fr.json` | the text: English is required and is the fallback, other languages are optional |
| `dashhub.json` | the plugin id and the DodoHub version it was built on, read by the marketplace |

DodoHub skips folders whose name starts with `_`, so this template never shows up in the app as it is.

## Start a plugin from it

1. Copy the folder. For development, put it next to the built-in plugins:

   ```sh
   cp -r plugins/_template plugins/my_plugin
   ```

   For an installed DodoHub, put it in the `extensions` folder of the data folder instead:
   `%APPDATA%\com.dodohub.desktop\extensions\my_plugin` on Windows,
   `~/.local/share/com.dodohub.desktop/extensions/my_plugin` on Linux.

2. Replace `template` with your plugin id everywhere: `id` in `plugin.py`, the widget type, the action paths,
   the keys in `locales/*.json`, and the names in `widget.js` and `widget.css`. The id, the folder name and the key
   prefix should all be the same. Set the same id in `dashhub.json`.

3. Restart DodoHub. The plugin appears in **Editor → Extensions**, its buttons and widgets in the library.

4. Delete what you don't need. Most plugins only need `plugin.py` and the locales: the core widgets (button,
   value, gauge, slider) can show any state your plugin publishes.

The full guide is [docs/PLUGINS.md](../../docs/PLUGINS.md), and the reference is
[docs/PLUGIN_API.md](../../docs/PLUGIN_API.md).
