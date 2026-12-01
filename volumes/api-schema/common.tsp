import "@typespec/http";
import "@typespec/openapi";

using Http;
using OpenAPI;

namespace PriceMonitoring.Common;

@doc("エラーの内容")
@extension("additionalProperties", false)
model Error {
  @doc("HTTP ステータスコード")
  code: int32;

  @doc("エラーの説明")
  message: string;

  @doc("エラーの詳細。いまは常に空の配列")
  details: unknown[];
}

@doc("エラーのレスポンス")
@extension("additionalProperties", false)
model ErrorResponse {
  error: Error;
}

@doc("中身の無いレスポンス")
@extension("additionalProperties", false)
model EmptyResponse {}

@doc("入力が不正")
@error
model BadRequestResponse {
  @statusCode statusCode: 400;
  @body body: ErrorResponse;
}

@doc("対象が無い")
@error
model NotFoundResponse {
  @statusCode statusCode: 404;
  @body body: ErrorResponse;
}

@doc("同じ内容が登録済み")
@error
model ConflictResponse {
  @statusCode statusCode: 409;
  @body body: ErrorResponse;
}
