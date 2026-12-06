# コーディング規約

backend・frontend・Provider のコードを書く開発者と AI エージェント向けに、命名・配置・コメント・テスト・エラー処理の決まりを定める。

どの層に何を書くかは [backend の層の責務](backend/architecture.md)・[frontend の層の責務](frontend/architecture.md) を参照する。「共通」はすべてのアプリに、「backend」「frontend」はそのアプリにだけ当てはまる。

## 共通

### 機能の名前

- 機能ごとに英語の名前を一つ決め、backend の名前空間とテーブル名、frontend のディレクトリ名に同じ名前を使う。商品モニタリングは `ProductMonitoring::`・`product_monitoring_`・`product-monitoring/`、Backmarket モニタリングは `BackmarketMonitoring::`・`backmarket_monitoring_`・`backmarket-monitoring/` である。
- 機能どうしはコードを参照しない。同じ処理が要るときも、それぞれの機能に持つ。frontend で機能をまたいで使うものは、機能の外（`components/ui/`・`lib/`）に置く。

### コメント

- コメントには、コードを読んでも分からない理由（外部仕様の制約、回避策、一見おかしく見える判断の根拠）だけを1行で書く。
- コードの言い換え、経緯・変更履歴、docs や PR 本文にある説明、セクションの区切り、使っていないコードのコメントアウトは書かない。

| 書く | 書かない |
| --- | --- |
| `# WAF（SiteGuard）が古い User-Agent を HTTP 500 で拒否するため、新しい User-Agent で取得する` | `# 送信できたら true を返す`（戻り値の言い換え） |
| `// 初期値には入力欄の maxLength が効かないため、name 列の上限 255 文字に収める` | `## associations ##`（セクションの区切り） |

### テストの説明文

- RSpec の `describe`・`context`・`it`・`shared_examples` と、Vitest の `describe`・`it`・`test` の説明文は日本語で書く。クラス・モジュール・メソッド・関数・コンポーネントを指す `describe` はそのまま使う。
- `it`・`test` は振る舞いを「〜こと」で終え、RSpec の `context` は「〜とき」「〜場合」で条件を表す。コード上の識別子や HTTP ステータスはそのまま使ってよい。

## backend

### 置き場所と名前

| 種類 | 置き場所 | 名前 |
| --- | --- | --- |
| API の controller | `app/controllers/api/v1/<機能>/` | `Api::V1::<機能>::<リソースの複数形>Controller`。リソースごとに1つ置き、`Api::ApplicationController` を継承する |
| OIDC のログインの controller | `app/controllers/` | `SessionsController`。`ApplicationController` を継承し、トークンの扱いは concern の `OidcTokenControl` に置く |
| model | `app/models/<機能>/` | `<機能>::<モデル>` |
| 入力の検証と保存 | `app/services/<機能>/<モデル>/` | `<機能>::<モデル>::Writer` |
| 条件の判定 | `app/services/<機能>/<モデル>/` | `<機能>::<モデル>::Matcher` |
| 複数の条件を組み合わせる読み取り | `app/services/<機能>/search/` | `<機能>::Search::<読み取るもの>` |
| 外部サイトからの取得と保存 | `app/services/<機能>/crawling/` | `<機能>::Crawling::` の下で、取得を `Crawler`、応答の解析を `Parser`、保存を `Syncer`、接続を `Client`・`Proxy` に分ける |
| 通知の送信 | `app/services/<機能>/notification/` | `<機能>::Notification::<通知するもの>Notifier`。送信先への接続は `DiscordWebhook` に分ける |
| 集計 | `app/services/<機能>/aggregation/` | `<機能>::Aggregation::<集計するもの>` |
| job | `app/sidekiq/<機能>/` | 呼ぶ service と同じ名前空間に `<処理>Job` で置く。定期起動で対象ごとの job を積む job は `Enqueue<積む job>` にする |

- 手順を一つ持つ service は、クラスメソッドの `call` を入口にし、`new(...).call` に委ねる。
- job は `Sidekiq::Job` を include して書く。ActiveJob（`app/jobs`）は使わない。

### controller

- パラメータは `params.permit`・`params.expect` で受け取る。
- 応答は `render json:` に、model や service の結果を `as_json` で組み立てて渡す。jbuilder のビューは使わない。

### job

