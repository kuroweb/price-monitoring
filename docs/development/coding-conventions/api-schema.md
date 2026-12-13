# API スキーマの規約

BFF の API を追加・変更する開発者と AI エージェント向けに、TypeSpec の書き方と、出力した OpenAPI を backend の request spec・frontend の型で使うときの決まりを定める。

API を変える手順と生成物の構成は [API スキーマ](../api-schema.md) を参照する。

## TypeSpec

| 対象 | 書き方 | 理由 |
| --- | --- | --- |
| モデル | `@extension("additionalProperties", false)` を付ける | 実装がスキーマに無い項目を返すと committee が検出する。`...Record<never>` は `additionalProperties: { not: {} }` を出力するので使わない |
| レスポンスの項目 | 省略可能（`?`）にせず、null を返す項目は `\| null` にする | `required` に入り、項目の欠落を committee が検出する |
| モデルを参照する項目 | `@doc` を付けず、説明は参照先のモデルに書く | `@doc` を付けると `$ref` が `allOf` で包まれ、nullable と解釈されることがある。committee でも `allOf` で包んだ `$ref` には `nullable` が効かない |
| クエリパラメータ | 配列・オブジェクトは `@query(#{ explode: true })` のように explode を明示し、Rails が受け取る形と合わせて確かめる | TypeSpec の `@query` は explode の既定値が false で、OpenAPI の既定値（true）と違う |
| リクエストの既定値 | `enabled?: boolean = true` のように書く | OpenAPI の `default` になる。openapi-typescript は `--default-non-nullable false` で生成するので、既定値のある任意項目は型でも任意のまま |
| 日時 | `offsetDateTime` | Rails がタイムゾーンのオフセット付きの ISO 8601 で返す |

## request spec

request spec ではレスポンスの後に `assert_schema_conform(<ステータス>)` を呼び、リクエストとレスポンスを OpenAPI で検証する。不正な入力を送って 400 を確かめる spec は、リクエストの検証で先に落ちるので `assert_response_schema_confirm(<ステータス>)` でレスポンスだけ検証する。

## frontend の型

`features/<機能>/api/types.ts` で、生成した型に `lib/api-schema.ts` の `ApiSchema<'<namespace>.<モデル>'>` で名前を付ける。クエリパラメータの型は `ApiQuery<'<operationId>'>`（`<interface>_<操作>`。`Monitors_crawlResults` など）で付ける。`lib/http-client` がキーを snake_case と camelCase の間で変換するので、`ApiSchema` は OpenAPI の型のキーを camelCase にする。
