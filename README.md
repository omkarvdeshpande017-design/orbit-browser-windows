# Orbit for Windows

[Download ZIP](https://github.com/omkarvdeshpande017-design/orbit-browser-windows/releases/download/v1.0.0/Orbit-1.0.0-windows-x64.zip) · [Website](https://omkarvdeshpande017-design.github.io/orbit-browser-windows/) · [SHA-256](https://github.com/omkarvdeshpande017-design/orbit-browser-windows/releases/download/v1.0.0/SHA256SUMS.txt) · [Test runs](https://github.com/omkarvdeshpande017-design/orbit-browser-windows/actions)

Orbit 1.0.0 is a small experimental browser built with Electron and Chromium. It offers tabs, bookmarks, history, find in page, editable shortcuts and three themes. Search with Google, DuckDuckGo or Bing.

<img src="docs/preview.png" alt="Orbit new tab page on Windows" width="860">

## Install and use

Use Windows 11 on an Intel or AMD 64-bit PC. Select **Extract All** on the ZIP, open the extracted Orbit-win32-x64 folder and run **Orbit.exe**. Keep the files together. The executable is unsigned. If Windows blocks it, keep your protection enabled and build from source.

Verify the download against [SHA256SUMS.txt](https://github.com/omkarvdeshpande017-design/orbit-browser-windows/releases/download/v1.0.0/SHA256SUMS.txt). The expected SHA-256 for Orbit-1.0.0-windows-x64.zip is `ce1a1eb31a2e22c64bc09b9c892bdfae1d2a4869864d9ad30c9bc938774fcd4a`.

Press Ctrl+L to enter a site or search, Ctrl+T for a tab, Ctrl+W to close it and Ctrl+Shift+T to reopen. Ctrl+D saves a bookmark, Ctrl+H opens history and Ctrl+F finds text. Choose Customize on a new tab for themes, shortcuts and search preferences.

## Build from source

1. Install Node.js 24 with npm and Git on a Windows x64 desktop.
2. Clone this repository and move into its folder.

       git clone https://github.com/omkarvdeshpande017-design/orbit-browser-windows.git
       cd orbit-browser-windows
       npm ci

3. Run `npm run lesson` for a one-page example. Close it and run `npm start` to try the complete browser.
4. Change the theme colors in `ui/style.css` or the initial shortcuts in `lib/profile.js`. Existing profiles keep their saved choices. Relaunch the app to try changes.
5. Run `npm test` for navigation and profile tests. Run `npm run smoke` on your desktop for a real Chromium window and temporary local test site. It verifies tab restoration, bookmarks, navigation, page isolation, search within a page and more.
6. Run `npm run pack` on Windows to create `release/Orbit-win32-x64`. Keep all files together. Rebuilding replaces this output folder. The manual GitHub Actions workflow also tests and packages the program. Leave Publish off for a test run.

## Source map

- `main.js` launches the app. `lib/browser.js` owns commands and menus.
- `ui/` holds the toolbar, sidebar and home page. `preload.js` exposes the toolbar commands.
- `lib/tabs.js` attaches one site view at a time. Sites run in sandboxed views with Node integration disabled.
- `lib/navigation.js` handles HTTPS, loopback development addresses and search phrases.
- `lib/profile.js` stores up to 500 bookmarks, 300 recent pages, seven shortcuts and preferences.

## Limits and privacy

Orbit is a learning project without automatic updates or an independent security review. Use public, non-sensitive pages. Site permission requests, downloads and remote HTTP are disabled. Some sites may fail. Full URLs and settings are stored locally in `orbit-profile.json` in the application's user data directory. Cookies and site data use a separate persistent session. Search terms go to the selected provider. Clear history or site data through the app.
