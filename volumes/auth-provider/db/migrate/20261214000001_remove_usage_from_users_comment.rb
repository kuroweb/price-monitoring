class RemoveUsageFromUsersComment < ActiveRecord::Migration[8.1]
  def change
    change_table_comment :users, from: "Provider に登録した会員を持つ。メールアドレスとパスワードでログインし、BFF には OIDC で会員を渡す。", to: "Provider に登録した会員を持つ。メールアドレスで一意。"
  end
end
