require "rails_helper"
require "open3"

RSpec.describe "integration のセッション" do # rubocop:disable RSpec/DescribeClass
  let(:script) do
    <<~RUBY
      require "rack/mock"

      OmniAuth.config.test_mode = true
      app = Rack::MockRequest.new(Rails.application)
      host = { "HTTP_HOST" => "backend-service:3000" }

      login = app.get("/auth/auth_provider", host)
      internal = host.merge("HTTP_COOKIE" => login["set-cookie"][/\\A[^;]+/], "HTTP_ACCEPT" => "application/json")
      token = JSON.parse(app.get("/auth/csrf_token", internal).body).fetch("csrf_token")
      logout = app.delete("/logout", internal.merge("HTTP_X_CSRF_TOKEN" => token))

      puts "cookie_secure=\#{login["set-cookie"].split("; ").include?("secure")}"
      puts "logout_status=\#{logout.status}"
    RUBY
  end

  let(:integration_env) do
    {
      "RAILS_ENV" => "integration",
      "SECRET_KEY_BASE" => "dummy",
      "ALLOWED_ORIGINS" => "backend-service",
      "OIDC_REDIRECT_URI" => "https://app.example.com/auth/auth_provider/callback",
      "BUGSNAG_API_KEY" => "",
      "DD_TRACE_ENABLED" => "false"
    }
  end

  it "Session Cookie に secure が付き、そのセッションでログアウトできること" do
    output, = Open3.capture2e(integration_env, "bundle", "exec", "rails", "runner", script, chdir: Rails.root.to_s)

    expect(output).to include("cookie_secure=true", "logout_status=200")
  end
end
