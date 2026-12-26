#!/usr/bin/env bash
# Mode production pour la soirée : construit les images puis lance la pile compilée.
# Usage : bash scripts/soiree.sh [--arreter] [--journaux] [--oui] [--rendre-la-main]
#   --oui            ne pose aucune question (automatisme) ; les avertissements restent affichés.
#   --rendre-la-main ne reste pas au premier plan pour empêcher la mise en veille du PC.
set -euo pipefail

cd "$(dirname "$0")/.."

fichier_compose=docker-compose.prod.yml
arreter=false
suivre_journaux=false
oui=false
rendre_la_main=false
for argument in "$@"; do
  case "$argument" in
    --arreter) arreter=true ;;
    --journaux) suivre_journaux=true ;;
    --oui) oui=true ;;
    --rendre-la-main) rendre_la_main=true ;;
    *)
      printf 'Option inconnue : %s\nUsage : %s [--arreter] [--journaux] [--oui] [--rendre-la-main]\n' "$argument" "$0" >&2
      exit 2
      ;;
  esac
done

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  printf 'Docker avec le plug-in Compose est nécessaire.\n' >&2
  exit 1
fi

if [[ "$arreter" == true ]]; then
  # Sans --volumes : la base de données (volume blink-db) est conservée.
  docker compose -f "$fichier_compose" down
  printf 'Mode production arrêté. La base est conservée.\n'
  exit 0
fi

