# DB のコーディング規約

テーブルやカラムを足す・変える開発者と AI エージェント向けに、migration で書く comment（テーブルとカラムの説明）の決まりを定める。

## comment の書き方

- 新しいテーブルとカラムは、`create_table` と各カラム、`add_column` に `comment:` を付ける。`change_table` の中で足すカラムにも付ける。
- 説明を変えるときは `change_table_comment` と `change_column_comment` に `from:` と `to:` を渡す。`from:` が無いと rollback できない。
- テーブルの説明は「〜を持つ。」で始め、何の行か、どの組で一意か、どこが読むかを書く。カラムの説明は、名前から分からない単位・NULL の意味・値の範囲を書く。
- `id`・`created_at`・`updated_at` は説明がなくてよい。意味が特別なときだけ書く。Provider の Doorkeeper のテーブル（`oauth_*`）も説明がなくてよい。
- 説明に Markdown のリンクを書かない。生成した文書の場所が変わるとリンクが切れるので、参照先は文書の名前と見出しで書く（「商品モニタリングの内部仕様の「保存」を参照する」）。
- 長さの上限は、カラムが 1024 文字、テーブルが 2048 文字（MySQL 8.0）。
- 機能ごとのまとめと、外部キーのない関連の意味は、tbls の設定ではなく各機能の DB 文書（`docs/features/<機能>/database.md`）に書く。

## comment の変更の本番への影響

説明だけを変える migration も本番で ALTER TABLE を流す。MySQL 8.0 では comment の変更はテーブルを作り直さないが、実行中の長いトランザクションがあるとメタデータロックを待ち、その間に来た同じテーブルへのクエリも待たせる。
