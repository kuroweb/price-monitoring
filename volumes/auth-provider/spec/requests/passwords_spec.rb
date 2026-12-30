require "rails_helper"

RSpec.describe "パスワードの再設定", type: :request do
  it "ログイン画面に再設定のリンクを出さないこと" do
    get new_user_session_path

    expect(response).to have_http_status(:success)
    expect(response.body).to include("新規登録")
    expect(response.body).not_to include("パスワードをお忘れですか？")
  end

  it "URL を直接開いても再設定の画面を出さないこと" do
    get "/users/password/new"
    expect(response).to have_http_status(:not_found)

    get "/users/password/edit", params: { reset_password_token: "token" }
    expect(response).to have_http_status(:not_found)
  end

  it "再設定を要求してもメールを送らないこと" do
    user = create(:user)

    expect do
      post "/users/password", params: { user: { email: user.email } }
    end.not_to change(ActionMailer::Base.deliveries, :count)

    expect(response).to have_http_status(:not_found)
  end
end
