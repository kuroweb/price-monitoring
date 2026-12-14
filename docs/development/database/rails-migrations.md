# Rails の migration の書き方

Rails のアプリ（backend・auth-provider）で migration と model を書く開発者と AI エージェント向けに、DB の定義ルールを Rails で実現する書き方と、migration の決まりを定める。

## 規則

### DB の定義ルールを Rails で書く

[DB の定義ルール](coding-conventions.md) の各規則は、次のように書く。

#### 接頭辞は、名前空間の module の `table_name_prefix` で付ける

model ごとに `table_name` を書かない。

```ruby
module ProductMonitoring
  def self.table_name_prefix
    "product_monitoring_"
  end
end
```

#### 外部キーは `t.references` で付け、子の削除は `dependent:` で行う

```ruby
t.references :crawl_setting, null: false, foreign_key: { to_table: :product_monitoring_crawl_settings }
```

#### 一意性に `validates uniqueness:` を書かない

重複は `upsert_all`・`insert_all` で避けるか、`ActiveRecord::RecordNotUnique` を受けて扱う。

#### 選択肢に `enum` を使わない

#### JSON の配列は、model にも既定値を書く

DB の式の既定値は、保存前のオブジェクトに入らない。

```ruby
t.json :required_keywords, null: false, default: -> { "(json_array())" }
```

```ruby
attribute :required_keywords, default: -> { [] }
```

### migration

#### `change` で書き、戻せるようにする

`drop_table` にはブロックで列を、`remove_column` には型と制約を渡す。`up`/`down` は、SQL でデータを移すとき、旧テーブルをまとめて消すとき、gem が生成した migration だけに使う。

```ruby
remove_column :product_monitoring_monitors, :discord_enabled, :boolean, null: false, default: false
```

#### データの移行は、スキーマの変更と同じ migration に `execute` で書く

model を使わない。model を後で変えると、古い migration が流れなくなる。

#### カラムを消すときは、model の `ignored_columns` に入れる

migrate と Pod の入れ替えが並行して走るので、古い Pod が消えたカラムを読まないようにする。

```ruby
self.ignored_columns += %w[discord_enabled]
```

#### comment を変えるときは、`from:` と `to:` を渡す

`from:` が無いと rollback できない。

```ruby
change_table_comment :users, from: "<変更前>", to: "<変更後>"
```

#### ファイル名の日時は、日付と6桁の連番にする

generator の時刻を使わず、`20261214000001_remove_usage_from_comments.rb` のように、その日の連番を付ける。
