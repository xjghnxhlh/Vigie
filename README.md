<div align="center">

<img src="assets/logo.svg" width="88" height="88" alt="">

# Vigie

**See what's happening on your home web server, and fix it, from one window.**

Live monitoring, attack blocking and administration for Windows + XAMPP. Local network only.

**EN** · [FR](README.fr.md)

[![Release](https://img.shields.io/github/v/release/xjghnxhlh/Vigie?color=0067c0)](https://github.com/xjghnxhlh/Vigie/releases/latest)
[![CI](https://github.com/xjghnxhlh/Vigie/actions/workflows/ci.yml/badge.svg)](https://github.com/xjghnxhlh/Vigie/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011%20%7C%20Server-0067c0)
![Dependencies](https://img.shields.io/badge/interface-zero%20dependencies-2ea44f)
[![License](https://img.shields.io/badge/license-MIT-informational)](LICENSE)

[**Download**](https://github.com/xjghnxhlh/Vigie/releases/latest) · [Watch the video](https://www.youtube.com/watch?v=WUv8QILIIJY) · [**Try it online**](https://xjghnxhlh.github.io/Vigie/demo/) · [How it works](#how-it-works) · [Build](#build-it-yourself-in-english-or-french) · [FAQ](#faq)

<img src="assets/overview-dark.png" width="900" alt="Vigie overview: CPU, memory, network, web requests, attacks and issues to fix">

<a href="https://www.youtube.com/watch?v=WUv8QILIIJY"><img src="assets/video.jpg" width="640" alt="Video: a guided tour of Vigie"></a>

▶ [**Watch the guided tour on YouTube**](https://www.youtube.com/watch?v=WUv8QILIIJY) · 3 minutes, every page of the menu

</div>

## Which version to download

Vigie comes in two languages. The features are the same.

| Language | Release |
|---|---|
| **EN** · English | [**v1.2.0**](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0) |
| **FR** · French | [v1.2.0-fr](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0-fr) · [documentation en français](README.fr.md) |

Files have the same names in both: take `Vigie.exe` **and** `VigieServeur.exe` from the same release.

## Why Vigie

You host a few sites at home on a Windows PC with XAMPP. It works, until the disk fills up, a bot starts
hammering `wp-login.php`, or a certificate expires and nobody notices.

Vigie puts a small agent on the server and a window on your PC. You see problems as they appear, and most of them
are one click away from being fixed. No cloud, no account, no port to open.

## Features

| | |
|---|---|
| 📊 **Live overview** | CPU, memory, network, disks and requests, streamed in real time, with a list of what needs fixing |
| 🌐 **Web traffic** | Visitors, top pages, bots, error codes and Apache/PHP errors, parsed live from your logs |
| 🛡️ **Attack blocking** | Spots SQL injection, path traversal, scanners and brute force, then bans the address in the Windows firewall |
| 🚨 **Lockdown mode** | Cuts your sites off from the Internet in one click while your local network keeps working |
| ✅ **Security audit** | A score and a concrete fix for each weakness: exposed `.env`, open phpMyAdmin, MySQL without a password… |
| 🔒 **Websites** | Reads your Apache vhosts and checks uptime, response time, DNS and HTTPS certificates |
| 🧩 **Services** | Start, stop and restart Apache, MySQL and Windows services, with automatic restart after a crash |
| 📁 **Files** | Browse, edit and upload. Deleted files stay 30 days in the trash, and a broken Apache config is rolled back |
| 💾 **Backups** | Daily archives of your sites, configuration and MySQL databases |
| 📡 **Local network** | Connected devices, new device alerts, ping, traceroute, Wake-on-LAN |
| 🔔 **Alerts** | Windows notifications, and Discord if you add a webhook |
| ⌨️ **Command palette** | `Ctrl + K` to jump to any page or run an action |

## Screenshots

<table>
<tr>
<td width="50%"><img src="assets/security.png" alt="Security page: banned addresses, attackers and live detections"><br><sub><b>Security</b>: who is attacking, how, and who is already banned</sub></td>
<td width="50%"><img src="assets/traffic.png" alt="Web traffic page: requests over time, top addresses, pages and browsers"><br><sub><b>Web traffic</b>: straight from the Apache logs</sub></td>
</tr>
<tr>
<td><img src="assets/audit.png" alt="Security audit page: score and list of checks with fixes"><br><sub><b>Security audit</b>: a score, and how to improve it</sub></td>
<td><img src="assets/sites.png" alt="Websites page: status, response time and certificate of each site"><br><sub><b>Websites</b>: uptime, DNS and certificates</sub></td>
</tr>
<tr>
<td><img src="assets/command-palette.png" alt="Command palette opened over the overview"><br><sub><b>Command palette</b>: <code>Ctrl + K</code></sub></td>
<td><img src="assets/overview-light.png" alt="Overview in the light theme"><br><sub><b>Light theme</b></sub></td>
</tr>
<tr>
<td><img src="assets/overview-graphite.png" alt="Overview in the graphite theme"><br><sub><b>Graphite theme</b></sub></td>
<td><img src="assets/overview-navy.png" alt="Overview in the navy theme"><br><sub><b>Navy theme</b></sub></td>
</tr>
</table>

<sub>Taken from the built-in demo: every name and address is fictional.</sub>

## Try it right now

**[Open the online demo](https://xjghnxhlh.github.io/Vigie/demo/)**: the whole interface in your browser, with made-up data. Nothing to install.

To run it on your PC, you only need [Node.js](https://nodejs.org/):

```powershell
git clone https://github.com/xjghnxhlh/Vigie.git
cd Vigie
node tools/preview/server.js
```

Then open `http://127.0.0.1:9601`.

## Installation

### Requirements

- **Server**: Windows 10, 11 or Windows Server, with an administrator account.
  [XAMPP](https://www.apachefriends.org/) is needed for the traffic, sites and database pages. Everything else works without it.
- **Your PC**: Windows 10 or 11 on the same local network, with the
  [WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (already there on most PCs).

### Steps

1. Download `Vigie.exe` and `VigieServeur.exe` from the
   [latest release](https://github.com/xjghnxhlh/Vigie/releases/latest) into the same folder.
2. Copy `VigieServeur.exe` to the server, run it there and accept the administrator prompt.
   Write down the **fingerprint** shown at the end.
3. Open `Vigie.exe` on your PC, click **Change the address** and enter the server's address.
4. Check that the fingerprint is the same, then sign in with the server's Windows account.

<details>
<summary><b>Windows says "Windows protected your PC"</b></summary>

The files are not signed, because code signing certificates are not free. Compare the SHA-256 with the one in the
release notes first:

```powershell
Get-FileHash .\VigieServeur.exe, .\Vigie.exe
```

If they match, click **More info**, then **Run anyway**.
</details>

<details>
<summary><b>Update or uninstall</b></summary>

- **Update**: in Vigie, go to **Settings → Update Vigie** and choose the new `VigieServeur.exe`. If the new version
  does not start, the server goes back to the previous one. Then replace `Vigie.exe` on your PC.
- **Change the language**: update in the same way with the files of the other release. Your password, settings and bans are kept.
- **Uninstall**: run `VigieServeur.exe` on the server and choose **3**.
</details>

## How it works

```mermaid
flowchart LR
  subgraph pc [Your PC]
    client["Vigie.exe<br/>window + notifications"]
  end
  subgraph server [Your server]
    agent["VigieServeur.exe<br/>Windows service"]
    agent --- windows["Windows: metrics, firewall,<br/>services, event logs"]
    agent --- xampp["XAMPP: Apache logs,<br/>vhosts, MySQL"]
  end
  client <-->|"HTTPS, port 9443<br/>local network only"| agent
```

- **The agent** is a Windows service with an HTTPS API and a live event stream. It reads Windows counters, event logs
  and Apache logs, and acts through standard tools such as the Windows firewall.
- **The client** displays the interface that the agent serves, the one in [`wwwroot/`](wwwroot). Any browser on the
  local network works too.
- **Trust** works like SSH: the agent creates its own certificate and you confirm its fingerprint once.
  The client warns you if it ever changes.

### Security

- Addresses outside the local network are refused, and the installer only opens the port for the local subnet.
- 5 wrong passwords block the address for 15 minutes. Two-factor authentication (TOTP) is available.
- Sensitive actions ask for the password again: power, updates, remote console, protected settings.
- The remote PowerShell console is closed by default and closes itself after 30 minutes.

> [!WARNING]
> Never forward port `9443` on your router. To reach Vigie from outside, use a VPN.

## What's in this repository

| Path | Contents |
|---|---|
| `wwwroot/` | The whole interface in English: plain HTML, CSS and JavaScript |
| `wwwroot-fr/` | The French pages. The style sheet and the icon come from `wwwroot/` |
| `tools/preview/` | Demo server, screenshots and page checks |
| `site/`, `tools/site/` | The [website](https://xjghnxhlh.github.io/Vigie/), with the online demo and the guides |
| `tools/patchres/` | [Mono.Cecil](https://github.com/jbevain/cecil) patcher that replaces the resources of a compiled .NET assembly |
| `tools/extract_bundle.py`, `tools/rebundle.py` | Unpack and rebuild a .NET single-file executable |
| `tools/client-page/` | The page shown when the server does not respond |
| `build.ps1` | Puts your modified interface into the released executables |

**The C# source code of the agent and of the client is not published here**: they are provided as compiled files
in the releases. The interface and the tools are open source, and `build.ps1` lets you customize the interface of
the real application. It compares the agent's code before and after to prove that only the interface changed.

## Build it yourself, in English or French

You can change the interface and build your own `Vigie.exe` and `VigieServeur.exe`, in the language you want.

> [!NOTE]
> `build.ps1` starts from the released `.exe` files and puts your interface into them. The C# code of the agent and
> of the window is not recompiled, because its source is not in this repository.

**1. Install the tools** (once), then open a new PowerShell window:

```powershell
winget install --id Git.Git -e
winget install --id Microsoft.DotNet.SDK.10 -e
winget install --id Python.Python.3.13 -e
```

**2. Get the repository:**

```powershell
git clone https://github.com/xjghnxhlh/Vigie.git
cd Vigie
```

**3. Change the interface** if you want to:

| Language | Pages | "Server not responding" page |
|---|---|---|
| **EN** | `wwwroot/` | `tools/client-page/offline.html` |
| **FR** | `wwwroot-fr/` | `tools/client-page/offline.fr.html` |

Colors and the icon are shared by both languages: `wwwroot/app.css` and `wwwroot/icon.svg`.
To see your changes without building, run `node tools/preview/server.js` (add `--fr` for French).

**4. Build.** The commands download the released files in the right language, then build.

**EN** · English version, in `dist-en`:

```powershell
mkdir base-en
curl.exe -L -o base-en\VigieServeur.exe https://github.com/xjghnxhlh/Vigie/releases/download/v1.2.0/VigieServeur.exe
curl.exe -L -o base-en\Vigie.exe https://github.com/xjghnxhlh/Vigie/releases/download/v1.2.0/Vigie.exe
powershell -ExecutionPolicy Bypass -File .\build.ps1 -Base base-en -Output dist-en -Language en
```

**FR** · French version, in `dist-fr`:

```powershell
mkdir base-fr
curl.exe -L -o base-fr\VigieServeur.exe https://github.com/xjghnxhlh/Vigie/releases/download/v1.2.0-fr/VigieServeur.exe
curl.exe -L -o base-fr\Vigie.exe https://github.com/xjghnxhlh/Vigie/releases/download/v1.2.0-fr/Vigie.exe
powershell -ExecutionPolicy Bypass -File .\build.ps1 -Base base-fr -Output dist-fr -Language fr
```

The script ends with the SHA-256 of both files. If you changed nothing, they are the same as in the release notes.

**5. Install** your files like those of a release: see [Installation](#installation) or **Update** just below it.

<details>
<summary><b>If the build stops</b></summary>

| Message | What to do |
|---|---|
| `The executables in … are not in the requested language` | `-Base` has the files of the other language. Use `base-en` with `-Language en`, `base-fr` with `-Language fr` |
| `VigieServeur.exe not found in …` | The folder given to `-Base` must contain both `.exe` files |
| `dotnet` or `python` is not recognized | Open a new PowerShell window after step 1 |
| `running scripts is disabled on this system` | Use the full command above, with `-ExecutionPolicy Bypass` |

</details>

## FAQ

<details>
<summary><b>Does it send my data anywhere?</b></summary>

No. There is no telemetry and no account. The agent makes two kinds of outgoing requests: your public IP is read from
`api.ipify.org` to check your DNS records (can be turned off in Settings), and alerts go to Discord if you add a
webhook. It also visits the sites you monitor, to check that they respond.
</details>

<details>
<summary><b>Does it work without XAMPP, or with Nginx or IIS?</b></summary>

System, processes, services, network, files and Remote Desktop protection work without XAMPP. Traffic analysis, site
detection and database pages are built for XAMPP (Apache + MySQL/MariaDB). You can still monitor any URL by hand.
</details>

<details>
<summary><b>Can it ban me by mistake?</b></summary>

Local addresses, the server, your router and your own public IP are never banned automatically. You can add others to
the whitelist in Settings.
</details>

<details>
<summary><b>A site is missing, or lives outside <code>htdocs</code></b></summary>

Sites come from the Apache vhosts. If XAMPP is not in a usual place, set its folder in **Settings → XAMPP folder**.
For files and backups outside `htdocs`, add the folder in **Settings → Extra accessible folders**.
</details>

<details>
<summary><b>Where are the logs and the backups?</b></summary>

On the server, in `C:\ProgramData\Vigie\vigie.log` and `C:\VigieBackups`. The backup folder can be changed.
</details>

<details>
<summary><b>Why is it called VigieServeur?</b></summary>

*Vigie* is French for a ship's lookout, and *serveur* means server.
</details>

## Guides

- [Block brute-force attacks on Apache for Windows](https://xjghnxhlh.github.io/Vigie/guides/block-brute-force-apache-windows/)
- [Secure XAMPP before you open it to the Internet](https://xjghnxhlh.github.io/Vigie/guides/secure-xampp/)

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to run the demo, check your
changes and test them in the real application. For a vulnerability, see [SECURITY.md](SECURITY.md).

If Vigie is useful to you, a ⭐ helps other people find it.

## License

[MIT](LICENSE)
