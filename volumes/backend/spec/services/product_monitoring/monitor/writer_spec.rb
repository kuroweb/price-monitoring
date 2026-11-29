require "rails_helper"

RSpec.describe ProductMonitoring::Monitor::Writer do
  let(:monitor) do
    ProductMonitoring::Monitor.create!(name: "phone", enabled: true, last_lowest_signature: "signature")
  end

  def write(**params)
    described_class.call(monitor:, params: { name: "phone", enabled: true, **params })
  end

  it "有効状態を切り替えると最安値通知の基準をリセットすること" do
    write(enabled: false)
    expect(monitor.reload).to have_attributes(enabled: false, last_lowest_signature: nil)
  end

  it "最安値通知に関わらない項目だけの変更では基準を保つこと" do
    write(name: "renamed", newest_notification_enabled: true)
    expect(monitor.reload).to have_attributes(name: "renamed", last_lowest_signature: "signature")
  end
end
