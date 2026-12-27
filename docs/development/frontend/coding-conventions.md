# frontend のコーディング規約

## レイヤー

| レイヤー | 書くもの | 書かないもの（置くレイヤー） |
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

page と component は、api のうち server action と型だけを使う。HTTP を呼ぶのは api だけである。共通部品からはほかのレイヤーを呼ばない。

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

- HTTP は `lib/http-client.ts` の `http` で呼ぶ。
- request・response の型は、`features/<機能>/api/types.ts` で、OpenAPI から生成した型に `lib/api-schema.ts` の `ApiSchema<'<namespace>.<モデル>'>` で名前を付ける。`lib/http-client` がキーを snake_case と camelCase の間で変換するので、`ApiSchema` は OpenAPI の型のキーを camelCase にする。
- クエリパラメータの型は、`ApiQuery<'<operationId>'>`（`<interface>_<操作>`。`Monitors_crawlResults` など）で付ける。
- server action は `api/actions.ts` に置き、更新の後に `lib/revalidate-paths.ts` の `revalidatePaths` で画面を再検証する。再検証する path は `actions.ts` に書く。
- component・hook からは `api/actions.ts` の server action と `api/types.ts` の型だけを使い、リソースごとのファイルや `lib/http-client.ts` を直接呼ばない。

## エラー表示

- page で API の取得に失敗したら例外を投げ、`app/error.tsx` の画面で再試行を案内する。
- 取得できて対象が0件のときは、取得の失敗と区別して、0件であることを表示する。

## 読み込み中とモーダル

- 画面の読み込み中は、機能ごとの `app/<機能>/loading.tsx` で、Layout・タブと `components/ui/PageLoading.tsx` を出す。
- モーダルは Mantine の `Modal` で開く。フォーカスがモーダルの中に留まり、Esc と背景のクリックで閉じ、閉じた後は開いたボタンへフォーカスが戻る。閉じるボタンには `closeButtonProps` で `aria-label='閉じる'` を付ける。
- `Modal` は閉じている間も描いておき、`opened` で開閉する。`opened` を true にして描き始めると、閉じた後にフォーカスが戻らない。フォームの入力の状態は `Modal` の中の component に持たせると、閉じると消え、開くたびに初期値から始まる。例は `MonitorFormModal.tsx` である。
- 失敗はトーストでなく、モーダルの中に `role='alert'` で出す。
- 行やカードの操作は、Mantine の `Menu` に `ActionIcon` の「…」ボタンを付けて出す。例は `components/ui/SettingRowMenu.tsx` である。

## スタイル

Tailwind のユーティリティを className に書かず、上から順に、書ける最初の方法で書く。

1. Mantine の部品と、その props（`Group`・`Stack`・`SimpleGrid`・`Text`・`Title`・`VisuallyHidden` など）
2. style props（`p`・`w`・`miw`・`flex`・`fz`・`fw`・`c`・`opacity`・`pos` など）。効くのは部品の root だけである
3. props の無い 1 つのプロパティは `style`（`style={{ fontVariantNumeric: 'tabular-nums' }}`）
4. 子要素へのセレクター、疑似クラス、breakpoint ごとの組み替えは CSS Modules

### 並びと余白

| Tailwind | Mantine |
| --- | --- |
| `flex items-center gap-2` | `<Group gap='xs' wrap='nowrap'>`（Group は既定で折り返し、縦は中央、gap は `md`） |
| `flex flex-wrap justify-between` | `<Group justify='space-between'>` |
| `flex flex-col gap-3`・`space-y-3` | `<Stack gap='sm'>` |
| `flex flex-col sm:flex-row` | `<Flex direction={{ base: 'column', sm: 'row' }}>` |
| `grid grid-cols-2 sm:grid-cols-3 gap-3` | `<SimpleGrid cols={{ base: 2, sm: 3 }} spacing='sm'>` |
| `flex items-center justify-center` | `<Center>` |
| `flex-1`・`shrink-0`・`min-w-0`・`w-full` | `flex={1}`・`flex='none'`・`miw={0}`・`w='100%'` |

- 余白と gap は、Tailwind の目盛り（1 = 4px）を次の名前にする。合う名前が無いものは数値（px）で書く（`gap={4}`）。

  | Tailwind | `2` | `3` | `4` | `5` | `8` |
  | --- | --- | --- | --- | --- | --- |
  | Mantine | `xs`（10px） | `sm`（12px） | `md`（16px） | `lg`（20px） | `xl`（32px） |

