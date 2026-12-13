# backend の層の責務

backend（BFF と batch）を変更する開発者向けに、controller・model・service・job の各層に書くものと書かないものを定める。

置き場所・名前・エラー処理などの書き方は [backend の規約](../coding-conventions/backend.md)、機能ごとの処理は各機能の内部仕様（[商品モニタリング](../../features/product-monitoring/internal-spec.md)・[Backmarket モニタリング](../../features/backmarket-monitoring/internal-spec.md)）を参照する。

## 層

| 層 | 書くもの | 書かないもの（置く層） |
| --- | --- | --- |
| controller | パラメータの受け取り、対象の読み込み（`find`）、service の呼び出し、job の投入、1つの model への単純な読み取り（`order` など）、応答の組み立て。OIDC のログイン・ログアウトとトークンの更新 | 入力の検証と正規化（service の Writer）、複数の条件を組み合わせる読み取りと集計（service）、トランザクション（service） |
| model | 関連、scope、属性の既定値、DB の制約に対応する `validates`（`presence` など） | 入力の形式・上限・選択肢の検証と正規化（service の Writer）、表示用の整形（controller）、業務の手順（service） |
| service | 業務の手順。入力の検証・正規化と保存、条件の判定、複数の条件を組み合わせる読み取り、外部サイトからの取得と保存、通知の送信、集計 | HTTP の入出力とセッション（controller）、非同期実行の設定（job） |
| job | 非同期実行の入口。対象を読み直して service を呼ぶ。定期起動では、対象を選んで対象ごとの job を積む | 取得・保存・通知・集計の処理の本体（service） |

API の controller は認証も認可もしない。会員ごとの権限分離が無いことは [認証基盤の構成](../auth-provider/architecture.md#会員登録とログイン) に書く。

## 呼び出しの向き

```mermaid
flowchart LR
  controller --> service
  controller --> model
  controller --> job
  job --> service
  service --> model
  service --> job
```

controller・job が service を呼び、service が model を読み書きする。service は、取得の続きを非同期にするときだけ job を積む。model からほかの層は呼ばない。

## 代表コード

| 何の例か | ファイル |
| --- | --- |
| パラメータを受け取り、Writer を呼んで応答を返すだけの controller | [`excluded_sellers_controller.rb`](../../../volumes/backend/app/controllers/api/v1/product_monitoring/excluded_sellers_controller.rb) |
| OIDC のトークンの更新を controller の concern に置く | [`oidc_token_control.rb`](../../../volumes/backend/app/controllers/concerns/oidc_token_control.rb) |
| 関連・既定値・DB の制約に対応する `validates` だけを持つ model | [`crawl_setting.rb`](../../../volumes/backend/app/models/product_monitoring/crawl_setting.rb) |
| 入力の検証と正規化をまとめ、条件外の収集結果の削除と同じトランザクションで保存する Writer | [`crawl_setting/writer.rb`](../../../volumes/backend/app/services/product_monitoring/crawl_setting/writer.rb) |
| 取得・保存・通知の手順を持つ service | [`crawling/syncer.rb`](../../../volumes/backend/app/services/backmarket_monitoring/crawling/syncer.rb) |
| 対象を読み直して service を呼ぶだけの job | [`crawling/sync_job.rb`](../../../volumes/backend/app/sidekiq/backmarket_monitoring/crawling/sync_job.rb) |
