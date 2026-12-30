require "rails_helper"
require "open3"

RSpec.describe "Session Cookie" do # rubocop:disable RSpec/DescribeClass
  let(:script) do
    <<~RUBY
      require "rack/mock"

      OmniAuth.config.test_mode = true
      login = Rack::MockRequest.new(Rails.application).get("/auth/auth_provider", "HTTP_HOST" => "backend-service:3000")

      puts "cookie_secure=\#{login["set-cookie"].split("; ").include?("secure")}"
    RUBY
  end

  %w[production integration].each do |environment|
    it "#{environment} で secure が付くこと" do
      env = {
        "RAILS_ENV" => environment,
        "SECRET_KEY_BASE" => "dummy",
        "ALLOWED_ORIGINS" => "backend-service",
        "OIDC_REDIRECT_URI" => "https://app.example.com/auth/auth_provider/callback",
        "BUGSNAG_API_KEY" => "",
        "DD_TRACE_ENABLED" => "false"
      }
      output, = Open3.capture2e(env, "bundle", "exec", "rails", "runner", script, chdir: Rails.root.to_s)

      expect(output).to include("cookie_secure=true")
    end
  end
end
