# テーブル文書

テーブルやカラムを足す・変える開発者と AI エージェント向けに、説明の書き方と、テーブル文書を生成する手順を示す。コマンドはホストのリポジトリルートで実行する。CI での照合と落ちたときの手順は [文書の品質ゲート](../documentation-quality-gates.md#テーブル文書の照合) を参照する。

## 仕組み

```mermaid
flowchart LR
  mig["migration<br/>comment を書く"] --> devdb[("開発用 DB")]
  devdb -- "db:migrate が書き出す" --> schema["schema.rb"]
  schema -- "db:test:prepare で流し込む" --> testdb[("空の test 用 DB")]
  testdb -- "tbls が読む" --> docs["生成した文書<br/>docs/development/database/"]
```

テーブルとカラムの説明の正本は DB の comment で、migration で書く。schema.rb にも `comment:` として出る。文書は [tbls](https://github.com/k1LoW/tbls) が DB を読んで生成する。

文書と設定は DB ごとに1つにする。backend-db は BFF と batch が共有し、schema の持ち主は backend だけ。auth-provider-db の持ち主は auth-provider で、本番で同じ DB に入りうる Solid Queue・Solid Cache・Solid Cable のテーブルは文書に含めない。

tbls が読むのは、その DB に入る schema を空の test 用 DB に流し込んだものだけにする。開発用 DB には別のブランチの migration や手作業の変更が入りうるので読まない。手元と CI で同じ DB を読むので、文書は schema.rb だけで決まる。

| 置くもの | 場所 |
| --- | --- |
| テーブル・カラムの説明 | migration の comment（DB） |
| 接続先・出力先・ER図の形式・検査の対象 | DB ごとの tbls の設定（[backend-db](../../../containers/tbls/backend-db.yml)・[auth-provider-db](../../../containers/tbls/auth-provider-db.yml)） |
| 生成した文書 | DB ごとに1つ（[backend-db](backend-db/README.md)・[auth-provider-db](auth-provider-db/README.md)） |
| 機能ごとのまとめ、テーブル間の関連の意味と ER図 | 各機能の DB 文書（手で書く） |

tbls の設定には機械的な設定だけを書き、文章や手で保つ一覧（`comments:`・`viewpoints:`・`relations:`・`dict:`）は書かない。`comments:` は DB の comment を上書きして説明の正本が二つになり、`viewpoints:` と `relations:` は各機能の DB 文書と重なる。`dict:` は見出しの訳の対応表で、tbls を上げるたびに新しい見出しが英語のまま混ざる。

## 説明の書き方

- 新しいテーブルとカラムは、`create_table` と各カラム、`add_column` に `comment:` を付ける。`change_table` の中で足すカラムにも付ける。
- 説明を変えるときは `change_table_comment` と `change_column_comment` に `from:` と `to:` を渡す。`from:` が無いと rollback できない。
- テーブルの説明は「〜を持つ。」で始め、何の行か、どの組で一意か、どこが読むかを書く。カラムの説明は、名前から分からない単位・NULL の意味・値の範囲を書く。
- `id`・`created_at`・`updated_at` は説明がなくてよい。意味が特別なときだけ書く。Provider の Doorkeeper のテーブル（`oauth_*`）も説明がなくてよい。
- 説明に Markdown のリンクを書かない。生成した文書の場所が変わるとリンクが切れるので、参照先は文書の名前と見出しで書く（「商品モニタリングの内部仕様の「保存」を参照する」）。
- 長さの上限は、カラムが 1024 文字、テーブルが 2048 文字（MySQL 8.0）。
- 機能ごとのまとめと、外部キーのない関連の意味は、tbls の設定ではなく各機能の DB 文書（[商品モニタリングの DB](../../features/product-monitoring/database.md) など）に書く。

説明だけを変える migration も本番で ALTER TABLE を流す。MySQL 8.0 では comment の変更はテーブルを作り直さないが、実行中の長いトランザクションがあるとメタデータロックを待ち、その間に来た同じテーブルへのクエリも待たせる。

## 生成

migration を流したあと、次で両アプリの文書を生成する。test 用 DB を空にして schema.rb を流し込み直すので、test 用 DB のデータは消える。

```bash
docker compose run --rm backend bin/rails db:migrate
just table-docs
```

migration・schema.rb・生成した文書を同じ PR にコミットする。生成した文書は手で直さない。直したいときは comment を変えて生成し直す。生成した文書の見出しは tbls の英語のまま（Columns・Indexes など）で、説明は「Comment」の列に出る。

コミットの前に、CI と同じ照合を次で行う。

```bash
just check-table-docs
```

tbls は DB ごとの service（`tbls-backend-db`・`tbls-auth-provider-db`、[Dockerfile](../../../containers/tbls/Dockerfile)）で動かし、ホストには入れない。接続先は設定に直書きせず、アプリと同じ環境変数（`DB_HOST_NAME`・`DB_USER_NAME`・`DB_PASSWORD`、[docker-compose.yml](../../../docker-compose.yml)）を tbls の設定の `dsn` で展開する。バージョンは Dockerfile の `FROM` で固定し、[Dependabot](../cicd/dependabot.md) が更新する。
