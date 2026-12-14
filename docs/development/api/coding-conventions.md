# API の定義ルール

BFF の API を追加・変更する開発者と AI エージェント向けに、TypeSpec で API スキーマを書くときの決まりを定める。

## 機能ごとにファイルと namespace を分ける

機能のモデルとエンドポイントは `<機能>.tsp` に書き、namespace は `PriceMonitoring.<機能>` にする。機能をまたぐモデルは `common.tsp`（`PriceMonitoring.Common`）に置く。

## `@doc` には、型とデコレーターから読み取れない意味だけを書く

| 書く | 書かない |
| --- | --- |
| 値の意味、単位、null の意味、選択肢の意味、並び、デコレーターで表せない制約（要素ごとの長さ、項目どうしの条件）、保存するときの変換 | 型、必須か、デコレーターで書いた制約、TypeSpec に書いた既定値、使われ方（画面）、経緯 |

## モデルに `@extension("additionalProperties", false)` を付ける

実装がスキーマに無い項目を返すと、committee が検出する。`...Record<never>` は `additionalProperties: { not: {} }` を出力するので使わない。

## レスポンスの項目は省略可能（`?`）にせず、null を返す項目は `| null` にする

`required` に入り、項目の欠落を committee が検出する。

## モデルを参照する項目に `@doc` を付けない

説明は参照先のモデルに書く。`@doc` を付けると `$ref` が `allOf` で包まれ、nullable と解釈されることがある。committee でも、`allOf` で包んだ `$ref` には `nullable` が効かない。

## 配列・オブジェクトのクエリパラメータは explode を明示する

`@query(#{ explode: true })` のように書き、Rails が受け取る形と合わせて確かめる。TypeSpec の `@query` は explode の既定値が false で、OpenAPI の既定値（true）と違う。

## リクエストの既定値は TypeSpec に書く

`enabled?: boolean = true` のように書く。OpenAPI の `default` になる。openapi-typescript は `--default-non-nullable false` で生成するので、既定値のある任意項目は型でも任意のまま。

## 日時は `offsetDateTime` にする

Rails がタイムゾーンのオフセット付きの ISO 8601 で返す。
