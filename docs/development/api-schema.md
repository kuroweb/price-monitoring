# API スキーマ

BFF の API を追加・変更する開発者向けに、TypeSpec で書いた API スキーマから OpenAPI と frontend の型を出力し、backend と frontend を合わせる手順をまとめる。コマンドはホストのリポジトリルートから実行する。

## 構成

API スキーマの正本は `volumes/api-schema/` の TypeSpec である。項目の意味、null の意味、制約は `@doc` に書く。TypeSpec の書き方は [API スキーマの規約](coding-conventions/api-schema.md) に従う。出力した OpenAPI と frontend の型は生成物だが、レビューで差分を読めるようにコミットする。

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

1. **TypeSpec を直す**: `volumes/api-schema/<機能>.tsp` のモデルとエンドポイントを直す。新しい機能は `<機能>.tsp` を作り、`main.tsp` から import する。
2. **出力する**: OpenAPI と frontend の型を作り直す。`api-schema` のイメージは `package-lock.json` に合わせてこのときビルドし直す。

   ```bash
   just api-schema
   ```

3. **backend を合わせる**: 実装と request spec を直す。request spec は [API スキーマの規約](coding-conventions/api-schema.md#request-spec) のとおりに OpenAPI で検証する。
4. **frontend を合わせる**: `features/<機能>/api/types.ts` で、生成した型に [API スキーマの規約](coding-conventions/api-schema.md#frontend-の型) のとおりに名前を付ける。
5. **確かめる**: [テスト](testing.md) の手順で RSpec・RuboCop と frontend の型検査・lint・テストを実行する。

Pull Request では、TypeSpec を出力し直して `generated/` に差分が出るか、frontend の型を作り直して `types/api-schema.ts` に差分が出ると CI が落ちる。条件は [CI/CD のパイプライン](cicd/pipeline.md#pull-request-の自動テスト) を参照する。
