# ReePlay themes and plugins

ReePlay starts with the **Dark** theme. Open **Settings** at the bottom of the sidebar to choose **Graphite 90**, **Vaporwave**, **Memphis Shapes**, **Stereo 2000**, **Coastal Sunset**, or a theme you installed. The app-wide selection is saved in the desktop window's `localStorage`. Open a playlist and choose **Edit → Playlist theme** to give it its own theme. Choose **Use app theme** to remove that override. A missing custom theme falls back to the app-wide selection. If the old Light theme or the previous default Graphite 90 was selected, this version switches to Dark on first launch.

Since 0.6.4, the shared controls draw their glass using the active theme's CSS colours. The navigation, import field, collection buttons, and player transport use the same structure across themes. The illustrated hero backgrounds remain theme-specific. See [Interface and accessibility](interface.md) for component and fallback details.

**Vaporwave** uses dark purple, neon pink, and cyan, with a sunset horizon and perspective grid. **Memphis Shapes** uses a cream background, colorful geometric forms, and crisp borders. The original illustrations are SVG files in `frontend/public/images/vaporwave-horizon.svg` and `frontend/public/images/memphis-shapes.svg`; shared components are styled in `frontend/src/visual-themes.css`. Custom playlist covers remain visible in both themes.

The previews below use fictional tracks and show the theme artwork at 1440×900. They were captured before the 0.6.4 control refresh, so the current buttons and navigation differ.

![Vaporwave theme preview](theme-previews/vaporwave.png)

![Memphis Shapes theme preview](theme-previews/memphis.png)

**Coastal Sunset** evokes the atmosphere of GTA VI with a purple, coral, and pink palette and an original coastal panorama created for ReePlay. It contains no official game logos, characters, or images. The illustration is in `frontend/public/images/coastal-sunset.png` and appears only when that theme is selected.

**Stereo 2000** uses translucent panels, glossy buttons, and an original sky-and-hills landscape in `frontend/public/images/aero-landscape.png`. It does not reproduce an existing operating system background. Theme images and SVGs are frontend source assets; Vite copies them into `frontend/dist/images/` during the build.

## Installing a theme

1. Copy a `.json` file into `~/Documents/ReePlay/themes/plugins/` for the installed desktop app, or into `themes/plugins/` in the source project.
2. Restart ReePlay, then choose the theme in **Settings** or in a playlist's **Edit** dialog.

A ready-to-edit example is available in `themes/examples/ambra.json`. Copy it into the app's plugin folder and modify it. You can add example manifests to the repository to share them.

## Manifest format

```json
{
  "id": "my_theme",
  "name": "My theme",
  "style": "flat",
  "colors": {
    "bg": "#111827",
    "text": "#ffffff",
    "accent": "#50a7ff"
  }
}
```

`id` accepts lowercase letters, digits, `_`, and `-` (2–32 characters, starting with a letter). `name` is the label shown in the app (maximum 40 characters). `style` can be `flat` or `glossy`; glossy adds highlights and raised borders modeled on Stereo 2000. Colors are hexadecimal `#RRGGBB` strings. Available keys are `bg`, `sidebar`, `surface`, `text`, `muted`, `border`, `accent`, `accent_text`, `selected`, `row_alt`, `player`, `danger`, and `positive`. Missing keys inherit the dark theme. Invalid manifests are ignored.

Themes are **data only**: they do not run JavaScript or Python. To propose a theme on GitHub, add a manifest in `themes/examples/` and a screenshot demonstrating readable text, selection states, and controls.
