# 文書の品質ゲート

## 前提

コマンドはホストのリポジトリルートで実行する。

## 一次情報の照合

### 目的

一次情報が変わったのに、それを説明する文書が古いまま残るのを止める。たとえば自動レビューのモデルを workflow で opus に変えたとき、[PR の自動レビュー](../cicd/code-review.md) は「Sonnet」のまま残った。

一次情報が変わっても、文書を直す必要がないことのほうが多い。そこで、文書の差分の有無ではなく「文書を確かめたか」を問う。文書に一次情報のハッシュを書き、一次情報が変わったら CI を落とす。確かめた人がハッシュを更新すると通り、その更新が確認した印として PR の差分に残る。

方式は rust-analyzer の [check_lsp_extensions_docs](https://github.com/rust-lang/rust-analyzer/blob/master/xtask/src/tidy.rs) を手本にした。手本では [lsp-extensions.md](https://github.com/rust-lang/rust-analyzer/blob/master/docs/book/src/contributing/lsp-extensions.md) の冒頭のコメントに、説明する `lsp/ext.rs` のハッシュを書いている。

### いつ動き、何を検査するか

[ci-pr.yml](../../../.github/workflows/ci-pr.yml) の `docs_sources` ジョブが、[下書きを除く](../cicd/pipeline.md#pull-request-の自動テスト)すべての Pull Request で動く。数秒で終わるので、変更したパスで絞らない。ローカルでは次で同じ検査をする。

```bash
just check-docs-sources
```

検査の実体は [scripts/docs-sources.sh](../../../scripts/docs-sources.sh) で、依存は bash と git だけ。`docs/` の Markdown のうち front matter を持つ文書について、`sources` に書いたファイルごとに `git hash-object` の先頭16文字を今の内容から求め、書いた値と比べる。食い違うか、ファイルが無ければ落ちる。

front matter には `sources` だけを書き、リポジトリルートからのパスとハッシュを対応させる。ハッシュは手で書かず、後述の更新コマンドで書く。

```yaml
---
sources:
  <一次情報のパス>: <ハッシュ>
---
```

照合する組は各文書の front matter が正本で、次で一覧できる。

```bash
git grep -l '^sources:$' -- docs
```

### 落ちたときの手順

```mermaid
flowchart TD
  fail["docs_sources が落ちる"] --> read["変わった一次情報の差分と文書を見比べる"]
  read --> judge{"文書の記述が一次情報と合うか"}
  judge -- 合わない --> fix["文書を直す"]
  judge -- 合う --> update["ハッシュを更新する"]
  fix --> update
  update --> commit["同じ PR にコミットする"]
```

1. **確かめる**: ジョブのログに、変わった一次情報と確かめる文書が出る。一次情報の差分（`git diff origin/master -- <一次情報>`）を見て、文書の記述がまだ正しいかを確かめる。
2. **直す**: 合わない記述があれば文書を直す。
3. **ハッシュを更新する**: 次で文書の front matter を書き換え、文書の修正と同じ PR にコミットする。ハッシュの更新は「文書を確かめた」印になるので、確かめずに更新しない。

```bash
just update-docs-sources <文書>
```

Dependabot の GitHub Actions の更新が照合の対象の workflow に及ぶと、その更新 PR でも落ちる。Dependabot はハッシュを更新しないので、取り込む人が同じ手順で文書を確かめ、ハッシュの更新を PR のブランチに push する。

落ちたときのログは次の形になる。

```text
docs-sources: .github/workflows/claude-code-review.yml が変わった（記録 fcd2d21a2c80b794、現在 3bce5bc1653e7048）
  確かめる文書: docs/development/cicd/code-review.md
  文書の記述が今の一次情報と合うか確かめ、必要なら直してから、ハッシュを更新する:
    just update-docs-sources docs/development/cicd/code-review.md
```

### 組を足す・外す基準

足すのは、次をどちらも満たす組だけにする。

- 文書が、特定のファイルの写しか説明である。ディレクトリは対象にしない。
- そのファイルの変更のたびに、文書を確かめる価値がある。文書に関係なく頻繁に変わるファイルは、ハッシュの更新が作業になり確認の印にならないので対象にしない。Dependabot が書き換えるファイル（workflow の `uses:` など）は、その更新 PR でも落ちることを含めて判断する。

足すときは、文書の front matter に `  <パス>:` の行を書き、文書を一次情報と照らして直してから `just update-docs-sources <文書>` でハッシュを書く。

一次情報を移したり改名したりしたら、`sources` のパスも直す。文書を直さずにハッシュだけを更新することが続く組は外す。`sources` が空になったら front matter ごと消す。

生成する文書には組を付けない。[スキーマの照合](#スキーマの照合) のように、生成し直した結果とコミットした文書を比べるほうが、中身まで確かめられる。

### 防げないもの

| 防げないもの | 理由と補い |
| --- | --- |
| 書いた時点から誤っている値 | ハッシュは変化だけを見る。組を足すときとハッシュを更新するときに、文書を一次情報と照らす |
| 対象外のファイル | `sources` に無いファイルの変更や、`sources` を持たない文書は検査しない。[文書の書き方](writing.md#更新) に従い、変えた名前を `git grep` で `docs/` から探す |
| 確かめずにハッシュだけ更新すること | 検査は更新した事実しか見ない。レビューでは、ハッシュの差分と、一次情報・文書の差分を見比べる |

## スキーマの照合

### 目的

[スキーマ](../database/schema/) の説明の書き漏れと、生成し忘れ・手での直しを止める。スキーマは schema.rb から作った DB を tbls が読んで生成するので、同じ手順で読み直した結果とコミットした文書を比べる。

### いつ動き、何を検査するか

[ci-pr.yml](../../../.github/workflows/ci-pr.yml) の `db_table_docs` ジョブが、backend か Provider の schema.rb と Gemfile.lock・生成した文書、DB の初期化（`containers/mysql/**`）、tbls のイメージと設定（`containers/tbls/**`）、`docker-compose.yml`、開発用イメージのキャッシュの設定（`.github/actions/dev-image-cache/**`）、この workflow のどれかが変わった Pull Request で動く。変わったのが片方だけでも、両方の DB について、schema.rb を空の test 用 DB に流し込み、次の2つを検査する。ローカルでは `just check-table-docs` で同じ検査をする。

| 検査 | コマンド | 落ちるとき |
| --- | --- | --- |
| 説明の書き漏れ | `tbls lint` | 説明のないテーブル・カラムがある（`id`・`created_at`・`updated_at` と Provider の Doorkeeper のテーブルを除く） |
| 生成し忘れ・手での直し | `tbls diff` | 生成し直した結果とコミットした文書が違う。ファイルの過不足も含む |

`tbls diff` は `tbls lint` が落ちても動き、片方の DB の検査が落ちてももう片方の検査は動くので、一度の実行ですべての結果が出る。どちらの DB のどの検査が落ちたかは、ジョブのステップで分かる。`just check-table-docs` も、どれかが落ちても4つの検査を最後まで動かし、最後に非 0 で終わる。

### 落ちたときの手順

```mermaid
flowchart TD
  fail["スキーマの照合が落ちる"] --> which{"どちらが落ちたか"}
  which -- "tbls lint" --> comment["comment を付ける migration を書く"]
  which -- "tbls diff" --> regen["just table-docs で生成し直す"]
  comment --> migrate["db:migrate で schema.rb を書き出す"]
  migrate --> regen
  regen --> commit["migration・schema.rb・文書を同じ PR にコミットする"]
```

1. **説明の書き漏れ**: ログに説明のないテーブル・カラムが出る。[DB の定義ルール](../database/coding-conventions.md) に従って comment を付ける migration を書き、`db:migrate` で schema.rb を書き出す。
2. **生成し忘れ・手での直し**: `just table-docs` で生成し直してコミットする。手で直した箇所は消えるので、残したい内容は comment か tbls の設定に移す。
3. **他の PR との衝突**: schema.rb と生成した文書の両方が衝突したら、schema.rb を解いてから `just table-docs` で文書を作り直す。文書の衝突を手で解かない。

落ちたときのログは次の形になる。

```text
users.provider_uid: column comment required.

1 detected
```

```text
diff 'docs/development/database/schema/backend-db/users.md' 'my://app:*****@backend-db:3306/backend_test users'
--- docs/development/database/schema/backend-db/users.md
+++ my://app:*****@backend-db:3306/backend_test users
```

### 防げないもの

| 防げないもの | 理由と補い |
| --- | --- |
| 説明の中身の誤り | 検査は説明があるかしか見ない。PR の文書の差分で、説明を読んでレビューする |
| コードの意味が変わったのに説明が古いこと | schema.rb が変わらないと検査は動かない。振る舞いを変えるときは、関係するカラムの説明も確かめる |
| schema.rb に開発用 DB の余計な変更が混ざること | 文書は schema.rb どおりに生成されるので、照合は通る。PR の schema.rb の差分をレビューする |
| CI が落ちたままのマージ | 照合のジョブは必須チェックにしておらず、CI の結果はマージを止めない。マージする人が、マージの前に checks がすべて通っていることを見る |
| インデックスの降順 | tbls のインデックスの表には降順が出ない。テーブルの定義（SQL）で確かめる |

## まだ入れていないゲート

起きていない問題のために、CI の時間と例外の管理を増やさない。取りこぼしが出たら入れる。

| ゲート | 入れていない理由 |
| --- | --- |
| リンク・アンカーの検査 | 今は切れが 0 件。変更時は [文書の書き方](writing.md#更新) に従い、旧リンクを検索して直す |
| markdownlint | 書式の問題が見つかっていない |
| Mermaid の構文検査 | 構文の誤りが見つかっていない |
| textlint | 表記の問題が見つかっていない。用語は [GLOSSARY.md](../../GLOSSARY.md) にそろえる |
