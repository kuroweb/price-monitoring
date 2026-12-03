module ProductMonitoring
  class Monitor < ApplicationRecord
    # migrate の Deployment と Pod の入れ替えが並行して走り、列を消す前に読んだ列の一覧で INSERT しないようにする
    self.ignored_columns += %w[discord_enabled]

    has_many :daily_market_prices, dependent: :destroy
    has_many :lowest_price_drops, dependent: :delete_all
    %i[required_keywords negative_keywords].each do |name|
      attribute name, default: -> { [] }
    end

    validates :name, presence: true
  end
end
