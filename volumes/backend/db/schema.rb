# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_29_000001) do
  create_table "backmarket_monitoring_watch_results", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "Backmarket モニタリングの収集結果を持つ。収集設定と出品（`listing_id`）の組ごとの履歴で、取得した値が前回から変わったときだけ行を足す。", force: :cascade do |t|
    t.bigint "watch_target_id", null: false, comment: "取得した収集設定"
    t.bigint "listing_id", null: false, comment: "Backmarket の出品ID"
    t.string "name", null: false, comment: "商品名"
    t.string "description", comment: "構成（CPU・容量・メモリなど）"
    t.string "grade", comment: "グレード"
    t.integer "price", null: false, comment: "価格（円）"
    t.integer "stock", null: false, comment: "在庫数"
    t.string "product_url", null: false, comment: "商品ページの URL"
    t.datetime "crawled_at", null: false, comment: "取得した日時"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["watch_target_id", "listing_id", "crawled_at"], name: "idx_backmarket_monitoring_watch_results_on_listing"
    t.index ["watch_target_id"], name: "index_backmarket_monitoring_watch_results_on_watch_target_id"
  end

  create_table "backmarket_monitoring_watch_targets", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "Backmarket モニタリングの収集設定を持つ。出品者ページの URL とモデルの組で取得先を決める。", force: :cascade do |t|
    t.string "name", null: false, comment: "名前"
    t.string "seller_url", null: false, comment: "出品者ページの URL"
    t.integer "merchant_id", comment: "検索 API で出品者を絞る数値ID。出品者ページから読むまでは NULL"
    t.json "models", default: -> { "(json_array())" }, null: false, comment: "モデル名の配列（小文字）"
    t.boolean "enabled", default: true, null: false, comment: "定期取得するか"
    t.integer "crawl_interval_minutes", default: 60, null: false, comment: "取得間隔（分）"
    t.datetime "crawl_enqueued_at", comment: "定期取得で最後に同期ジョブを積んだ日時"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
  end

  create_table "product_monitoring_crawl_results", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "商品モニタリングの収集結果を持つ。収集設定がサイトから集めた出品ごとの、名前・価格・販売状態など。", force: :cascade do |t|
    t.bigint "crawl_setting_id", null: false, comment: "集めた収集設定"
    t.string "platform", null: false, comment: "サイト"
    t.string "external_id", null: false, comment: "サイト上の出品ID。`platform` との組で出品を表す"
    t.string "name", null: false, comment: "出品名"
    t.text "product_url", null: false, comment: "商品ページの URL"
    t.text "thumbnail_url", comment: "サムネイルの URL"
    t.integer "price", default: 0, null: false, comment: "価格（円）"
    t.integer "buyout_price", comment: "即決価格"
    t.boolean "sold", comment: "販売状態。true は売り切れ、false は販売中、NULL は不明"
    t.datetime "sold_at", comment: "売れた日"
    t.datetime "ends_at", comment: "終了日時"
    t.datetime "created_at", null: false, comment: "初めて保存した日時。新着通知の範囲はこの日時で区切る"
    t.datetime "updated_at", null: false
    t.datetime "recency_at", comment: "新着順に並べる時刻"
    t.string "seller_id", collation: "utf8mb4_bin", comment: "サイト上の出品者ID。分からないときは NULL"
    t.index ["crawl_setting_id", "platform", "external_id"], name: "idx_on_crawl_setting_id_platform_external_id_ae803ac8bf", unique: true
    t.index ["crawl_setting_id"], name: "index_product_monitoring_crawl_results_on_crawl_setting_id"
    t.index ["created_at"], name: "index_product_monitoring_crawl_results_on_created_at"
    t.index ["external_id"], name: "index_product_monitoring_crawl_results_on_external_id"
    t.index ["platform", "seller_id"], name: "idx_on_platform_seller_id_014862945a"
    t.index ["price", "id"], name: "idx_product_monitoring_crawl_results_price_id_desc", order: :desc
    t.index ["price", "id"], name: "index_product_monitoring_crawl_results_on_price_and_id", order: { id: :desc }
    t.index ["recency_at", "id"], name: "index_product_monitoring_crawl_results_on_recency_at_and_id", order: :desc
    t.index ["recency_at"], name: "index_product_monitoring_crawl_results_on_recency_at"
    t.index ["sold", "price", "id"], name: "idx_monitoring_crawl_results_lowest_price"
  end

  create_table "product_monitoring_crawl_settings", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "商品モニタリングの収集設定を持つ。検索ワードとサイト、または検索結果URLで取得先を決め、保存条件（必須語・除外語・価格帯）に合う出品だけを収集結果に保存する。", force: :cascade do |t|
    t.string "name", null: false, comment: "名前"
    t.boolean "enabled", default: false, null: false, comment: "定期取得するか"
    t.string "search_keyword", comment: "検索ワード"
    t.json "platforms", default: -> { "(json_array())" }, null: false, comment: "検索ワードで検索するサイトの配列"
    t.json "search_urls", default: -> { "(json_array())" }, null: false, comment: "検索結果URLの配列"
    t.json "required_keywords", default: -> { "(json_array())" }, null: false, comment: "保存条件の必須語の配列"
    t.json "negative_keywords", default: -> { "(json_array())" }, null: false, comment: "保存条件の除外語の配列"
    t.integer "min_price", comment: "保存条件の価格の下限。NULL は下限なし"
    t.integer "max_price", comment: "保存条件の価格の上限。NULL は上限なし"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "crawl_interval_minutes", default: 60, null: false, comment: "取得間隔（分）"
    t.datetime "crawl_enqueued_at", comment: "定期取得で最後に一覧ジョブを積んだ日時"
  end

  create_table "product_monitoring_crawl_statuses", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "商品モニタリングの取得の状況を持つ。収集設定とサイトごとの、一覧の取得の状況。失敗の原因は持たない。", force: :cascade do |t|
    t.bigint "crawl_setting_id", null: false, comment: "収集設定"
    t.string "platform", null: false, comment: "サイト"
    t.datetime "last_succeeded_at", comment: "そのサイトの検索結果URLをすべて取得できた最後の日時。NULL はまだ成功していない"
    t.datetime "last_failed_at", comment: "最後に取得に失敗した日時。成功しても消さない"
    t.datetime "created_at", null: false, comment: "初めて一覧ジョブを積んだ日時。一度も成功していないサイトは、ここから成功していない時間を数える"
    t.datetime "updated_at", null: false
    t.index ["crawl_setting_id", "platform"], name: "idx_on_crawl_setting_id_platform_04625c9807", unique: true
  end

  create_table "product_monitoring_daily_market_prices", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "商品モニタリングの日次相場を持つ。モニターごと・日ごとの、取引価格の平均・中央値・最安・最高と取引件数。", force: :cascade do |t|
    t.date "date", null: false, comment: "日付"
    t.integer "average_transaction_price", comment: "平均取引価格。取引が無い日は NULL"
    t.integer "median_transaction_price", comment: "取引価格の中央値。取引が無い日と、この列を足す前の集計のままの日は NULL"
    t.integer "lowest_transaction_price", comment: "最安取引価格。NULL の意味は `median_transaction_price` と同じ"
    t.integer "highest_transaction_price", comment: "最高取引価格。NULL の意味は `median_transaction_price` と同じ"
    t.integer "transaction_count", default: 0, null: false, comment: "取引件数"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.bigint "monitor_id", null: false, comment: "集計したモニター"
    t.index ["monitor_id", "date"], name: "idx_on_monitor_id_date_df939332ac", unique: true
    t.index ["monitor_id"], name: "index_product_monitoring_daily_market_prices_on_monitor_id"
  end

  create_table "product_monitoring_excluded_listings", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "利用者が収集結果のカードから除外した出品を持つ。サイトと出品ID（`platform` と `external_id`）で出品を表し、どの収集設定にも属さない。", force: :cascade do |t|
    t.string "platform", null: false, comment: "サイト"
    t.string "external_id", null: false, comment: "サイト上の出品ID"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["platform", "external_id"], name: "idx_on_platform_external_id_3209f903bd", unique: true
  end

  create_table "product_monitoring_excluded_sellers", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "利用者が登録した、除外する出品者を持つ。サイトと出品者ID（`platform` と `seller_id`）で出品者を表し、どの設定にも属さない。", force: :cascade do |t|
    t.string "platform", null: false, comment: "サイト"
    t.string "seller_id", null: false, collation: "utf8mb4_bin", comment: "サイト上の出品者ID。大文字小文字を区別して照合する"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["platform", "seller_id"], name: "idx_on_platform_seller_id_cb8d72eaac", unique: true
  end

  create_table "product_monitoring_monitors", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "モニターを持つ。抽出条件（必須語・除外語・価格帯）で、全収集設定の収集結果から見たい商品を選ぶ。最安値通知・新着通知を評価するかと、それぞれの評価の基準（前回の最安値、評価済みの範囲）もここに持つ。", force: :cascade do |t|
    t.string "name", null: false, comment: "名前"
    t.boolean "enabled", default: false, null: false, comment: "最安値の通知評価を行うか"
    t.json "required_keywords", default: -> { "(json_array())" }, null: false, comment: "抽出条件の必須語の配列"
    t.json "negative_keywords", default: -> { "(json_array())" }, null: false, comment: "抽出条件の除外語の配列"
    t.integer "min_price", comment: "抽出条件の価格の下限。NULL は下限なし"
    t.integer "max_price", comment: "抽出条件の価格の上限。NULL は上限なし"
    t.string "last_lowest_signature", comment: "最安値通知の基準にした前回の最安値。`price:<価格>` の形で、NULL と `price:` で始まらない値は基準なし"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.boolean "newest_notification_enabled", default: false, null: false, comment: "新着の通知評価を行うか"
    t.datetime "newest_notified_until", comment: "新着通知で評価済みの範囲の終わり"
  end

  create_table "users", charset: "utf8mb4", collation: "utf8mb4_0900_ai_ci", comment: "BFF にログインした会員を持つ。Provider の名前と識別子（`provider_name` と `provider_uid`）で会員を表す。", force: :cascade do |t|
    t.text "name", comment: "名前"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "email", default: "", null: false, comment: "メールアドレス"
    t.string "provider_name", default: "", null: false, comment: "ログインに使った Provider の名前"
    t.string "provider_uid", default: "", null: false, comment: "Provider での会員の識別子"
    t.index ["email"], name: "index_users_on_email"
    t.index ["provider_name", "provider_uid"], name: "index_users_on_provider_name_and_provider_uid", unique: true
  end

  add_foreign_key "backmarket_monitoring_watch_results", "backmarket_monitoring_watch_targets", column: "watch_target_id"
  add_foreign_key "product_monitoring_crawl_results", "product_monitoring_crawl_settings", column: "crawl_setting_id"
  add_foreign_key "product_monitoring_crawl_statuses", "product_monitoring_crawl_settings", column: "crawl_setting_id"
  add_foreign_key "product_monitoring_daily_market_prices", "product_monitoring_monitors", column: "monitor_id"
end
