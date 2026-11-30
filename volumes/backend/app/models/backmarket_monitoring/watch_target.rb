module BackmarketMonitoring
  class WatchTarget < ApplicationRecord
    has_many :watch_results, dependent: :destroy

    validates :name, :url, presence: true
  end
end
