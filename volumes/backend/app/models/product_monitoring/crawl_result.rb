module ProductMonitoring
  class CrawlResult < ApplicationRecord
    # price は int 列なので、これを超える表示価格は価格なしとして扱う
    MAX_PRICE = 2_147_483_647
    SELLER_ID_FORMAT = /\A[A-Za-z0-9_.-]{1,255}\z/

    # migrate の Deployment と Pod の入れ替えが並行して走るので、列を消す前の列一覧で INSERT しないよう残す
    self.ignored_columns += %w[excluded_at]

    ## associations ##
    belongs_to :crawl_setting

    ## validations ##
    validates :platform, :external_id, :name, :product_url, presence: true

    ## scopes ##
    # 除外は収集設定に属さないので、同じ出品（platform と external_id の組）の行をすべて外す
    scope :not_excluded_listing, lambda {
      where(<<~SQL.squish)
        NOT EXISTS (
          SELECT 1 FROM product_monitoring_excluded_listings excluded_listings
          WHERE excluded_listings.platform = product_monitoring_crawl_results.platform
            AND excluded_listings.external_id = product_monitoring_crawl_results.external_id
        )
      SQL
    }
    # 同じ出品でも収集設定ごとに行が分かれ、出品者IDが分かる行と分からない行があるため、出品単位で照合する
    scope :not_excluded_seller, lambda {
      where(<<~SQL.squish)
        NOT EXISTS (
          SELECT 1 FROM product_monitoring_crawl_results seller_rows
          INNER JOIN product_monitoring_excluded_sellers excluded_sellers
            ON excluded_sellers.platform = seller_rows.platform AND excluded_sellers.seller_id = seller_rows.seller_id
          WHERE seller_rows.platform = product_monitoring_crawl_results.platform
            AND seller_rows.external_id = product_monitoring_crawl_results.external_id
        )
      SQL
    }

    ## methods ##
  end
end
