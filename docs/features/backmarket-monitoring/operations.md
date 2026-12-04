# Backmarket モニタリングのオペレーション

Backmarket モニタリングを操作・運用する人向けの手順。開発環境はホストのリポジトリルートから[開発の文書](../../development/README.md)に沿って起動し、DB を準備する。画面と通知の振る舞いは[外部仕様](external-spec.md)、エンドポイントは[API スキーマ（TypeSpec）](../../../volumes/api-schema/backmarket-monitoring.tsp)を参照する。

## 全体の流れ

```mermaid
sequenceDiagram
    actor user as 利用者
    participant target as 収集設定
    participant crawl as 取得
    participant api as Backmarket の検索 API
    participant discord as Discord
    user->>target: 出品者ページの URL とモデルを登録
    loop 収集設定ごとの取得間隔
        crawl->>api: 出品者とモデルで出品を取得
        crawl->>crawl: 前回と違う出品を保存
        crawl->>discord: 値下がり・入荷を通知
    end
    user->>crawl: 収集結果の画面で確認
```

利用者は収集設定を登録し、収集結果の画面で確認する。取得と通知は自動で動き、画面から手動で取得する操作は無い。

## 画面と確認できること

サイドバーの「Backmarket モニタリング」から入り、画面上部のタブ（収集結果・収集設定）で切り替える。

| 画面 | パス | 確認できること | できる操作 |
| --- | --- | --- | --- |
| 収集結果 | `/backmarket-monitoring` | 収集設定ごとの、在庫のある出品（安い順） | 収集設定の編集 |
| 収集設定 | `/backmarket-monitoring/watch-targets` | 収集設定の名前・出品者ページの URL・モデル・取得間隔・有効 | 追加・編集・複製・削除 |

## 収集設定を登録する

1. Backmarket で出品者ページ（商品ページの出品者名から開く。`https://www.backmarket.co.jp/ja-jp/s/...`）を開き、URL を控える。「取り扱い商品」でモデルを絞ったときの「モデル」の名前（例: `Mac Studio`）も控える。
2. 収集設定の画面で「収集設定を追加」を押す。
3. 名前、出品者ページの URL、モデル（カンマか改行で区切る）を入れ、「取得間隔」を選んで、「登録」を押す。取得間隔の選択肢は[外部仕様](external-spec.md#収集設定の取得間隔)を参照する。
4. 次の定期取得の後、収集結果の画面に出る。初回の取得では通知しないので、登録直後に通知が来なくても異常ではない（[通知](external-spec.md#通知)）。

取得を止めるときは、収集設定の「…」から「編集」を開き、「有効」を外して「更新」を押す。**削除すると収集結果も消える**ので、履歴を残すなら無効にする。

## 通知先を設定する

通知先は環境変数 `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL` に Discord の Webhook URL を設定する。ローカルではリポジトリルートの `.env` に書き、`just up`（[ローカル環境の起動と状態確認](../../development/operations/local-environment.md)）で backend の各コンテナを作り直す。未設定か、`https://discord.com/api/webhooks/` で始まらない値なら通知しない。

## 取得と通知の失敗に気づく

取得は、Backmarket が自社の画面のために公開している検索 API に依存する。公式に提供された API ではないので、予告なく変わり得る。通知は送信に失敗しても画面に出ない。ローカルでは `just logs`、本番では [本番ログの調査](../../development/operations/production-logs.md) の手順で、次の文字列を検索する。

| 症状 | ログの文字列 | 考えられる原因 |
| --- | --- | --- |
| 取得が毎回失敗する | `BackmarketMonitoring::Crawling::SyncJob` の失敗、`Backmarket returned` | 検索 API の受け方の変更（ダミーの認証情報やヘッダーを受け付けない）、Cloudflare の強化、プロキシの枯渇 |
| 収集結果が増えない | `returned no listings` | facet 名（`merchant_id`・`model_clean`）の変更、モデル名の変更、出品者がモデルをすべて取り下げた |
| 取得はできるが失敗する | `Search response`、`Unparsable` | 応答の項目名（`listingID`・`stockRaw` など）の変更 |
| 通知が届かない | `Discord notification failed` | Webhook の削除、Discord の障害 |

出品者ページで同じ出品者・モデルの一覧を開き、出品があるのに 0 件が続くなら、検索 API の変更を疑う。
