module BackmarketMonitoring
  class WatchTarget
    class Writer
      ATTRIBUTES = %i[name seller_url models enabled crawl_interval_minutes].freeze
      # name・seller_url は varchar(255) 列
      MAX_STRING_LENGTH = 255
      SELLER_URL_FORMAT = %r{\Ahttps://www\.backmarket\.co\.jp/ja-jp/s/[^/]+/\h{8}-\h{4}-\h{4}-\h{4}-\h{12}\z}
      MAX_MODELS = 20
      MAX_MODEL_LENGTH = 100
      # 定期取得が10分ごとに起動するので、取得間隔は10分の倍数にする。画面の選択肢と揃える
      CRAWL_INTERVAL_MINUTES = [10, 20, 30, 40, 50, 60, 120, 180, 240, 360, 480, 720, 1440].freeze

      def self.call(...)
        new(...).call
      end

      def initialize(watch_target:, params:)
        raise ArgumentError, "収集設定の形式が不正です" unless params.respond_to?(:to_h)

        @watch_target = watch_target
        # 更新で省略した項目は変えないので、今の値で補ってから検証する
        @values = watch_target.attributes.symbolize_keys.slice(*ATTRIBUTES).merge(params.to_h.deep_symbolize_keys)
      end

      def call
        normalize
        watch_target.assign_attributes(values.slice(*ATTRIBUTES))
        watch_target.merchant_id = nil if watch_target.seller_url_changed?
        watch_target.save!
        watch_target
      end

      private

      attr_reader :watch_target, :values

      def normalize
        validate_name
        normalize_seller_url
        normalize_models
        values[:enabled] = boolean(values[:enabled])
        normalize_crawl_interval
      end

      def validate_name
        name = values[:name]
        return if name.is_a?(String) && name.present? && name.length <= MAX_STRING_LENGTH

        raise ArgumentError, "名前は1〜255文字で入力してください"
      end

      # 出品者ページでモデルを絞ると URL の # 以降に条件が付くため、取り除いて保存する
      def normalize_seller_url
        seller_url = values[:seller_url].to_s.strip.split(/[?#]/).first.to_s
        unless seller_url.match?(SELLER_URL_FORMAT)
          raise ArgumentError, "出品者ページの URL は https://www.backmarket.co.jp/ja-jp/s/<出品者>/<ID> の形式で入力してください"
        end
        raise ArgumentError, "出品者ページの URL は255文字以内で入力してください" if seller_url.length > MAX_STRING_LENGTH

        values[:seller_url] = seller_url
      end

      # 検索 API の model_clean は小文字のため、入力も小文字にそろえる
      def normalize_models
        models = Array(values[:models]).map { |model| model.to_s.squish.downcase }.compact_blank.uniq
        raise ArgumentError, "モデルは1〜20件で入力してください" unless models.size.between?(1, MAX_MODELS)
        raise ArgumentError, "モデルは各100文字以内で、「\"」と「\\」を使わずに入力してください" unless valid_models?(models)

        values[:models] = models
      end

      # 検索 API の条件式でモデル名を引用符で囲むため、引用符を壊す文字を受け付けない
      def valid_models?(models)
        models.all? { |model| model.length <= MAX_MODEL_LENGTH && !model.match?(/["\\]/) }
      end

      def normalize_crawl_interval
        minutes = Integer(values[:crawl_interval_minutes].to_s, 10, exception: false)
        return values[:crawl_interval_minutes] = minutes if CRAWL_INTERVAL_MINUTES.include?(minutes)

        raise ArgumentError, "取得間隔は#{CRAWL_INTERVAL_MINUTES.join('・')}分のいずれかで指定してください"
      end

      def boolean(value)
        return value if [true, false].include?(value)
        return value == "true" if %w[true false].include?(value)

        raise ArgumentError, "有効状態はtrueまたはfalseで指定してください"
      end
    end
  end
end
