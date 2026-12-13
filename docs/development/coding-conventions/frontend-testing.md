# frontend のテストの規約

frontend のテストを書く開発者と AI エージェント向けに、テストの置き場所・書き方・対象範囲を定める。

説明文の書き方は [共通の規約](common.md#テストの説明文)、実行・watch・カバレッジの計測は [テスト](../testing.md#frontend-のテスト) を参照する。

## 道具と置き場所

- Vitest・React Testing Library・jsdom を使い、関数と同期 component、Client Component の振る舞いを検証する。
- テストは `tests/` 配下に、対象の実装と同じディレクトリ構造で `*.test.ts` / `*.test.tsx` として置く。例: `features/backmarket-monitoring/components/WatchTargetsTable.tsx` に対して `tests/features/backmarket-monitoring/components/WatchTargetsTable.test.tsx`。
- `describe` / `it` / `expect` / `vi` は `vitest` から明示的に import する。`@/` エイリアスはアプリと同じ `tsconfig.json` を参照する。
- 共通の setup は `tests/setup.ts` に置き、DOM matcher の登録とテストごとの DOM の cleanup を行う。Next.js の API を一括でモックせず、必要な依存だけ各テストで制御する。

## 書き方

- UI は role・表示文言を使って検証し、操作には `@testing-library/user-event` を使う。
- nuqs の URL state を操作する component は `NuqsTestingAdapter` で包み、クエリの更新を検証する。例は `tests/features/product-monitoring/components/CrawlResultSearch.test.tsx` である。
- 実ネットワークや DB へ接続しない。通信が要るテストでは、その境界をモックする。
- 共通の HTTP クライアントは、ブラウザ側の `fetch` とサーバー側の `http` / `https` を分けて検証する。サーバー側のテストはファイル先頭の `// @vitest-environment node` で Node 環境を指定する。
- server action は API の関数も実行し、HTTP の境界と `next/cache` をモックして、リクエストと画面の再検証を確かめる。
- フォームは実際の入力・送信を通して、必須項目、送信データ、成功時の終了、失敗時の入力の保持を確かめる。

## 対象外

非同期 Server Component、実ブラウザ上の画面遷移、OIDC 認証は対象外である。これらを検証する E2E の基盤は無い。