# Détection de l’IP locale, comme demarrer.sh.
detecter_ip() {
  local ip_detectee=""
  if command -v ip >/dev/null 2>&1; then
    ip_detectee=$(ip -4 route get 1.1.1.1 2>/dev/null | awk '
      { for (i = 1; i < NF; i++) if ($i == "src") { print $(i + 1); exit } }
    ' || true)
  fi
  if [[ -z "$ip_detectee" ]] && command -v hostname >/dev/null 2>&1; then
    ip_detectee=$(hostname -I 2>/dev/null | awk '{ print $1 }' || true)
  fi
  printf '%s' "$ip_detectee"
}
adresse_ip=$(detecter_ip)
if [[ -z "$adresse_ip" ]]; then
  printf 'Impossible de détecter l’adresse IP locale du PC.\n' >&2
  exit 1
fi
export HOST_LAN_IP="$adresse_ip"

# Une IP attribuée par DHCP peut changer (redémarrage de la box, bail expiré) : les téléphones ne retrouveraient plus la Télé.
methode_ip=""
if command -v nmcli >/dev/null 2>&1; then
  carte=$(ip -4 route get 1.1.1.1 2>/dev/null | grep -oP 'dev \K\S+' || true)
  connexion=$(nmcli -g GENERAL.CONNECTION device show "$carte" 2>/dev/null || true)
  methode_ip=$(nmcli -g ipv4.method connection show "$connexion" 2>/dev/null || true)
fi
if [[ "$methode_ip" == auto ]]; then
  printf 'Attention : l’IP %s est attribuée automatiquement (DHCP) et peut changer. Réservez-la sur la box (bail statique) ou fixez-la sur le PC avant la soirée.\n' "$adresse_ip"
else
  printf 'Info : IP détectée %s. Vérifiez qu’elle est fixe (réservation DHCP sur la box) : si elle change, les téléphones ne retrouveront plus la Télé.\n' "$adresse_ip"
fi

# Variables de test : elles changent la partie (tours plafonnés, mini-jeu forcé…) et ne doivent pas rester actives en soirée.
variables_test=$(grep -rhoE 'process\.env\["BLINK_[A-Z_]+"\]' apps/server/src 2>/dev/null | grep -oE 'BLINK_[A-Z_]+' | sort -u || true)
[[ -z "$variables_test" ]] && variables_test=$'BLINK_TOURS_MAX\nBLINK_MINI_JEU\nBLINK_MINI_JEUX_EXEMPLES'
actives=()
for nom in $variables_test; do
  valeur=""
  if [[ -f .env ]]; then
    valeur=$(grep -E "^${nom}=" .env | tail -n 1 | cut -d= -f2- || true)
  fi
  valeur="${!nom:-$valeur}"
  valeur="${valeur%\"}"; valeur="${valeur#\"}"
  [[ -n "$valeur" ]] && actives+=("$nom=$valeur")
done
if [[ "${#actives[@]}" -gt 0 ]]; then
  printf '\n################################################################\n'
  printf '# ATTENTION : variables de TEST actives (lues dans .env ou l’environnement)\n'
  for ligne in "${actives[@]}"; do printf '#   %s\n' "$ligne"; done
  printf '# Elles modifient la partie. Retirez-les de .env pour une vraie soirée.\n'
  printf '################################################################\n\n'
  if [[ "$oui" != true ]]; then
    if [[ ! -t 0 ]]; then
      printf 'Terminal non interactif : confirmation impossible. Relancez avec --oui pour continuer malgré ces variables.\n' >&2
      exit 1
    fi
    printf 'Continuer quand même ? [o/N] '
    read -r confirmation
    if [[ ! "$confirmation" =~ ^([oO]|[oO][uU][iI])$ ]]; then
      printf 'Annulé : aucune pile lancée.\n'
      exit 0
    fi
  fi
fi

# Le mode développement utilise les mêmes ports et la même base : il doit être arrêté avant.
if [[ -n "$(docker compose ps -q 2>/dev/null || true)" ]]; then
  printf 'Le mode développement tourne encore. Arrêtez-le d’abord : bash scripts/arreter.sh\n' >&2
  exit 1
fi

if ! command -v ss >/dev/null 2>&1; then
  printf 'Impossible de vérifier les ports : la commande « ss » est indisponible.\n' >&2
  exit 1
fi
deja_lance=$(docker compose -f "$fichier_compose" ps -q web server 2>/dev/null || true)
for port in 3000 2567 2568; do
  if [[ -z "$deja_lance" ]] && ss -H -ltn "sport = :$port" | grep -q .; then
    printf 'Le port %s est déjà utilisé. Libérez-le avant de lancer la soirée.\n' "$port" >&2
    exit 1
  fi
done

if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q '^Status: active'; then
  printf 'Attention : ufw est actif. Si nécessaire : sudo ufw allow 3000/tcp && sudo ufw allow 2567/tcp\n'
fi
if command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet firewalld 2>/dev/null; then
  printf 'Attention : firewalld est actif. Si nécessaire : sudo firewall-cmd --add-port=3000/tcp --add-port=2567/tcp --permanent && sudo firewall-cmd --reload\n'
fi

# Le plateau de la Télé est un export web Godot, ignoré par git : il faut le produire avant de construire l’image web.
export_present() { [[ -f apps/web/public/plateau/index.html && -f apps/web/public/plateau/index.wasm ]]; }
godot="${GODOT:-$HOME/.local/bin/godot}"
if [[ ! -x "$godot" ]] && ! command -v godot >/dev/null 2>&1; then
  if export_present; then
    printf 'Attention : Godot est introuvable (%s) ; l’export existant de apps/web/public/plateau est réutilisé tel quel. Il peut être périmé : exportez-le la veille (npm run plateau:exporter) sur une machine équipée de Godot.\n' "$godot"
  else
    printf 'Godot est introuvable (%s) et aucun export n’existe. Installez Godot 4.8 avec ses modèles d’export web (ou GODOT=/chemin/vers/godot npm run soiree), et exportez le plateau la veille de la soirée.\n' "$godot" >&2
    exit 1
  fi
else
  printf 'Export du plateau Godot…\n'
  if ! npm run plateau:exporter; then
    printf 'L’export du plateau Godot a échoué : la soirée n’est pas lancée. Conseil : exporter le plateau la veille.\n' >&2
    exit 1
  fi
fi
if ! export_present; then
  printf 'Export Godot incomplet : apps/web/public/plateau/index.html ou index.wasm manque.\n' >&2
  exit 1
fi

# Sauvegarde de la base avant de toucher à la pile (ignorée si la base ne tourne pas).
bash scripts/sauvegarder.sh --silencieux-si-absente || printf 'Attention : la sauvegarde a échoué (voir ci-dessus).\n' >&2

# Outil de secours (outils/secours) : le serveur écrit son jeton dans ce dossier, que seul l’utilisateur peut lire.
dossier_secours=${DOSSIER_SECOURS:-.secours}
mkdir -p "$dossier_secours" && chmod 700 "$dossier_secours"
if [[ ! -d outils/secours/node_modules ]]; then
  npm ci --prefix outils/secours --no-audit --no-fund >/dev/null || printf 'Attention : l’outil de secours n’est pas installé (npm ci --prefix outils/secours). La soirée peut commencer sans lui.\n' >&2
fi

printf 'Construction des images (quelques minutes la première fois)…\n'
# --wait : rend la main quand le serveur répond sur /sante et que la base est prête.
docker compose -f "$fichier_compose" up -d --build --wait --wait-timeout 180

# L’IP a pu changer pendant la construction : on la revérifie avant d’annoncer l’adresse.
adresse_actuelle=$(detecter_ip)
if [[ -n "$adresse_actuelle" && "$adresse_actuelle" != "$adresse_ip" ]]; then
  printf 'ATTENTION : l’IP du PC est passée de %s à %s pendant le lancement. Relancez : bash scripts/soiree.sh\n' "$adresse_ip" "$adresse_actuelle" >&2
  exit 1
fi

# Contrôle depuis l’IP du réseau local, comme le feront les téléphones.
echec=false
base_ko=false
for cible in "http://$adresse_ip:2567/sante|serveur de jeu" "http://$adresse_ip:3000/|site (Télé)"; do
  url="${cible%%|*}"; nom="${cible#*|}"
  corps=$(curl -s -m 10 -w '\n%{http_code}' "$url" || true)
  code="${corps##*$'\n'}"
  corps="${corps%$'\n'*}"
  if [[ "$code" == 503 && "$corps" == *'"base":"ko"'* ]]; then
    printf '  ATTENTION %s : base indisponible : la partie fonctionne mais ne sera pas sauvegardée (%s)\n' "$nom" "$url" >&2
    base_ko=true
  elif [[ "$code" =~ ^2 ]]; then
    printf '  OK      %s : %s (HTTP %s)\n' "$nom" "$url" "$code"
  else
    printf '  ÉCHEC   %s : %s ne répond pas depuis l’IP du réseau (pare-feu ?)\n' "$nom" "$url" >&2
    echec=true
  fi
done
if [[ -s "$dossier_secours/jeton" ]]; then
  printf '  OK      outil de secours : Claude peut dépanner la partie (outils/secours/README.md)\n'
else
  printf '  ATTENTION outil de secours éteint : la partie fonctionne, mais Claude ne pourra pas la dépanner. Journaux : docker compose -f %s logs server\n' "$fichier_compose" >&2
fi
if [[ "$echec" == true ]]; then
  printf '\nLa pile tourne mais n’est pas joignable depuis le réseau : les téléphones ne pourront pas se connecter. Vérifiez le pare-feu.\n' >&2
fi

printf '\nBlink Party (production) est prêt. Ouvrez la Télé à cette adresse : http://%s:3000\n' "$adresse_ip"
printf 'Arrêter : bash scripts/soiree.sh --arreter   Sauvegarder : npm run sauvegarder   Journaux : docker compose -f %s logs -f server web\n' "$fichier_compose"
printf 'Réseau : les ports sont ouverts à tout le réseau local (0.0.0.0, CORS *) : ne lancez la soirée que sur un réseau de confiance.\n'

# Empêche la mise en veille du PC tant que ce script reste ouvert (Ctrl+C pour relâcher).
if [[ "$rendre_la_main" != true && -t 0 ]] && command -v systemd-inhibit >/dev/null 2>&1; then
  printf '\nMise en veille bloquée tant que ce terminal reste ouvert (Ctrl+C pour la rétablir ; la soirée continue).\n'
  if [[ "$suivre_journaux" == true ]]; then
    exec systemd-inhibit --what=sleep:idle --who="Blink Party" --why="Soirée en cours" --mode=block \
      docker compose -f "$fichier_compose" logs -f server web
  fi
  exec systemd-inhibit --what=sleep:idle --who="Blink Party" --why="Soirée en cours" --mode=block sleep infinity
fi
if [[ "$rendre_la_main" == true || ! -t 0 ]] || ! command -v systemd-inhibit >/dev/null 2>&1; then
  printf 'Pensez à empêcher la mise en veille du PC pendant la soirée (paramètres d’alimentation : ne jamais suspendre, couvercle fermé = ne rien faire).\n'
fi
if [[ "$suivre_journaux" == true ]]; then
  docker compose -f "$fichier_compose" logs -f server web
fi
