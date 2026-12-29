#!/usr/bin/env bash
# 使い捨てのリポジトリに worktree を作り、just setup を実際に動かして確かめる。Docker は使わない
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

tmp=$(cd "$(mktemp -d)" && pwd -P)
trap 'rm -rf "$tmp"' EXIT

fail() {
  echo "check-worktree-setup: $1" >&2
  exit 1
}

value_of() {
  grep "^$2=" "$tmp/$1/.env" | tail -n 1 | cut -d = -f 2-
}

git init -q "$tmp/main"
cp justfile "$tmp/main/"
printf '.env\n' >"$tmp/main/.gitignore"
printf 'COMPOSE_PROJECT_NAME=price-monitoring\nCOPIED=yes\n' >"$tmp/main/.env"
git -C "$tmp/main" add justfile .gitignore
git -C "$tmp/main" -c user.name=check -c user.email=check@example.invalid -c commit.gpgsign=false commit -qm check
names=(one two three four five six)
# .env の無い worktree が一覧の最後にあると、採番の手前で setup が止まっていた
for name in "${names[@]}" z-no-env; do
  git -C "$tmp/main" worktree add -q --detach "$tmp/$name"
done

pids=()
for name in "${names[@]}"; do
  (cd "$tmp/$name" && just setup) &
  pids+=($!)
done
failed=0
for pid in "${pids[@]}"; do
  wait "$pid" || failed=1
done
((!failed)) || fail ".env の無い worktree があると setup が失敗する"

for name in "${names[@]}"; do
  [[ $(value_of "$name" COPIED) == yes ]] || fail "メインの .env をコピーしていない"
  [[ $(value_of "$name" COMPOSE_PROJECT_NAME) == "price-monitoring-$name" ]] || fail "project 名が worktree ごとに分かれていない"
  [[ $(value_of "$name" WORKTREE_HTTPS_PORT) =~ ^[0-9]+$ ]] || fail "ポートを割り当てていない"
done
duplicated=$(for name in "${names[@]}"; do value_of "$name" WORKTREE_HTTPS_PORT; done | sort | uniq -d)
[[ -z $duplicated ]] || fail "同時に実行した setup が同じポートを割り当てた"

cp "$tmp/one/.env" "$tmp/before"
(cd "$tmp/one" && just setup)
cmp -s "$tmp/before" "$tmp/one/.env" || fail "setup をやり直すと .env が変わる"

cp "$tmp/main/.env" "$tmp/before"
(cd "$tmp/main" && just setup)
cmp -s "$tmp/before" "$tmp/main/.env" || fail "メインの .env を書き換えた"

(cd "$tmp/one" && just _check-worktree-port) || fail "setup をした worktree で起動を止めた"
(cd "$tmp/main" && just _check-worktree-port) || fail "メインで起動を止めた"
if (cd "$tmp/z-no-env" && just _check-worktree-port 2>/dev/null); then
  fail "ポートの無い worktree で起動を止めない"
fi

echo "check-worktree-setup: すべて通った"
