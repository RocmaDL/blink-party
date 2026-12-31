#!/usr/bin/env bash
# Envoie une modification finie sur main : secrets, commit, travail de l’autre récupéré, contrôles, push. Jamais de push forcé.
# Usage : bash .claude/skills/pousser/pousser.sh "Message du commit" <fichier ou dossier>…
#         bash .claude/skills/pousser/pousser.sh --reprendre      (commit déjà fait, envoi à finir)
# Codes : 0 envoyé, 2 mauvais usage, 3 conflit avec le travail de l’autre, 4 secret ou fichier interdit, 5 contrôle en échec.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)" || exit 2
JOURNAL=.claude/commun/journal.md
dire() { printf '[pousser] %s\n' "$*"; }
arret() { local code=$1; shift; dire "ARRÊT : $*" >&2; exit "$code"; }
lourd() { if [ "$(uname)" = Linux ] && [ -f outils/lourd.sh ]; then bash outils/lourd.sh "$@"; else "$@"; fi; }

# sans_secret <commande git qui montre des changements> : ne recopie jamais la ligne trouvée.
MOTIF='gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-[A-Za-z0-9_-]{24,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[bap]-[0-9A-Za-z-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY'
sans_secret() {
  local noms lignes
  noms=$(git "$@" --name-only --diff-filter=d --format= 2>/dev/null || git "$@" --name-only --diff-filter=d)
  noms=$(grep -E '(^|/)(\.env(\..*)?|.*\.(pem|key|p12)|id_(rsa|ed25519)|jeton|settings\.local\.json)$' <<<"$noms" | grep -v '\.env\.example$')
  [ -n "$noms" ] && { dire "fichier à ne jamais envoyer : $noms" >&2; return 1; }
  lignes=$(git "$@" -p -U0 | grep -E '^\+' | grep -cE -e "$MOTIF")
  [ "$lignes" -gt 0 ] && { dire "$lignes ligne(s) ressemblent à une clé ou à un jeton : les retirer." >&2; return 1; }
  return 0
}

[ -d "$(git rev-parse --git-path rebase-merge)" ] && arret 3 "un rebase est déjà en cours. Le finir (git rebase --continue) ou l’annuler, puis --reprendre."

if [ "${1:-}" != "--reprendre" ]; then
  [ $# -ge 2 ] || arret 2 "donner un message, puis les fichiers de cette modification."
  message=$1; shift
  git diff --cached --quiet || arret 2 "des fichiers sont déjà indexés : les vérifier, puis git restore --staged ."
  git add -A -- "$@" || exit 2
  git diff --cached --quiet && arret 2 "rien à envoyer dans ces fichiers."
  annuler() { git restore --staged .; arret "$@"; }

  # Le dépôt est public : un secret envoyé est un secret perdu.
  sans_secret diff --cached || annuler 4 "rien n’est commité ni envoyé."

  # Le code sans journal laisse l’autre Claude dans le noir.
  if git diff --cached --name-only | grep -qE '^(apps|packages|outils|scripts|docker)/' && git diff --cached --quiet origin/main -- "$JOURNAL"; then
    annuler 2 "ajouter une entrée en haut de $JOURNAL et l’ajouter à la liste des fichiers."
  fi
  git commit -q -m "$message" || exit 2
  dire "commit $(git rev-parse --short HEAD) : $message"
fi

controler() {
  local f travaux=() echec=0 i p dossier
  f=$(git diff --name-only origin/main...HEAD | grep -v '\.md$')    # un texte seul ne relance pas les essais
  dossier=$(mktemp -d)
  lancer() { local nom=$1; shift; travaux+=("$nom"); lourd "$@" >"$dossier/$nom.log" 2>&1 & pids+=($!); }
  local pids=()
  if grep -qE '^(apps/(server|web)|packages|scripts|package(-lock)?\.json)' <<<"$f"; then
    dire "contrôles du site et du serveur…"
    npm run lint --silent >"$dossier/lint.log" 2>&1 || { tail -30 "$dossier/lint.log"; return 1; }
    npm run typecheck --silent >"$dossier/types.log" 2>&1 || { tail -30 "$dossier/types.log"; return 1; }
    if grep -qE '^(apps/server|packages|package)' <<<"$f"; then lancer serveur npm run test -w @blink/server --silent; fi
    lancer web npm run test -w @blink/web --silent
    lancer build npm run build -w @blink/web --silent
  fi
  if grep -qE '^apps/plateau-godot/' <<<"$f"; then
    local g="${GODOT:-$HOME/.local/bin/godot}"
    if [ -x "$g" ]; then
      dire "essais du plateau 3D…"
      lancer godot "$g" --headless --audio-driver Dummy --path apps/plateau-godot -s addons/gut/gut_cmdln.gd -gdir=res://tests -gexit
    else dire "Godot absent : essais du plateau 3D non lancés, le dire dans la réponse."; fi
  fi
  for i in "${!pids[@]}"; do
    if wait "${pids[$i]}"; then dire "${travaux[$i]} : bon"
    else echec=1; dire "${travaux[$i]} : ÉCHEC"; tail -40 "$dossier/${travaux[$i]}.log"; fi
  done
  return $echec
}

for essai in 1 2 3; do
  git fetch -q origin main || arret 2 "GitHub ne répond pas. Le commit est gardé : --reprendre plus tard."
  if ! git rebase -q --autostash origin/main >/dev/null 2>&1; then
    conflits=$(git diff --name-only --diff-filter=U | tr '\n' ' ')
    git rebase --abort 2>/dev/null
    arret 3 "conflit avec le travail de l’autre dans : ${conflits:-voir git status}. Rien n’est envoyé, le commit est gardé."
  fi
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] && { dire "main est déjà à jour."; exit 0; }
  sans_secret log origin/main..HEAD || arret 4 "un commit pas encore envoyé contient un secret. Rien n’est envoyé."
  controler || arret 5 "un contrôle échoue. Rien n’est envoyé, le commit est gardé : corriger, puis relancer."
  if git push -q origin HEAD:main; then
    dire "envoyé sur main : $(git rev-parse --short HEAD)"
    reste=$(git status --short | wc -l); [ "$reste" -gt 0 ] && dire "$reste fichier(s) modifiés ne font pas partie de cet envoi."
    exit 0
  fi
  dire "main a bougé pendant les contrôles, je recommence ($essai/3)."
done
arret 3 "main bouge sans arrêt : réessayer avec --reprendre."
