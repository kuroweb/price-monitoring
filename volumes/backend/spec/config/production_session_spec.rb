require "rails_helper"
require "open3"

RSpec.describe "production のセッション" do # rubocop:disable RSpec/DescribeClass
  let(:script) do
    <<~RUBY
      require "rack/mock"

      OmniAuth.config.test_mode = true
      app = Rack::MockRequest.new(Rails.application)
      host = { "HTTP_HOST" => "backend-service:3000" }

      login = app.get("/auth/auth_provider", host.merge("HTTP_X_FORWARDED_PROTO" => "https"))
      internal = host.merge("HTTP_COOKIE" => login["set-cookie"][/\\A[^;]+/], "HTTP_ACCEPT" => "application/json")
      token = JSON.parse(app.get("/auth/csrf_token", internal).body).fetch("csrf_token")
      logout = app.delete("/logout", internal.merge("HTTP_X_CSRF_TOKEN" => token))

      puts "logout_status=\#{logout.status}"
    RUBY
  end

  let(:production_env) do
    {
      "RAILS_ENV" => "production",
      "SECRET_KEY_BASE" => "dummy",
      "ALLOWED_ORIGINS" => "backend-service",
      "OIDC_REDIRECT_URI" => "https://app.example.com/auth/auth_provider/callback",
      "BUGSNAG_API_KEY" => "",
      "DD_TRACE_ENABLED" => "false"
    }
  end

  it "Ingress から HTTP で届く要求でも、取得した CSRF トークンでログアウトできること" do
    output, = Open3.capture2e(production_env, "bundle", "exec", "rails", "runner", script, chdir: Rails.root.to_s)

    expect(output).to include("logout_status=200")
  end
end