- `a` の `href` のように要素の属性を渡して並べるときは、polymorphic な `Flex`・`Box` を `component` で使う。`Group`・`Stack` は polymorphic でなく、要素の属性を型で受けない。
- `component={Link}` や `renderRoot` を渡す部品は Client Component に置く。Server Component から渡すとページが落ちる。

### レスポンシブ

`lib/theme.ts` で `theme.breakpoints` を Tailwind と同じ値にしてあるので、Tailwind の接頭辞と同じ名前を使う。Mantine の既定の値（`sm` = 768px など）は使わない。

| 名前 | 幅 | CSS Modules の media query |
| --- | --- | --- |
| `sm` | 640px | `(min-width: 40em)` / `(max-width: 39.99em)` |
| `md` | 768px | `(min-width: 48em)` / `(max-width: 47.99em)` |
| `lg` | 1024px | `(min-width: 64em)` / `(max-width: 63.99em)` |
| `xl` | 1280px | `(min-width: 80em)` / `(max-width: 79.99em)` |

| Tailwind | Mantine |
| --- | --- |
| `px-2 sm:px-4` | `px={{ base: 'xs', sm: 'md' }}` |
| `max-lg:text-sm`（lg 未満だけ変える） | `fz={{ base: 'sm', lg: 'md' }}`（`base` に lg 未満の値、`lg` に元の値を書く） |
| `hidden lg:block` | `visibleFrom='lg'` |
| `lg:hidden` | `hiddenFrom='lg'` |

- `size` は responsive にできないので、文字の大きさを変えるときは `fz` を使う。
- 一覧の行のように数の多い要素には、responsive な style props を付けず CSS Modules に書く。Mantine の公式は、多い要素では遅くなるとしている。

### 文字

| Tailwind | Mantine |
| --- | --- |
| `text-xs`・`text-sm`・`text-base`・`text-lg`・`text-xl` | `Text` の `size='xs'`〜`'xl'`（`base` は `md`）。Text 以外は `fz` |
| 見出し（`card-title`・`text-2xl` など） | `<Title order={1} size='h3'>`。order は文書の見出しの階層、size は見た目 |
| `font-medium`・`font-semibold`・`font-bold` | `fw={500}`・`fw={600}`・`fw={700}` |
| `truncate`・`line-clamp-3` | `truncate`・`lineClamp={3}` |
| `whitespace-nowrap` | `Text`・`Title` は `textWrap='nowrap'`、ほかは `style={{ whiteSpace: 'nowrap' }}` |
| `break-words`・`wrap-break-word`・`break-all` | `style={{ overflowWrap: 'break-word' }}`・`style={{ wordBreak: 'break-all' }}` |
| `text-right` | `ta='right'` |
| 補足の文字を薄くする `opacity-60`・`text-base-content/70` | `c='dimmed'` |
| 画像などを薄くする `opacity-50` | `opacity={0.5}` |

### props で書けないもの

| Tailwind | Mantine |
| --- | --- |
| `sr-only` | `<VisuallyHidden>` |
| `aspect-square` | `style={{ aspectRatio: 1 }}`。`AspectRatio` は要素が 1 つ増え、親が flex だと幅が縮む |
| svg の `size-5`・`text-gray-500` | 属性の `width={20} height={20}`。色も付けるなら `<Box component='svg' w={20} h={20} c='gray.6'>` |
| `next/image` の `object-contain` | `<Image component={NextImage} fit='contain'>` |
| `*:p-0`・`[&>section]:py-5`・表の行をカードに組み替える `max-lg:grid` | CSS Modules |

- CSS Modules は部品と同じディレクトリに `<部品名>.module.css` で置き、Mantine の部品の内側の要素には `classNames` で付ける。値には Mantine の CSS 変数（`var(--mantine-spacing-sm)`・`var(--mantine-radius-default)`・`var(--mantine-color-default-border)`）を使う。

  ```css
  @media (max-width: 63.99em) {
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      padding: var(--mantine-spacing-sm);
      border: 1px solid var(--mantine-color-default-border);
      border-radius: var(--mantine-radius-default);

      & > td {
        padding: 0;
      }
    }
  }
  ```

