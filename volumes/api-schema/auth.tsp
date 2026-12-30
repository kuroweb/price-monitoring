import "@typespec/http";
import "@typespec/openapi";

using Http;
using OpenAPI;

namespace PriceMonitoring.Auth;

@doc("ログイン中のユーザー")
@extension("additionalProperties", false)
model CurrentUser {
  @doc("名前")
  name: string;

  @doc("メールアドレス")
  email: string;
}

@doc("ログイン状態")
@extension("additionalProperties", false)
model CurrentUserResponse {
  @doc("ログイン中のユーザー。ログインしていないときは null")
  current_user: CurrentUser | null;
}

@doc("CSRF トークンのレスポンス")
@extension("additionalProperties", false)
model CsrfTokenResponse {
  @doc("CSRF トークン。発行したセッションでだけ使える")
  csrf_token: string;
}

@doc("ログアウトのレスポンス")
@extension("additionalProperties", false)
model LogoutResponse {
  @doc("ログアウトの後にブラウザを移す先。Provider のセッションも終了する URL で、ID トークンの無いセッションでは `/`")
  logout_url: string;
}

@doc("CSRF トークンが無いか、セッションに合わない。本文は Rails の既定のエラー応答で、形を決めていない")
@error
model InvalidCsrfTokenResponse {
  @statusCode statusCode: 422;
}

@tag("Auth")
@route("/api/v1/current_user")
interface CurrentUsers {
  @doc("セッションの Cookie から、ログイン中のユーザーを返す")
  @get
  read(): CurrentUserResponse;
}

@tag("Auth")
interface Sessions {
  @doc("セッションの CSRF トークンを返す。アクセストークンの更新に失敗したときは、セッションを破棄してログインの開始へ 302 でリダイレクトする")
  @get
  @route("/auth/csrf_token")
  csrfToken(): CsrfTokenResponse;

  @doc("BFF のセッションを終了し、ブラウザを移す先を返す。`Accept: application/json` を付けないと、移す先へ 303 でリダイレクトする。アクセストークンの更新に失敗したときは、セッションを破棄してログインの開始へ 302 でリダイレクトする")
  @delete
  @route("/logout")
  delete(
    @doc("`/auth/csrf_token` で取った CSRF トークン")
    @header("X-CSRF-Token")
    csrf_token: string,
  ): LogoutResponse | InvalidCsrfTokenResponse;
}
