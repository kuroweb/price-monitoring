module BackmarketMonitoring
  class WatchTarget < ApplicationRecord
    # DBの式による既定値は保存前のオブジェクトに反映されないため、モデルでも空配列にする
    attribute :models, default: -> { [] }

    has_many :watch_results, dependent: :delete_all

    validates :name, :seller_url, presence: true
  end
end
