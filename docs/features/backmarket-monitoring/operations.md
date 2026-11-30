# Backmarket モニタリングの操作

オペレーション。Backmarket モニタリングを操作する人向けの手順だけを書く。開発環境はホストのリポジトリルートから[ローカル開発](../../development/README.md)に沿って起動し、DB を準備する。画面と通知の振る舞いは[外部仕様](external-spec.md)、エンドポイントは[API](api.md)を参照する。

## 全体の流れ

```mermaid
sequenceDiagram
    actor user as 利用者
    participant target as 監視対象
    participant crawl as 取得
    participant site as Backmarket
    participant discord as Discord
    user->>target: 商品ページの URL を登録
    loop 8〜23時台の15分ごと
        crawl->>site: 有効な監視対象の商品ページを取得
        crawl->>crawl: 前回と違えば取得結果を保存
        crawl->>discord: 値下がり・在庫復活を通知
    end
    user->>crawl: 取得結果の画面で確認
```

利用者は監視対象を登録し、取得結果の画面で確認する。取得と通知は自動で動き、画面から手動で取得する操作は無い。

## 画面と確認できること

| 画面 | パス | 確認できること | できる操作 |
| --- | --- | --- | --- |
| 取得結果 | `/backmarket-monitoring` | 監視対象ごとの新しい取得結果（最大5件） | 監視対象の編集 |
| 監視対象 | `/backmarket-monitoring/watch-targets` | 監視対象の名前・URL・有効 | 追加・編集・複製・削除 |

旧パスの `/backmarket` と `/admin/backmarket` は、それぞれ上の画面へ転送する。

## 監視対象を登録する

1. 監視対象の画面で「監視対象を追加」を押す。
2. 名前と、Backmarket の商品ページの URL（`https://www.backmarket.co.jp/ja-jp/p/...`）を入れ、「登録」を押す。
3. 次の取得（8〜23時台の15分ごと）の後、取得結果の画面に出る。

取得を止めるときは、監視対象の「…」から「編集」を開き、「有効」を外して「更新」を押す。**削除すると取得結果も消える**ので、履歴を残すなら無効にする。

## 通知先を設定する

通知先は環境変数 `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL` に Discord の Webhook URL を設定する。ローカルではリポジトリルートの `.env` に書き、`docker compose up -d` で backend の各コンテナを作り直す。未設定なら通知しない。
