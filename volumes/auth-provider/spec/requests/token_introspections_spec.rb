require "rails_helper"

RSpec.describe "トークンの照会（Token Introspection）", type: :request do
  let(:user) { create(:user) }
  let(:client) do
    Doorkeeper::Application.create!(
      name: "Client", redirect_uri: "https://client.example.com/auth/callback", scopes: "openid email profile"
    )
  end
  let(:other_client) do
    Doorkeeper::Application.create!(
      name: "Other Client", redirect_uri: "https://other.example.com/auth/callback", scopes: "openid email profile"
    )
  end
  let(:access_token) do
    Doorkeeper::AccessToken.create!(application: client, resource_owner_id: user.id, scopes: "openid")
  end

  def introspect_with_client(application, token)
    credentials = ActionController::HttpAuthentication::Basic.encode_credentials(application.uid, application.secret)
    post oauth_introspect_path, params: { token: token.token }, headers: { "Authorization" => credentials }
  end

  def introspect_with_token(authorized_token, token)
    post oauth_introspect_path, params: { token: token.token }, headers: {
      "Authorization" => "Bearer #{authorized_token.token}"
    }
  end

  it "発行先のクライアントが照会すると、トークンの情報を返すこと" do
    introspect_with_client(client, access_token)

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to include("active" => true, "client_id" => client.uid, "scope" => "openid")
  end

  it "発行先のクライアントのアクセストークンで照会すると、トークンの情報を返すこと" do
    authorized_token = Doorkeeper::AccessToken.create!(
      application: client, resource_owner_id: user.id, scopes: "openid"
    )

    introspect_with_token(authorized_token, access_token)

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to include("active" => true, "client_id" => client.uid)
  end

  it "別のクライアントが照会すると、active: false だけを返すこと" do
    introspect_with_client(other_client, access_token)

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq("active" => false)
  end

  it "別のクライアントのアクセストークンで照会すると、401 を返すこと" do
    authorized_token = Doorkeeper::AccessToken.create!(
      application: other_client, resource_owner_id: user.id, scopes: "openid"
    )

    introspect_with_token(authorized_token, access_token)

    expect(response).to have_http_status(:unauthorized)
    expect(response.parsed_body).not_to include("active")
  end

  # Doorkeeper の既定は発行先のないトークン（public token）を誰にでも照会させるため、作れないことを確かめる
  it "発行先のクライアントがないアクセストークンは作れないこと" do
    expect do
      Doorkeeper::AccessToken.create!(application: nil, resource_owner_id: user.id, scopes: "openid")
    end.to raise_error(ActiveRecord::NotNullViolation)
  end
end
