# スキーマの生成

テーブル定義を変えた開発者と AI エージェント向けに、DB のスキーマから Markdown の文書（スキーマ）を自動生成する仕組みを示す。

## 全体の流れ

```mermaid
sequenceDiagram
  actor dev as 開発者
  participant rails as Rails（backend・auth-provider）
  participant devdb as 開発用 DB
  participant testdb as 空の test 用 DB
  participant tbls as tbls
  participant ci as CI（Pull Request）

  dev->>rails: comment を付けた migration を書いて流す
  rails->>devdb: テーブル定義を変える
  rails-->>dev: schema.rb を書き出す
  dev->>rails: just table-docs
  rails->>testdb: schema.rb を流し込む
  tbls->>testdb: テーブル定義と comment を読む
  tbls-->>dev: スキーマ（Markdown）を schema/ に出す
  dev->>ci: migration・schema.rb・スキーマを同じ PR に push
  ci->>tbls: just check-table-docs と同じ照合
  tbls-->>ci: comment の書き漏れ、生成し忘れ・手での直し
```

[tbls](https://github.com/k1LoW/tbls) が読むのは、schema.rb を流し込んだ空の test 用 DB だけである。開発用 DB には別のブランチの migration や手作業の変更が入りうるので、読まない。手元でも CI でも、スキーマは schema.rb だけで決まる。

設定とスキーマは DB ごとに1つある。

| DB | 設定 | schema の持ち主 | 含めないテーブル |
| --- | --- | --- | --- |
| backend-db | [backend-db.yml](../../../containers/tbls/backend-db.yml) | backend（BFF と batch が共有する） | なし |
| auth-provider-db | [auth-provider-db.yml](../../../containers/tbls/auth-provider-db.yml) | auth-provider | 本番で同じ DB に入りうる Solid Queue・Solid Cache・Solid Cable |

## 運用

コマンドはホストのリポジトリルートで実行する。

| やること | コマンド | 注意 |
| --- | --- | --- |
| 生成 | `just table-docs` | test 用 DB のデータは消える。schema.rb を読むので、migration を足したときは先に `db:migrate` を流す |
| 照合 | `just check-table-docs` | comment の書き漏れ（`tbls lint`）と、生成し忘れ・手での直し（`tbls diff`）を検出する。Pull Request でも同じ照合が動く |

スキーマは [`docs/development/database/schema/<db_name>/`](schema/) に出る。

## ルール

- 生成したスキーマは手で直さない。直したいときは comment を変えて生成し直す。
- migration・schema.rb・生成したスキーマは、同じ PR にコミットする。
- テーブルとカラムの説明は、DB の comment にだけ書く。書き方は [DB の定義ルール](coding-conventions.md) に従う。
- tbls の設定には、文章や手で保つ一覧（`comments:`・`viewpoints:`・`relations:`・`dict:`）を書かない。`comments:` は説明の正本を二つにし、`viewpoints:` と `relations:` は各機能の DB 文書と重なり、`dict:` は tbls を上げるたびに訳し漏れが出る。
