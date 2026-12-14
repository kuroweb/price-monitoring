# スキーマの生成

テーブル定義を変えた開発者と AI エージェント向けに、tbls でスキーマを生成・照合する手順と、その仕組みを示す。

## 仕組み

```mermaid
flowchart LR
  mig["migration<br/>comment を書く"] --> devdb[("開発用 DB")]
  devdb -- "db:migrate が書き出す" --> schema["schema.rb"]
  schema -- "db:test:prepare で流し込む" --> testdb[("空の test 用 DB")]
  testdb -- "tbls が読む" --> docs["スキーマ<br/>docs/development/database/schema/"]
```

テーブルとカラムの説明の正本は DB の comment で、schema.rb にも `comment:` として出る。スキーマは [tbls](https://github.com/k1LoW/tbls) が DB を読んで生成し、comment は各テーブルの「Comment」の列にそのまま出る。見出しは tbls の英語のまま（Columns・Indexes など）。tbls が読むのは、その DB に入る schema を空の test 用 DB に流し込んだものだけにする。開発用 DB には別のブランチの migration や手作業の変更が入りうるので読まない。手元と CI で同じ DB を読むので、スキーマは schema.rb だけで決まる。

設定とスキーマは DB ごとに1つにし、スキーマは [`docs/development/database/schema/<db_name>/`](schema/) に出す。backend-db（[設定](../../../containers/tbls/backend-db.yml)）は BFF と batch が共有し、schema の持ち主は backend だけ。auth-provider-db（[設定](../../../containers/tbls/auth-provider-db.yml)）の持ち主は auth-provider で、本番で同じ DB に入りうる Solid Queue・Solid Cache・Solid Cable のテーブルはスキーマに含めない。

tbls の設定には、接続先・出力先・ER図の形式・検査の対象などの機械的な設定だけを書き、文章や手で保つ一覧（`comments:`・`viewpoints:`・`relations:`・`dict:`）は書かない。`comments:` は DB の comment を上書きして説明の正本が二つになり、`viewpoints:` と `relations:` は各機能の DB 文書と重なる。`dict:` は見出しの訳の対応表で、tbls を上げるたびに新しい見出しが英語のまま混ざる。

tbls は DB ごとの service（`tbls-backend-db`・`tbls-auth-provider-db`、[Dockerfile](../../../containers/tbls/Dockerfile)）で動かし、ホストには入れない。接続先は設定に直書きせず、アプリと同じ環境変数（`DB_HOST_NAME`・`DB_USER_NAME`・`DB_PASSWORD`、[docker-compose.yml](../../../docker-compose.yml)）を tbls の設定の `dsn` で展開する。バージョンは Dockerfile の `FROM` で固定し、Dependabot が更新する。

## テーブルやカラムを変える

コマンドはホストのリポジトリルートで実行する。

1. migration を書き、テーブルとカラムに comment を付ける。書き方は [DB の定義ルール](coding-conventions.md) と [Rails の migration の書き方](rails-migrations.md) に従う。
2. migration を流し、両アプリのスキーマを生成する。test 用 DB を空にして schema.rb を流し込み直すので、test 用 DB のデータは消える。

   ```bash
   docker compose run --rm backend bin/rails db:migrate
   just table-docs
   ```

3. コミットの前に、CI と同じ照合を行う。説明の書き漏れと、生成し忘れ・手での直しを検出する。

   ```bash
   just check-table-docs
   ```

4. migration・schema.rb・生成したスキーマを同じ PR にコミットする。

生成したスキーマは手で直さない。直したいときは comment を変えて生成し直す。
