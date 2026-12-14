#!/bin/bash
# Usage: ./push-to-github.sh "what you changed"
set -e
cd "$(dirname "$0")"
MSG="${1:-Update SABA}"
[ -d .git ] || git init
git branch -M main
git remote get-url origin >/dev/null 2>&1 || git remote add origin https://github.com/sasisasi-max/Saba.git
git add -A
git commit -m "$MSG" || echo "Nothing new to commit"
git pull --rebase origin main || true
git push -u origin main
echo "Done. Code is on https://github.com/sasisasi-max/Saba"
