# API スキーマの生成

BFF の API を追加・変更する開発者と AI エージェント向けに、TypeSpec から OpenAPI と frontend の型を自動生成する仕組みを示す。

## 全体の流れ

```mermaid
sequenceDiagram
  actor dev as 開発者
  participant tsp as api-schema コンテナ
  participant yaml as openapi.yaml
  participant be as backend
  participant fe as frontend
  participant ci as CI（Pull Request）

  dev->>tsp: TypeSpec を直し、just api-schema
  tsp->>yaml: OpenAPI を出力する
  fe->>yaml: openapi-typescript が読む
  fe-->>dev: types/api-schema.ts を出力する
  dev->>be: 実装と request spec を合わせる
  be->>yaml: request spec が committee で照合する
  dev->>fe: 生成した型に名前を付けて使う
  dev->>ci: TypeSpec・OpenAPI・frontend の型を同じ PR に push
  ci->>tsp: 出力し直す
  tsp-->>ci: 出力に差分が出たら落とす
```

| ファイル | 役割 |
| --- | --- |
| `volumes/api-schema/main.tsp` | サービスの定義と、各ファイルの import |
| `volumes/api-schema/common.tsp` | 機能をまたぐエラーなどのモデル |
| `volumes/api-schema/<機能>.tsp` | 機能ごとのモデルとエンドポイント |
| `volumes/api-schema/generated/openapi.yaml` | 出力した OpenAPI。committee（openapi_parser）が 3.1 を十分に扱えないので 3.0 で出力する |
| `volumes/frontend/types/api-schema.ts` | openapi-typescript で OpenAPI から生成した型 |

`volumes/api-schema/generated` は、backend（batch を含む）と frontend の `/api-schema` に読み取り専用でマウントする。両方のコンテナが同じ1ファイルを読むので、コピーを持たない。

## 運用

コマンドはホストのリポジトリルートで実行する。

| やること | 方法 | 注意 |
| --- | --- | --- |
| 生成 | `just api-schema` | OpenAPI と frontend の型を作り直す。`api-schema` のイメージは `package-lock.json` に合わせて、このときビルドし直す |
| 照合 | Pull Request の CI | TypeSpec を出力し直して `generated/` に差分が出るか、frontend の型を作り直して `types/api-schema.ts` に差分が出ると落ちる。条件は [CI/CD のパイプライン](../cicd/pipeline.md#pull-request-の自動テスト) にある |

## ルール

- API スキーマの正本は TypeSpec である。書き方は [API の定義ルール](coding-conventions.md) に従う。
- API を変えるときは、TypeSpec を先に直してから backend と frontend を合わせる。
- 出力した OpenAPI と frontend の型は手で直さない。
- 出力した OpenAPI と frontend の型は、レビューで差分を読めるように、TypeSpec と同じ PR にコミットする。
