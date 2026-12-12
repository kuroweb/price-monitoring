#!/usr/bin/env bash
# docs/ の文書の front matter の sources に書いた一次情報のハッシュを、ファイルの今の内容と照合する。
# 目的と落ちたときの手順は docs/development/documentation-quality-gates.md を参照する。
#
#   scripts/docs-sources.sh check            ずれたら非 0 で終わる
#   scripts/docs-sources.sh update [<doc>…]   文書のハッシュを今の内容に書き換える。省略時は sources を持つ全文書
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

hash_of() {
  local h
  h=$(git hash-object -- "$1")
  printf '%s' "${h:0:16}"
}

# 文書の sources を「パス<TAB>ハッシュ」の行で出す。front matter が無ければ何も出さない。
sources_of() {
  local doc=$1 line n=0 in_sources=0
  while IFS= read -r line || [[ -n $line ]]; do
    n=$((n + 1))
    if ((n == 1)); then
      [[ $line == '---' ]] || return 0
      continue
    fi
    if [[ $line == '---' ]]; then
      return 0
    elif [[ $line == 'sources:' ]]; then
      in_sources=1
    elif ((in_sources)) && [[ $line =~ ^\ \ ([^:[:space:]]+):\ *([0-9a-f]*)$ ]]; then
      printf '%s\t%s\n' "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}"
    else
      echo "docs-sources: $doc:$n: front matter には sources の「  <パス>: <ハッシュ>」だけを書く: $line" >&2
      return 1
    fi
  done <"$doc"
  echo "docs-sources: $doc: front matter が --- で閉じていない" >&2
  return 1
}

docs_with_sources() {
  local doc first
  git ls-files --cached --others --exclude-standard -- 'docs/*.md' | while IFS= read -r doc; do
    [[ -f $doc ]] || continue
    IFS= read -r first <"$doc" || true
    if [[ $first == '---' ]]; then
      printf '%s\n' "$doc"
    fi
  done
}

check() {
  local doc entries src recorded actual failed=0 doc_failed
  for doc in $(docs_with_sources); do
    entries=$(sources_of "$doc")
    doc_failed=0
    while IFS=$'\t' read -r src recorded; do
      [[ -n $src ]] || continue
      if [[ ! -f $src ]]; then
        echo "docs-sources: $src が無い（$doc の sources）。パスを直すか、組を外す" >&2
        failed=1
        continue
      fi
      actual=$(hash_of "$src")
      if [[ $actual != "$recorded" ]]; then
        echo "docs-sources: $src が変わった（記録 ${recorded:-なし}、現在 ${actual}）" >&2
        doc_failed=1
      fi
    done <<<"$entries"
    if ((doc_failed)); then
      cat >&2 <<EOF
  確かめる文書: $doc
  文書の記述が今の一次情報と合うか確かめ、必要なら直してから、ハッシュを更新する:
    just update-docs-sources $doc
EOF
      failed=1
    fi
  done
  if ((failed)); then
    echo "docs-sources: 手順は docs/development/documentation-quality-gates.md を参照する" >&2
    return 1
  fi
  echo "docs-sources: すべての文書が一次情報と一致する"
}

update_doc() {
  local doc=$1 entries src recorded actual line n=0 in_front_matter=1 out=''
  entries=$(sources_of "$doc")
  if [[ -z $entries ]]; then
    echo "docs-sources: $doc に sources が無い" >&2
    return 1
  fi
  while IFS=$'\t' read -r src recorded; do
    if [[ ! -f $src ]]; then
      echo "docs-sources: $src が無い（$doc の sources）。パスを直すか、組を外す" >&2
      return 1
    fi
  done <<<"$entries"
  # front matter の中の「  <パス>: <ハッシュ>」の行だけを書き換え、ほかの行はそのまま残す。
  while IFS= read -r line || [[ -n $line ]]; do
    n=$((n + 1))
    if ((n > 1 && in_front_matter)) && [[ $line == '---' ]]; then
      in_front_matter=0
    elif ((n > 1 && in_front_matter)) && [[ $line =~ ^\ \ ([^:[:space:]]+):\ *([0-9a-f]*)$ ]]; then
      src=${BASH_REMATCH[1]}
      actual=$(hash_of "$src")
      if [[ $actual != "${BASH_REMATCH[2]}" ]]; then
        echo "docs-sources: $doc: $src ${BASH_REMATCH[2]:-なし} → $actual"
      fi
      line="  $src: $actual"
    fi
    out+="$line"$'\n'
  done <"$doc"
  printf '%s' "$out" >"$doc"
}

update() {
  local doc
  if (($# == 0)); then
    set -- $(docs_with_sources)
  fi
  for doc in "$@"; do
    update_doc "$doc"
  done
}

case "${1:-}" in
  check) check ;;
  update) shift; update "$@" ;;
  *)
    echo "使い方: $0 check | update [<doc>…]" >&2
    exit 2
    ;;
esac
