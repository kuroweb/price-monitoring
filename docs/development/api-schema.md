# API スキーマ

BFF の API を追加・変更する開発者と AI エージェント向けに、TypeSpec で書いた API スキーマから OpenAPI と frontend の型を出力して backend と frontend を合わせる手順と、TypeSpec・request spec・frontend の型の規約を示す。

## 構成

API スキーマの正本は `volumes/api-schema/` の TypeSpec である。項目の意味、null の意味、制約は `@doc` に書く。TypeSpec の書き方は [規約](#規約) に従う。出力した OpenAPI と frontend の型は生成物だが、レビューで差分を読めるようにコミットする。

| ファイル | 役割 |
| --- | --- |
| `volumes/api-schema/main.tsp` | サービスの定義と、各ファイルの import |
| `volumes/api-schema/common.tsp` | 機能をまたぐエラーなどのモデル（`PriceMonitoring.Common`） |
| `volumes/api-schema/<機能>.tsp` | 機能ごとのモデルとエンドポイント。namespace を機能ごとに分ける（`PriceMonitoring.BackmarketMonitoring` など） |
| `volumes/api-schema/generated/openapi.yaml` | 出力した OpenAPI。committee（openapi_parser）が 3.1 を十分に扱えないので 3.0 で出力する |
| `volumes/frontend/types/api-schema.ts` | openapi-typescript で OpenAPI から生成した型 |

```mermaid
flowchart LR
  tsp["volumes/api-schema/*.tsp"] -->|api-schema コンテナで tsp compile| yaml["generated/openapi.yaml"]
  yaml -->|/api-schema にマウント| committee["backend: request spec の committee"]
  yaml -->|/api-schema にマウント| ots["frontend: openapi-typescript"]
  ots --> types["types/api-schema.ts"]
  types --> feature["features/&lt;機能&gt;/api/types.ts"]
```

TypeSpec を `api-schema` コンテナで出力し、`volumes/api-schema/generated` を `backend`（batch を含む）と `frontend` の `/api-schema` に読み取り専用でマウントする。両方のコンテナが同じ1ファイルを読むので、コピーを持たない。

## API を変える手順

コマンドはホストのリポジトリルートから実行する。

1. **TypeSpec を直す**: `volumes/api-schema/<機能>.tsp` のモデルとエンドポイントを直す。新しい機能は `<機能>.tsp` を作り、`main.tsp` から import する。
2. **出力する**: OpenAPI と frontend の型を作り直す。`api-schema` のイメージは `package-lock.json` に合わせてこのときビルドし直す。

   ```bash
   just api-schema
   ```

3. **backend を合わせる**: 実装と request spec を直す。request spec は [規約](#request-spec) のとおりに OpenAPI で検証する。
4. **frontend を合わせる**: `features/<機能>/api/types.ts` で、生成した型に [規約](#frontend-の型) のとおりに名前を付ける。
5. **確かめる**: [テスト](testing.md) の手順で RSpec・RuboCop と frontend の型検査・lint・テストを実行する。

Pull Request では、TypeSpec を出力し直して `generated/` に差分が出るか、frontend の型を作り直して `types/api-schema.ts` に差分が出ると CI が落ちる。条件は [CI/CD のパイプライン](cicd/pipeline.md#pull-request-の自動テスト) を参照する。

## 規約

### 規則

#### TypeSpec

| 対象 | 書き方 | 理由 |
| --- | --- | --- |
| モデル | `@extension("additionalProperties", false)` を付ける | 実装がスキーマに無い項目を返すと committee が検出する。`...Record<never>` は `additionalProperties: { not: {} }` を出力するので使わない |
| レスポンスの項目 | 省略可能（`?`）にせず、null を返す項目は `\| null` にする | `required` に入り、項目の欠落を committee が検出する |
| モデルを参照する項目 | `@doc` を付けず、説明は参照先のモデルに書く | `@doc` を付けると `$ref` が `allOf` で包まれ、nullable と解釈されることがある。committee でも `allOf` で包んだ `$ref` には `nullable` が効かない |
| クエリパラメータ | 配列・オブジェクトは `@query(#{ explode: true })` のように explode を明示し、Rails が受け取る形と合わせて確かめる | TypeSpec の `@query` は explode の既定値が false で、OpenAPI の既定値（true）と違う |
| リクエストの既定値 | `enabled?: boolean = true` のように書く | OpenAPI の `default` になる。openapi-typescript は `--default-non-nullable false` で生成するので、既定値のある任意項目は型でも任意のまま |
| 日時 | `offsetDateTime` | Rails がタイムゾーンのオフセット付きの ISO 8601 で返す |

#### request spec

request spec ではレスポンスの後に `assert_schema_conform(<ステータス>)` を呼び、リクエストとレスポンスを OpenAPI で検証する。不正な入力を送って 400 を確かめる spec は、リクエストの検証で先に落ちるので `assert_response_schema_confirm(<ステータス>)` でレスポンスだけ検証する。

#### frontend の型

`features/<機能>/api/types.ts` で、生成した型に `lib/api-schema.ts` の `ApiSchema<'<namespace>.<モデル>'>` で名前を付ける。クエリパラメータの型は `ApiQuery<'<operationId>'>`（`<interface>_<操作>`。`Monitors_crawlResults` など）で付ける。`lib/http-client` がキーを snake_case と camelCase の間で変換するので、`ApiSchema` は OpenAPI の型のキーを camelCase にする。
