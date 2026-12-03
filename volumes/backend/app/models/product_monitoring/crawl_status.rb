module ProductMonitoring
  class CrawlStatus < ApplicationRecord
    belongs_to :crawl_setting

    validates :platform, presence: true
  end
end
