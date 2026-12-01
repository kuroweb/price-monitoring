module BackmarketMonitoring
  class WatchResult < ApplicationRecord
    # 同じ値の取得結果は保存しないため、この項目で前回と比べる
    COMPARISON_ATTRIBUTES = %w[name description grade price stock product_url].freeze

    belongs_to :watch_target

    validates :listing_id, :name, :price, :stock, :product_url, :crawled_at, presence: true

    # 呼び出し元の絞り込み（監視対象など）をサブクエリにも効かせ、全履歴をまとめないようにする
    scope :latest_per_listing, -> { where(id: except(:order).select("MAX(id)").group(:watch_target_id, :listing_id)) }

    def same_values?(other)
      COMPARISON_ATTRIBUTES.all? { |attribute| public_send(attribute) == other[attribute] }
    end

    def in_stock?
      stock.positive?
    end
  end
end
