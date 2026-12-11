# Interface and accessibility

ReePlay 0.6.4 refreshes the desktop interface around the music collection. The sidebar, import bar, Library or playlist hero, track list, network panels, and player remain in the same locations. The Library and playlist views use the same controls so editing or sharing a playlist does not change the playback workflow.

## Layout

- The sidebar holds Library, Local Network, playlists, Accessibility, and the palette selector. Its two main destinations use a segmented glass navigation control; the playlist list stays a regular scrollable panel.
- The top bar is dedicated to importing a Spotify or YouTube link. Import is disabled until a link is entered.
- The collection hero shows the cover, title, track count, and collection actions. Original theme illustrations and custom covers are retained.
- The track table shows title, artist, duration, and actions. Its current song highlight and context menus work as before. Search filters only the open collection.
- The player keeps Shuffle, Previous, Play or Pause, Next, and Loop in a single keyboard-accessible control group. Seek, volume, and the queue remain beside it. Imports continue in a separate progress dock.

## Components and source

The glass controls in `frontend/src/components/liquid-glass/` are copied from [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass), licensed under MIT by Bilal Abdullah Gürşen. The upstream copyright and license are preserved in [`frontend/src/components/liquid-glass/LICENSE`](../frontend/src/components/liquid-glass/LICENSE). ReePlay uses the original Button, Button Group, Tabs, and Input components. Their UI SDK behaviour comes from `@ui-sdk/core` and `@ui-sdk/react`.

React 19, Tailwind CSS 4, and the `@/` source alias support those components. `frontend/src/tailwind.css` loads Tailwind's theme and utilities without replacing the app's base styles. `frontend/src/overhaul-064.css` defines ReePlay's layout and visual adjustments. The existing theme files provide colours and illustrated backgrounds. Install dependencies with `npm ci` in `frontend/`; no extra setup is needed for an installed desktop package.

The glass renderer uses one WebGL2 context for the controls. If WebGL2 is unavailable, the controls keep a CSS appearance and remain usable. Screenshots may therefore differ slightly between graphics drivers. All glass canvases are decorative and hidden from assistive technology.

## Keyboard and motion

Tab and Shift+Tab reach the interactive controls. The main navigation uses arrow keys as a segmented control; the grouped player buttons share a toolbar tab stop and support arrow, Home, and End keys. Icon-only controls have accessible names, disabled actions retain their state, and Shuffle and Loop expose `aria-pressed`. Existing playback shortcuts are listed in the [Quick start](../README.md#quick-start).

The Accessibility menu can enlarge text, increase contrast, and reduce motion. The controls also respect the operating system's reduced-motion preference. The track list and panels remain ordinary DOM content, so they can be navigated without WebGL2.

## Themes

Dark is the default. Graphite 90, Vaporwave, Memphis Shapes, Stereo 2000, Coastal Sunset, and data-only user themes remain selectable from the palette. Adding a custom theme changes colour variables only; it cannot execute code. For manifest fields and examples, see [Themes and plugins](themes.md).
