# Changelog

## 2.0.0 — 2026-12-29

Vigie used to show problems. It now deals with them. One download for both languages.

### Added
- **To fix**: the home page lists what is wrong, with a button for each problem and **Fix everything** for the lot
- **Orders**: "when a site is down for 3 minutes, restart Apache and notify me". 10 kinds of actions, run by the server
- **Why?**: follows the whole chain of a broken site and shows the last error it wrote
- Create a site, publish it by dropping a zip or a folder, go back to an older version, put it under maintenance
- Look inside a backup and restore only what you need. Repair MySQL databases
- **Clean-up**: what can go safely, a map of the disk, the biggest files
- The inspection can close the weaknesses it finds: open phpMyAdmin, readable `.env` files, PHP errors, Apache version…
- **Logbook**: everything Vigie saw and did, in order
- **Ask Vigie** (`Ctrl + K`) runs actions, and the icon near the clock can fix, back up and restart
- The client offers to update the server when a newer `VigieServeur.exe` is next to it

### Changed
- A new interface, drawn like a sea chart, with day, dusk and night colors that can follow the clock
- English and French are in the same files. The language follows Windows and can be changed in Settings
- Every change to Apache is tested first, and undone if Apache refuses it
- `build.ps1` no longer needs `-Language`

### Removed
- `wwwroot-fr/` and the separate French release

## 1.2.0-fr — 2026-12-19

The French version of 1.2.0, with the same features. See the [French documentation](README.fr.md).

- `VigieServeur.exe` and `Vigie.exe` in French, updated to 1.2.0
- The client no longer comes with a preset server address from a real network
- You can switch between English and French on the same server: password, settings and bans are kept
- `wwwroot-fr/`, `build.ps1 -Language fr` and a French demo (`--fr`)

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
