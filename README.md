<div align="center">

<img src="assets/logo.svg" width="88" height="88" alt="">

# Vigie

**It sees what is wrong with your web server. Then it fixes it.**

A lookout for a home server on Windows + XAMPP: it bans attackers, restarts what crashes,<br>publishes your sites, and turns every problem it finds into one button.

**EN** · [FR](README.fr.md)

[![Release](https://img.shields.io/github/v/release/xjghnxhlh/Vigie?color=0067c0)](https://github.com/xjghnxhlh/Vigie/releases/latest)
[![CI](https://github.com/xjghnxhlh/Vigie/actions/workflows/ci.yml/badge.svg)](https://github.com/xjghnxhlh/Vigie/actions/workflows/ci.yml)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011%20%7C%20Server-0067c0)
![Dependencies](https://img.shields.io/badge/interface-zero%20dependencies-2ea44f)
[![License](https://img.shields.io/badge/license-MIT-informational)](LICENSE)

[**Try it in your browser**](https://xjghnxhlh.github.io/Vigie/demo/) · [**Download**](https://github.com/xjghnxhlh/Vigie/releases/latest) · [Install](#installation) · [How it works](#how-it-works) · [FAQ](#faq)

<img src="assets/film.gif" width="900" alt="One click on Fix everything: seven problems are fixed one after the other, and the lamp of the lighthouse turns green">

</div>

You host a few sites at home on a Windows PC with XAMPP. It works, until the disk fills up, a bot hammers
`wp-login.php`, or a certificate expires and nobody notices. A dashboard would show it to you. Vigie deals with it.

No cloud, no account, no port to open. Free.

## What it does

<table>
<tr>
<td width="50%"><img src="assets/orders.webp" alt="Orders page: a new order written as a sentence"><br><b>Takes orders.</b> When a site is down for 3 minutes, restart Apache and notify me. When 200 attacks come in 5 minutes, cut the Internet for 30. The server carries them out even when your PC is off.</td>
<td width="50%"><img src="assets/why.webp" alt="Diagnosis of a broken site, step by step"><br><b>Tells you why a site is down.</b> Apache, configuration, folder, answer, DNS, certificate: it follows the chain, stops at the broken link, and shows the last error the site wrote.</td>
</tr>
<tr>
<td><img src="assets/security.webp" alt="Attacks page: who attacks, what they try, who is banned"><br><b>Bans attackers.</b> SQL injection, scanners, brute force on your sites and on Remote Desktop: the address goes into the Windows firewall.</td>
<td><img src="assets/audit.webp" alt="Security inspection: a score and a button for each weakness"><br><b>Closes what you left open.</b> phpMyAdmin open to everyone, a readable <code>.env</code>, PHP errors shown to visitors: a score, and a button for each weakness it can close.</td>
</tr>
<tr>
<td><img src="assets/sites.webp" alt="Sites page: uptime, certificate and DNS of each site"><br><b>Publishes your sites.</b> Drop a zip or a folder on a site. The old version is kept, and one click brings it back.</td>
<td><img src="assets/cleanup.webp" alt="Clean-up page: map of the disk and biggest files"><br><b>Makes room.</b> What can go safely, a map of the disk, and the biggest files.</td>
</tr>
</table>

And also:

- **Backups** every day with sites, configuration and MySQL databases. Look inside one and bring back only what you need.
- **Services**: start, stop and restart Apache, MySQL and Windows services, with automatic restart after a crash.
- **Visits**: visitors, top pages, bots, error codes, read live from the Apache logs.
- **Files**: browse, edit and upload. Deleted files stay 30 days in the trash.
- **Lockdown**: one click cuts your sites off from the Internet while your local network keeps working.
- **Local network**: connected devices, an alert when a new one appears, Wake-on-LAN.
- **Logbook**: everything Vigie saw, and everything it did, in order.
- **Ask Vigie**: `Ctrl + K`, then type what you want to do.
- **Alerts** in Windows, and on Discord if you add a webhook.

## Day, dusk and night

The interface is a sea chart. The last 24 hours are a horizon: above the water, what Vigie saw; below, what was done about it.
The colors can follow Windows, or the clock.

<table>
<tr>
<td width="33%"><img src="assets/home-day.webp" alt="Home page, day colors"></td>
<td width="33%"><img src="assets/home-dusk.webp" alt="Home page, dusk colors"></td>
<td width="33%"><img src="assets/home-night.webp" alt="Home page, night colors"></td>
</tr>
</table>

<sub>All pictures come from the demo: every name and address is made up.</sub>

## Try it right now

**[Open the demo](https://xjghnxhlh.github.io/Vigie/demo/)**: the whole interface in your browser, with a made-up server that really reacts. Nothing to install.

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
  [XAMPP](https://www.apachefriends.org/) is needed for the sites, visits and database pages. Everything else works without it.
- **Your PC**: Windows 10 or 11 on the same local network, with the
  [WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (already there on most PCs).

### Steps

1. Download `Vigie.exe` and `VigieServeur.exe` from the
   [latest release](https://github.com/xjghnxhlh/Vigie/releases/latest) into the same folder.
2. Copy `VigieServeur.exe` to the server, run it there and accept the administrator prompt.
   Write down the **fingerprint** shown at the end.
3. Open `Vigie.exe` on your PC, click **Change the address** and enter the server's address.
4. Check that the fingerprint is the same, then sign in with the server's Windows account.

Both programs speak English and French. They follow the language of Windows, and you can change it in **Settings**.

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
<summary><b>Update</b></summary>

1. Quit Vigie on your PC: right-click its icon near the clock, then **Quit**.
2. Replace `Vigie.exe` **and** `VigieServeur.exe` with the new ones, in the same folder.
3. Open Vigie, sign in, and click **Update the server** at the top. Your sites keep running.

If the new version does not start, the server goes back to the previous one. Your password, settings and bans are kept.
You can also choose the file by hand in **Settings**.
</details>

<details>
<summary><b>Uninstall</b></summary>

Run `VigieServeur.exe` on the server and choose **3**.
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
- Before it changes Apache, Vigie keeps a copy of the files and tests the new configuration. If Apache refuses it, everything goes back.

> [!WARNING]
> Never forward port `9443` on your router. To reach Vigie from outside, use a VPN.

## When to use something else

- **Linux server**: [Fail2ban](https://github.com/fail2ban/fail2ban) or [CrowdSec](https://github.com/crowdsecurity/crowdsec) ban attackers there. Vigie is only for Windows.
- **You only want to know if a site is up**: [Uptime Kuma](https://github.com/louislam/uptime-kuma) is made for that.
- **Metrics and charts for many machines**: [Netdata](https://github.com/netdata/netdata).

## What's in this repository

| Path | Contents |
|---|---|
| `wwwroot/` | The whole interface, in English and French: plain HTML, CSS and JavaScript |
| `tools/preview/` | The demo server, the screenshots and the page checks |
| `site/`, `tools/site/` | The [website](https://xjghnxhlh.github.io/Vigie/), with the online demo and the guides |
| `tools/patchres/` | [Mono.Cecil](https://github.com/jbevain/cecil) patcher that replaces the resources of a compiled .NET assembly |
| `tools/extract_bundle.py`, `tools/rebundle.py` | Unpack and rebuild a .NET single-file executable |
| `tools/client-page/` | The page shown when the server does not answer |
| `build.ps1` | Puts your modified interface into the released executables |

**The C# source code of the agent and of the client is not published here**: they are provided as compiled files
in the releases. The interface and the tools are open source, and `build.ps1` lets you customize the interface of
the real application. It compares the compiled code before and after to prove that only the interface changed.

## Build your own

Change the interface in `wwwroot/`, then put it into your own `Vigie.exe` and `VigieServeur.exe`.

**1. Install the tools** (once), then open a new PowerShell window:

```powershell
winget install --id Git.Git -e
winget install --id Microsoft.DotNet.SDK.10 -e
winget install --id Python.Python.3.13 -e
```

**2. Get the repository and the released files:**

```powershell
git clone https://github.com/xjghnxhlh/Vigie.git
cd Vigie
mkdir base
curl.exe -L -o base\VigieServeur.exe https://github.com/xjghnxhlh/Vigie/releases/latest/download/VigieServeur.exe
curl.exe -L -o base\Vigie.exe https://github.com/xjghnxhlh/Vigie/releases/latest/download/Vigie.exe
```

**3. Build**, after your changes. The result is in `dist`:

```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1 -Base base
```

To see your changes without building, run `node tools/preview/server.js`.

## FAQ

<details>
<summary><b>Can "Fix everything" break my server?</b></summary>

You see the exact list before anything happens. Vigie keeps a copy of each file it changes, asks Apache to check the
new configuration, and puts the old one back if Apache refuses it.
</details>

<details>
<summary><b>Does it send my data anywhere?</b></summary>

No. There is no telemetry and no account. The agent makes two kinds of outgoing requests: your public IP is read from
`api.ipify.org` to check your DNS records (can be turned off in Settings), and alerts go to Discord if you add a
webhook. It also visits the sites you monitor, to check that they respond.
</details>

<details>
<summary><b>Does it work without XAMPP, or with Nginx or IIS?</b></summary>

System, programs, services, network, files, clean-up and Remote Desktop protection work without XAMPP. Visits, site
detection and database pages are built for XAMPP (Apache + MySQL/MariaDB). You can still monitor any URL by hand.
</details>

<details>
<summary><b>Can it ban me by mistake?</b></summary>

Local addresses, the server, your router and your own public IP are never banned automatically. You can add others to
the trusted addresses in Settings.
</details>

<details>
<summary><b>Does it create HTTPS certificates?</b></summary>

No. It watches them, warns you before they expire, and runs the renewal if [win-acme](https://www.win-acme.com/) or
certbot is installed on the server.
</details>

<details>
<summary><b>A site is missing, or lives outside <code>htdocs</code></b></summary>

Sites come from the Apache vhosts. If XAMPP is not in a usual place, set its folder in **Settings**.
For files and backups outside `htdocs`, add the folder there too.
</details>

<details>
<summary><b>Where are the logs and the backups?</b></summary>

On the server, in `C:\ProgramData\Vigie\vigie.log` and `C:\VigieBackups`. The backup folder can be changed.
</details>

<details>
<summary><b>Is there a video?</b></summary>

Yes, [a three-minute tour on YouTube](https://www.youtube.com/watch?v=WUv8QILIIJY). It was recorded with version 1.2,
so it shows the previous interface.
</details>

<details>
<summary><b>Why is it called Vigie?</b></summary>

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
