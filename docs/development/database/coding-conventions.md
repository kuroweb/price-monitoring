# DB スキーマの定義ルール

テーブルやカラムを足す・変える開発者と AI エージェント向けに、テーブル・カラムの定義と migration の書き方の決まりを定める。

## 規則

### comment

- テーブルとカラムには comment を付ける。`create_table` と各カラム、`add_column`、`change_table` の中で足すカラムに `comment:` を書く。
- `id`・`created_at`・`updated_at` には付けなくてよい。意味が特別なときだけ付ける。Provider の Doorkeeper のテーブル（`oauth_*`）にも付けなくてよい。
- テーブルの comment は「〜を持つ。」で始め、何の行か、どの組で一意かを書く。
- カラムの comment には、名前から分からない単位・NULL の意味・値の範囲を書く。
- comment には、そのテーブルを読む処理（画面・通知・ジョブ）と、文書への案内を書かない。使われ方は各機能の内部仕様に書く。
- comment を変えるときは `change_table_comment` と `change_column_comment` に `from:` と `to:` を渡す。`from:` が無いと rollback できない。
- 長さの上限は、カラムが 1024 文字、テーブルが 2048 文字（MySQL 8.0）。

## 指針

### comment の変更の本番への影響

説明だけを変える migration も本番で ALTER TABLE を流す。MySQL 8.0 では comment の変更はテーブルを作り直さないが、実行中の長いトランザクションがあるとメタデータロックを待ち、その間に来た同じテーブルへのクエリも待たせる。
