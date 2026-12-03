module ProductMonitoring
  module Search
    # トップに出す、今日（日本時間0時から今まで）の値下がりと新着を、モニターごとに返す。
    # 値下がりは LowestPriceDrop の記録、新着は新着通知と同じ NewlySavedCrawlResults で判定する
    class TodayOverview
      LISTING_LIMIT = 8
      PriceDrop = Struct.new(:monitor, :previous_price, :price, :dropped_at, :drop_count, :listings,
                             keyword_init: true)
      NewArrival = Struct.new(:monitor, :total, :listings, keyword_init: true)
      Overview = Struct.new(:since, :price_drops, :new_arrivals, keyword_init: true)

      def self.call(...)
        new(...).call
      end

      def initialize(now: Time.current)
        @now = now
        @since = now.beginning_of_day
      end

      def call
        monitors = ProductMonitoring::Monitor.order(id: :desc).to_a
        Overview.new(since:, price_drops: price_drops(monitors), new_arrivals: new_arrivals(monitors))
      end

      private

      attr_reader :now, :since

      # 途中で最安の出品が売れて最安値が上がることがあるので、前後は今日最後の値下がりのものを出す
      def price_drops(monitors)
        drops = ProductMonitoring::LowestPriceDrop.where(created_at: since..now).order(:created_at, :id)
                                                  .group_by(&:monitor_id)
        monitors.filter_map do |monitor|
          today = drops[monitor.id]
          next unless today

          last = today.last
          PriceDrop.new(monitor:, previous_price: last.previous_price, price: last.price, dropped_at: last.created_at,
                        drop_count: today.size, listings: LowestCrawlResults.call(monitor:).first(LISTING_LIMIT))
        end
      end

      def new_arrivals(monitors)
        monitors.filter_map do |monitor|
          listings = NewlySavedCrawlResults.call(monitor:, after: since, up_to: now)
          next if listings.empty?

          NewArrival.new(monitor:, total: listings.size, listings: listings.first(LISTING_LIMIT))
        end
      end
    end
  end
end
