class AddCommentsToUsers < ActiveRecord::Migration[8.1]
  def change
    change_table_comment :users, from: nil, to: "Provider に登録した会員を持つ。メールアドレスとパスワードでログインし、BFF には OIDC で会員を渡す。"
    change_column_comment :users, :email, from: nil, to: "メールアドレス。ログインに使い、会員ごとに一意"
    change_column_comment :users, :encrypted_password, from: nil, to: "パスワードのハッシュ（Devise）"
    change_column_comment :users, :reset_password_token, from: nil, to: "パスワードの再設定に使うトークン。再設定を申し込んだときだけ入る"
    change_column_comment :users, :reset_password_sent_at, from: nil, to: "パスワードの再設定のメールを送った日時"
    change_column_comment :users, :remember_created_at, from: nil, to: "ログインしたままにする設定を始めた日時"
    change_column_comment :users, :sign_in_count, from: nil, to: "ログインした回数"
    change_column_comment :users, :current_sign_in_at, from: nil, to: "今回ログインした日時"
    change_column_comment :users, :last_sign_in_at, from: nil, to: "前回ログインした日時"
    change_column_comment :users, :current_sign_in_ip, from: nil, to: "今回ログインした IP アドレス"
    change_column_comment :users, :last_sign_in_ip, from: nil, to: "前回ログインした IP アドレス"
    change_column_comment :users, :admin, from: nil, to: "管理者か。管理者だけが Doorkeeper の管理画面で OIDC クライアントを管理できる"
    change_column_comment :users, :name, from: nil, to: "名前"
  end
end