- `postcss-preset-mantine` と `postcss-simple-vars` は入れない。公式でも任意とされ、breakpoint の変数は theme とつながらない静的な値なので、上の表の値を直接書くのと変わらない。色はダーク固定で `light-dark()` も使わない。

### Tailwind を外したあとの素のタグ

Tailwind を外すと、素のタグの初期化（preflight）も外れる。`p`・`h1`〜`h6`・`figure`・`ul`・`dl` の margin、`ul` の点、`a` の色と下線が戻るので、className を外すときに次のように書く。

- 文字は `Text`・`Title` で描く。どちらも margin を 0 にする。
- `figure`・`ul`・`dl` を `Box`・`Flex` で描くときは `m={0}` を付ける（`ul` は `p={0}` と `style={{ listStyle: 'none' }}` も）。
- 領域を囲むリンクは `c='inherit'` と `td='none'` を付ける。

## テスト

### 道具と置き場所

- Vitest・React Testing Library・jsdom を使い、関数と同期 component、Client Component の振る舞いを検証する。
- テストは `tests/` 配下に、対象の実装と同じディレクトリ構造で `*.test.ts` / `*.test.tsx` として置く。例: `features/backmarket-monitoring/components/WatchTargetsTable.tsx` に対して `tests/features/backmarket-monitoring/components/WatchTargetsTable.test.tsx`。
- `describe` / `it` / `expect` / `vi` は `vitest` から明示的に import する。`@/` エイリアスはアプリと同じ `tsconfig.json` を参照する。
- 共通の setup は `tests/setup.ts` に置き、DOM matcher の登録、テストごとの DOM の cleanup、jsdom に無いブラウザの API（Mantine が使う `matchMedia`・`ResizeObserver` など）の代わりを置く。Next.js の API を一括でモックせず、必要な依存だけ各テストで制御する。

### 書き方

- UI は role・表示文言を使って検証し、操作には `@testing-library/user-event` を使う。
- Mantine の部品を使う component は、`@testing-library/react` の `render` でなく `tests/render.tsx` の `render` で描画する。Mantine の部品は `MantineProvider` の中でしか描けないため、この `render` がアプリと同じ theme の `MantineProvider` で包む。`env='test'` を渡すので、transition と portal は無効になる。
- nuqs の URL state を操作する component は `NuqsTestingAdapter` で包み、クエリの更新を検証する。例は `tests/features/product-monitoring/components/CrawlResultSearch.test.tsx` である。
- 実ネットワークや DB へ接続しない。通信が要るテストでは、その境界をモックする。
- 共通の HTTP クライアントは、ブラウザ側の `fetch` とサーバー側の `http` / `https` を分けて検証する。サーバー側のテストはファイル先頭の `// @vitest-environment node` で Node 環境を指定する。
- server action は API の関数も実行し、HTTP の境界と `next/cache` をモックして、リクエストと画面の再検証を確かめる。
- フォームは実際の入力・送信を通して、必須項目、送信データ、成功時の終了、失敗時の入力の保持を確かめる。

### 対象外

非同期 Server Component、実ブラウザ上の画面遷移、OIDC 認証は対象外である。これらを検証する E2E の基盤は無い。

## 代表コード

レイヤーの書き分けや置き場所に迷ったら、次のコードを見本にできる。

| 何の例か | ファイル |
| --- | --- |
| server action で取得し、取得失敗で例外を投げ、layout と component を組み立てる page | [`monitors/page.tsx`](../../../volumes/frontend/app/product-monitoring/monitors/page.tsx) |
| server action と型だけを使う component | [`MonitorList.tsx`](../../../volumes/frontend/features/product-monitoring/components/MonitorList.tsx) |
| `lib/http-client.ts` で BFF を呼ぶ、リソースごとの api | [`watchTargets.ts`](../../../volumes/frontend/features/backmarket-monitoring/api/watchTargets.ts) |
| 更新の後に画面を再検証する server action | [`actions.ts`](../../../volumes/frontend/features/backmarket-monitoring/api/actions.ts) |
| 全機能が使う HTTP クライアント | [`http-client.ts`](../../../volumes/frontend/lib/http-client.ts) |
| Tailwind を使わず、Mantine の部品・style props・`style` で書いた component | [`CrawlResultCard.tsx`](../../../volumes/frontend/features/product-monitoring/components/CrawlResultCard.tsx) |
