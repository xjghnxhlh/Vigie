# Changelog

## 1.2.0 — 2026-12-19

The first release where the downloads themselves are in English.

### Changed
- `VigieServeur.exe` and `Vigie.exe` are now entirely in English: interface, alerts, security audit,
  installer, menus, notifications and log file. Previous downloads still shipped the French text.
- Sizes are shown in KB/MB/GB, and dates and numbers follow the English format.
- New installations store backups in `C:\VigieBackups`. Existing installations keep their settings.
- The repository was reorganized: `tools/`, `tools/preview/`, `tools/client-page/` and `build.ps1`.

### Fixed
- The English interface expected status values that the agent did not send, so site states, established
  connections, audit levels and service states were wrong outside the demo. Both sides now agree.
- The client no longer comes with a preset server address from a real network: it starts with the
  `192.168.1.10` example, and you enter your own.

### Added
- `build.ps1` checks that the agent's compiled code is untouched and can set the version number.
- `tools/preview/screenshots.js` takes the README screenshots and checks every page for errors.
- Continuous integration on every push and pull request.

### Removed
- The partial French/English switch (`i18n.js`): it only covered the menus and the agent did not serve it.

## 1.1.0

- Interface source code and documentation translated to English.

## 1.0.1

- First public release.
