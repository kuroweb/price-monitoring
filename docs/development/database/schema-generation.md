# スキーマの生成

テーブル定義を変えた開発者と AI エージェント向けに、DB のスキーマから Markdown の文書（スキーマ）を自動生成する仕組みを示す。

## 生成

コマンドはホストのリポジトリルートで実行する。

```bash
just table-docs
```

schema.rb を空の test 用 DB に流し込み、それを [tbls](https://github.com/k1LoW/tbls) が読んで [`docs/development/database/schema/<db_name>/`](schema/) に出す。test 用 DB のデータは消える。schema.rb を読むので、migration を足したときは先に `db:migrate` で schema.rb を書き出しておく。

```mermaid
flowchart LR
  mig["migration<br/>comment を書く"] --> devdb[("開発用 DB")]
  devdb -- "db:migrate が書き出す" --> schema["schema.rb"]
  schema -- "db:test:prepare で流し込む" --> testdb[("空の test 用 DB")]
  testdb -- "tbls が読む" --> docs["スキーマ<br/>docs/development/database/schema/"]
```

- 開発用 DB は読まない。別のブランチの migration や手作業の変更が入りうる。空の test 用 DB を読むので、手元でも CI でも、スキーマは schema.rb だけで決まる。
- 設定とスキーマは DB ごとに1つにする。backend-db（[設定](../../../containers/tbls/backend-db.yml)）は BFF と batch が共有し、schema の持ち主は backend だけ。auth-provider-db（[設定](../../../containers/tbls/auth-provider-db.yml)）の持ち主は auth-provider で、本番で同じ DB に入りうる Solid Queue・Solid Cache・Solid Cable のテーブルは含めない。
- テーブルとカラムの説明は、DB の comment からだけ取る。comment の書き方は [DB の定義ルール](coding-conventions.md) に従う。tbls の設定には、文章や手で保つ一覧（`comments:`・`viewpoints:`・`relations:`・`dict:`）を書かない。`comments:` は説明の正本を二つにし、`viewpoints:` と `relations:` は各機能の DB 文書と重なり、`dict:` は tbls を上げるたびに訳し漏れが出る。

## 照合

```bash
just check-table-docs
```

comment の書き漏れ（`tbls lint`）と、生成し忘れ・手での直し（`tbls diff`）を検出する。Pull Request でも同じ照合が動く。生成したスキーマは手で直さず、migration・schema.rb と同じ PR にコミットする。
