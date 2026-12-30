module BackmarketMonitoring
  class WatchTarget < ApplicationRecord
    SELLER_URL_FORMAT = %r{\Ahttps://www\.backmarket\.co\.jp/ja-jp/s/[^/]+/\h{8}-\h{4}-\h{4}-\h{4}-\h{12}\z}
    MAX_MODELS = 20
    MAX_MODEL_LENGTH = 100
    # 定期取得が10分ごとに起動するので、取得間隔は10分の倍数にする。画面の選択肢と揃える
    CRAWL_INTERVAL_MINUTES = [10, 20, 30, 40, 50, 60, 120, 180, 240, 360, 480, 720, 1440].freeze

    # DBの式による既定値は保存前のオブジェクトに反映されないため、モデルでも空配列にする
    attribute :models, default: -> { [] }

    has_many :watch_results, dependent: :delete_all

    before_validation :normalize_seller_url, :normalize_models
    before_save :reset_merchant_id, if: -> { seller_url_changed? && !merchant_id_changed? }

    validates :name, presence: true, length: { maximum: 255 }
    validates :seller_url, format: { with: SELLER_URL_FORMAT }, length: { maximum: 255 }
    validates :models, presence: true, length: { maximum: MAX_MODELS }
    validates :crawl_interval_minutes, inclusion: { in: CRAWL_INTERVAL_MINUTES }
    validate :validate_model_names

    private

    # 出品者ページでモデルを絞ると URL の # 以降に条件が付くため、取り除いて保存する
    def normalize_seller_url
      self.seller_url = seller_url.to_s.strip.split(/[?#]/).first
    end

    # 検索 API の model_clean は小文字のため、入力も小文字にそろえる
    def normalize_models
      self.models = Array(models).map { |model| model.to_s.squish.downcase }.compact_blank.uniq
    end

    def reset_merchant_id
      self.merchant_id = nil
    end

    def validate_model_names
      # 検索 API の条件式でモデル名を引用符で囲むため、引用符を壊す文字を受け付けない
      return if models.all? { |model| model.length <= MAX_MODEL_LENGTH && !model.match?(/["\\]/) }

      errors.add(:models, :invalid)
    end
  end
end
