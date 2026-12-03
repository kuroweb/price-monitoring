module ProductMonitoring
  class LowestPriceDrop < ApplicationRecord
    belongs_to :monitor
  end
end
