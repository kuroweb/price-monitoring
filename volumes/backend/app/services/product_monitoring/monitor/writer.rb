module ProductMonitoring
  class Monitor
    class Writer
      # 入力欄の表記（*_keywords_text）は照合に使わないので含めない
      CONDITION_COLUMNS = ExtractionCriteria::FIELDS.map(&:to_s).freeze
      # text 列の上限
      MAX_KEYWORDS_TEXT_BYTES = 65_535

      def self.call(...)
        new(...).call
      end

      def initialize(monitor:, params:)
        raise ArgumentError, "モニターの形式が不正です" unless params.respond_to?(:to_h)

        @monitor = monitor
        @values = params.to_h.deep_symbolize_keys
      end

      def call
        attributes = normalize
        if monitor.new_record?
          write(attributes)
        else
          monitor.with_lock { write(attributes) }
        end
        monitor
      end

      private

      attr_reader :monitor, :values

      def normalize
        validate_name
        ExtractionCriteria.normalize(values).merge(
          name: values[:name],
          enabled: boolean(values.fetch(:enabled, false)),
          newest_notification_enabled: boolean(values.fetch(:newest_notification_enabled, false))
        ).merge(keywords_texts)
      end

      def keywords_texts
        %i[required_keywords_text negative_keywords_text].index_with { |key| keywords_text(values[key]) }
      end

      def write(attributes)
        setting = monitor
        setting.assign_attributes(attributes)
        changed = setting.changes.keys
        condition_changed = setting.persisted? && changed.intersect?(CONDITION_COLUMNS)
        setting.last_lowest_signature = nil if changed.intersect?(%w[enabled] + CONDITION_COLUMNS)
        setting.newest_notified_until = nil if changed.intersect?(%w[newest_notification_enabled] + CONDITION_COLUMNS)
        setting.save!
        setting.daily_market_prices.delete_all if condition_changed
      end

      def validate_name
        name = values[:name]
        return if name.is_a?(String) && !name.strip.empty? && name.length <= 255

        raise ArgumentError, "名前は1〜255文字で入力してください"
      end

      def keywords_text(text)
        return text if text.nil? || (text.is_a?(String) && text.bytesize <= MAX_KEYWORDS_TEXT_BYTES)

        raise ArgumentError, "必須語・除外語の表記は#{MAX_KEYWORDS_TEXT_BYTES}バイト以内で指定してください"
      end

      def boolean(value)
        return value if [true, false].include?(value)
        return value == "true" if %w[true false].include?(value)

        raise ArgumentError, "有効状態はtrueまたはfalseで指定してください"
      end
    end
  end
end
