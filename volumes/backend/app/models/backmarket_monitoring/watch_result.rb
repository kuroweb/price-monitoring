module BackmarketMonitoring
  class WatchResult < ApplicationRecord
    IN_STOCK_REQUIRED_FIELDS = %i[price condition memory storage cpu].freeze
    STOCK_STATUSES = %w[in_stock out_of_stock].freeze
    # 同じ値の取得結果は保存しないため、この項目で前回と比べる
    COMPARISON_ATTRIBUTES = %w[name price condition memory storage cpu stock_status].freeze

    belongs_to :watch_target

    validates :name, :stock_status, :crawled_at, presence: true
    validates :stock_status, inclusion: { in: STOCK_STATUSES }
    validate :validate_in_stock_fields

    def same_values?(other)
      COMPARISON_ATTRIBUTES.all? { |attribute| public_send(attribute) == other[attribute] }
    end

    private

    def validate_in_stock_fields
      return unless stock_status == "in_stock"

      IN_STOCK_REQUIRED_FIELDS.each do |field|
        errors.add(field, "can't be blank") if public_send(field).blank?
      end
    end
  end
end
