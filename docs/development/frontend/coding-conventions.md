# frontend のコーディング規約

## レイヤー

| レイヤー | 書くもの | 書かないもの（置くレイヤー） |
| --- | --- | --- |
| page（`app/`） | 画面の入口。search params の受け取り、最初の表示に使うデータの取得、取得失敗時の例外、layout と component の組み立て | 画面の部品と状態（component）、HTTP の呼び出し（api） |
| layout（`components/layouts/`） | 全画面に共通の枠（ヘッダー・サイドバー）。ヘッダーのログイン状態の表示には auth 機能の component を使う | 画面ごとの部品と状態（component） |
| component（`features/<機能>/components/`・`hooks/`） | 画面の部品、その画面だけの状態、api の関数の呼び出し、更新の後の画面の取り直し | HTTP の呼び出し（api）、API の path |
| api（`features/<機能>/api/`） | BFF との通信。request・response の型、HTTP の呼び出し | 画面の表示や状態の都合の処理（component） |
| 共通部品（`components/ui/`・`lib/`） | 機能に依らない部品、HTTP クライアント | 機能ごとの条件分岐（component） |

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

page はサーバーから、component と hook はブラウザから、同じ api の関数を呼ぶ。HTTP を呼ぶのは api だけである。server action を使わない形へ移している途中なので、残っている server action は [移行中の server action](#移行中の-server-action) に従う。共通部品からはほかのレイヤーを呼ばない。

## 置き場所と名前

- 画面は `app/<機能>/` の `page.tsx` を入口にし、機能の中の画面はそのサブパスに置く。
- 機能のコードは `features/<機能>/` に置き、中を種類で分ける。

| ディレクトリ | 置くもの | ファイル名 |
| --- | --- | --- |
| `api/` | request・response の型（`types.ts`）、リソースごとの HTTP の呼び出し | リソースは camelCase（`watchTargets.ts`） |
| `components/` | 画面の部品 | PascalCase（`MonitorList.tsx`） |
| `hooks/` | 画面の部品が使う hook | `use` で始める camelCase（`useCrawlResultActions.ts`） |
| `lib/` | 機能の中だけで使う小さな関数と定数。タブの項目は `tabs.ts` に置く | camelCase |

- 機能に依らない部品は `components/ui/`、全画面に共通の枠（ヘッダー・サイドバー）は `components/layouts/`、機能に依らない関数は `lib/` に置く。
- 画面の状態は component の state と hook に持たせ、React の Context は使わない。

## API の呼び出し

- HTTP は、`api/` のリソースごとのファイルで、`lib/http-client.ts` の `http` を使って呼ぶ。`http` は、サーバーでは `NEXT_PRIVATE_API_URL` に、ブラウザではページと同じ origin に送る。
- component・hook からは、リソースごとのファイルの関数を直接呼ぶ。`lib/http-client.ts` は直接呼ばない。
- 最初の表示に使うデータは、page がサーバーで取得する。ブラウザから取得するのは、画面を開いた後に条件やログイン状態で変わるものにする。
- Cookie が要る API の関数は、Cookie を省略できる引数で受ける。ブラウザは Cookie を自動で送るので、サーバーから呼ぶときだけ渡す。例は `features/auth/api/currentUser.ts` である。
- `http` は、API がエラーを返したときは `error` に入れて返し、API に接続できないとき（nginx / Ingress が BFF に届かず 502〜504 を返したときも含む）は例外を投げる。component・hook では両方を扱う。
- ブラウザから更新した後は、`router.refresh()` で画面を取り直す。「戻る」で表示する、訪問済みの画面も取り直される。
- request・response の型は、`features/<機能>/api/types.ts` で、OpenAPI から生成した型に `lib/api-schema.ts` の `ApiSchema<'<namespace>.<モデル>'>` で名前を付ける。`lib/http-client` がキーを snake_case と camelCase の間で変換するので、`ApiSchema` は OpenAPI の型のキーを camelCase にする。
- クエリパラメータの型は、`ApiQuery<'<operationId>'>`（`<interface>_<操作>`。`Monitors_crawlResults` など）で付ける。

### 移行中の server action

`api/actions.ts` の server action は、ブラウザから API を直接呼ぶ形へ順に移し、最後に消す。それまでは次のとおりにする。

- 新しい呼び出しは、上の決まりのとおり直接呼ぶ。`actions.ts` に関数を足さない。
- 残っているのは、page の取得、商品モニタリングの更新、ログアウトである。移すまで `actions.ts` の server action を使う。
- 商品モニタリングの更新は、`actions.ts` で `lib/revalidate-paths.ts` の `revalidatePaths` を呼んで画面を再検証する。
- 移すときは、呼び出す側を直接の呼び出しに替え、使われなくなった server action と再検証する path を同じ変更で消す。

## エラー表示

- page で API の取得に失敗したら例外を投げ、`app/error.tsx` の画面で再試行を案内する。
- 取得できて対象が0件のときは、取得の失敗と区別して、0件であることを表示する。

## サイドバーの開閉

- サイドバーは、ヘッダーの左端のボタンで開閉する。PC の幅（`md` 以上）とスマホの幅（`md` 未満）で、開閉の状態を別々に持つ。
- PC の幅では、最初は開いていて、閉じるとサイドバーを丸ごと隠し、本文を広げる。ボタンは、開いていても閉じていても「≡」にする。状態はブラウザの cookie に残し、再読み込みや画面の移動の後も同じ状態にする。`components/layouts/Layout.tsx` がサーバーで cookie を読んで最初からその状態で描くので、読み込み中に逆の状態は見えない。
- スマホの幅では、開くと本文に重なり、項目を選ぶと閉じる。ボタンは、開いているあいだ「✕」にする。状態は残さない。
- 画面は `Layout` で囲む。`Layout` は Server Component なので、Client Component の `app/error.tsx` だけは `LayoutShell` で囲む。

## 読み込み中とモーダル

- 画面の読み込み中は、機能ごとの `app/<機能>/loading.tsx` で、Layout・タブと `components/ui/PageLoading.tsx` を出す。
- モーダルは Mantine の `Modal` で開く。フォーカスがモーダルの中に留まり、Esc と背景のクリックで閉じ、閉じた後は開いたボタンへフォーカスが戻る。閉じるボタンには `closeButtonProps` で `aria-label='閉じる'` を付ける。
- `Modal` は閉じている間も描いておき、`opened` で開閉する。`opened` を true にして描き始めると、閉じた後にフォーカスが戻らない。フォームの入力の状態は `Modal` の中の component に持たせると、閉じると消え、開くたびに初期値から始まる。例は `MonitorFormModal.tsx` である。
- 失敗はトーストでなく、モーダルの中に `role='alert'` で出す。
- 行やカードの操作は、Mantine の `Menu` に `ActionIcon` の「…」ボタンを付けて出す。例は `components/ui/SettingRowMenu.tsx` である。

## スタイル

Mantine の CSS は `app/layout.tsx` で `@mantine/core/styles.layer.css` と `@mantine/notifications/styles.layer.css` を読み込む。Next.js は CSS の読み込みの順を保証しないので、Mantine の CSS を `@layer mantine` に入れ、layer の外にある CSS Modules が常に勝つようにする。

見た目は、上から順に、書ける最初の方法で書く。

1. Mantine の部品と、その props（`Group`・`Stack`・`SimpleGrid`・`Text`・`Title`・`VisuallyHidden` など）
2. style props（`p`・`w`・`miw`・`flex`・`fz`・`fw`・`c`・`opacity`・`pos` など）。効くのは部品の root だけである
3. props の無い 1 つのプロパティは `style`（`style={{ fontVariantNumeric: 'tabular-nums' }}`）
4. 子要素へのセレクター、疑似クラス、breakpoint ごとの組み替えは CSS Modules

`className` に渡すのは CSS Modules のクラスだけにする。

### 並びと余白

| 書きたいこと | 書き方 |
| --- | --- |
| 横に並べ、折り返さない | `<Group gap='xs' wrap='nowrap'>`（Group は既定で折り返し、縦は中央、gap は `md`） |
| 両端に寄せて横に並べる | `<Group justify='space-between'>` |
| 縦に積む | `<Stack gap='sm'>` |
| 狭い幅では縦、広い幅では横に並べる | `<Flex direction={{ base: 'column', sm: 'row' }}>` |
| 同じ幅の列で格子に並べる | `<SimpleGrid cols={{ base: 2, sm: 3 }} spacing='sm'>` |
| 列ごとに幅の違う格子に並べる | `<Grid gap='sm'>` と `<Grid.Col span={{ base: 12, sm: 6 }}>` |
| 中央に置く | `<Center>` |
| 残りの幅を埋める・縮めない・中身の幅で広がらない・親の幅に合わせる | `flex={1}`・`flex='none'`・`miw={0}`・`w='100%'` |
| 横にスクロールさせる | `<Box style={{ overflowX: 'auto' }}>`。最小幅を持つ表は `<TableScrollContainer minWidth={980} type='native'>` |
| `Paper`・`Card`・`Fieldset` の中を縦に積む | 中に `<Stack>` を 1 つ置く。`Paper` などは flex にならない |

- 余白と gap は、theme の名前を使う。合う名前が無いものは数値（px）で書く（`gap={4}`）。

  | 名前 | `xs` | `sm` | `md` | `lg` | `xl` |
  | --- | --- | --- | --- | --- | --- |
  | 値 | 10px | 12px | 16px | 20px | 32px |

- `section`・`header`・`ul`・`dl` などの要素で並べるときは、部品の `component` に要素の名前を渡す（`<Flex component='section' direction='column' gap='sm'>`・`<SimpleGrid component='ul'>`）。
- `a` の `href` のように要素の属性を渡して並べるときは、polymorphic な `Flex`・`Box` を `component` で使う。`Group`・`Stack`・`SimpleGrid` は polymorphic でなく、要素の属性を型で受けない。
- `component={Link}` や `renderRoot` を渡す部品は Client Component に置く。Server Component から渡すとページが落ちる。

### レスポンシブ

`lib/theme.ts` で `theme.breakpoints` を次の値にしてある。Mantine の既定の値（`sm` = 768px など）とは違う。

| 名前 | 幅 | CSS Modules の media query |
| --- | --- | --- |
| `sm` | 640px | `(min-width: 40em)` / `(max-width: 39.99em)` |
| `md` | 768px | `(min-width: 48em)` / `(max-width: 47.99em)` |
| `lg` | 1024px | `(min-width: 64em)` / `(max-width: 63.99em)` |
| `xl` | 1280px | `(min-width: 80em)` / `(max-width: 79.99em)` |

| 書きたいこと | 書き方 |
| --- | --- |
| 幅ごとに値を変える | `px={{ base: 'xs', sm: 'md' }}` |
| ある幅未満だけ値を変える | `fz={{ base: 'sm', lg: 'md' }}`（`base` にその幅未満の値、breakpoint に元の値を書く） |
| ある幅以上だけ値を付ける | `miw={{ sm: 96 }}`（`base` を書かない） |
| ある幅以上だけ出す | `visibleFrom='lg'` |
| ある幅以上では隠す | `hiddenFrom='lg'` |

- `size` は responsive にできないので、文字の大きさを変えるときは `fz` を使う。
- 一覧の行のように数の多い要素には、responsive な style props を付けず CSS Modules に書く。Mantine の公式は、多い要素では遅くなるとしている。

### 配色

ダークとライトの両方で表示する。`components/layouts/ColorSchemeToggle.tsx` で「ライト」「ダーク」「OS の設定に従う」の3つから選び、選んだ値を Mantine がブラウザの localStorage に保存する。初回は OS の設定に従う。背景・面・枠線・文字の色は `lib/theme.ts` の `white`・`black`・`gray`・`dark` で決め、モードごとに変える CSS 変数は同じファイルの `cssVariablesResolver` に書く。

| 書きたいこと | 書き方 |
| --- | --- |
| 補足の文字・アイコン | `c='dimmed'` |
| エラーの文字 | `c='red'` |
| カードなどの面 | `Card`・`Paper`。ライトでは、画面の背景（`gray` の段階1）より明るい `white` になる |
| 枠線 | `withBorder`、CSS Modules では `var(--mantine-color-default-border)` |
| 画像が無いときの背景 | `bg='var(--thumbnail-placeholder-color)'` |

- `dark.5`・`gray.6` のような段階を指定した色は、片方のモードで背景に沈むので使わない。
- サーバーは保存した値を読めないので、モードで表示を変えるときは `colorScheme` で分岐せず、部品の `lightHidden`・`darkHidden` を使う。選んだ値そのものを出すときは、`ColorSchemeToggle.tsx` のように hydration の後に出す。

### 文字

| 書きたいこと | 書き方 |
| --- | --- |
| 文字の大きさ | `Text` の `size='xs'`〜`'xl'`（既定は `md`）。Text 以外は `fz` |
| 見出し | `<Title order={1} size='h3'>`。order は文書の見出しの階層、size は見た目 |
| 太さ | `fw={500}`・`fw={600}`・`fw={700}` |
| 1 行で省略する・3 行で省略する | `truncate`・`lineClamp={3}` |
| 折り返さない | `Text`・`Title` は `textWrap='nowrap'`、ほかは `style={{ whiteSpace: 'nowrap' }}` |
| 長い語を折り返す | `style={{ overflowWrap: 'break-word' }}`。どこでも折り返すなら `style={{ overflowWrap: 'anywhere' }}`・`style={{ wordBreak: 'break-all' }}` |
| 右に寄せる | `ta='right'` |
| 補足の文字を薄くする | `c='dimmed'` |
| 画像などを薄くする | `opacity={0.5}` |

### props で書けないもの

| 書きたいこと | 書き方 |
| --- | --- |
| 画面には出さず、読み上げだけに残す | `<VisuallyHidden>` |
| 縦横の比を保つ | `style={{ aspectRatio: 1 }}`。`AspectRatio` は要素が 1 つ増え、親が flex だと幅が縮む |
| svg の大きさと色 | 属性の `width={20} height={20}`。色も付けるなら `<Box component='svg' w={20} h={20} c='dimmed'>` |
| `next/image` を枠に収める | `<Image component={NextImage} fit='contain'>` |
| 子要素へのセレクター、表の行を狭い幅でカードに組み替える | CSS Modules |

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

- `postcss-preset-mantine` と `postcss-simple-vars` は入れない。公式でも任意とされ、breakpoint の変数は theme とつながらない静的な値なので、上の表の値を直接書くのと変わらない。

### 素のタグ

Mantine の全体のスタイルは、`box-sizing`、`body` の margin と文字、入力欄とボタンの font しか初期化しない。素のタグはブラウザの既定の見た目になるので、次のように書く。

- 文字は `Text`・`Title` で描く。どちらも margin を 0 にする。
- `figure`・`ul`・`ol`・`dl` を部品の `component` で描くときは `m={0}` を付ける（`ul`・`ol` は `p={0}` と `style={{ listStyle: 'none' }}` も）。`dd` は `Text` で描く。
- `fieldset` は `<Fieldset variant='unstyled' m={0}>` で描く。`unstyled` は枠と padding だけを消し、ブラウザの既定の margin が残る。
- 領域を囲むリンクは `c='inherit'` と `td='none'` を付ける。
- 独自のリセット CSS は足さない。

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
- 共通の HTTP クライアントは、`fetch` をモックし、ブラウザ側とサーバー側を分けて検証する。サーバー側のテストはファイル先頭の `// @vitest-environment node` で Node 環境を指定する。
- 残っている server action は API の関数も実行し、HTTP の境界と `next/cache` をモックして、リクエストと画面の再検証を確かめる。
- フォームは実際の入力・送信を通して、必須項目、送信データ、成功時の終了、失敗時の入力の保持を確かめる。

### 対象外

非同期 Server Component、実ブラウザ上の画面遷移、OIDC 認証は対象外である。これらを検証する E2E の基盤は無い。

## 代表コード

レイヤーの書き分けや置き場所に迷ったら、次のコードを見本にできる。

| 何の例か | ファイル |
| --- | --- |
| 最初の表示のデータを取得し、取得失敗で例外を投げ、layout と component を組み立てる page | [`monitors/page.tsx`](../../../volumes/frontend/app/product-monitoring/monitors/page.tsx) |
| 条件が変わるたびに、ブラウザから api の関数を呼ぶ component | [`CrawlResultSearch.tsx`](../../../volumes/frontend/features/product-monitoring/components/CrawlResultSearch.tsx) |
| `lib/http-client.ts` で BFF を呼ぶ、リソースごとの api | [`watchTargets.ts`](../../../volumes/frontend/features/backmarket-monitoring/api/watchTargets.ts) |
| 全機能が使う HTTP クライアント | [`http-client.ts`](../../../volumes/frontend/lib/http-client.ts) |
| Mantine の部品・style props・`style` で書いた component | [`CrawlResultCard.tsx`](../../../volumes/frontend/features/product-monitoring/components/CrawlResultCard.tsx) |
