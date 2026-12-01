module ProductMonitoring
  class ExcludedListing
    class Writer
      MAX_EXTERNAL_ID_LENGTH = 255

      def self.call(...)
        new(...).call
      end

      def initialize(params:)
        raise ArgumentError, "除外する出品の形式が不正です" unless params.respond_to?(:to_h)

        @values = params.to_h.deep_symbolize_keys
      end

      def call
        ProductMonitoring::ExcludedListing.create!(platform:, external_id:)
      end

      private

      attr_reader :values

      def platform
        platform = values[:platform]
        platforms = Crawling::UrlRouter::PLATFORMS.map { |site| site::ListPage::SearchUrl::PLATFORM }
        raise ArgumentError, "サイトの指定が不正です" unless platforms.include?(platform)

        platform
      end

      def external_id
        external_id = values[:external_id]
        external_id = external_id.strip if external_id.is_a?(String)
        valid = external_id.is_a?(String) && external_id.length.between?(1, MAX_EXTERNAL_ID_LENGTH)
        raise ArgumentError, "出品IDの指定が不正です" unless valid

        external_id
      end
    end
  end
end
