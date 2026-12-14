# テーブル定義の変更

テーブルやカラムを足す・変える開発者と AI エージェント向けに、migration で書く comment（テーブルとカラムの説明）の規則と、その comment からスキーマ（tbls が生成するテーブル定義の文書）を生成・照合する手順と仕組みを示す。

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

1. migration を書き、テーブルとカラムに comment を付ける。書き方は [comment の書き方](#comment-の書き方) に従う。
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

## comment の書き方

### 規則

- 新しいテーブルとカラムは、`create_table` と各カラム、`add_column` に `comment:` を付ける。`change_table` の中で足すカラムにも付ける。
- 説明を変えるときは `change_table_comment` と `change_column_comment` に `from:` と `to:` を渡す。`from:` が無いと rollback できない。
- テーブルの説明は「〜を持つ。」で始め、何の行か、どの組で一意か、どこが読むかを書く。カラムの説明は、名前から分からない単位・NULL の意味・値の範囲を書く。
- `id`・`created_at`・`updated_at` は説明がなくてよい。意味が特別なときだけ書く。Provider の Doorkeeper のテーブル（`oauth_*`）も説明がなくてよい。
- 説明に Markdown のリンクを書かない。生成した文書の場所が変わるとリンクが切れるので、参照先は文書の名前と見出しで書く（「商品モニタリングの内部仕様の「保存」を参照する」）。
- 長さの上限は、カラムが 1024 文字、テーブルが 2048 文字（MySQL 8.0）。
- 機能ごとのまとめと、外部キーのない関連の意味は、tbls の設定ではなく各機能の DB 文書（`docs/features/<機能>/database.md`）に書く。

### 指針

説明だけを変える migration も本番で ALTER TABLE を流す。MySQL 8.0 では comment の変更はテーブルを作り直さないが、実行中の長いトランザクションがあるとメタデータロックを待ち、その間に来た同じテーブルへのクエリも待たせる。
