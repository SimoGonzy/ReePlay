# Interface and accessibility

ReePlay 0.7.0 extends the Liquid Glass controls around the music collection. The sidebar, import bar, Library or playlist hero, track list, network panels, and player remain in familiar locations. The Library and playlist views share controls so editing or sharing a playlist does not change the playback workflow.

## Layout

- The sidebar holds Library, Local Network, and playlists without repeating the logo from the title bar. Playlist names and Settings use larger text, while long names are shortened visually. The playlist list scrolls without displaying scrollbars. Its compact footer shows the installed version and a status dot: green for up to date, yellow while checking or installing, blue when an update is available, and red if the check or installation fails. Hover over the version for the status detail. The Settings dialog groups the app theme, Accessibility, and update controls. The sidebar, playback queue, and player bar use the same translucent glass palette across all themes.
- On Windows, the compact Spotify or YouTube import field sits inside ReePlay's custom title bar. The title bar retains a free drag area and the window controls. On Linux, where the system draws the title bar, the import field remains at the top of the app. Import is disabled until a link is entered.
- The collection hero shows the cover, title, track count, and collection actions. Starting a playlist from its header launches a center-origin Sweep across the page when graphics and motion settings allow it. The player bar and full-screen controls play immediately. Original theme illustrations and custom covers are retained.
- The track table shows title, artist, duration, and actions. Its current song highlight and track/playlist context menus work as before. Glass Search filters only the open collection and offers matching tracks. Empty areas suppress the WebView's native browser menu.
- The player keeps Shuffle, Previous, Play or Pause, Next, and Loop in a single keyboard-accessible control group with a restrained glass reflection and legible icons. Seek, volume, and the queue remain beside it. A transparent audio spectrum with close, thicker bars rises from beneath the bottom edge while a track plays. Pausing or stopping lowers and fades the bars over 0.5 seconds before they disappear. Imports continue in a separate progress dock.
- The seek and volume sliders show filled progress and reveal their current value on hover or keyboard focus. They remain native range inputs, so arrow keys continue to work.
- Creating and editing a playlist use Glass Dialog. The editor can assign a theme to one playlist, including an installed custom theme. **Use app theme** removes the override. Escape cancels, and focus returns to the triggering control. Other dialogs are being migrated as their flows are refined.

## Full-screen listening

While a track is playing, select the full-screen icon in the player bar or press **F** while focus is outside an input or button. ReePlay expands its desktop window and portals the listening view to the document body so the view fills the window without inherited layout margins or scrollbars. It presents current artwork over a CSS vinyl record, song details, playback controls, seek, and volume. The existing audio element remains mounted, so opening and closing the view does not restart the track. Press **Esc** or **Exit full screen** to return. Once inside, playback can be paused and resumed without closing the view.

The full-screen button and **F** shortcut become available while a track is playing. During playback, the full-screen spectrum and the subtle player-bar spectrum read the same Web Audio `AnalyserNode`. The audio element remains the only player, and the canvas bars continue to update when a new track starts or the listening view is reopened. If Web Audio is unavailable or stops returning data, the bars use a restrained decorative fallback. The vinyl turns while music plays and stops when paused. A missing cover shows a drifting starfield. Reduced-motion settings keep the bars low and still. The artwork comes from the current local or network track; no image service is needed.

## Components and source

The glass controls in `frontend/src/components/liquid-glass/` are copied from [Liquid Glass UI](https://liquidglass.onemorethink.dev/llms-full.txt), licensed under MIT. The upstream license is preserved in [`frontend/src/components/liquid-glass/LICENSE`](../frontend/src/components/liquid-glass/LICENSE). ReePlay uses Button, Button Group, Tabs, Input, Search, Select, Dialog, Checkbox, Switch, and Sweep. Compact buttons repeated in every track row and the window title bar use the same accessible UI SDK Button base without an individual glass canvas, keeping large libraries responsive. Their UI SDK behavior comes from `@ui-sdk/core` and `@ui-sdk/react`.

React 19, Tailwind CSS 4, and the `@/` source alias support those components. `frontend/src/tailwind.css` loads Tailwind's theme and utilities without replacing the app's base styles. `frontend/src/overhaul-064.css` defines ReePlay's layout; `frontend/src/playback-064.css` styles the player; `frontend/src/ui-070.css` adapts the new controls; and `frontend/src/listening-room.css` defines the restrained listening view. `frontend/src/AudioSpectrum.tsx` draws both audio spectra. The existing theme files provide colors and illustrated backgrounds. Install dependencies with `npm ci` in `frontend/`; no extra setup is needed for an installed desktop package.

The glass renderer uses one WebGL2 context for the controls. If WebGL2 is unavailable, the controls keep a CSS appearance and remain usable. Screenshots may therefore differ slightly between graphics drivers. All glass canvases are decorative and hidden from assistive technology.

## Keyboard and motion

Tab and Shift+Tab reach the interactive controls. The main navigation uses arrow keys as a segmented control; the grouped player buttons share a toolbar tab stop and support arrow, Home, and End keys. Icon-only controls have accessible names, disabled actions retain their state, and Shuffle and Loop expose `aria-pressed`. Existing playback shortcuts are listed in the [Quick start](../README.md#quick-start).

Settings can enlarge text, increase contrast, and reduce motion. These preferences are loaded when ReePlay starts; opening or closing Settings does not reset the audio animation. When Reduce motion is enabled, the spectrum stays still by design. The controls also respect the operating system's reduced-motion preference. The track list and panels remain ordinary DOM content, so they can be navigated without WebGL2.

The app checks for published updates at startup. The sidebar reports whether the check succeeded or a newer release is available. The Settings dialog offers a manual check and, on supported installations, a download progress bar after **Update now** is selected. See [Releases and in-app updates](updates.md) for package support and release steps.

## Themes

Dark is the default. Graphite 90, Vaporwave, Memphis Shapes, Stereo 2000, Coastal Sunset, and data-only user themes remain selectable in Settings. The theme menu uses the Liquid Glass quick tempo. A playlist theme colors the main collection view while the sidebar, queue, title bar, and player bar keep their common glass appearance. Leaving the playlist restores the app theme in the collection view. If an assigned custom theme is unavailable, ReePlay falls back to the app theme. Adding a custom theme changes colour variables only; it cannot execute code. For manifest fields and examples, see [Themes and plugins](themes.md).
