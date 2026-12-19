<div align="center">

<img src="assets/logo.svg" width="88" height="88" alt="">

# Vigie

**Vois ce qui se passe sur ton serveur web à la maison, et répare-le, depuis une seule fenêtre.**

Surveillance en direct, blocage des attaques et administration pour Windows + XAMPP. Réseau local uniquement.

[EN](README.md) · **FR**

[![Version française](https://img.shields.io/badge/version%20fran%C3%A7aise-v1.2.0--fr-0067c0)](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0-fr)
[![CI](https://github.com/xjghnxhlh/Vigie/actions/workflows/ci.yml/badge.svg)](https://github.com/xjghnxhlh/Vigie/actions/workflows/ci.yml)
![Plateforme](https://img.shields.io/badge/plateforme-Windows%2010%20%7C%2011%20%7C%20Server-0067c0)
[![Licence](https://img.shields.io/badge/licence-MIT-informational)](LICENSE)

[**Télécharger en français**](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0-fr) · [Voir la vidéo](https://www.youtube.com/watch?v=WUv8QILIIJY) · [**Essayer en ligne**](https://xjghnxhlh.github.io/Vigie/fr/demo/) · [Comment ça marche](#comment-ça-marche) · [Compiler](#compiler-toi-même-en-français-ou-en-anglais) · [FAQ](#faq)

<img src="assets/fr/overview-dark.png" width="900" alt="Vue d'ensemble de Vigie : processeur, mémoire, réseau, requêtes web, attaques et points à traiter">

<a href="https://www.youtube.com/watch?v=WUv8QILIIJY"><img src="assets/video.jpg" width="640" alt="Vidéo : visite guidée de Vigie"></a>

▶ [**Voir la visite guidée sur YouTube**](https://www.youtube.com/watch?v=WUv8QILIIJY) · 3 minutes, toutes les pages du menu, en anglais

</div>

## Quelle version télécharger ?

Vigie existe en deux langues. Les fonctions sont les mêmes, seule la langue change.

| Langue | Version à télécharger |
|---|---|
| **FR** · Français | [**v1.2.0-fr**](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0-fr) |
| **EN** · Anglais | [v1.2.0](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0) |

> [!IMPORTANT]
> Les fichiers portent le même nom dans les deux versions. Prends `Vigie.exe` **et** `VigieServeur.exe` dans la
> même version : `VigieServeur.exe` décide de la langue des pages, `Vigie.exe` de celle des menus de la fenêtre.

## Pourquoi Vigie

Tu héberges quelques sites chez toi, sur un PC Windows avec XAMPP. Ça marche, jusqu'au jour où le disque se remplit,
où un robot s'acharne sur `wp-login.php`, ou bien où un certificat expire sans que personne ne le voie.

Vigie installe un petit agent sur le serveur et une fenêtre sur ton PC. Tu vois les problèmes dès qu'ils arrivent, et
la plupart se règlent en un clic. Pas de cloud, pas de compte à créer, pas de port à ouvrir.

## Fonctionnalités

| | |
|---|---|
| 📊 **Vue d'ensemble** | Processeur, mémoire, réseau, disques et requêtes en temps réel, avec la liste des points à traiter |
| 🌐 **Trafic web** | Visiteurs, pages les plus vues, robots, codes d'erreur et erreurs Apache/PHP, lus en direct dans tes journaux |
| 🛡️ **Blocage des attaques** | Repère les injections SQL, les scanners et la force brute, puis bannit l'adresse dans le pare-feu Windows |
| 🚨 **Mode attaque** | Coupe tes sites d'Internet en un clic, pendant que ton réseau local continue de fonctionner |
| ✅ **Audit de sécurité** | Une note et une solution concrète pour chaque faiblesse : `.env` exposé, phpMyAdmin ouvert, MySQL sans mot de passe… |
| 🔒 **Sites web** | Lit tes vhosts Apache, vérifie la disponibilité, le temps de réponse, les DNS et les certificats HTTPS |
| 🧩 **Services** | Démarre, arrête et redémarre Apache, MySQL et les services Windows, avec relance automatique après un plantage |
| 📁 **Fichiers** | Parcours, modifie et envoie des fichiers. Ce que tu supprimes reste 30 jours dans la corbeille |
| 💾 **Sauvegardes** | Archive quotidienne de tes sites, de la configuration et des bases MySQL |
| 📡 **Réseau local** | Appareils connectés, alerte quand un nouveau arrive, ping, traceroute, réveil à distance |
| 🔔 **Alertes** | Notifications Windows, et Discord si tu ajoutes un webhook |
| ⌨️ **Recherche rapide** | `Ctrl + K` pour aller à une page ou lancer une action |

## Captures d'écran

<table>
<tr>
<td width="50%"><img src="assets/fr/security.png" alt="Page Sécurité et attaques : adresses bloquées, attaquants et détections en direct"><br><sub><b>Sécurité</b> : qui attaque, comment, et qui est déjà banni</sub></td>
<td width="50%"><img src="assets/fr/traffic.png" alt="Page Trafic web : requêtes dans le temps, adresses, pages et navigateurs"><br><sub><b>Trafic web</b> : directement depuis les journaux Apache</sub></td>
</tr>
<tr>
<td><img src="assets/fr/audit.png" alt="Page Audit de sécurité : note et liste des points vérifiés avec leur solution"><br><sub><b>Audit de sécurité</b> : une note, et comment l'améliorer</sub></td>
<td><img src="assets/fr/sites.png" alt="Page Sites web : état, temps de réponse et certificat de chaque site"><br><sub><b>Sites web</b> : disponibilité, DNS et certificats</sub></td>
</tr>
<tr>
<td><img src="assets/fr/command-palette.png" alt="Recherche rapide ouverte au-dessus de la vue d'ensemble"><br><sub><b>Recherche rapide</b> : <code>Ctrl + K</code></sub></td>
<td><img src="assets/fr/overview-light.png" alt="Vue d'ensemble avec le thème clair"><br><sub><b>Thème clair</b></sub></td>
</tr>
<tr>
<td><img src="assets/fr/overview-graphite.png" alt="Vue d'ensemble avec le thème graphite"><br><sub><b>Thème graphite</b></sub></td>
<td><img src="assets/fr/overview-navy.png" alt="Vue d'ensemble avec le thème marine"><br><sub><b>Thème marine</b></sub></td>
</tr>
</table>

<sub>Captures de la démo intégrée : tous les noms et toutes les adresses sont fictifs.</sub>

## Essayer tout de suite

**[Ouvrir la démo en ligne](https://xjghnxhlh.github.io/Vigie/fr/demo/)** : toute l'interface dans ton navigateur, avec des données fictives. Rien à installer.

Pour la lancer sur ton PC, il te faut seulement [Node.js](https://nodejs.org/) :

```powershell
git clone https://github.com/xjghnxhlh/Vigie.git
cd Vigie
node tools/preview/server.js --fr
```

Ouvre ensuite `http://127.0.0.1:9601`.

## Installation

### Ce qu'il faut

- **Sur le serveur** : Windows 10, 11 ou Windows Server, avec un compte administrateur.
  [XAMPP](https://www.apachefriends.org/) est nécessaire pour le trafic, les sites et les bases de données. Tout le reste fonctionne sans.
- **Sur ton PC** : Windows 10 ou 11, sur le même réseau local, avec
  [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) (déjà présent sur la plupart des PC).

### Étapes

1. Télécharge `Vigie.exe` et `VigieServeur.exe` depuis la
   [version française](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0-fr), dans le même dossier.
2. Copie `VigieServeur.exe` sur le serveur, lance-le là-bas et accepte la demande d'administrateur.
   Note l'**empreinte** affichée à la fin.
3. Ouvre `Vigie.exe` sur ton PC, clique sur **Changer d'adresse** et entre l'adresse du serveur.
4. Vérifie que l'empreinte est la même, puis connecte-toi avec le compte Windows du serveur.

<details>
<summary><b>Windows affiche « Windows a protégé votre ordinateur »</b></summary>

Les fichiers ne sont pas signés, car un certificat de signature est payant. Compare d'abord leur SHA-256 avec celui des
notes de version :

```powershell
Get-FileHash .\VigieServeur.exe, .\Vigie.exe
```

S'ils sont identiques, clique sur **Informations complémentaires**, puis sur **Exécuter quand même**.
</details>

## Mettre à jour ou changer de langue

C'est la même manipulation dans les deux cas. Ton mot de passe, tes réglages et tes bannissements sont conservés.

1. Télécharge les deux fichiers de la version que tu veux :
   [française](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0-fr) ou
   [anglaise](https://github.com/xjghnxhlh/Vigie/releases/tag/v1.2.0).
2. **Le serveur** : dans Vigie, va dans **Réglages → Mettre à jour Vigie** (**Settings → Update Vigie** en anglais),
   choisis le nouveau `VigieServeur.exe`, clique sur **Mettre à jour** et confirme ton mot de passe.
   Attends environ 30 secondes, la page se recharge toute seule.
3. **Ton PC** : quitte Vigie (clic droit sur l'icône près de l'horloge, puis **Quitter**) et remplace `Vigie.exe`.

Si la nouvelle version ne démarre pas, le serveur revient tout seul à la précédente. Les anciennes alertes et l'historique
restent dans la langue où ils ont été écrits.

**Désinstaller** : lance `VigieServeur.exe` sur le serveur et choisis **3**.

## Comment ça marche

```mermaid
flowchart LR
  subgraph pc [Ton PC]
    client["Vigie.exe<br/>fenêtre + notifications"]
  end
  subgraph server [Ton serveur]
    agent["VigieServeur.exe<br/>service Windows"]
    agent --- windows["Windows : mesures, pare-feu,<br/>services, journaux"]
    agent --- xampp["XAMPP : journaux Apache,<br/>vhosts, MySQL"]
  end
  client <-->|"HTTPS, port 9443<br/>réseau local uniquement"| agent
```

- **L'agent** est un service Windows. Il lit les compteurs et les journaux de Windows et d'Apache, et agit avec des outils
  standards comme le pare-feu Windows.
- **Le client** affiche l'interface envoyée par l'agent. N'importe quel navigateur du réseau local fonctionne aussi.
- **La confiance** marche comme avec SSH : l'agent crée son propre certificat et tu confirmes son empreinte une seule fois.
  Le client te prévient si elle change.

### Sécurité

- Les adresses hors du réseau local sont refusées, et l'installation n'ouvre le port que pour le réseau local.
- 5 mots de passe faux bloquent l'adresse pendant 15 minutes. La double authentification (TOTP) est disponible.
- Les actions sensibles redemandent le mot de passe : arrêt du serveur, mise à jour, console, réglages protégés.
- La console PowerShell à distance est fermée par défaut et se referme toute seule après 30 minutes.

> [!WARNING]
> N'ouvre jamais le port `9443` sur ta box. Pour accéder à Vigie de l'extérieur, utilise un VPN.

## Ce que contient ce dépôt

**Le code source C# de l'agent et du client n'est pas publié ici** : ils sont fournis compilés dans les versions à
télécharger. L'interface et les outils sont open source, et `build.ps1` permet de personnaliser l'interface de la vraie
application. L'interface française est dans [`wwwroot-fr/`](wwwroot-fr) ; la feuille de style et l'icône sont communes aux
deux langues, dans [`wwwroot/`](wwwroot).

## Compiler toi-même, en français ou en anglais

Tu peux modifier l'interface et construire tes propres `Vigie.exe` et `VigieServeur.exe`, dans la langue de ton choix.

> [!NOTE]
> `build.ps1` part des `.exe` publiés et y met ton interface. Le code C# de l'agent et de la fenêtre n'est pas recompilé,
> car sa source n'est pas dans ce dépôt.

**1. Installe les outils** (une seule fois), puis ouvre une nouvelle fenêtre PowerShell :

```powershell
winget install --id Git.Git -e
winget install --id Microsoft.DotNet.SDK.10 -e
winget install --id Python.Python.3.13 -e
```

**2. Récupère le dépôt :**

```powershell
git clone https://github.com/xjghnxhlh/Vigie.git
cd Vigie
```

**3. Modifie l'interface**, si tu veux :

| Langue | Pages | Page « Vigie ne répond pas » |
|---|---|---|
| **FR** | `wwwroot-fr/` | `tools/client-page/offline.fr.html` |
| **EN** | `wwwroot/` | `tools/client-page/offline.html` |

Les couleurs et l'icône sont communes aux deux langues : `wwwroot/app.css` et `wwwroot/icon.svg`.
Pour voir tes changements sans compiler, lance `node tools/preview/server.js --fr` (sans `--fr` pour l'anglais).

**4. Compile.** Les commandes téléchargent les fichiers publiés dans la bonne langue, puis construisent les tiens.

**FR** · Version française, dans `dist-fr` :

```powershell
mkdir base-fr
curl.exe -L -o base-fr\VigieServeur.exe https://github.com/xjghnxhlh/Vigie/releases/download/v1.2.0-fr/VigieServeur.exe
curl.exe -L -o base-fr\Vigie.exe https://github.com/xjghnxhlh/Vigie/releases/download/v1.2.0-fr/Vigie.exe
powershell -ExecutionPolicy Bypass -File .\build.ps1 -Base base-fr -Output dist-fr -Language fr
```

**EN** · Version anglaise, dans `dist-en` :

```powershell
mkdir base-en
curl.exe -L -o base-en\VigieServeur.exe https://github.com/xjghnxhlh/Vigie/releases/download/v1.2.0/VigieServeur.exe
curl.exe -L -o base-en\Vigie.exe https://github.com/xjghnxhlh/Vigie/releases/download/v1.2.0/Vigie.exe
powershell -ExecutionPolicy Bypass -File .\build.ps1 -Base base-en -Output dist-en -Language en
```

Le script affiche à la fin le SHA-256 des deux fichiers. Si tu n'as rien modifié, ce sont les mêmes que dans les notes de
version.

**5. Installe** tes fichiers comme ceux d'une version publiée : voir [Installation](#installation) ou
[Mettre à jour](#mettre-à-jour-ou-changer-de-langue).

<details>
<summary><b>Si la construction s'arrête</b></summary>

| Message | Que faire |
|---|---|
| `The executables in … are not in the requested language` | `-Base` contient les fichiers de l'autre langue. Utilise `base-fr` avec `-Language fr`, `base-en` avec `-Language en` |
| `VigieServeur.exe not found in …` | Le dossier donné à `-Base` doit contenir les deux `.exe` |
| `dotnet` ou `python` n'est pas reconnu | Ouvre une nouvelle fenêtre PowerShell après l'étape 1 |
| `l'exécution de scripts est désactivée sur ce système` | Utilise la commande complète ci-dessus, avec `-ExecutionPolicy Bypass` |

</details>

## FAQ

<details>
<summary><b>J'ai fait la mise à jour et tout est encore dans l'ancienne langue</b></summary>

Regarde le message affiché après l'envoi, puis le numéro de version en bas à droite. Le plus souvent, c'est l'ancien
`VigieServeur.exe` qui a été choisi, car les fichiers portent tous le même nom. Si seuls les menus de la fenêtre ont changé,
c'est que `Vigie.exe` est à jour mais pas le serveur : recommence l'étape 2.
</details>

<details>
<summary><b>Est-ce que Vigie envoie mes données quelque part ?</b></summary>

Non. Il n'y a ni télémétrie ni compte. L'agent fait deux sortes de requêtes vers l'extérieur : il lit ton IP publique sur
`api.ipify.org` pour vérifier tes DNS (désactivable dans les Réglages), et il envoie les alertes à Discord si tu ajoutes un
webhook. Il visite aussi les sites que tu surveilles, pour vérifier qu'ils répondent.
</details>

<details>
<summary><b>Est-ce que ça marche sans XAMPP, ou avec Nginx ou IIS ?</b></summary>

Le système, les processus, les services, le réseau, les fichiers et la protection du Bureau à distance fonctionnent sans
XAMPP. L'analyse du trafic, la détection des sites et les bases de données sont faites pour XAMPP (Apache + MySQL/MariaDB).
Tu peux quand même surveiller n'importe quelle adresse à la main.
</details>

<details>
<summary><b>Est-ce que je peux être banni par erreur ?</b></summary>

Les adresses locales, le serveur, ta box et ta propre IP publique ne sont jamais bannis automatiquement. Tu peux en ajouter
d'autres dans la liste blanche des Réglages.
</details>

<details>
<summary><b>Où sont le journal et les sauvegardes ?</b></summary>

Sur le serveur, dans `C:\ProgramData\Vigie\vigie.log` et `C:\VigieSauvegardes`. Le dossier des sauvegardes se change dans
Vigie. Si tu as d'abord installé la version anglaise, il s'appelle `C:\VigieBackups`.
</details>

## Guides

- [Bloquer les attaques sur Apache sous Windows](https://xjghnxhlh.github.io/Vigie/fr/guides/bloquer-attaques-apache-windows/)
- [Sécuriser XAMPP avant de l'ouvrir à Internet](https://xjghnxhlh.github.io/Vigie/fr/guides/securiser-xampp/)

## Contribuer

Les idées, les signalements de bugs et les pull requests sont les bienvenus, en français ou en anglais.
[CONTRIBUTING.md](CONTRIBUTING.md) (en anglais) explique comment lancer la démo et tester tes changements. Pour une faille,
vois [SECURITY.md](SECURITY.md).

Si Vigie t'est utile, une ⭐ aide d'autres personnes à le trouver.

## Licence

[MIT](LICENSE)
