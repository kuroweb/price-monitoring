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

    # Matcher で判定する前に、語句を含みうる行へ SQL で絞る。照合順序 utf8mb4_bin の LIKE は String#include? と同じ部分一致になる。
    # migrate と Pod の入れ替えが並行し、列を埋めない Pod が保存した行は normalized_name が空なので候補に残す
    scope :name_may_match, lambda { |required_keywords, negative_keywords|
      required = normalize_keywords(required_keywords)
      negative = normalize_keywords(negative_keywords)
      next all if required.empty? && negative.empty?

      column = "product_monitoring_crawl_results.normalized_name"
      conditions = required.map { "#{column} LIKE ?" } + negative.map { "#{column} NOT LIKE ?" }
      patterns = (required + negative).map { |word| "%#{sanitize_sql_like(word)}%" }
      where("#{column} IS NULL OR (#{conditions.join(' AND ')})", *patterns)
    }

    ## methods ##
    # 出品名と語句を比べる前の形。収集設定とモニターの Matcher と、normalized_name で同じ正規化を使う
    def self.normalize_for_match(value)
      value.to_s.unicode_normalize(:nfkc).downcase.gsub(/[[:space:]]+/, "")
    end

    def self.normalize_keywords(words)
      Array(words).map { |word| normalize_for_match(word) }.reject(&:empty?)
    end
  end
end
