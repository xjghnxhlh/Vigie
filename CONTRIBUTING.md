# Contributing

Bug reports, ideas and pull requests are welcome.

## Work on the interface

You only need [Node.js](https://nodejs.org/) 22 or later. There is nothing to install and no build step.

```powershell
node tools/preview/server.js
```

Open `http://127.0.0.1:9601`, edit the files in `wwwroot/`, refresh. Add `--login` to see the sign-in page.

Every text is written in both languages, side by side: `T('français', 'English')`. The interface follows the language of
the browser, or the choice made in Settings.

The made-up server is in `tools/preview/data.js`. It remembers what you ask: a problem you fix stays fixed until you restart it.

Before opening a pull request, check that all 22 pages load without errors in both languages (uses Microsoft Edge, or the
browser set in `BROWSER_PATH`):

```powershell
node tools/preview/screenshots.js --check
node tools/preview/screenshots.js --check --fr
```

Run it without `--check` to refresh the pictures in `assets/`, and with `--fr` for those in `assets/fr/`.

The film of the README and the picture shown when the website is shared (add `--fr` for the French ones). The film needs
Python with Pillow:

```powershell
node tools/preview/screenshots.js --film frames
python tools/preview/film.py frames assets/film.gif 960
node tools/preview/screenshots.js --share
```

## Work on the website

The [website](https://xjghnxhlh.github.io/Vigie/) is in `site/`. It is published when a change reaches `main`, with the
interface of this repository as the online demo. The demo data is in `tools/preview/data.js`.

```powershell
node tools/site/build.js --serve
```

Open `http://127.0.0.1:9602/Vigie/`. Every page exists in English and in French (`site/pages/fr/`).

## Try your changes in the real application

You need the .NET 10 SDK and Python 3. Put `VigieServeur.exe` and `Vigie.exe` from the
[latest release](https://github.com/xjghnxhlh/Vigie/releases/latest) in a folder, then:

```powershell
.\build.ps1 -Base C:\Downloads\vigie
```

The result is in `dist\`. You can run the agent without installing it and without touching your system:

```powershell
$env:VIGIE_PASSWORD = 'choose-a-test-password'
.\dist\VigieServeur.exe run --simulate --port 9444 --data "$PWD\dist\data"
```

`--simulate` logs firewall, service and power actions instead of running them. Files are still real: if XAMPP is on
this PC, a change to a site or to Apache is written. Open
`https://127.0.0.1:9444`, accept the self-signed certificate, leave the account blank and enter the password.

## Guidelines

- Plain HTML, CSS and JavaScript: no framework, no dependency, no external request.
- Keep demo data fictional: reserved domains (`example.com`) and documentation addresses (`203.0.113.0/24`).
- Never include real addresses, names, passwords or logs in an issue or a pull request.
