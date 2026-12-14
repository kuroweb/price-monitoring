class RemoveUsageFromComments < ActiveRecord::Migration[8.1]
  def change
    change_table_comment :backmarket_monitoring_watch_results, from: "Backmarket モニタリングの収集結果を持つ。収集設定と出品（`listing_id`）の組ごとの履歴で、取得した値が前回から変わったときだけ行を足す。収集結果の画面と変化通知が読む。保存の規則は Backmarket モニタリングの内部仕様の「保存」を参照する。", to: "Backmarket モニタリングの収集結果を持つ。収集設定と出品（`listing_id`）の組ごとの履歴で、取得した値が前回から変わったときだけ行を足す。"
    change_table_comment :backmarket_monitoring_watch_targets, from: "Backmarket モニタリングの収集設定を持つ。出品者ページの URL とモデルの組で取得先を決め、定期取得は取得間隔と最後に同期ジョブを積んだ日時から、同期する収集設定を選ぶ。", to: "Backmarket モニタリングの収集設定を持つ。出品者ページの URL とモデルの組で取得先を決める。"
    change_table_comment :product_monitoring_crawl_results, from: "商品モニタリングの収集結果を持つ。収集設定がサイトから集めた出品の名前・価格・販売状態などで、収集設定と出品ID（`crawl_setting_id` と `external_id`）の組で一意。表示・最安値通知・新着通知・日次相場の集計は、全収集設定の行から抽出条件で選んで読む。保存の規則は商品モニタリングの内部仕様の「保存」を参照する。", to: "商品モニタリングの収集結果を持つ。収集設定がサイトから集めた出品の名前・価格・販売状態などで、収集設定と出品ID（`crawl_setting_id` と `external_id`）の組で一意。"
    change_table_comment :product_monitoring_crawl_settings, from: "商品モニタリングの収集設定を持つ。検索ワードとサイト、または検索結果URLで取得先を決め、保存条件（必須語・除外語・価格帯）に合う出品だけを収集結果に保存する。定期取得は取得間隔と最後に一覧ジョブを積んだ日時から、取得する収集設定を選ぶ。", to: "商品モニタリングの収集設定を持つ。検索ワードとサイト、または検索結果URLで取得先を決め、保存条件（必須語・除外語・価格帯）に合う出品だけを収集結果に保存する。"
    change_table_comment :product_monitoring_crawl_statuses, from: "商品モニタリングの取得の状況を持つ。一覧の取得はサイトごとのジョブなので、収集設定とサイトの組で一意。一覧ジョブを積むときに行を作り、ジョブが最終成功日時と最後に失敗した日時を更新する。失敗の原因はログで追うので持たない。収集設定の画面と、取得の失敗の Discord 通知が読む。記録の規則は商品モニタリングの内部仕様の「取得の状況」を参照する。", to: "商品モニタリングの取得の状況を持つ。一覧の取得はサイトごとなので、収集設定とサイトの組で一意。失敗の原因は持たない。"
    change_table_comment :product_monitoring_daily_market_prices, from: "商品モニタリングの日次相場を持つ。モニターごと・日ごとの平均取引価格と取引件数で、`monitor_id` と `date` の組で一意。毎日の集計と画面からの集計で作り直し、詳細画面の日次相場と一覧の直近の平均取引価格が読む。", to: "商品モニタリングの日次相場を持つ。モニターごと・日ごとの平均取引価格と取引件数で、`monitor_id` と `date` の組で一意。"
    change_table_comment :product_monitoring_excluded_listings, from: "利用者が収集結果のカードから除外した出品を持つ。サイトと出品ID（`platform` と `external_id`）の組で一意で、どの収集設定にも属さない。収集結果の表示・通知・日次相場の集計で、この組に一致する収集結果を外すのに使う。", to: "利用者が収集結果のカードから除外した出品を持つ。サイトと出品ID（`platform` と `external_id`）の組で一意で、どの収集設定にも属さない。"
    change_table_comment :product_monitoring_excluded_sellers, from: "利用者が登録した、除外する出品者を持つ。サイトと出品者ID（`platform` と `seller_id`）の組で一意で、どの設定にも属さない。収集結果の表示・通知・日次相場の集計で、この出品者の収集結果を外すのに使う。", to: "利用者が登録した、除外する出品者を持つ。サイトと出品者ID（`platform` と `seller_id`）の組で一意で、どの設定にも属さない。"
    change_table_comment :users, from: "BFF にログインした会員を持つ。認証は Provider が行い、BFF は Provider の名前と識別子（`provider_name` と `provider_uid`）の組で会員を一意に引く。", to: "BFF にログインした会員を持つ。Provider の名前と識別子（`provider_name` と `provider_uid`）の組で一意。"
    change_column_comment :product_monitoring_monitors, :last_lowest_signature, from: "最安値通知の基準。形式は商品モニタリングの内部仕様の「通知」を参照する", to: "最安値通知の基準にした前回の最安値。`price:<価格>` の形で、NULL と `price:` で始まらない値は基準なし"
  end
end
