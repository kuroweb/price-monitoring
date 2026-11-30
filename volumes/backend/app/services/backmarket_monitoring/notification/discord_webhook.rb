module BackmarketMonitoring
  module Notification
    class DiscordWebhook
      MAX_CONTENT_LENGTH = 2000

      def self.uri
        uri = URI.parse(ENV.fetch("BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL", ""))
        return uri if uri.is_a?(URI::HTTPS) && uri.host == "discord.com" && uri.path.start_with?("/api/webhooks/")

        nil
      rescue URI::InvalidURIError
        nil
      end

      def self.post(content)
        uri = self.uri
        return false unless uri

        response = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 5, read_timeout: 5) do |http|
          http.request(request(uri, content))
        end
        return true if response.is_a?(Net::HTTPSuccess)

        Rails.logger.error("[BackmarketMonitoring::Notification::DiscordWebhook] Discord notification failed: " \
                           "HTTP #{response.code}")
        false
      rescue IOError, SystemCallError, Timeout::Error, OpenSSL::SSL::SSLError => e
        Rails.logger.error("[BackmarketMonitoring::Notification::DiscordWebhook] Discord notification failed: " \
                           "#{e.class}")
        false
      end

      def self.request(uri, content)
        request = Net::HTTP::Post.new(uri)
        request["Content-Type"] = "application/json"
        request.body = { content: content.truncate(MAX_CONTENT_LENGTH), allowed_mentions: { parse: [] } }.to_json
        request
      end
      private_class_method :request
    end
  end
end
