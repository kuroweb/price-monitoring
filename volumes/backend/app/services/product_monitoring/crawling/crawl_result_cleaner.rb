module ProductMonitoring
  module Crawling
    class CrawlResultCleaner
      def self.call(...)
        new(...).call
      end

      def initialize(crawl_setting:)
        @crawl_setting = crawl_setting
      end

      def call
        ids = suspects.pluck(:id, :name, :price).filter_map do |id, name, price|
          id unless CrawlSetting::Matcher.call(crawl_setting:, listing: { name:, price: })
        end
        ProductMonitoring::CrawlResult.where(id: ids).delete_all if ids.any?
      end

      private

      attr_reader :crawl_setting

      # 正規化した出品名と価格帯で一致すると SQL で分かる行は、CrawlSetting::Matcher で判定し直さない
      def suspects
        ProductMonitoring::CrawlResult.where(crawl_setting_id: crawl_setting.id).merge(matched.invert_where)
      end

      def matched
        matched = ProductMonitoring::CrawlResult.where.not(normalized_name: nil)
                                                .name_may_match(crawl_setting.required_keywords,
                                                                crawl_setting.negative_keywords)
        min_price = crawl_setting.min_price
        max_price = crawl_setting.max_price
        return matched unless min_price || max_price

        matched.where(price: min_price..max_price)
      end
    end
  end
end
