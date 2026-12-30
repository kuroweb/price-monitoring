# 認証基盤の構成

認証基盤は price-monitoring と同じリポジトリ・Docker Compose で管理する。Provider と Client は別の Rails アプリとし、モデル・DB・Redis を共有しない。

## 会員登録とログイン

アプリのヘッダーの「ログイン・新規登録」から BFF の OIDC 認証を開始し、Provider のログイン画面で新規登録を選ぶ。名前・メールアドレス・パスワードは Provider が受け取り、登録後に認可を続行する。認可では、下の [同意画面](#同意画面) の規則で同意を求める。BFF は認証成功時に Provider の識別子に対応するユーザーを作成し、アプリのトップへ戻す。ログイン中はヘッダーの名前からマイページとログアウトを選べる。マイページには名前とメールアドレスを表示する。ログアウトは BFF のセッションを終了したあと、Provider の `/oauth/logout`（OIDC の RP-Initiated Logout）で Provider のセッションも終了し、トップへ戻す。Provider は自分が発行した ID トークンがあるときだけセッションを終了し、戻り先はそのクライアントの redirect URI と同じオリジンに限る。ログアウトは、ブラウザが同じオリジンの `/auth/csrf_token` で CSRF トークンを取り、`/logout` を呼ぶ。本番の BFF は Ingress から HTTP で要求を受けるが、`assume_ssl` ですべての要求を HTTPS とみなすので、`secure` のセッション Cookie が保存され、CSRF の `Origin` の検査も通る。パスワードは BFF や frontend に渡さない。BFF が Provider へ送る redirect URI と OmniAuth が組み立てるコールバック URL は、`OIDC_REDIRECT_URI` のオリジンから作り、偽装できるリクエストの Host・X-Forwarded-Host は使わない。

現状はメールアドレスの確認なしで登録でき、BFF の管理 API に会員ごとの権限分離はない。公開運用にはメール配送・確認と管理操作の認可方針を決める必要がある。

メールの送信が未設定で、パスワードの再設定のメールが届かないので、再設定を止めている。Provider の `User` から Devise の `:recoverable` を外してあり、ログイン画面のリンクも `/users/password` の経路も無い。画面・文言・DB の列は残してある。再開するときは、次の順に戻す。

1. 使う環境の `config/environments/<環境>.rb` で、`action_mailer` の `default_url_options` を Provider のホストに直し、`smtp_settings` を設定する。
2. `config/initializers/devise.rb` の `mailer_sender` を、実際の送信元のアドレスに直す。
3. `User` の `devise` に `:recoverable` を足し、止めていることを確かめる `spec/requests/passwords_spec.rb` を、再設定できることを確かめる spec に直す。

| 用途 | 配置 / Compose service |
| --- | --- |
| Client / BFF | `volumes/backend` / `backend` |
| Provider（Devise / Doorkeeper） | `volumes/auth-provider` / `auth-provider` |
| Provider の Dockerfile | `containers/auth-provider` |
| 共通の HTTPS proxy | `volumes/nginx` / `nginx`（ホスト名で BFF / Provider を振り分け） |
| Provider の MySQL / Redis | `auth-provider-db` / `auth-provider-redis` |

## 同意画面

Provider は、Client へのログイン時に、その Client へ渡す情報（scope）を示した同意画面を出す。判定は Doorkeeper 標準のままで、Client が自前（BFF）かどうかで差を作らない。自前の Client を判定する仕組み（DB の列や設定値）を持つと、判定の置き場所と Client の登録手順が増えるため。

| 状況 | 同意画面 |
| --- | --- |
| 同じ利用者・同じ Client・同じ scope の、取り消されていないアクセストークンがある（期限切れを含む） | 出さずに認可コードを返す |
| 上のトークンが無い、scope が変わった、トークンが取り消された | 出す |
| public Client（`confidential` が false）、または Client が `prompt=consent` を送った | 毎回出す |

同意専用の記録は持たず、発行したアクセストークン（`oauth_access_tokens`）が許可の記録を兼ねる。許可しても、Client が認可コードをトークンに交換するまでは許可の記録にならない。拒否したときは何も保存しない。BFF はログアウト時にトークンを取り消すため、BFF へのログインではログインのたびに同意画面が出る。

同意画面は `nonce` を引き継ぐ。Doorkeeper 同梱の画面は `nonce` を送らないため、そのまま使うと ID トークンに `nonce` が載らず、BFF の検証で失敗する。

```mermaid
sequenceDiagram
  actor U as 利用者
  participant C as Client（BFF・第三者）
  participant P as Provider（Doorkeeper）
  participant DB as Provider DB

  U->>C: ログイン
  C->>P: GET /oauth/authorize（client_id・redirect_uri・scope・state・nonce）
  P->>P: 未ログインならログイン画面へ
  P->>DB: 同じ Client・利用者・scope の、取り消されていないトークンを探す
  alt トークンがある
    P-->>C: 同意画面を出さず redirect_uri?code&state
  else トークンが無い
    P-->>U: 同意画面（Client 名と scope の一覧）
    alt 許可
      U->>P: POST /oauth/authorize
      P->>DB: 認可コードと nonce を保存
      P-->>C: redirect_uri?code&state
      C->>P: POST /oauth/token（code）
      P->>DB: アクセストークンを保存（許可の記録）
      P-->>C: アクセストークン・ID トークン
    else 拒否
      U->>P: DELETE /oauth/authorize
      P-->>C: redirect_uri?error=access_denied&state
    end
  end
```

図の要点: Provider は取り消されていない同じ scope のトークンを探し、あれば同意画面を飛ばす。無ければ同意画面を出し、許可なら認可コード、拒否なら `error=access_denied` を Client へ返す。許可の記録は、Client が認可コードを交換したときに保存するアクセストークンである。

## 取り込み元

取り込み元: `kuroweb/auth-provider` の `870262c767aef54bab2ca00a03163f5152c312ff`。アプリのコードを取り込み、Git 履歴は統合していない。
