<div align="center">

<img src="assets/logo.svg" width="88" height="88" alt="Logo Vigie">

# Vigie

**La console qui te dit ce qui se passe sur ton serveur — avant que ce soit un problème.**

![Plateforme](https://img.shields.io/badge/plateforme-Windows-0067c0)
![Interface](https://img.shields.io/badge/interface-HTML%20%2F%20CSS%20%2F%20JS-f7df1e)
![Réseau](https://img.shields.io/badge/réseau-local%20uniquement-2dd4a7)
![Licence](https://img.shields.io/badge/licence-MIT-informational)

<img src="assets/apercu-clair.png" width="880" alt="Vue d'ensemble de Vigie, thème clair">

</div>

## En bref

Tu héberges un ou plusieurs sites chez toi, sur une machine Windows avec XAMPP. Ça tourne bien,
jusqu'au jour où le disque est plein, où une adresse IP martèle `wp-login.php`, ou où le
certificat HTTPS a expiré sans que personne ne le voie venir.

**Vigie** est une console de supervision et d'administration pour exactement ce cas : un petit
serveur personnel, à la maison. Elle tourne en deux parties — un agent léger installé une fois sur
le serveur, et un client sur ton PC qui s'y connecte à travers le réseau local — et donne en un
coup d'œil l'état réel de la machine : processeur, mémoire, trafic web, attaques en cours, services
XAMPP, certificats, sauvegardes, fichiers, réseau local. Le tout sans jamais ouvrir le moindre port
sur Internet.

## Fonctionnalités

| | |
|---|---|
| 📊 **Vue d'ensemble en direct** | Processeur, mémoire, réseau, disques, mis à jour en continu (flux temps réel, pas de rafraîchissement manuel) |
| 🌐 **Trafic web** | Visiteurs, requêtes, codes d'erreur et journaux Apache, analysés et classés |
| 🛡️ **Sécurité & attaques** | Détection des tentatives d'intrusion, bannissement d'IP, « mode attaque » qui coupe l'accès extérieur en un clic |
| ✅ **Audit de sécurité** | Contrôle des points faibles courants (ports exposés, disque plein, certificat qui expire…) avec correctif suggéré |
| 🧩 **Services & processus** | Démarrer, arrêter, redémarrer Apache, MySQL, les services Windows ; voir qui tourne et fermer un programme |
| 🔒 **Sites web** | Vérifie que chaque site répond et que son certificat HTTPS est valide |
| 📁 **Fichiers** | Parcourir, envoyer, modifier, télécharger les fichiers du serveur, avec corbeille |
| 💾 **Sauvegardes & base de données** | Sauvegarde planifiée des sites et des bases, conservée en local |
| 📡 **Réseau local** | Liste des appareils connectés, ping, détection de nouveaux venus |
| 🔔 **Alertes** | Notifications Windows, et sur Discord via un simple webhook |
| 🎨 **4 thèmes** | Clair, sombre, graphite, marine — plus « automatique », qui suit Windows |
| ⌨️ **Palette de commandes** | `Ctrl + K` pour sauter n'importe où dans l'interface sans la souris |

## Captures d'écran

<table>
<tr>
<td width="50%"><img src="assets/apercu-sombre.png" alt="Thème sombre"><br><sub align="center">Sombre</sub></td>
<td width="50%"><img src="assets/apercu-graphite.png" alt="Thème graphite"><br><sub>Graphite</sub></td>
</tr>
<tr>
<td width="50%"><img src="assets/apercu-marine.png" alt="Thème marine"><br><sub>Marine</sub></td>
<td width="50%" valign="middle">

Chaque thème ajuste automatiquement la barre de titre et les contrôles natifs de la fenêtre
(fond, boutons), pas seulement la page web à l'intérieur — y compris en suivant le mode
clair/sombre de Windows.

</td>
</tr>
</table>

*(Les adresses, noms de domaine et comptes affichés sont des exemples — rien de réel.)*

## Comment ça marche

Vigie est une application **client / agent** pensée pour rester strictement privée :

- **`VigieServeur`** s'installe une fois sur la machine qui héberge le site. C'est un service
  Windows qui expose une API locale en HTTPS, sur le port `9443`, **accessible uniquement depuis
  le réseau local**.
- **`Vigie`** (le client) tourne sur ton PC. Une fenêtre WebView2 affiche l'interface web ci-dessus
  — c'est elle qui, dans ce dépôt, est servie depuis `wwwroot/`.
- À la première connexion, le client affiche une **empreinte** du certificat du serveur que tu dois
  valider toi-même (sur le principe du *TOFU*, « trust on first use », comme SSH) : pas d'autorité
  de certification externe, pas de dépendance à un service tiers.
- L'authentification réutilise le **compte Windows** déjà présent sur le serveur (le même que pour
  le Bureau à distance), avec un verrouillage après 5 échecs et une double authentification (TOTP)
  optionnelle.
- Le client reste connecté en flux continu (*server-sent events*) : les graphiques et compteurs
  bougent en direct, sans sonder le serveur en boucle.

## Configurer ses sites

Vigie n'a pas de liste de sites à remplir à la main : la page **Sites web** lit directement la
configuration Apache (XAMPP) du serveur.

- **Sites déjà hébergés sur le serveur** : dès qu'un vhost existe dans la configuration Apache
  (`httpd-vhosts.conf`), il apparaît automatiquement dans la page avec son statut HTTP, son temps de
  réponse, sa disponibilité sur la durée et l'état de son certificat HTTPS. Rien à faire côté Vigie.
  Si le dossier XAMPP n'est pas détecté automatiquement, tu peux l'indiquer à la main dans
  **Réglages → Dossier XAMPP**.
- **N'importe quel autre site, même hors de ce serveur** : en bas de la page Sites web, un champ
  libre permet de saisir une URL (`https://mon-autre-site.fr`) et de cliquer sur **« Surveiller ce
  site »**. Il s'ajoute immédiatement au suivi, et un bouton **« Retirer »** permet de l'enlever à
  tout moment.
- **Certificats HTTPS** : si win-acme ou certbot est installé sur le serveur, un bouton
  **« Renouveler le certificat »** apparaît directement sur la page (il redémarre Apache après coup,
  donc une confirmation par mot de passe est demandée). Sinon, Vigie indique comment installer
  win-acme.
- **Accès aux fichiers et sauvegardes d'autres dossiers** (par exemple un site qui ne vit pas sous
  `htdocs`) : ils se déclarent dans **Réglages → Dossiers supplémentaires accessibles**, un dossier
  par ligne — ils deviennent alors visibles dans les pages Fichiers du serveur et Sauvegardes.

## Langue de l'interface

L'interface détecte automatiquement la langue du navigateur (`navigator.language`) : français si le
poste est configuré en français, **anglais dans tous les autres cas**. Le mécanisme vit dans
[`wwwroot/i18n.js`](wwwroot/i18n.js) — un dictionnaire par langue plus une fonction `t(clé)` — et ne
dépend d'aucun service externe. Ajouter une langue revient à copier le dictionnaire `en` et à le
traduire.

## Sécurité, par construction

- Aucune fonctionnalité n'est accessible depuis Internet : Vigie refuse tout ce qui n'arrive pas du
  réseau local, et **le port `9443` n'est jamais censé être redirigé sur la box**.
  Il n'y a d'ailleurs rien à y gagner, puisque l'app distante n'accepte que le LAN.
- La console d'administration à distance est **fermée par défaut** ; se connecter avec son mot de
  passe l'ouvre pour une fenêtre de 30 minutes, puis elle se referme d'elle-même.
- 5 mots de passe erronés déclenchent un blocage de 15 minutes.
- Un fichier supprimé reste 30 jours dans une corbeille avant suppression définitive.

## Ce que contient ce dépôt

L'agent (`VigieServeur`) est un service Windows compilé ; son code n'a jamais existé comme projet
séparé sur cette machine — seule son interface web est modifiable depuis l'extérieur, en tant que
ressource embarquée. Ce dépôt réunit donc :

- **`wwwroot/`** — le code source complet de l'interface : HTML/CSS/JS, sans aucun framework.
- **`outils/`** — la chaîne d'outils qui permet de faire vivre cette interface *sans jamais
  recompiler l'agent* :
  - `extract_bundle.py` / `rebundle.py` — extraient puis réinjectent les ressources embarquées
    d'un exécutable .NET autonome (*single-file*) ;
  - `patchres/` — un patcheur de bas niveau en C# (sur [Mono.Cecil](https://github.com/jbevain/cecil))
    qui remplace les ressources, les chaînes de caractères et même des couleurs codées en dur,
    directement dans les métadonnées de l'assembly compilé — avec un mode `--verify` qui
    revérifie le résultat ;
  - `page-client/` — les deux versions (avant/après) de la page « Vigie ne répond pas », affichée
    par le client quand il ne peut pas joindre l'agent ;
  - `apercu/server.js` — un faux serveur Vigie, pour prévisualiser et faire évoluer l'interface
    avec des données de démonstration, sans agent ni serveur réel.
- **`construire.ps1`** — reconstruit `VigieServeur.exe` (et `Vigie.exe`) avec l'interface à jour, à
  partir des exécutables déjà installés.

## Essayer l'interface sans serveur

```powershell
node outils/apercu/server.js wwwroot 9601
```

puis ouvre `http://127.0.0.1:9601` — l'interface complète, avec des données simulées (trafic,
attaques, appareils réseau…), aucune installation requise.

## Thèmes

Les quatre thèmes vivent entièrement dans `wwwroot/app.css`, sous forme de variables CSS
(`[data-theme="…"]`) : couleurs, densités, tout est dérivé de là. Le choix se fait depuis
l'interface (icône « Apparence », `Réglages → Apparence`, ou `Ctrl+K`) et reste mémorisé par poste.
Ajouter un thème revient à ajouter un bloc dans `app.css` et une ligne dans `THEMES` (`app.js`).

## Stack technique

`WebView2` (client) · `ASP.NET` (agent, service Windows) · HTML / CSS / JS natif (interface) ·
`Mono.Cecil` (patch des ressources compilées) · Python & Node.js (outillage de build)

## Licence

[MIT](LICENSE)
