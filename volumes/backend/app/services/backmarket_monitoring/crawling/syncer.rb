module BackmarketMonitoring
  module Crawling
    class Syncer
      def self.call(...)
        new(...).call
      end

      def initialize(watch_target:)
        @watch_target = watch_target
      end

      def call
        return unless watch_target.enabled?

        resolve_merchant_id
        listings = Crawler.call(merchant_id: watch_target.merchant_id, models: watch_target.models)
        # facet 名の変更などで黙って0件になったときに気づけるよう、売り切れ扱いにせずログに残す
        return log_empty if listings.empty?

        crawled_at = Time.current
        listings.each { |listing| sync_listing(listing, crawled_at) }
        mark_sold_out(listings.pluck(:listing_id), crawled_at)
      end

      private

      attr_reader :watch_target

      def resolve_merchant_id
        return if watch_target.merchant_id

        watch_target.update!(merchant_id: MerchantIdFetcher.call(seller_url: watch_target.seller_url))
      end

      def sync_listing(listing, crawled_at)
        previous = latest_results[listing[:listing_id]]
        result = watch_target.watch_results.build(listing.merge(crawled_at:))
        return if previous&.same_values?(result)

        result.save!
        # 初回はすべての出品が新しく見えるため、通知しない
        Notification::ChangeNotifier.call(watch_result: result, previous_result: previous) unless first_sync?
      end

      # 前回無かった出品として入荷を通知できるよう、消えた出品は在庫0で残す
      def mark_sold_out(listing_ids, crawled_at)
        latest_results.each_value do |previous|
          next if listing_ids.include?(previous.listing_id) || !previous.in_stock?

          watch_target.watch_results.create!(previous.slice(*WatchResult::COMPARISON_ATTRIBUTES)
                                                     .merge(listing_id: previous.listing_id, stock: 0, crawled_at:))
        end
      end

      def latest_results
        @latest_results ||= watch_target.watch_results.latest_per_listing.index_by(&:listing_id)
      end

      def first_sync?
        latest_results.empty?
      end

      def log_empty
        Rails.logger.warn("[BackmarketMonitoring::Crawling::Syncer] " \
                          "Watch target #{watch_target.id} returned no listings")
      end
    end
  end
end
