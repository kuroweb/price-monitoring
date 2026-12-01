module ProductMonitoring
  class ExcludedListing < ApplicationRecord
    validates :platform, :external_id, presence: true
  end
end
