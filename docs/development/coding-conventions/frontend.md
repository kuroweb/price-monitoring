# frontend のコーディング規約

frontend のコードを書く開発者と AI エージェント向けに、置き場所・名前、API の呼び出し、エラー表示、読み込み中とモーダルの決まりを定める。

どの層に何を書くかは [frontend の層の責務](../frontend/architecture.md)、テストの書き方は [frontend のテストの規約](frontend-testing.md) を参照する。

## 置き場所と名前

- 画面は `app/<機能>/` の `page.tsx` を入口にし、機能の中の画面はそのサブパスに置く。
- 機能のコードは `features/<機能>/` に置き、中を種類で分ける。

| ディレクトリ | 置くもの | ファイル名 |
| --- | --- | --- |
| `api/` | request・response の型（`types.ts`）、リソースごとの HTTP の呼び出し、server action と再検証（`actions.ts`） | リソースは camelCase（`watchTargets.ts`） |
| `components/` | 画面の部品 | PascalCase（`MonitorList.tsx`） |
| `hooks/` | 画面の部品が使う hook | `use` で始める camelCase（`useCrawlResultActions.ts`） |
| `lib/` | 機能の中だけで使う小さな関数と定数。タブの項目は `tabs.ts` に置く | camelCase |

- 機能に依らない部品は `components/ui/`、全画面に共通の枠（ヘッダー・サイドバー）は `components/layouts/`、機能に依らない関数は `lib/` に置く。
- 画面の状態は component の state と hook に持たせ、React の Context は使わない。

## API の呼び出し

- HTTP は `lib/http-client.ts` の `http` で呼ぶ。request・response の型は、出力した OpenAPI の型から [API スキーマの規約](api-schema.md#frontend-の型) のとおりに付ける。
- server action は `api/actions.ts` に置き、更新の後に `lib/revalidate-paths.ts` の `revalidatePaths` で画面を再検証する。再検証する path は `actions.ts` に書く。
- component・hook からは `api/actions.ts` の server action と `api/types.ts` の型だけを使い、リソースごとのファイルや `lib/http-client.ts` を直接呼ばない。

## エラー表示

- page で API の取得に失敗したら例外を投げ、`app/error.tsx` の画面で再試行を案内する。
- 取得できて対象が0件のときは、取得の失敗と区別して、0件であることを表示する。

## 読み込み中とモーダル

- 画面の読み込み中は、機能ごとの `app/<機能>/loading.tsx` で、Layout・タブと `components/ui/PageLoading.tsx` を出す。
- モーダルは `components/ui/ScrollableModalBox.tsx` の `ScrollableModal` で開く。`<dialog>` の `showModal` で開くので、フォーカスがモーダルの中に留まり、Esc で閉じる。失敗はトーストでなく、モーダルの中に `role='alert'` で出す。
