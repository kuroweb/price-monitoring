module ProductMonitoring
  class CrawlSetting
    # 収集設定の入力の検証を1か所にまとめるため、行数の上限を外す
    class Writer # rubocop:disable Metrics/ClassLength
      MAX_URLS = 5
      MAX_KEYWORDS = 50
      # min_price・max_price は int 列
      MAX_PRICE = 2_147_483_647
      # 入力欄の表記（KEYWORDS_TEXT_COLUMNS）は照合に使わないので含めない
      CONDITION_COLUMNS = %w[required_keywords negative_keywords min_price max_price].freeze
      KEYWORDS_TEXT_COLUMNS = %i[required_keywords_text negative_keywords_text].freeze
      # text 列の上限
      MAX_KEYWORDS_TEXT_BYTES = 65_535
      # 定期取得が10分ごとに起動するので、取得間隔は10分の倍数にする。画面の選択肢と揃える
      CRAWL_INTERVAL_MINUTES = [10, 20, 30, 40, 50, 60, 120, 180, 240, 360, 480, 720, 1440].freeze

      def self.call(...)
        new(...).call
      end

      def initialize(crawl_setting:, params:)
        raise ArgumentError, "収集設定の形式が不正です" unless params.respond_to?(:to_h)

        @crawl_setting = crawl_setting
        @values = params.to_h.deep_symbolize_keys
      end

      def call
        assign
        ProductMonitoring::CrawlSetting.transaction do
          crawl_setting.save!
          if crawl_setting.saved_changes.keys.intersect?(CONDITION_COLUMNS)
            Crawling::CrawlResultCleaner.call(crawl_setting:)
          end
          CrawlStatus::Recorder.prune(crawl_setting:, platforms: routed_platforms)
        end
        crawl_setting
      end

      private

      attr_reader :crawl_setting, :values, :routed_platforms

      def assign
        normalize
        crawl_setting.assign_attributes(
          values.slice(:name, :enabled, :crawl_interval_minutes, :search_keyword, :platforms, :search_urls,
                       *CONDITION_COLUMNS.map(&:to_sym), *KEYWORDS_TEXT_COLUMNS)
        )
        @routed_platforms = Crawling::UrlRouter.call(crawl_setting:).keys
      end

      def normalize
        validate_name
        normalize_prices
        normalize_keywords
        normalize_urls
        normalize_search
        values[:enabled] = boolean(values.fetch(:enabled, false))
        normalize_crawl_interval
      end

      def validate_name
        name = values[:name]
        return if name.is_a?(String) && !name.strip.empty? && name.length <= 255

        raise ArgumentError, "名前は1〜255文字で入力してください"
      end

      def normalize_prices
        min_price = values[:min_price] = price(values[:min_price])
        max_price = values[:max_price] = price(values[:max_price])
        return unless min_price && max_price && min_price > max_price

        raise ArgumentError, "最低価格は最高価格以下にしてください"
      end

      def price(value)
        return if value.nil?

        valid = value.to_s.match?(/\A\d+\z/) && value.to_i <= MAX_PRICE
        raise ArgumentError, "価格は0以上の整数で入力してください" unless valid

        value.to_i
      end

      def normalize_keywords
        %i[required_keywords negative_keywords].each { |key| values[key] = keywords(values.fetch(key, [])) }
        KEYWORDS_TEXT_COLUMNS.each { |key| values[key] = keywords_text(values[key]) }
      end

      def keywords(words)
        raise ArgumentError, "語句は各255文字以内、50件まで指定できます" unless valid_keywords?(words)

        words.map(&:strip).reject(&:empty?).uniq
      end

      def valid_keywords?(words)
        words.is_a?(Array) && words.size <= MAX_KEYWORDS &&
          words.all? { |word| word.is_a?(String) && word.length <= 255 }
      end

      def keywords_text(text)
        return text if text.nil? || (text.is_a?(String) && text.bytesize <= MAX_KEYWORDS_TEXT_BYTES)

        raise ArgumentError, "必須語・除外語の表記は#{MAX_KEYWORDS_TEXT_BYTES}バイト以内で指定してください"
      end

      def normalize_urls
        urls = values.fetch(:search_urls, [])
        raise ArgumentError, "検索結果URLは正しい形式で5件まで指定できます" unless valid_urls?(urls)

        values[:search_urls] = urls.map(&:strip).reject(&:empty?)
        raise ArgumentError, "同じ検索結果URLが重複しています" if values[:search_urls].uniq.size != values[:search_urls].size
      end

      def valid_urls?(urls)
        urls.is_a?(Array) && urls.size <= MAX_URLS && urls.all? { |url| url.is_a?(String) && url.bytesize <= 2048 }
      end

      def normalize_search
        search_keyword = values[:search_keyword]
        valid = search_keyword.nil? || (search_keyword.is_a?(String) && search_keyword.length <= 255)
        raise ArgumentError, "検索ワードは255文字以内で入力してください" unless valid

        values[:search_keyword] = search_keyword.to_s.strip.presence
        normalize_platforms
        validate_search
      end

      def normalize_platforms
        platforms = values.fetch(:platforms, [])
        names = Crawling::UrlRouter::PLATFORMS.map { |platform| platform::ListPage::SearchUrl::PLATFORM }
        valid = platforms.is_a?(Array) && (platforms - names).empty?
        raise ArgumentError, "サイトの指定が不正です" unless valid

        values[:platforms] = platforms.uniq
      end

      def validate_search
        has_keyword = values[:search_keyword].present?
        raise ArgumentError, "検索ワードとサイトを両方指定してください" if has_keyword != values[:platforms].any?
        return if has_keyword || values[:search_urls].any?

        raise ArgumentError, "検索ワードとサイト、または検索結果URLを1件以上指定してください"
      end

      def normalize_crawl_interval
        minutes = Integer(values.fetch(:crawl_interval_minutes, 10).to_s, 10, exception: false)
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