- queue は job ごとに分け、名前はクラス名を snake_case にして `Crawling`・`Notification`・`Aggregation` の段を除いて作る（`ProductMonitoring::Crawling::Mercari::ListPage::SyncJob` なら `product_monitoring_mercari_list_page_sync_job`、`BackmarketMonitoring::Crawling::SyncJob` なら `backmarket_monitoring_sync_job`）。Sidekiq のダッシュボードや Datadog で job を見分けるためである。queue を足したら、処理するプロセスの `config/sidekiq/*.yml` にも足す。
- queue・再試行の回数・重ねて実行しない設定（`lock`）は `sidekiq_options` に、実行時間の上限は `perform` の中の `Timeout.timeout` に書く。
- 引数には id など JSON にできる値だけを渡し、`perform` で対象を読み直す。対象が消えていたら何もせずに終える。

### エラー処理

- 入力が不正なとき、Writer は利用者に見せる日本語の文言を付けて `ArgumentError` を投げる。controller は `rescue_from ArgumentError` で、その文言を 400 の応答に入れる。
- それ以外の例外は `Api::ApplicationController` の `rescue_from` に任せる。`ActiveRecord::RecordInvalid` は 400、`ActiveRecord::RecordNotUnique` は 409、`ActiveRecord::RecordNotFound` は 404、ほかの例外は BugSnag に送って 503 を返す。

## frontend

### 置き場所と名前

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

### API の呼び出し

- HTTP は `lib/http-client.ts` の `http` で呼ぶ。request・response の型は [API スキーマ](api-schema.md) の手順で、出力した OpenAPI の型から付ける。
- server action は `api/actions.ts` に置き、更新の後に `lib/revalidate-paths.ts` の `revalidatePaths` で画面を再検証する。再検証する path は `actions.ts` に書く。
- component・hook からは `api/actions.ts` の server action と `api/types.ts` の型だけを使い、リソースごとのファイルや `lib/http-client.ts` を直接呼ばない。

### エラー表示

- page で API の取得に失敗したら例外を投げ、`app/error.tsx` の画面で再試行を案内する。
- 取得できて対象が0件のときは、取得の失敗と区別して、0件であることを表示する。

### 読み込み中とモーダル

- 画面の読み込み中は、機能ごとの `app/<機能>/loading.tsx` で、Layout・タブと `components/ui/PageLoading.tsx` を出す。
- モーダルは `components/ui/ScrollableModalBox.tsx` の `ScrollableModal` で開く。`<dialog>` の `showModal` で開くので、フォーカスがモーダルの中に留まり、Esc で閉じる。失敗はトーストでなく、モーダルの中に `role='alert'` で出す。

### テスト

- Vitest・React Testing Library・jsdom を使い、関数と同期 component、Client Component の振る舞いを検証する。
- テストは `tests/` 配下に、対象の実装と同じディレクトリ構造で `*.test.ts` / `*.test.tsx` として置く。例: `features/backmarket-monitoring/components/WatchTargetsTable.tsx` に対して `tests/features/backmarket-monitoring/components/WatchTargetsTable.test.tsx`。
- `describe` / `it` / `expect` / `vi` は `vitest` から明示的に import する。`@/` エイリアスはアプリと同じ `tsconfig.json` を参照する。
- UI は role・表示文言を使って検証し、操作には `@testing-library/user-event` を使う。
- 共通の setup は `tests/setup.ts` に置き、DOM matcher の登録とテストごとの DOM の cleanup を行う。Next.js の API を一括でモックせず、必要な依存だけ各テストで制御する。
- nuqs の URL state を操作する component は `NuqsTestingAdapter` で包み、クエリの更新を検証する。例は `tests/features/product-monitoring/components/CrawlResultSearch.test.tsx` である。
- 実ネットワークや DB へ接続しない。通信が要るテストでは、その境界をモックする。
- 共通の HTTP クライアントは、ブラウザ側の `fetch` とサーバー側の `http` / `https` を分けて検証する。サーバー側のテストはファイル先頭の `// @vitest-environment node` で Node 環境を指定する。
- server action は API の関数も実行し、HTTP の境界と `next/cache` をモックして、リクエストと画面の再検証を確かめる。
- フォームは実際の入力・送信を通して、必須項目、送信データ、成功時の終了、失敗時の入力の保持を確かめる。
- 非同期 Server Component、実ブラウザ上の画面遷移、OIDC 認証は対象外である。これらを検証する E2E の基盤は無い。

実行・watch・カバレッジの計測は [テスト](testing.md) を参照する。
