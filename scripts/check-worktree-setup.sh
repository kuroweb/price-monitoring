#!/usr/bin/env bash
# 使い捨てのリポジトリに worktree を作り、justfile のコマンドを実際に動かして確かめる。docker は、引数を記録するだけの偽物を使う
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

mkdir "$tmp/bin"
cat >"$tmp/bin/docker" <<EOF
#!/bin/sh
echo "\$*" >>"$tmp/docker-calls"
exit "\${DOCKER_STATUS:-0}"
EOF
chmod +x "$tmp/bin/docker"
export PATH="$tmp/bin:$PATH"

node_modules=volumes/frontend/node_modules
git init -q "$tmp/main"
cp justfile "$tmp/main/"
printf '.env\n' >"$tmp/main/.gitignore"
# worktree と同じ形の project 名にして、archive がメインを名前以外でも見分けることを確かめる
printf 'COMPOSE_PROJECT_NAME=price-monitoring-main\nCOPIED=yes\n' >"$tmp/main/.env"
mkdir -p "$tmp/main/$node_modules/"{a,b,c}
touch "$tmp/main/$node_modules/"{a,b,c}/index.js
git -C "$tmp/main" add justfile .gitignore
git -C "$tmp/main" -c user.name=check -c user.email=check@example.invalid -c commit.gpgsign=false commit -qm check
names=(one two three four five six)
# .env の無い worktree が一覧の最後にあると、採番の手前で setup が止まっていた
for name in "${names[@]}" stopped linked z-no-env; do
  git -C "$tmp/main" worktree add -q --detach "$tmp/$name"
done
ln -s "$tmp/main/.env" "$tmp/linked/.env"

pids=()
for name in "${names[@]}"; do
  (cd "$tmp/$name" && just setup) &
  pids+=($!)
done
failed=0
for pid in "${pids[@]}"; do
  wait "$pid" || failed=1
done
((!failed)) || fail "setup が失敗した"

for name in "${names[@]}"; do
  [[ $(value_of "$name" COPIED) == yes ]] || fail "メインの .env をコピーしていない"
  diff -r "$tmp/main/$node_modules" "$tmp/$name/$node_modules" || fail "メインの node_modules をコピーしていない"
  [[ $(value_of "$name" COMPOSE_PROJECT_NAME) == "price-monitoring-$name" ]] || fail "project 名が worktree ごとに分かれていない"
  [[ $(value_of "$name" WORKTREE_HTTPS_PORT) =~ ^[0-9]+$ ]] || fail "ポートを割り当てていない"
done
duplicated=$(for name in "${names[@]}"; do value_of "$name" WORKTREE_HTTPS_PORT; done | sort | uniq -d)
[[ -z $duplicated ]] || fail "同時に実行した setup が同じポートを割り当てた"

# 読めないファイルを置き、node_modules のコピーを途中で失敗させる
chmod 000 "$tmp/main/$node_modules/b/index.js"
if (cd "$tmp/stopped" && just setup 2>/dev/null); then
  fail "コピーに失敗しても setup が成功で終わる"
fi
chmod 644 "$tmp/main/$node_modules/b/index.js"
[[ ! -e $tmp/stopped/.env ]] || fail "途中で止まった setup が、メインの project 名の .env を残した"
(cd "$tmp/stopped" && just setup) || fail "途中で止まった setup をやり直せない"
diff -r "$tmp/main/$node_modules" "$tmp/stopped/$node_modules" || fail "setup をやり直しても node_modules が欠けている"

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

for name in main linked z-no-env; do
  if (cd "$tmp/$name" && just archive 2>/dev/null); then
    fail "setup をした worktree でないのに archive が成功した: $name"
  fi
  [[ ! -e $tmp/docker-calls ]] || fail "setup をした worktree でないのに archive が docker を呼んだ: $name"
done
(cd "$tmp/one" && just archive) || fail "setup をした worktree で archive が失敗した"
[[ $(cat "$tmp/docker-calls") == "compose -p price-monitoring-one down "* ]] || fail "archive が worktree の project を指定していない"

if (cd "$tmp/main" && DOCKER_STATUS=1 just down-orphans 2>/dev/null); then
  fail "docker が失敗しても down-orphans が成功で終わる"
fi

echo "check-worktree-setup: すべて通った"
