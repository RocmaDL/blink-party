#!/usr/bin/env bash
set -euo pipefail

# Toujours travailler depuis la racine du dépôt, d’où que le script soit lancé.
cd "$(dirname "$0")/.."

suivre_journaux=false
for argument in "$@"; do
  case "$argument" in
    --journaux) suivre_journaux=true ;;
    *)
      printf 'Option inconnue : %s\nUsage : %s [--journaux]\n' "$argument" "$0" >&2
      exit 2
      ;;
  esac
done

if ! command -v ip >/dev/null 2>&1 || ! adresse_ip=$(ip -4 route get 1.1.1.1 2>/dev/null | awk '
  { for (i = 1; i < NF; i++) if ($i == "src") { print $(i + 1); exit } }
'); then
  adresse_ip=
fi

if [[ -z "$adresse_ip" ]]; then
  if ! command -v hostname >/dev/null 2>&1; then
    printf 'Impossible de détecter l’adresse IP locale (ip et hostname indisponibles).\n' >&2
    exit 1
  fi
  adresse_ip=$(hostname -I | awk '{ print $1 }')
fi

if [[ -z "$adresse_ip" ]]; then
  printf 'Impossible de détecter l’adresse IP locale du PC.\n' >&2
  exit 1
fi

if [[ ! -f .env ]]; then
  if [[ ! -f .env.example ]]; then
    printf 'Fichier .env.example introuvable à la racine du dépôt.\n' >&2
    exit 1
  fi
  cp .env.example .env
  printf 'Fichier .env créé depuis .env.example.\n'
fi

fichier_temporaire=$(mktemp .env.XXXXXX)
trap 'rm -f "$fichier_temporaire"' EXIT
awk \
  -v adresse_ip="$adresse_ip" \
  -v uid="$(id -u)" \
  -v gid="$(id -g)" '
  BEGIN { mis_a_jour_ip = mis_a_jour_uid = mis_a_jour_gid = 0 }
  /^HOST_LAN_IP=/ { print "HOST_LAN_IP=" adresse_ip; mis_a_jour_ip = 1; next }
  /^HOST_UID=/ { print "HOST_UID=" uid; mis_a_jour_uid = 1; next }
  /^HOST_GID=/ { print "HOST_GID=" gid; mis_a_jour_gid = 1; next }
  { print }
  END {
    if (!mis_a_jour_ip) print "HOST_LAN_IP=" adresse_ip
    if (!mis_a_jour_uid) print "HOST_UID=" uid
    if (!mis_a_jour_gid) print "HOST_GID=" gid
  }
' .env >"$fichier_temporaire"
mv "$fichier_temporaire" .env
trap - EXIT

if ! command -v docker >/dev/null 2>&1; then
  printf 'Docker est introuvable. Installez-le puis relancez ce script.\n' >&2
  exit 1
fi
if ! docker compose version >/dev/null 2>&1; then
  printf 'La commande « docker compose » est indisponible. Installez le plug-in Compose.\n' >&2
  exit 1
fi

if ! command -v ss >/dev/null 2>&1; then
  printf 'Impossible de vérifier les ports : la commande « ss » est indisponible.\n' >&2
  exit 1
fi
# Si Blink Party tourne déjà, les ports sont pris par nos propres conteneurs : on ne bloque pas.
deja_lance=$(docker compose ps -q web server 2>/dev/null || true)
for port in 3000 2567 2568; do
  if [[ -z "$deja_lance" ]] && ss -H -ltn "sport = :$port" | grep -q .; then
    printf 'Le port %s est déjà utilisé. Libérez-le avant de démarrer Blink Party.\n' "$port" >&2
    exit 1
  fi
done

if command -v systemctl >/dev/null 2>&1; then
  if systemctl is-active --quiet ufw 2>/dev/null; then
    printf 'Attention : ufw est actif et peut bloquer les connexions. Si nécessaire, lancez vous-même : sudo ufw allow 3000/tcp && sudo ufw allow 2567/tcp\n'
  fi
  if systemctl is-active --quiet firewalld 2>/dev/null; then
    printf 'Attention : firewalld est actif et peut bloquer les connexions. Si nécessaire, lancez vous-même : sudo firewall-cmd --add-port=3000/tcp --add-port=2567/tcp --permanent && sudo firewall-cmd --reload\n'
  fi
fi
if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q '^Status: active'; then
  if ! command -v systemctl >/dev/null 2>&1 || ! systemctl is-active --quiet ufw 2>/dev/null; then
    printf 'Attention : ufw est actif et peut bloquer les connexions. Si nécessaire, lancez vous-même : sudo ufw allow 3000/tcp && sudo ufw allow 2567/tcp\n'
  fi
fi

# Outil de secours (outils/secours) : installé une fois, il laisse Claude dépanner une partie en cours.
if [[ ! -d outils/secours/node_modules ]] && command -v npm >/dev/null 2>&1; then
  npm ci --prefix outils/secours --no-audit --no-fund >/dev/null || printf 'Attention : l’outil de secours n’est pas installé (npm ci --prefix outils/secours). Le jeu fonctionne sans lui.\n' >&2
fi

docker compose up -d

printf '\nBlink Party démarre. Ouvrez la Télé à cette adresse : http://%s:3000\n' "$adresse_ip"
printf 'Suivre les journaux : docker compose logs -f server web\n'
if [[ "$suivre_journaux" == true ]]; then
  docker compose logs -f server web
fi
