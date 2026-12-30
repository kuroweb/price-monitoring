require "rails_helper"

RSpec.describe "認可", type: :request do
  let(:user) { create(:user) }
  let(:redirect_uri) { "https://client.example.com/auth/callback" }
  let(:client) do
    Doorkeeper::Application.create!(
      name: "外部アプリ", redirect_uri:, scopes: "openid email profile", confidential: true
    )
  end
  let(:authorization_params) do
    {
      client_id: client.uid, redirect_uri:, response_type: "code", scope: "openid email profile",
      state: "state-value", nonce: "nonce-value"
    }
  end

  before do
    sign_in user
  end

  def redirect_query
    Rack::Utils.parse_query(URI.parse(response.location).query)
  end

  # 同意画面に出したフォームの値をそのまま送り、画面が認可パラメーターを引き継ぐことも確かめる
  def submit_consent(button)
    get oauth_authorization_path, params: authorization_params
    form = response.parsed_body.css("form").find { |f| f.at_css("input[type=submit][value='#{button}']") }
    params = hidden_values(form).except("authenticity_token")
    public_send(params.delete("_method") || "post", form["action"], params:)
  end

  def hidden_values(form)
    form.css("input[type=hidden]").to_h { |input| [input["name"], input["value"].to_s] }
  end

  def issue_access_token(scopes: "openid email profile")
    Doorkeeper::AccessToken.create!(application: client, resource_owner_id: user.id, scopes:)
  end

  describe "GET /oauth/authorize" do
    it "未登録のクライアントでは日本語のエラー画面を表示すること" do
      get oauth_authorization_path, params: {
        client_id: "unknown-client", redirect_uri: "https://client.example.com/callback", response_type: "code",
        scope: "openid"
      }

      expect(response).to have_http_status(:unauthorized)
      expect(response.body).to include("エラーが発生しました", "クライアントの認証に失敗しました")
      expect(response.body).not_to include("Translation missing", "translation_missing")
    end

    it "許可済みでないクライアントでは、要求 scope を示した同意画面を表示すること" do
      get oauth_authorization_path, params: authorization_params

      expect(response).to have_http_status(:ok)
      expect(response.body).to include(
        "認可が必要です", "外部アプリ", "このアカウントでのログインを確認する", "名前を見る", "メールアドレスを見る",
        "許可する", "拒否する"
      )
      expect(response.body).not_to include("Translation missing", "translation_missing")
    end

    it "BFF と同じ設定のクライアントでも同意画面を表示すること" do
      bff = Doorkeeper::Application.create!(
        name: "price-monitoring", redirect_uri: "https://dev.price-monitoring.com/auth/auth_provider/callback",
        scopes: "openid email profile", confidential: true
      )

      bff_params = authorization_params.merge(client_id: bff.uid, redirect_uri: bff.redirect_uri)
      get oauth_authorization_path, params: bff_params

      expect(response).to have_http_status(:ok)
      expect(response.body).to include("認可が必要です", "price-monitoring")
    end

    it "同じ scope の取り消されていないトークンがあれば、同意画面を出さずに認可コードを返すこと" do
      issue_access_token

      get oauth_authorization_path, params: authorization_params

      expect(response).to redirect_to(start_with(redirect_uri))
      expect(redirect_query).to include("code", "state" => "state-value")
    end

    it "同じ scope のトークンが期限切れでも、取り消されていなければ同意画面を出さずに認可コードを返すこと" do
      token = issue_access_token
      token.update!(expires_in: 2.hours.to_i, created_at: 1.day.ago)
      expect(token).to be_expired

      get oauth_authorization_path, params: authorization_params

      expect(response).to redirect_to(start_with(redirect_uri))
      expect(redirect_query).to include("code", "state" => "state-value")
    end

    it "トークンの scope が要求と異なれば、同意画面を表示すること" do
      issue_access_token(scopes: "openid")

      get oauth_authorization_path, params: authorization_params

      expect(response).to have_http_status(:ok)
      expect(response.body).to include("認可が必要です")
    end

    it "トークンが取り消された後は、同意画面を再び表示すること" do
      issue_access_token.revoke

      get oauth_authorization_path, params: authorization_params

      expect(response).to have_http_status(:ok)
      expect(response.body).to include("認可が必要です")
    end

    it "アカウントの選択を求められると、redirect URI に error=account_selection_required を返すこと" do
      get oauth_authorization_path, params: authorization_params.merge(prompt: "select_account")

      expect(response).to redirect_to(start_with(redirect_uri))
      expect(redirect_query).to include("error" => "account_selection_required", "state" => "state-value")
    end
  end

  describe "POST /oauth/authorize" do
    it "同意画面で許可すると、redirect URI に認可コードと state を返し、nonce を引き継ぐこと" do
      submit_consent("許可する")

      expect(response).to redirect_to(start_with(redirect_uri))
      expect(redirect_query).to include("code", "state" => "state-value")
      grant = Doorkeeper::AccessGrant.find_by!(token: redirect_query["code"])
      expect(grant.openid_request.nonce).to eq("nonce-value")
    end
  end

  describe "DELETE /oauth/authorize" do
    it "同意画面で拒否すると、redirect URI に error=access_denied を返し、認可コードを発行しないこと" do
      expect do
        submit_consent("拒否する")
      end.not_to change(Doorkeeper::AccessGrant, :count)

      expect(response).to redirect_to(start_with(redirect_uri))
      expect(redirect_query).to include("error" => "access_denied", "state" => "state-value")
      expect(redirect_query).not_to include("code")
    end
  end
end
