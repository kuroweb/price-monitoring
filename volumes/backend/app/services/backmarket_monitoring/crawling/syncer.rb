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

        result = watch_target.watch_results.build(Crawler.call(url: watch_target.url).merge(crawled_at: Time.current))
        return if previous_result&.same_values?(result)

        result.save!
        Notification::ChangeNotifier.call(watch_result: result, previous_result:)
      end

      private

      attr_reader :watch_target

      def previous_result
        @previous_result ||= watch_target.watch_results.order(crawled_at: :desc).first
      end
    end
  end
end
