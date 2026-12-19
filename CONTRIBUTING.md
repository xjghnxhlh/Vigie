# Contributing

Bug reports, ideas and pull requests are welcome.

## Work on the interface

You only need [Node.js](https://nodejs.org/) 22 or later. There is nothing to install and no build step.

```powershell
node tools/preview/server.js
```

Open `http://127.0.0.1:9601`, edit the files in `wwwroot/`, refresh. Add `--login` to see the sign-in page
and `--fr` for the French interface.

The agent serves exactly five files: `index.html`, `app.css`, `app.js`, `pages.js` and `icon.svg`.
A new file in `wwwroot/` would work in the demo but not in the real application.

The French version has its own `index.html`, `app.js` and `pages.js` in `wwwroot-fr/`, line for line the same as in
`wwwroot/` except for the text. Make every change in both folders.

Before opening a pull request, check that all 18 pages load without errors (uses Microsoft Edge, or the
browser set in `BROWSER_PATH`):

```powershell
node tools/preview/screenshots.js --check
node tools/preview/screenshots.js --check --fr
```

Run it without `--check` to refresh the screenshots in `assets/` and `assets/fr/`.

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

For the French version, start from the files of the [French release](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0-fr) and add `-Language fr`.

The result is in `dist\`. You can run the agent without installing it and without touching your system:

```powershell
$env:VIGIE_PASSWORD = 'choose-a-test-password'
.\dist\VigieServeur.exe run --simulate --port 9444 --data "$PWD\dist\data"
```

`--simulate` logs firewall, service and power actions instead of running them. Open
`https://127.0.0.1:9444`, accept the self-signed certificate, leave the account blank and enter the password.

## Guidelines

- Plain HTML, CSS and JavaScript: no framework, no dependency, no external request.
- Keep demo data fictional: reserved domains (`example.com`) and documentation addresses (`203.0.113.0/24`).
- Never include real addresses, names, passwords or logs in an issue or a pull request.
