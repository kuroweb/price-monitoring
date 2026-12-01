require "rails_helper"

RSpec.describe ProductMonitoring::ExcludedListing do
  it "同じサイトの同じ出品IDは重ねて登録できず、サイトが違えば別の出品とすること" do
    described_class.create!(platform: "mercari", external_id: "m1")
    expect { described_class.create!(platform: "mercari", external_id: "m1") }
      .to raise_error(ActiveRecord::RecordNotUnique)
    expect(described_class.create!(platform: "yahoo_fleamarket", external_id: "m1")).to be_persisted
  end
end
