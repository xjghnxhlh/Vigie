<div align="center">

<img src="assets/logo.svg" width="88" height="88" alt="">

# Vigie

**Elle voit ce qui ne va pas sur ton serveur web. Et elle le règle.**

Une vigie pour un serveur à la maison sous Windows + XAMPP : elle bannit les attaquants, relance ce qui plante,<br>met tes sites en ligne, et chaque problème trouvé devient un bouton.

[EN](README.md) · **FR**

[![Version](https://img.shields.io/github/v/release/xjghnxhlh/Vigie?color=0067c0&label=version)](https://github.com/xjghnxhlh/Vigie/releases/latest)
[![CI](https://github.com/xjghnxhlh/Vigie/actions/workflows/ci.yml/badge.svg)](https://github.com/xjghnxhlh/Vigie/actions/workflows/ci.yml)
![Plateforme](https://img.shields.io/badge/plateforme-Windows%2010%20%7C%2011%20%7C%20Server-0067c0)
[![Licence](https://img.shields.io/badge/licence-MIT-informational)](LICENSE)

[**Essayer dans ton navigateur**](https://xjghnxhlh.github.io/Vigie/fr/demo/) · [**Télécharger**](https://github.com/xjghnxhlh/Vigie/releases/latest) · [Installer](#installation) · [Comment ça marche](#comment-ça-marche) · [FAQ](#faq)

<img src="assets/fr/film.gif" width="900" alt="Un clic sur Tout régler : sept problèmes sont réglés l'un après l'autre, et la lampe du phare passe au vert">

</div>

Tu héberges quelques sites chez toi, sur un PC Windows avec XAMPP. Ça marche, jusqu'au jour où le disque se remplit,
où un robot s'acharne sur `wp-login.php`, ou bien où un certificat expire sans que personne ne le voie. Un tableau de
bord te le montrerait. Vigie s'en occupe.

Pas de cloud, pas de compte à créer, pas de port à ouvrir. Gratuit.

## Ce qu'elle fait

<table>
<tr>
<td width="50%"><img src="assets/fr/orders.webp" alt="Page Consignes : une nouvelle consigne écrite comme une phrase"><br><b>Elle suit tes consignes.</b> Quand un site est en panne pendant 3 minutes, redémarrer Apache et me prévenir. Quand 200 attaques arrivent en 5 minutes, couper Internet 30 minutes. Le serveur s'en charge, même quand ton PC est éteint.</td>
<td width="50%"><img src="assets/fr/why.webp" alt="Diagnostic d'un site en panne, étape par étape"><br><b>Elle dit pourquoi un site ne marche plus.</b> Apache, configuration, dossier, réponse, nom de domaine, certificat : elle remonte la chaîne, s'arrête au maillon cassé et montre la dernière erreur écrite par le site.</td>
</tr>
<tr>
<td><img src="assets/fr/security.webp" alt="Page Attaques : qui attaque, ce qui est essayé, qui est banni"><br><b>Elle bannit les attaquants.</b> Injections SQL, scanners, force brute sur tes sites et sur le Bureau à distance : l'adresse part dans le pare-feu Windows.</td>
<td><img src="assets/fr/audit.webp" alt="Inspection de sécurité : une note et un bouton pour chaque faiblesse"><br><b>Elle ferme ce que tu as laissé ouvert.</b> phpMyAdmin ouvert à tout le monde, un <code>.env</code> lisible, les erreurs PHP montrées aux visiteurs : une note, et un bouton pour chaque faiblesse qu'elle sait fermer.</td>
</tr>
<tr>
<td><img src="assets/fr/sites.webp" alt="Page Sites : disponibilité, certificat et nom de domaine de chaque site"><br><b>Elle met tes sites en ligne.</b> Glisse un zip ou un dossier sur un site. L'ancienne version est gardée, un clic la remet.</td>
<td><img src="assets/fr/cleanup.webp" alt="Page Ménage : carte du disque et plus gros fichiers"><br><b>Elle fait de la place.</b> Ce qui peut partir sans risque, une carte du disque et les plus gros fichiers.</td>
</tr>
</table>

Et aussi :

- **Sauvegardes** tous les jours, avec les sites, la configuration et les bases MySQL. Regarde dedans et ne reprends que ce qu'il te faut.
- **Services** : démarre, arrête et redémarre Apache, MySQL et les services Windows, avec relance automatique après un plantage.
- **Visites** : visiteurs, pages les plus vues, robots, codes d'erreur, lus en direct dans les journaux Apache.
- **Fichiers** : parcours, modifie et envoie. Ce que tu supprimes reste 30 jours dans la corbeille.
- **Tout couper** : un clic coupe tes sites d'Internet, pendant que ton réseau local continue de fonctionner.
- **Réseau local** : appareils connectés, alerte quand un nouveau arrive, réveil à distance.
- **Journal** : tout ce que Vigie a vu, et tout ce qu'elle a fait, dans l'ordre.
- **Demander à Vigie** : `Ctrl + K`, puis tape ce que tu veux faire.
- **Alertes** dans Windows, et sur Discord si tu ajoutes un webhook.

## Jour, crépuscule et nuit

L'interface est une carte marine. Les dernières 24 heures forment un horizon : au-dessus de l'eau, ce que Vigie a vu ;
dessous, ce qui a été fait. Les couleurs peuvent suivre Windows, ou l'heure.

<table>
<tr>
<td width="33%"><img src="assets/fr/home-day.webp" alt="Accueil, couleurs de jour"></td>
<td width="33%"><img src="assets/fr/home-dusk.webp" alt="Accueil, couleurs du crépuscule"></td>
<td width="33%"><img src="assets/fr/home-night.webp" alt="Accueil, couleurs de nuit"></td>
</tr>
</table>

<sub>Toutes les images viennent de la démo : les noms et les adresses sont inventés.</sub>

## Essayer tout de suite

**[Ouvrir la démo](https://xjghnxhlh.github.io/Vigie/fr/demo/)** : toute l'interface dans ton navigateur, avec un faux serveur qui réagit vraiment. Rien à installer.

Pour la lancer sur ton PC, il te faut seulement [Node.js](https://nodejs.org/) :

```powershell
git clone https://github.com/xjghnxhlh/Vigie.git
cd Vigie
node tools/preview/server.js
```

Ouvre ensuite `http://127.0.0.1:9601`.

## Installation

### Ce qu'il faut

- **Sur le serveur** : Windows 10, 11 ou Windows Server, avec un compte administrateur.
  [XAMPP](https://www.apachefriends.org/) est nécessaire pour les sites, les visites et les bases de données. Tout le reste fonctionne sans.
- **Sur ton PC** : Windows 10 ou 11, sur le même réseau local, avec
  [WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) (déjà présent sur la plupart des PC).

### Étapes

1. Télécharge `Vigie.exe` et `VigieServeur.exe` depuis la
   [dernière version](https://github.com/xjghnxhlh/Vigie/releases/latest), dans le même dossier.
2. Copie `VigieServeur.exe` sur le serveur, lance-le là-bas et accepte la demande d'administrateur.
   Note l'**empreinte** affichée à la fin.
3. Ouvre `Vigie.exe` sur ton PC, clique sur **Changer l'adresse** et entre l'adresse du serveur.
4. Vérifie que l'empreinte est la même, puis connecte-toi avec le compte Windows du serveur.

Les deux programmes parlent français et anglais. Ils suivent la langue de Windows, et tu peux la changer dans **Réglages**.

<details>
<summary><b>Windows affiche « Windows a protégé votre ordinateur »</b></summary>

Les fichiers ne sont pas signés, car un certificat de signature est payant. Compare d'abord leur SHA-256 avec celui des
notes de version :

```powershell
Get-FileHash .\VigieServeur.exe, .\Vigie.exe
```

S'ils sont identiques, clique sur **Informations complémentaires**, puis sur **Exécuter quand même**.
</details>

<details>
<summary><b>Mettre à jour</b></summary>

1. Quitte Vigie sur ton PC : clic droit sur son icône près de l'horloge, puis **Quitter**.
2. Remplace `Vigie.exe` **et** `VigieServeur.exe` par les nouveaux, dans le même dossier.
3. Ouvre Vigie, connecte-toi, et clique sur **Mettre à jour le serveur** en haut. Tes sites continuent de tourner.

Si la nouvelle version ne démarre pas, le serveur remet l'ancienne. Ton mot de passe, tes réglages et tes bannissements
sont conservés. Tu peux aussi choisir le fichier à la main dans **Réglages**.
</details>

<details>
<summary><b>Désinstaller</b></summary>

Lance `VigieServeur.exe` sur le serveur et choisis **3**.
</details>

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
- **Le client** affiche l'interface envoyée par l'agent, celle de [`wwwroot/`](wwwroot). N'importe quel navigateur du
  réseau local fonctionne aussi.
- **La confiance** marche comme avec SSH : l'agent crée son propre certificat et tu confirmes son empreinte une seule fois.
  Le client te prévient si elle change.

### Sécurité

- Les adresses hors du réseau local sont refusées, et l'installation n'ouvre le port que pour le réseau local.
- 5 mots de passe faux bloquent l'adresse pendant 15 minutes. La double authentification (TOTP) est disponible.
- Les actions sensibles redemandent le mot de passe : arrêt du serveur, mise à jour, console, réglages protégés.
- La console PowerShell à distance est fermée par défaut et se referme toute seule après 30 minutes.
- Avant de changer Apache, Vigie garde une copie des fichiers et teste la nouvelle configuration. Si Apache la refuse, tout revient comme avant.

> [!WARNING]
> N'ouvre jamais le port `9443` sur ta box. Pour accéder à Vigie de l'extérieur, utilise un VPN.

## Quand prendre autre chose

- **Serveur Linux** : [Fail2ban](https://github.com/fail2ban/fail2ban) ou [CrowdSec](https://github.com/crowdsecurity/crowdsec) y bannissent les attaquants. Vigie n'existe que pour Windows.
- **Tu veux seulement savoir si un site répond** : [Uptime Kuma](https://github.com/louislam/uptime-kuma) est fait pour ça.
- **Des mesures et des courbes pour beaucoup de machines** : [Netdata](https://github.com/netdata/netdata).

## Ce que contient ce dépôt

**Le code source C# de l'agent et du client n'est pas publié ici** : ils sont fournis compilés dans les versions à
télécharger. L'interface ([`wwwroot/`](wwwroot), en français et en anglais) et les outils sont open source, et `build.ps1`
permet de personnaliser l'interface de la vraie application. Il compare le code compilé avant et après, pour prouver que
seule l'interface a changé.

## Construire la tienne

Modifie l'interface dans `wwwroot/`, puis mets-la dans tes propres `Vigie.exe` et `VigieServeur.exe`.

**1. Installe les outils** (une seule fois), puis ouvre une nouvelle fenêtre PowerShell :

```powershell
winget install --id Git.Git -e
winget install --id Microsoft.DotNet.SDK.10 -e
winget install --id Python.Python.3.13 -e
```

**2. Récupère le dépôt et les fichiers publiés :**

```powershell
git clone https://github.com/xjghnxhlh/Vigie.git
cd Vigie
mkdir base
curl.exe -L -o base\VigieServeur.exe https://github.com/xjghnxhlh/Vigie/releases/latest/download/VigieServeur.exe
curl.exe -L -o base\Vigie.exe https://github.com/xjghnxhlh/Vigie/releases/latest/download/Vigie.exe
```

**3. Construis**, après tes changements. Le résultat est dans `dist` :

```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1 -Base base
```

Pour voir tes changements sans construire, lance `node tools/preview/server.js`.

## FAQ

<details>
<summary><b>« Tout régler » peut-il casser mon serveur ?</b></summary>

Tu vois la liste exacte avant que quoi que ce soit ne se passe. Vigie garde une copie de chaque fichier qu'elle change,
demande à Apache de vérifier la nouvelle configuration, et remet l'ancienne si Apache la refuse.
</details>

<details>
<summary><b>Est-ce que Vigie envoie mes données quelque part ?</b></summary>

Non. Il n'y a ni télémétrie ni compte. L'agent fait deux sortes de requêtes vers l'extérieur : il lit ton IP publique sur
`api.ipify.org` pour vérifier tes DNS (désactivable dans les Réglages), et il envoie les alertes à Discord si tu ajoutes un
webhook. Il visite aussi les sites que tu surveilles, pour vérifier qu'ils répondent.
</details>

<details>
<summary><b>Est-ce que ça marche sans XAMPP, ou avec Nginx ou IIS ?</b></summary>

Le système, les programmes, les services, le réseau, les fichiers, le ménage et la protection du Bureau à distance
fonctionnent sans XAMPP. Les visites, la détection des sites et les bases de données sont faites pour XAMPP (Apache +
MySQL/MariaDB). Tu peux quand même surveiller n'importe quelle adresse à la main.
</details>

<details>
<summary><b>Est-ce que je peux être banni par erreur ?</b></summary>

Les adresses locales, le serveur, ta box et ta propre IP publique ne sont jamais bannis automatiquement. Tu peux en ajouter
d'autres aux adresses de confiance, dans Réglages.
</details>

<details>
<summary><b>Est-ce que Vigie crée les certificats HTTPS ?</b></summary>

Non. Elle les surveille, te prévient avant qu'ils expirent, et lance le renouvellement si
[win-acme](https://www.win-acme.com/) ou certbot est installé sur le serveur.
</details>

<details>
<summary><b>Où sont le journal et les sauvegardes ?</b></summary>

Sur le serveur, dans `C:\ProgramData\Vigie\vigie.log` et `C:\VigieBackups`. Le dossier des sauvegardes se change dans
Vigie. Si tu avais installé une ancienne version française, il s'appelle `C:\VigieSauvegardes`.
</details>

<details>
<summary><b>Y a-t-il une vidéo ?</b></summary>

Oui, [une visite de trois minutes sur YouTube](https://www.youtube.com/watch?v=WUv8QILIIJY), en anglais. Elle date de la
version 1.2, donc elle montre l'ancienne interface.
</details>

## Guides

- [Bloquer les attaques sur Apache sous Windows](https://xjghnxhlh.github.io/Vigie/fr/guides/bloquer-attaques-apache-windows/)
- [Sécuriser XAMPP avant de l'ouvrir à Internet](https://xjghnxhlh.github.io/Vigie/fr/guides/securiser-xampp/)

## Contribuer

Les idées, les signalements de bugs et les pull requests sont les bienvenus, en français ou en anglais.
[CONTRIBUTING.md](CONTRIBUTING.md) (en anglais) explique comment lancer la démo et tester tes changements. Pour une faille,
vois [SECURITY.md](SECURITY.md).

Si Vigie t'est utile, une ⭐ aide d'autres personnes à la trouver.

## Licence

[MIT](LICENSE)
