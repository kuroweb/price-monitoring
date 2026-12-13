# frontend の層の責務

frontend を変更する開発者向けに、page・layout・component・api・共通部品の各層に書くものと書かないものを定める。

置き場所・名前・エラー表示などの書き方は [frontend の規約](../coding-conventions/frontend.md)、テストの書き方は [frontend のテストの規約](../coding-conventions/frontend-testing.md)、画面ごとの振る舞いは各機能の外部仕様（[商品モニタリング](../../features/product-monitoring/external-spec.md)・[Backmarket モニタリング](../../features/backmarket-monitoring/external-spec.md)）を参照する。

## 層

| 層 | 書くもの | 書かないもの（置く層） |
| --- | --- | --- |
| page（`app/`） | 画面の入口。search params の受け取り、server action でのデータの取得、取得失敗時の例外、layout と component の組み立て | 画面の部品と状態（component）、HTTP の呼び出し（api） |
| layout（`components/layouts/`） | 全画面に共通の枠（ヘッダー・サイドバー）。ヘッダーのログイン状態の表示には auth 機能の component を使う | 画面ごとの部品と状態（component） |
| component（`features/<機能>/components/`・`hooks/`） | 画面の部品、その画面だけの状態、server action の呼び出し | HTTP の呼び出しと再検証（api）、API の path |
| api（`features/<機能>/api/`） | BFF との通信。request・response の型、HTTP の呼び出し、server action と再検証 | 画面の表示や状態の都合の処理（component） |
| 共通部品（`components/ui/`・`lib/`） | 機能に依らない部品、HTTP クライアントと再検証の関数 | 機能ごとの条件分岐（component） |

## 呼び出しの向き

```mermaid
flowchart LR
  page --> layout
  page --> component
  page --> api
  layout --> component
  component --> api
  layout --> common["共通部品"]
  component --> common
  api --> common
```

page と component は、api のうち server action と型だけを使う。HTTP を呼ぶのは api だけである。共通部品からはほかの層を呼ばない。

## 代表コード

| 何の例か | ファイル |
| --- | --- |
| server action で取得し、取得失敗で例外を投げ、layout と component を組み立てる page | [`monitors/page.tsx`](../../../volumes/frontend/app/product-monitoring/monitors/page.tsx) |
| server action と型だけを使う component | [`MonitorList.tsx`](../../../volumes/frontend/features/product-monitoring/components/MonitorList.tsx) |
| `lib/http-client.ts` で BFF を呼ぶ、リソースごとの api | [`watchTargets.ts`](../../../volumes/frontend/features/backmarket-monitoring/api/watchTargets.ts) |
| 更新の後に画面を再検証する server action | [`actions.ts`](../../../volumes/frontend/features/backmarket-monitoring/api/actions.ts) |
| 全機能が使う HTTP クライアント | [`http-client.ts`](../../../volumes/frontend/lib/http-client.ts) |
