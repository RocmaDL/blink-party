#!/usr/bin/env bash
# Mode production pour la soirée : construit les images puis lance la pile compilée.
# Usage : bash scripts/soiree.sh [--arreter] [--journaux]
set -euo pipefail

cd "$(dirname "$0")/.."

fichier_compose=docker-compose.prod.yml
arreter=false
suivre_journaux=false
for argument in "$@"; do
  case "$argument" in
    --arreter) arreter=true ;;
    --journaux) suivre_journaux=true ;;
    *)
      printf 'Option inconnue : %s\nUsage : %s [--arreter] [--journaux]\n' "$argument" "$0" >&2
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
if ! command -v ip >/dev/null 2>&1 || ! adresse_ip=$(ip -4 route get 1.1.1.1 2>/dev/null | awk '
  { for (i = 1; i < NF; i++) if ($i == "src") { print $(i + 1); exit } }
'); then
  adresse_ip=
fi
if [[ -z "$adresse_ip" ]] && command -v hostname >/dev/null 2>&1; then
  adresse_ip=$(hostname -I | awk '{ print $1 }')
fi
if [[ -z "$adresse_ip" ]]; then
  printf 'Impossible de détecter l’adresse IP locale du PC.\n' >&2
  exit 1
fi
export HOST_LAN_IP="$adresse_ip"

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
for port in 3000 2567; do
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
godot="${GODOT:-$HOME/.local/bin/godot}"
if [[ ! -x "$godot" ]] && ! command -v godot >/dev/null 2>&1; then
  printf 'Godot est introuvable (%s). Installez Godot 4.8 avec ses modèles d’export web, ou indiquez son chemin : GODOT=/chemin/vers/godot npm run soiree\n' "$godot" >&2
  exit 1
fi
printf 'Export du plateau Godot…\n'
if ! npm run plateau:exporter; then
  printf 'L’export du plateau Godot a échoué : la soirée n’est pas lancée.\n' >&2
  exit 1
fi
if [[ ! -f apps/web/public/plateau/index.html || ! -f apps/web/public/plateau/index.wasm ]]; then
  printf 'Export Godot incomplet : apps/web/public/plateau/index.html ou index.wasm manque.\n' >&2
  exit 1
fi

printf 'Construction des images (quelques minutes la première fois)…\n'
# --wait : rend la main quand le serveur répond sur /sante et que la base est prête.
docker compose -f "$fichier_compose" up -d --build --wait --wait-timeout 180

printf '\nBlink Party (production) est prêt. Ouvrez la Télé à cette adresse : http://%s:3000\n' "$adresse_ip"
printf 'Arrêter : bash scripts/soiree.sh --arreter   Journaux : docker compose -f %s logs -f server web\n' "$fichier_compose"
if [[ "$suivre_journaux" == true ]]; then
  docker compose -f "$fichier_compose" logs -f server web
fi
