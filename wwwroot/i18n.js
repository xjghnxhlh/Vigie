'use strict';

/* ---------- Traduction : détecte la langue du navigateur, anglais par défaut sinon français ---------- */
const LANG = (navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
const LOCALE = LANG === 'fr' ? 'fr-FR' : 'en-US';

const STR = {
  fr: {
    'nav.srvTitle': 'Serveur surveillé', 'nav.srvFallback': 'Serveur',
    'nav.account': 'Compte connecté', 'nav.accountFallback': 'Compte Vigie',
    'nav.rdp': 'Bureau à distance', 'nav.appearance': 'Apparence',
    'nav.logout': 'Se déconnecter', 'nav.collapse': 'Réduire le menu',

    'grp.monitoring': 'Surveillance', 'grp.protection': 'Protection', 'grp.admin': 'Administration',
    'grp.network': 'Réseau', 'grp.tracking': 'Suivi', 'grp.tools': 'Outils',

    'page.overview': 'Vue d\'ensemble', 'page.traffic': 'Trafic web', 'page.connections': 'Connexions réseau',
    'page.processes': 'Processus', 'page.security': 'Sécurité et attaques', 'page.audit': 'Audit de sécurité',
    'page.xampp': 'XAMPP', 'page.services': 'Services Windows', 'page.sites': 'Sites web',
    'page.lan': 'Réseau local', 'page.files': 'Fichiers du serveur', 'page.backups': 'Sauvegardes',
    'page.database': 'Base de données', 'page.logs': 'Journaux Windows', 'page.alerts': 'Alertes',
    'page.history': 'Historique des actions', 'page.console': 'Console à distance', 'page.settings': 'Réglages',

    'theme.desc': 'Le thème s\'applique tout de suite et reste mémorisé sur ce poste.',
    'theme.auto': 'Automatique', 'theme.autoDesc': 'Suit le thème de Windows',
    'theme.light': 'Windows clair', 'theme.lightDesc': 'Fond clair, accent bleu',
    'theme.dark': 'Windows sombre', 'theme.darkDesc': 'Fond gris foncé, accent bleu',
    'theme.graphite': 'Graphite', 'theme.graphiteDesc': 'Sombre, dense, sans couleur',
    'theme.navy': 'Marine', 'theme.navyDesc': 'Bleu nuit et or',

    'common.close': 'Fermer', 'common.cancel': 'Annuler', 'common.confirm': 'Confirmer',

    'status.connected': 'Connecté', 'status.connLost': 'Connexion perdue', 'status.connLostEllipsis': 'Connexion perdue…',
    'status.simMode': 'mode simulation', 'status.dataFrom': 'Données du ',
    'status.offlineBanner': 'Connexion au serveur perdue — nouvelle tentative…',

    'chip.cpu': 'Processeur', 'chip.ram': 'Mémoire', 'chip.down': 'Réception', 'chip.up': 'Émission',

    'search.placeholder': 'Rechercher…', 'search.aria': 'Rechercher une page ou une action',

    'palette.placeholder': 'Aller à une page, lancer une action…', 'palette.escape': 'Échap',
    'palette.navigate': '↑ ↓ pour naviguer', 'palette.open': '↵ pour ouvrir',
    'palette.none': 'Aucun résultat', 'palette.themePrefix': 'Thème : ',

    'login.account': 'Compte Windows du serveur', 'login.accountPlaceholder': 'ex. SERVER',
    'login.password': 'Mot de passe', 'login.code': 'Code à 6 chiffres', 'login.submit': 'Se connecter',
    'login.hint': 'Le même compte que pour le Bureau à distance.'
  },
  en: {
    'nav.srvTitle': 'Monitored server', 'nav.srvFallback': 'Server',
    'nav.account': 'Signed-in account', 'nav.accountFallback': 'Vigie account',
    'nav.rdp': 'Remote desktop', 'nav.appearance': 'Appearance',
    'nav.logout': 'Sign out', 'nav.collapse': 'Collapse menu',

    'grp.monitoring': 'Monitoring', 'grp.protection': 'Protection', 'grp.admin': 'Administration',
    'grp.network': 'Network', 'grp.tracking': 'Tracking', 'grp.tools': 'Tools',

    'page.overview': 'Overview', 'page.traffic': 'Web traffic', 'page.connections': 'Network connections',
    'page.processes': 'Processes', 'page.security': 'Security & attacks', 'page.audit': 'Security audit',
    'page.xampp': 'XAMPP', 'page.services': 'Windows services', 'page.sites': 'Websites',
    'page.lan': 'Local network', 'page.files': 'Server files', 'page.backups': 'Backups',
    'page.database': 'Database', 'page.logs': 'Windows logs', 'page.alerts': 'Alerts',
    'page.history': 'Action history', 'page.console': 'Remote console', 'page.settings': 'Settings',

    'theme.desc': 'The theme applies right away and is remembered on this device.',
    'theme.auto': 'Automatic', 'theme.autoDesc': 'Follows the Windows theme',
    'theme.light': 'Windows light', 'theme.lightDesc': 'Light background, blue accent',
    'theme.dark': 'Windows dark', 'theme.darkDesc': 'Dark gray background, blue accent',
    'theme.graphite': 'Graphite', 'theme.graphiteDesc': 'Dark, dense, colorless',
    'theme.navy': 'Navy', 'theme.navyDesc': 'Midnight blue and gold',

    'common.close': 'Close', 'common.cancel': 'Cancel', 'common.confirm': 'Confirm',

    'status.connected': 'Connected', 'status.connLost': 'Connection lost', 'status.connLostEllipsis': 'Connection lost…',
    'status.simMode': 'simulation mode', 'status.dataFrom': 'Data from ',
    'status.offlineBanner': 'Lost connection to the server — retrying…',

    'chip.cpu': 'CPU', 'chip.ram': 'Memory', 'chip.down': 'Download', 'chip.up': 'Upload',

    'search.placeholder': 'Search…', 'search.aria': 'Search a page or an action',

    'palette.placeholder': 'Go to a page, run an action…', 'palette.escape': 'Esc',
    'palette.navigate': '↑ ↓ to navigate', 'palette.open': '↵ to open',
    'palette.none': 'No results', 'palette.themePrefix': 'Theme: ',

    'login.account': 'Server Windows account', 'login.accountPlaceholder': 'e.g. SERVER',
    'login.password': 'Password', 'login.code': '6-digit code', 'login.submit': 'Sign in',
    'login.hint': 'The same account as for Remote Desktop.'
  }
};

function t(key) { return STR[LANG][key] ?? STR.fr[key] ?? key; }

document.documentElement.lang = LANG;
addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
});
