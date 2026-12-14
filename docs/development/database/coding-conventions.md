# DB スキーマの定義ルール

テーブルやカラムを足す・変える開発者と AI エージェント向けに、テーブル・カラムの定義と migration の書き方の決まりを定める。

## 規則

### テーブルとカラムに comment を付ける

`create_table` と各カラム、`add_column`、`change_table` の中で足すカラムに `comment:` を書く。

```ruby
create_table :product_monitoring_excluded_sellers, comment: "利用者が登録した、除外する出品者を持つ。サイトと出品者ID（`platform` と `seller_id`）の組で一意で、どの設定にも属さない。" do |t|
  t.string :platform, null: false, comment: "サイト"
end
```

`id`・`created_at`・`updated_at` には付けなくてよい。意味が特別なときだけ付ける。Provider の Doorkeeper のテーブル（`oauth_*`）にも付けなくてよい。

### テーブルの comment は「〜を持つ。」で始め、何の行かと一意の組を書く

> 商品モニタリングの日次相場を持つ。モニターごと・日ごとの平均取引価格と取引件数で、`monitor_id` と `date` の組で一意。

一意の組が無いテーブルは、何の行かだけを書く。

### カラムの comment には、名前から分からないことだけを書く

単位、NULL の意味、値の範囲を書く。

> 最安値通知の基準にした前回の最安値。`price:<価格>` の形で、NULL と `price:` で始まらない値は基準なし

### comment に、読む処理と文書への案内を書かない

「収集結果の画面と変化通知が読む」のような、テーブルを読み書きする画面・通知・ジョブと、「〜の内部仕様の「保存」を参照する」のような案内を書かない。使われ方は各機能の内部仕様に書く。

### comment を変えるときは `from:` と `to:` を渡す

`from:` が無いと rollback できない。

```ruby
change_table_comment :users, from: "<変更前>", to: "<変更後>"
change_column_comment :product_monitoring_monitors, :last_lowest_signature, from: "<変更前>", to: "<変更後>"
```

### comment の長さの上限を超えない

カラムは 1024 文字、テーブルは 2048 文字まで（MySQL 8.0）。

## 指針

### comment だけの変更も、本番でメタデータロックを待つ

説明だけを変える migration も本番で ALTER TABLE を流す。MySQL 8.0 では comment の変更はテーブルを作り直さないが、実行中の長いトランザクションがあるとメタデータロックを待ち、その間に来た同じテーブルへのクエリも待たせる。
