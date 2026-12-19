<div align="center">

<img src="assets/logo.svg" width="88" height="88" alt="Vigie logo">

# Vigie

**The console that tells you what's happening on your server — before it becomes a problem.**

![Platform](https://img.shields.io/badge/platform-Windows-0067c0)
![Interface](https://img.shields.io/badge/interface-HTML%20%2F%20CSS%20%2F%20JS-f7df1e)
![Network](https://img.shields.io/badge/network-local%20only-2dd4a7)
![License](https://img.shields.io/badge/license-MIT-informational)
![Open Source](https://img.shields.io/badge/open%20source-yes-success)

<img src="assets/apercu-clair.png" width="880" alt="Vigie overview, light theme">

</div>

## Contents

- [In short](#in-short)
- [Download](#download)
- [Features](#features)
- [Screenshots](#screenshots)
- [How it works](#how-it-works)
- [Setting up your sites](#setting-up-your-sites)
- [Interface language](#interface-language)
- [Security, by design](#security-by-design)
- [Requirements](#requirements)
- [What's in this repository](#whats-in-this-repository)
- [Try the interface without a server](#try-the-interface-without-a-server)
- [Themes](#themes)
- [Tech stack](#tech-stack)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License](#license)

## In short

You host one or more websites at home, on a Windows machine with XAMPP. It runs fine — until the
day the disk fills up, an IP address starts hammering `wp-login.php`, or the HTTPS certificate
expires without anyone seeing it coming.

**Vigie** is a monitoring and administration console built for exactly that case: a small personal
server, at home. It runs in two parts — a lightweight agent installed once on the server, and a
client on your PC that connects to it over the local network — and gives you, at a glance, the real
state of the machine: CPU, memory, web traffic, ongoing attacks, XAMPP services, certificates,
backups, files, local network. All without ever opening a single port to the Internet.

## Download

Grab the latest build from the [Releases page](https://github.com/xjghnxhlh/Vigie/releases/latest):

| File | What it is |
|---|---|
| `VigieServeur.exe` | The agent — install it once on the machine that hosts your sites |
| `Vigie.exe` | The client — run it on your own PC to open the console |

Both are self-contained Windows executables (no separate runtime to install). A SHA-256 checksum is
published with every release.

## Features

| | |
|---|---|
| 📊 **Live overview** | CPU, memory, network, disks, updated continuously (real-time stream, no manual refresh) |
| 🌐 **Web traffic** | Visitors, requests, error codes and Apache logs, parsed and ranked |
| 🛡️ **Security & attacks** | Intrusion-attempt detection, IP banning, a one-click "lockdown mode" that cuts off external access |
| ✅ **Security audit** | Checks for common weaknesses (exposed ports, full disk, expiring certificate…) with a suggested fix |
| 🧩 **Services & processes** | Start, stop, restart Apache, MySQL, Windows services; see what's running and close a program |
| 🔒 **Websites** | Checks that every site responds and that its HTTPS certificate is valid |
| 📁 **Files** | Browse, upload, edit, download server files, with a trash bin |
| 💾 **Backups & database** | Scheduled backups of sites and databases, kept locally |
| 📡 **Local network** | List of connected devices, ping, new-device detection |
| 🔔 **Alerts** | Windows notifications, and on Discord via a simple webhook |
| 🎨 **4 themes** | Light, dark, graphite, navy — plus "automatic", which follows Windows |
| ⌨️ **Command palette** | `Ctrl + K` to jump anywhere in the interface without the mouse |

## Screenshots

<table>
<tr>
<td width="50%"><img src="assets/apercu-sombre.png" alt="Dark theme"><br><sub align="center">Dark</sub></td>
<td width="50%"><img src="assets/apercu-graphite.png" alt="Graphite theme"><br><sub>Graphite</sub></td>
</tr>
<tr>
<td width="50%"><img src="assets/apercu-marine.png" alt="Navy theme"><br><sub>Navy</sub></td>
<td width="50%" valign="middle">

Every theme automatically adjusts the title bar and the window's native controls (background,
buttons), not just the web page inside — including following Windows' light/dark mode.

</td>
</tr>
</table>

*(The addresses, domain names and accounts shown are examples — nothing real.)*

## How it works

Vigie is a **client / agent** application designed to stay strictly private:

- **`VigieServeur`** is installed once on the machine that hosts the site. It's a Windows service
  that exposes a local HTTPS API on port `9443`, **reachable only from the local network**.
- **`Vigie`** (the client) runs on your PC. A WebView2 window displays the web interface shown
  above — in this repository, that's the interface served from `wwwroot/`.
- On the first connection, the client shows a **fingerprint** of the server's certificate that you
  have to validate yourself (the *TOFU* principle, "trust on first use", like SSH): no external
  certificate authority, no dependency on a third-party service.
- Authentication reuses the **Windows account** already present on the server (the same one used
  for Remote Desktop), with a lockout after 5 failed attempts and optional two-factor
  authentication (TOTP).
- The client stays connected through a continuous stream (*server-sent events*): charts and
  counters move live, without polling the server in a loop.

## Setting up your sites

Vigie has no list of sites to fill in by hand: the **Websites** page reads the server's Apache
(XAMPP) configuration directly.

- **Sites already hosted on the server**: as soon as a vhost exists in the Apache configuration
  (`httpd-vhosts.conf`), it shows up automatically on the page with its HTTP status, response time,
  uptime over time and HTTPS certificate state. Nothing to do on the Vigie side. If the XAMPP
  folder isn't detected automatically, you can set it by hand in **Settings → XAMPP folder**.
- **Any other site, even outside this server**: at the bottom of the Websites page, a free-text
  field lets you type a URL (`https://my-other-site.com`) and click **"Watch this site"**. It's
  added to monitoring immediately, and a **"Remove"** button lets you take it off at any time.
- **HTTPS certificates**: if win-acme or certbot is installed on the server, a **"Renew the
  certificate"** button appears directly on the page (it restarts Apache afterwards, so a password
  confirmation is required). Otherwise, Vigie explains how to install win-acme.
- **Access to files and backups in other folders** (for example a site that doesn't live under
  `htdocs`): declare them in **Settings → Extra accessible folders**, one folder per line — they
  then become visible on the server's Files and Backups pages.

## Interface language

The navigation chrome, login screen and dialogs automatically detect the browser's language
(`navigator.language`): French if the machine is set to French, **English in every other case**.
That mechanism lives in [`wwwroot/i18n.js`](wwwroot/i18n.js) — one dictionary per language plus a
`t(key)` function — and depends on no external service. The page content itself
(`wwwroot/pages.js`) is written in English; adding another language there means translating its
strings directly. Adding a language to the chrome is a matter of copying the `en` dictionary in
`i18n.js` and translating it.

## Security, by design

- No feature is reachable from the Internet: Vigie refuses anything that doesn't come from the
  local network, and **port `9443` is never meant to be forwarded on the router**. There's nothing
  to gain from doing so anyway, since the app itself only accepts LAN traffic.
- The remote administration console (PowerShell) is **closed by default**; signing in with your
  password opens it for a 30-minute window, after which it closes itself again.
- 5 wrong passwords trigger a 15-minute lockout.
- A deleted file stays for 30 days in a trash bin before it's permanently removed.

## Requirements

- Windows 10 or Windows 11 (or Windows Server) on the machine that will run `VigieServeur`.
- [XAMPP](https://www.apachefriends.org/) (Apache + MySQL) so the web-traffic, sites and database
  pages have something to show — the system pages (CPU, memory, processes, Windows services, local
  network) work without it.
- A Windows account with administrator rights on the server, used to sign in (the same one you'd
  use for Remote Desktop).
- Any Windows PC on the same local network to run the `Vigie` client.

## What's in this repository

The agent (`VigieServeur`) is a compiled Windows service; its code never existed as a separate
project on this machine — only its web interface can be modified from the outside, as an embedded
resource. This repository therefore gathers:

- **`wwwroot/`** — the complete source code of the interface: HTML/CSS/JS, no framework at all.
- **`outils/`** — the toolchain that keeps this interface alive *without ever recompiling the
  agent*:
  - `extract_bundle.py` / `rebundle.py` — extract, then re-inject, the embedded resources of a
    self-contained (*single-file*) .NET executable;
  - `patchres/` — a low-level patcher written in C# (on top of
    [Mono.Cecil](https://github.com/jbevain/cecil)) that replaces resources, string literals and
    even hard-coded colors directly in the compiled assembly's metadata — with a `--verify` mode
    that re-checks the result;
  - `page-client/` — the two versions (before/after) of the "Vigie isn't responding" page, shown
    by the client when it can't reach the agent;
  - `apercu/server.js` — a fake Vigie server, used to preview and iterate on the interface with
    demo data, without any real agent or server.
- **`construire.ps1`** — rebuilds `VigieServeur.exe` (and `Vigie.exe`) with the up-to-date
  interface, starting from the executables already installed.

## Try the interface without a server

```powershell
node outils/apercu/server.js wwwroot 9601
```

then open `http://127.0.0.1:9601` — the full interface, with simulated data (traffic, attacks,
network devices…), no installation required.

## Themes

The four themes live entirely in `wwwroot/app.css`, as CSS variables (`[data-theme="…"]`): colors,
densities, everything is derived from there. The choice is made from the interface ("Appearance"
icon, `Settings → Appearance`, or `Ctrl+K`) and is remembered per device. Adding a theme means
adding a block to `app.css` and a line to `THEMES` (`app.js`).

## Tech stack

`WebView2` (client) · `ASP.NET` (agent, Windows service) · plain HTML / CSS / JS (interface) ·
`Mono.Cecil` (compiled-resource patching) · Python & Node.js (build tooling)

## FAQ

**Does Vigie open anything on the Internet?**
No. The agent only listens on the local network (port `9443`). Nothing needs to be forwarded on
your router, and the app refuses any connection that doesn't come from the LAN.

**Does it work with any web server?**
The current version is built around XAMPP (Apache + MySQL) on Windows, the most common setup for a
home server. The monitoring pages (CPU, memory, network, processes, Windows services, local
devices) work regardless of what you run.

**Is my data sent anywhere?**
No. Everything stays between the agent and your own client, on your own network. The only optional
outgoing calls are a Discord webhook you configure yourself for alerts, and an optional public-IP
check against api.ipify.org — both can be turned off in Settings.

**Can I add other languages to the interface?**
Yes — see [Interface language](#interface-language) above.

## Contributing

Issues and pull requests are welcome, in particular for the web interface in `wwwroot/` and the
build tooling in `outils/`. The compiled agent (`VigieServeur`) has no separate source project on
this machine (see [What's in this repository](#whats-in-this-repository)), so changes to its
embedded resources go through the patcher in `outils/patchres/`.

## License

[MIT](LICENSE)
