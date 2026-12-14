# DB スキーマの定義ルール

テーブルやカラムを足す・変える開発者と AI エージェント向けに、テーブル・カラムの定義と migration の書き方の決まりを定める。

## 規則

### 対象

#### gem が作るテーブルは対象にしない

Doorkeeper の `oauth_*`、Devise が作る `users` の列、Solid Queue・Solid Cache・Solid Cable のテーブルは、gem の雛形のままにし、この規則に合わせて書き換えない。

### 名前

#### 機能のテーブルには機能の接頭辞を付ける

機能の名前は [コーディング規約](../coding-conventions.md) の「機能の名前」に従う。接頭辞は model の名前空間の module の `table_name_prefix` で付け、model ごとに `table_name` を書かない。

```ruby
module ProductMonitoring
  def self.table_name_prefix
    "product_monitoring_"
  end
end
```

#### テーブル名は複数形にする

#### 外部キーのカラム名は、接頭辞を除いた関連名に `_id` を付ける

`product_monitoring_crawl_settings` への外部キーは `crawl_setting_id` にする。`t.references :crawl_setting, foreign_key: { to_table: :product_monitoring_crawl_settings }` で作る。

#### 日時のカラム名は `_at` で終える

#### 真偽値のカラム名に `is_`・`has_` を付けない

`enabled`・`sold` のように書く。

#### 配列のカラム名は複数形にする

`platforms`・`required_keywords` のように書く。

#### 数と時間の長さは、単位を名前に入れる

件数は `_count`、分は `_minutes` で終える（`transaction_count`・`crawl_interval_minutes`）。

#### URL のカラム名は `_url`、URL の配列は `_urls` で終える

### キーと制約

#### 主キーは Rails 既定の `id`（bigint の自動採番）にする

`id: false` や UUID の主キーを使わない。

#### 機能の中の `belongs_to` には外部キー制約を付ける

#### 外部キーに `on_delete` を付けない

親を消すときの子の削除は、model の `dependent:` で行う。

#### 値で照合する関連には外部キーを付けない

除外した出品と収集結果のように、`platform` と `external_id` などの値で照合する関連には外部キー制約を付けない。

#### 一意性は DB の一意インデックスで持つ

model に `validates :x, uniqueness:` を書かない。重複は `upsert_all`・`insert_all` で避けるか、`ActiveRecord::RecordNotUnique` を受けて扱う。

### 型と既定値

#### string に `limit:` を付けない

#### 金額は integer（円）で持つ

decimal を使わない。

#### 日時は datetime、日付だけのものは date で持つ

#### 選択肢は string で持つ

Rails の `enum`、MySQL の ENUM 型、CHECK 制約を使わない。取りうる値の一覧はコードに持つ。

#### 文字列の並びは json の配列で持つ

子テーブルに分けない。`null: false` と DB の既定値 `-> { "(json_array())" }` を付け、model にも `attribute :x, default: -> { [] }` を書く。DB の式の既定値は、保存前のオブジェクトに入らない。

```ruby
t.json :required_keywords, null: false, default: -> { "(json_array())" }
```

#### 必須の文字列には `null: false` を付ける

#### 真偽値には `null: false` と既定値を付ける

NULL に意味がある三値のカラム（`sold` など）だけ NULL を許し、comment に NULL の意味を書く。

#### テーブルには `t.timestamps` を付ける

### migration

#### `change` で書く

`up`/`down` にするのは、SQL でデータを移すとき、旧テーブルをまとめて消すとき、gem が生成した migration だけにする。

#### `change` で戻せるように、消す操作に元の定義を渡す

`drop_table` にはブロックで列を、`remove_column` には型と制約を渡す。

```ruby
remove_column :product_monitoring_monitors, :discord_enabled, :boolean, null: false, default: false
```

#### データの移行は、スキーマの変更と同じ migration に SQL で書く

model を使わず `execute` で書く。model を後で変えると、古い migration が流れなくなる。

#### カラムを消すときは、model の `ignored_columns` に入れる

migrate と Pod の入れ替えが並行して走るので、古い Pod が消えたカラムを読まないようにする。

```ruby
self.ignored_columns += %w[discord_enabled]
```

#### ファイル名の日時は `YYYYMMDD` と6桁の連番にする

`20261214000001_remove_usage_from_comments.rb` のように、その日の連番を付ける。

### comment

#### テーブルとカラムに comment を付ける

`create_table` と各カラム、`add_column`、`change_table` の中で足すカラムに `comment:` を書く。

```ruby
create_table :product_monitoring_excluded_sellers, comment: "利用者が登録した、除外する出品者を持つ。サイトと出品者ID（`platform` と `seller_id`）の組で一意で、どの設定にも属さない。" do |t|
  t.string :platform, null: false, comment: "サイト"
end
```

`id`・`created_at`・`updated_at` には付けなくてよい。意味が特別なときだけ付ける。

#### テーブルの comment は「〜を持つ。」で始め、何の行かと一意の組を書く

> 商品モニタリングの日次相場を持つ。モニターごと・日ごとの平均取引価格と取引件数で、`monitor_id` と `date` の組で一意。

一意の組が無いテーブルは、何の行かだけを書く。

#### カラムの comment には、名前から分からないことだけを書く

単位、NULL の意味、値の範囲を書く。

> 最安値通知の基準にした前回の最安値。`price:<価格>` の形で、NULL と `price:` で始まらない値は基準なし

#### comment に、読む処理と文書への案内を書かない

「収集結果の画面と変化通知が読む」のような、テーブルを読み書きする画面・通知・ジョブと、「〜の内部仕様の「保存」を参照する」のような案内を書かない。使われ方は各機能の内部仕様に書く。

#### comment を変えるときは `from:` と `to:` を渡す

`from:` が無いと rollback できない。

```ruby
change_table_comment :users, from: "<変更前>", to: "<変更後>"
change_column_comment :product_monitoring_monitors, :last_lowest_signature, from: "<変更前>", to: "<変更後>"
```

#### comment の長さの上限を超えない

カラムは 1024 文字、テーブルは 2048 文字まで（MySQL 8.0）。

## 指針

### comment だけの変更も、本番でメタデータロックを待つ

説明だけを変える migration も本番で ALTER TABLE を流す。MySQL 8.0 では comment の変更はテーブルを作り直さないが、実行中の長いトランザクションがあるとメタデータロックを待ち、その間に来た同じテーブルへのクエリも待たせる。
