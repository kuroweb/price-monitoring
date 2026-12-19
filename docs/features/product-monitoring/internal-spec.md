# 商品モニタリングの内部仕様

商品モニタリングを変更する開発者向けに、取得・保存・抽出・通知・集計とジョブの実装、設計方針、失敗の調べ方を示す。

## 設計方針

- カテゴリは持たない。カテゴリなどの絞り込みは検索結果URLで指定する。
- 機能の名前は、将来の賃貸ページのクロールと区別するため「商品」モニタリング（`ProductMonitoring`）とする。名前の使い方は [コーディング規約](../../development/coding-conventions.md#機能の名前) に従う。
- 必須語・除外語・価格帯は収集設定の全URLで共有する。サイトごとに条件を変える構成は採らない。
- 取得間隔は収集設定ごとに持つ。取得は収集設定ごとに行い、モニターは取得しないため。
- 収集結果は収集設定に属し、URLには属さない。同じ収集設定の複数 URL で見つかった出品は1行にし、別の収集設定では行が分かれる。
- モニターは収集設定に紐付けず、全収集設定の収集結果を条件で絞り込む。外部キーがないことは[テーブル一覧](#テーブル一覧)の ER図に示す。
- 集める側とモニタリングする側は互いのコードを参照しない。保存条件・抽出条件（価格帯・必須語・除外語）の判定は設定ごとの Matcher（`CrawlSetting::Matcher` と `Monitor::Matcher`）が持つ。収集設定の入力は `CrawlSetting::Writer` が検証する。収集結果の検索とモニターの保存は、`Monitor::ExtractionCriteria` で抽出条件の検証・正規化を共有する。
- モニタリングする側は収集結果を読むだけで、書き込まない。集める側で販売状態、売れた日、新着順の時刻、除外、出品の同一性の保存を変えるときは、商品モニタリングへの影響を確認する。

## 取得して保存する流れ

```mermaid
flowchart LR
    crawl["収集設定"] --> fetch["サイトの検索結果取得"] --> result["収集結果"]
    watch["モニター"] --> filter["条件で抽出"]
    result --> filter
    filter --> display["収集結果を表示・最安値と新着を通知"]
    filter --> aggregate["売れた日を基に集計"] --> daily["日次相場"]
```

収集設定を基に外部サイトから取得し、結果を保存する。モニターは収集結果を対象に表示・通知・集計する。取得、通知評価、日次相場の集計はそれぞれ別のタイミングで動くため、保存結果や日次相場が常に最新の外部サイトの状態を表すわけではない。実行間隔と判定条件は、この節と[通知](#通知)を参照する。

```mermaid
sequenceDiagram
    participant UI as 画面
    participant API as API
    participant Jobs as Sidekiq
    participant Site as 外部サイト
    participant DB as DB
    UI->>API: 取得を指示
    API->>Jobs: ジョブを投入
    par 応答
        API-->>UI: 受付
    and 非同期の取得・保存
        Jobs->>Jobs: 対象サイトごとに一覧ジョブを投入
        Jobs->>Site: 一覧を取得
        Site-->>Jobs: 検索結果
        Jobs->>DB: 結果を保存・条件外を削除
        Jobs->>Jobs: 必要に応じて個別確認ジョブを投入
    end
    UI->>API: 再読み込み
    API->>DB: 結果を取得
    DB-->>API: 保存結果
    API-->>UI: 保存結果
```

手動操作では API がジョブを投入した時点で応答し、取得と保存は非同期に行う。取得と保存はサイトごとの一覧ジョブが行い、個別確認もサイトごとのジョブで行う。図は処理の関係を示しており、応答とジョブの開始の前後は保証されず、再読み込み時にジョブが完了しているとも限らない。取得後は条件に合う結果を保存し、必要な出品について個別確認ジョブを投入する。定期取得も同じ保存処理を使う。個別確認の対象や取得の失敗時の扱いは[取得](#取得)に記す。

- 取得は画面からの手動実行に加え、有効な収集設定を収集設定ごとの取得間隔でSidekiqで定期実行する。取得間隔の選択肢は[外部仕様](external-spec.md#7-2-取得間隔)のとおりで、定期取得は `config/schedule.yml` の cron で10分ごとに起動するので、取得間隔は10分の倍数に限る。サイトごとの頻度の違いは設けない。集計は画面からの手動実行に加え、全モニターについて毎日0時に直近365日分をSidekiqで実行する。期間は `AggregateDailyMarketPrices::PERIOD_DAYS` と frontend の `AGGREGATION_DAYS` で同じ日数にそろえ、取引のAPIの期間の上限もこれに合わせる。

## 取得

- 検索ワードからは選択サイトごとにURLを組み立て、ヤフオクは出品中と落札相場の2件を検索する。組み立てたURLに価格帯は含めず、画面にも表示しない。1 URLごとにページを送り、[外部仕様の上限](external-spec.md#6-2-出品の取得)のページ数か、次ページがない場合に終了する。結果が0件のページでも次ページがあれば続ける。途中の取得が失敗したURLは失敗とする。取得はサイトごとのジョブで行い、1 URL とジョブ全体の時間の上限も[外部仕様の上限](external-spec.md#6-2-出品の取得)のとおり。手動取得は設定の有効・無効にかかわらず実行する。
- イオシスの機種グループ検索（`t=g`）は登録できない。`t=g` のない個別出品の検索URLを使う。単一の価格として解釈できない出品は保存しない。

### すべてのサイト

- 入力URLをHTTPSの対応ホスト・検索パスに限定する。取得は全サイトとも本機能の Playwright クライアント（`Crawling::Client`）を使い、サーバーのIPから直接取得しないよう、プロキシ一覧から選んだプロキシ（`Crawling::Proxy`）を経由する。広告・計測などの通信は `Crawling::RequestBlocklist` で止める。プロキシの一覧を取得できずプロキシが無いときは、接続せずに取得を失敗にする。ブラウザサーバーの再起動・クラッシュで接続が切れたときと、プロキシ経由の通信が失敗（`net::ERR_*`）したときは、`Client` が別のプロキシと新しい接続で、1・2・4秒と待ちを延ばしながらそのページの取得を最大4回試し、取り直したことを `Crawl retried` の警告ログに残す（検索ワードを含む URL は出さない）。タイムアウトはサイト側の描画待ちでも起き、取り直すと長引くので取り直さない。取得したHTMLはNokogiriで解析する。
- サイト側の拒否やDOMの不一致は失敗とし、成功したようなサンプル結果へ置き換えない。
- 一覧の取得に失敗した検索結果URLがあっても、売れた日が不明な出品は個別確認する。一覧から消えた出品は、そのサイトの検索結果URLをすべて取得できた場合に確認する（ページ上限による打ち切りは個別確認を妨げない）。取得はサイトごとのジョブで行うため、別サイトの失敗は影響しない。

### メルカリ

- JavaScriptを実行して描画し、ブラウザのリダイレクトやサブリソース通信を許可する。ページは描画中に読み込む CSS が欠けるとエラー画面になるため、メルカリの静的ファイルのホスト（`web-jp-assets-v2.mercdn.net`）の CSS はブロックリストから外す。各ページの遷移後に最終URLがHTTPSの `jp.mercari.com` であることを確認し、描画後のHTMLが10 MiBを超えた場合は失敗とする。応答にはストリーミングのサイズ上限を適用しない。
- 一覧の売り切れ表示と個別ページの JSON-LD の在庫状態から販売状態を確認し、売れた日は相対表示から日単位で推定する。一覧から消えた販売中または販売状態不明の出品と、売り切れで売れた日が不明な出品は、最終更新から3時間経過すると個別確認の候補になる。一覧で初めて売り切れと確認した出品は、待たずに候補になる。個別ページの状態を判定できない場合や再試行を使い切った場合は、販売状態を変えず確認日時を更新する。
- サムネイルは出品IDから組み立てたURLを保存する。
- メルカリShopsの商品（`/shops/product/`）は取り込まない。空結果の表示があるページと、出品がすべて Shops の商品のページは、取り込む出品のない正常なページとする。件数が1ページの上限をわずかに超える検索では、最後のページに Shops の商品だけが並ぶことがある。

### Yahoo!フリマ

- 遷移後の HTTPS ホストと描画後 HTML の10 MiB 上限を検証する。一覧はサーバーで描画されるのでスクリプトを止める。個別ページはメルカリと同じく JavaScript を実行して描画し、更新日時の描画に必要な `paypayfleamarket.c.yimg.jp` のスクリプトを許可する。検索一覧の次ページリンクを確認してページ送りする。
- 一覧の sold 画像と個別ページの JSON-LD から販売状態を確認し、時計アイコンの更新日時を日単位に換算する。日時が表示されない場合は不明のままとする。個別確認の候補と間隔はメルカリと同じ。個別確認は設定ごと・サイトごとに1回最大50件。画像URLは一覧から取得する。

### ヤフオク

- 最終 HTTPS ホストと描画後 HTML の10 MiB 上限を検証する。出品中の一覧は JavaScript で描画し、画像を遮断するとサイトがサムネイルをエラー画像に置き換えるため、JavaScript と画像の読み込みを許可する。ただしサムネイル（`auc-pctr.c.yimg.jp`）以外の大きな画像（`auctions.c.yimg.jp`）はブロックリストで止める。落札相場の一覧はサーバーで描画されるので、スクリプトと画像を止める。`abatch=1,2` で Yahoo!フリマの出品を除き、一覧表示・100件単位のページ送りを使う。一覧の描画を待ってから HTML を Nokogiri で解析する。外部の表示変更や読み込み失敗により取得できない場合がある。
- 出品中の一覧を販売中、落札相場の一覧を売り切れとし、落札相場の終了日時を売れた日として保存する。即決価格と終了日時は一覧から取得し、個別確認は行わない。

### イオシス・じゃんぱら・トレファク

- 3サイトとも JavaScript なしで一覧が描画されるので、スクリプトを遮断して取得し、遷移後の HTTPS ホストと描画後 HTML の10 MiB 上限を検証する。サイトに拒否されるプロキシがあるため、非2xxの応答なら接続し直して別のプロキシで試す。イオシスはプロキシの約3割を毎回 403 で拒否するので最大8回、じゃんぱら・トレファクは最大5回試す。
- イオシス・トレファクは一覧にある出品を販売中とし、じゃんぱらは一覧の売り切れ表示を反映する。3サイトとも売れた日は取得しない。
- イオシスとじゃんぱらは、そのサイトの検索結果URLが1件以上あってすべて取得でき、ページ上限で打ち切られなかった場合、検索結果から消えて最終更新から3時間以上経った出品を売り切れにする。検索結果に戻った販売中の出品は販売中に戻す。価格がない出品も存在判定に含め、この判定では売れた日と更新日時を変更しない。
- イオシスはサムネイルに一覧の画像URLを保存する。
- じゃんぱらの一覧の売り切れ表示は、価格がなくても検索結果にある既存の出品の販売状態に反映する。売れた日と更新日時はこの反映では変更しない。
- じゃんぱらは WAF による拒否を避けるため、新しい User-Agent とトップページの Referer を指定して検索結果を取得する。一覧の SRCODE または ITMCODE の商品グループを1出品とし、価格はグループの下限価格を保存する。個別の店舗在庫は確認せず、一覧の売り切れ表示を反映する。
- トレファクは一覧の `/item/<数字>` を出品IDとし、画像の代替テキストを出品名、税込の表示価格を価格として保存する。一覧には売り切れの出品も並ぶが価格が表示されないため取り込まず、販売中の出品だけを保存する。売れた日は一覧・個別ページのどちらにも表示されないので、個別確認は行わない。一覧から販売状態を判定できないため、売れた出品が最安値の候補に残り続ける。未対応。次ページは `page` を1つずつ増やして取得する。売り切れだけのページは空結果として扱い、次ページがあれば取得を続ける。

### 出品者ID

- 出品者IDは、メルカリ・Yahoo!フリマ・ヤフオクの一覧の取得で、既に受け取っているデータから読む。取得のためのリクエスト、個別ページへの遷移、出品者ページの取得は加えない。各サイトの `ListPage::SellerIds` が出品IDと出品者IDの組を読み、`Crawling::SellerIdMap` で形式（英数字と `_`・`.`・`-` の255文字以内）を確かめ、同じ出品IDに違う出品者IDがあれば不明とする。一覧の出品には出品IDが一致するものだけを付ける。データが無い、形が違う、読めないときは出品者IDを不明として一覧の取得を続ける。
  - メルカリは、一覧の描画でブラウザが受け取る `https://api.mercari.jp/v2/entities:search` の応答（`items[].id` → `sellerId`）を、ページの応答イベントで集めて読む。応答を読めないときは例外の種類だけを警告ログに出す。
  - Yahoo!フリマは一覧の `__NEXT_DATA__` の `props.initialState.searchState.search.result.items[]`（`id` → `sellerId`）を読む。
  - ヤフオクは出品中・落札相場の一覧の `__NEXT_DATA__` の `props.initialState.search.items.listing.items[]`（`auctionId` → `seller.userId`）を読む。
  - 保存では一覧で分かった出品者IDで上書きし、分からないときは既存の値を保つ。出品者IDの補完では更新日時を進めないので、個別確認の間隔は変わらない。一覧の取得ごとに、条件に一致した件数と出品者IDが分かった件数を `Product crawl seller ids` のログに出す。過去の収集結果は、通常の取得で再び一覧に現れたときに補う。

### 個別ページの不存在

メルカリの個別ページが404を返した場合、最終URLが要求した出品URLと一致し、本文に「ページが見つかりませんでした」と「お探しのページはURLが間違っているか、削除された可能性があります。」があり、商品詳細コンテナがないときに限り、公開ページが見つからないと判定する。Yahoo!フリマは、最終URLの一致と404に加え、商品詳細を示す構造化データがなく、メイン領域の案内に「この商品は存在しません」と表示されるときに公開ページ不存在と判定する。これらの判定とメルカリの2xxの削除表示では、同じ出品の全収集設定の行を削除し、その行からの個別確認を終了する。削除した行に売れた日があれば取引の表示と次回の日次相場の集計にも影響する。再取得した出品は再登録される場合がある。不存在を確認できない404やその他の非2xxでは行を保持して再試行し、再試行を使い切ると確認日時を更新して3時間後に再び個別確認の候補になる。

## 取得の状況

取得の失敗に本番ログを見なくても気づけるよう、一覧の取得の成否を `product_monitoring_crawl_statuses` に収集設定とサイトの組で持つ。一覧の取得はサイトごとのジョブで、収集設定の単位だと1サイトの失敗が他のサイトの成功に隠れるため、サイトの単位にした。検索結果URLの単位は、URL が検索ワードからの組み立てと設定の編集で変わり、行を追い続けられないので採らない。画面と通知から見える規則は[外部仕様の取得の状況](external-spec.md#7-4-取得の状況の判定)を参照する。

```mermaid
sequenceDiagram
    participant Enqueue as 定期取得・手動取得
    participant Job as 一覧ジョブ
    participant Crawler as Crawler
    participant DB as crawl_statuses
    participant Notify as CrawlFailureNotificationJob
    participant Discord as Discord
    Enqueue->>DB: 行が無ければ作る
    Enqueue->>Job: 積む
    Job->>Crawler: 取得
    Crawler->>DB: 失敗した URL ごとに失敗の時刻を記録
    Job->>DB: 失敗が無ければ最終成功日時を記録、例外なら失敗の時刻を記録
    Notify->>DB: 10分ごとに評価
    Notify->>Discord: 止まった・復旧したサイトを1回ずつ通知
```

- 行は定期取得（`Crawling::EnqueueSyncJob`）と手動取得が一覧ジョブを積むときに `CrawlStatus::Recorder.prepare` で作る。ジョブと `Crawler` は行を更新するだけで作らないので、設定から外したサイトのジョブが後から終わっても行は戻らない。`CrawlSetting::Writer` は保存のトランザクションで、`UrlRouter` が返さなくなったサイトの行を消す。
- 一覧ジョブは `CrawlStatus::Recorder.track` で `Syncer` を包む。ジョブの開始より後に失敗の記録が無ければ `last_succeeded_at` を進める。各サイトの `Crawler` が URL の失敗を `Recorder.failed` で記録するので、一部の URL の失敗でも成功にしない。ジョブが例外で終わったときは、失敗の時刻を記録して投げ直す。成否を DB の時刻で判定するので、同じ設定・サイトの手動取得と定期取得が重なると、一方の失敗で他方の成功が記録されないことがある。次の成功で戻るので許容する。
- 成功しても `last_failed_at` は消さない。最後の失敗が最後の成功より後なら失敗中とする。
- 失敗の原因（例外の種類・メッセージ）は持たない。原因はログの `Crawl failed for` とジョブの失敗で追う。メッセージにはプロキシの接続先や検索条件が入り得て、画面や通知に出すには伏せる処理が要るため。
- 止まっているかの判定は `CrawlStatus::StallPolicy` にまとめ、API の `stalled` と通知で共有する。有効な設定で失敗中のまま、`last_succeeded_at`（無ければ行の `created_at`）から取得間隔の3倍（最低1時間）が経ったら止まっているとする。ただし、収集設定の `updated_at` より後の失敗があるときに限り、数え始めも `updated_at` より前にしない。無効にしている間は取得せず古い失敗が残るので、有効に戻した直後に取得を試す前の失敗で通知しないため。`crawl_enqueued_at` 以降の失敗に限る方法は、定期取得と通知の評価がどちらも10分ごとで、積んでから一覧ジョブが失敗するまでの間に評価すると止まっていないことになるので採らない。無効から有効に戻したときに `last_failed_at` を消す方法は、前回の失敗の時刻を失い、有効に戻した後の最初の失敗ですぐ通知するので採らない。名前などほかの項目を保存したときも数え直すが、設定を直した後の取得で判断し直すので許容する。失敗が無くジョブが動いていないだけのとき（キューの詰まりなど）は対象外で、Sidekiq の監視で気づく。
- `Notification::CrawlFailureNotificationJob` が10分ごとに `Notification::CrawlFailureNotifier` を呼ぶ。キューは `product_monitoring_crawl_failure_notification_job` で、通知・集計と同じ `general_process` で処理する。一覧ジョブと同じプロセスにすると、取得が詰まったときに通知も遅れるため。止まっていて `failure_notified_at` が空なら失敗を送って時刻を残し、`failure_notified_at` があって失敗中でなくなっていれば復旧を送って空に戻す。送信に失敗したら記録を変えず、次の評価で送り直す。`CrawlSetting::Writer` が設定から外したサイトの行を消すと、通知済みでも復旧は送らない。通知先は最安値通知・新着通知と同じ `Notification::DiscordWebhook`（`PRODUCT_MONITORING_DISCORD_WEBHOOK_URL`）で、未設定なら評価しない。

## 保存

- 取得して保存するとき、収集結果のうち現在の条件に一致しないものを、除外した出品の行も含めて削除する。除外した出品の登録は消さない。今回の検索結果に出なかった出品は、条件に一致していれば残す。
- 収集設定の更新で必須語・除外語・価格帯のいずれかを変えたときも、同じ削除を更新と同じトランザクションで行う。名前・有効状態・検索ワード・サイト・検索結果URLだけの変更では削除しない。日次相場は再計算せず、次の集計で反映する。
- `sold_at` は売れた日である。取得できない出品や、売れた日を取らないサイトでは空にする。
- `recency_at` は、販売中と販売状態が不明な行では初めて保存した時刻とし、再保存では進めない。売れた日がある売り切れはその売れた日、売れた日がない売り切れは空にする。

## 抽出と並び

- 収集結果の検索は、モニターの詳細と同じ `Search::MatchingCrawlResults` で、全収集設定の収集結果を読む。抽出条件に加え、販売状態（`sale_status`）・並び・ページを渡す。販売中は `sold` が true でないもの、売り切れは `sold` が true のもの。検索のためにモニターを保存しない。
- 最安検索は価格順に小分けで読み、最安価格を超えた時点で終了する。バッチ間の一貫性は MySQL の `REPEATABLE READ` 分離レベルに依存する。
- 一覧の検索は `recency_at` の降順（同じ時刻は id の降順）に小分けで読み、`recency_at` がない行は除く。条件に一致する重複のない収集結果が8件に達すると終了する。8件に満たない場合は価格帯内の候補を売り切れも含めて全件走査するため、候補数や設定数が増えると表示に時間がかかる。バッチ間の一貫性は MySQL の `REPEATABLE READ` 分離レベルに依存する。
- 詳細の検索は、一覧と同じく価格帯を SQL で絞り、語句を `Monitor::Matcher` で小分けに判定する。販売状態と並びはサーバーで決める。販売中は `sold` が true でないもの、売り切れは `sold` が true のもの。新着順は `recency_at` の降順、空は末尾、同じ位置は id の降順。価格順は価格の昇順または降順で、同じ価格は id の降順。除外されていない収集結果を `platform` と `external_id` の組で重複なく、この順にページ単位で返す（1ページの件数は[外部仕様](external-spec.md#6-5-収集結果の表示)）。売れた日が無い売り切れ（`recency_at` が空）もこの順の末尾に置くので、売り切れとすべてから落ちない。指定ページの末尾までの一致件数を数え、次のページがあると分かった時点で走査を止め、トランザクションもそこまでで閉じる。新着順は `recency_at` と `id` の複合インデックスを使う。バッチ間の一貫性は MySQL の `REPEATABLE READ` 分離レベルに依存する。
- 一覧と詳細の表示の規則は[外部仕様](external-spec.md#6-5-収集結果の表示)のとおり。一覧の最安値は最安検索で求め、直近の平均取引価格は平均取引価格のある最新の日の日次相場から求める。
- 必須語はAND、除外語はOR。画面は[必須語・除外語の入力](external-spec.md#6-1-1-必須語除外語の入力)に従って語句を配列に変換し、API に渡す。出品名との部分一致で判定し、比べる前に両方をNFKCで正規化して小文字にし、空白を除く（`iPad Pro` は `ｉＰａｄＰｒｏ` に一致する）。収集設定とモニターで同じ判定にそろえる。判定は `CrawlSetting::Matcher` と `Monitor::Matcher` に別々にあるので、変えるときは両方を同時に直す。価格は上下限を含み、空欄は無制限。
- 収集結果の削除は選んだ行だけを消し、同じ出品の別の収集設定の行や保存済みの日次相場には触れない。画面から見える振る舞いは[外部仕様](external-spec.md#7-7-収集結果の削除)のとおり。

### 出品の除外

- 除外した出品は `product_monitoring_excluded_listings` に `platform` と `external_id` の組で持ち、どの収集設定にも属さない。収集結果は収集設定と `external_id` の組で一意なので、行に印を付けると押した収集設定の行にしか効かない。除外する出品者と同じく、計測全体の除外として独立したテーブルにした。組の一意性は一意インデックスで DB が保証する。入力は `ExcludedListing::Writer` が検証し、サイトは取得できるサイトに限り、出品IDは前後の空白だけを除く。
- 照合は `CrawlResult.not_excluded_listing` にまとめ、`not_excluded_seller` と同じ読み取り（収集結果の一覧、`Search::*`、`Aggregation::Transactions`）すべてで併用する。同じ `platform` と `external_id` の行をすべて外す。行の削除・書き換えは行わないので、取得の保存処理は除外を知らない。照合は一意インデックスの完全一致で引く。
- 除外した出品の一覧の名前・商品ページ・画像は、同じ出品の収集結果のうち id が最も大きい行から引く。`CrawlResultCleaner` や削除で行が無くなっても除外は残り、名前などは空になる。
- 日次相場と最安値通知の基準への反映は、出品者の除外と同じく次の集計と評価で行う。

### 出品者の除外

- 除外する出品者は `product_monitoring_excluded_sellers` に `platform` と `seller_id` の組で持ち、どのモニター・収集設定にも属さない。既存の JSON の設定列（収集設定の語句・URL、モニターの語句）は設定の行ごとの所有で、計測全体で共有する設定の行がないため、独立したテーブルにした。組の一意性は一意インデックス、完全一致は `seller_id` の照合順序 `utf8mb4_bin` で DB が保証する。入力は `ExcludedSeller::Writer` が検証し、前後の空白だけを除く。
- 照合は `CrawlResult.not_excluded_seller` にまとめ、`not_excluded_listing` と同じ読み取りすべてで併用する。同じ `platform` と `external_id` の行のどれかの `seller_id` が除外する出品者に一致すれば、その出品の行をすべて外す。どの行でも `seller_id` が分からない出品は残す。行の削除・書き換えは行わない。
- 日次相場は保存済みの値を読むので、登録・解除は次の集計（毎日0時の直近365日、または手動）で反映する。365日より古い日次相場は再集計しない限り変わらない。最安値通知の基準は登録・解除では取り直さず、次の評価で最安値が基準より下がれば通知する。

## 通知

- 送信先は、環境変数 `PRODUCT_MONITORING_DISCORD_WEBHOOK_URL` に Discord の Webhook URL を設定する。ローカルではリポジトリルートの `.env` に書き、ホストのリポジトリルートで `just up`（[ローカル環境の起動と状態確認](../../development/operations/local-environment.md)）を実行して backend の各コンテナを作り直す。未設定か、`https://discord.com/api/webhooks/` で始まらない値なら通知しない。
- 定期評価は設定ごとのジョブに分割する。日次相場の集計と同じ Sidekiq プロセスを使うため、個別の通知処理中は日次相場の集計も待つ場合がある。
- 同じ設定の重複通知と条件変更との競合を防ぐため、Discordへの送信中も設定の行ロックを保持する。送信先の応答が遅いと、その設定の編集・削除は送信完了まで待つ。
- 最安値通知は、有効なモニターを1分ごとに評価する。基準は `last_lowest_signature` に `price:<価格>` の形で持つ。`price:` で始まらない値（変更前の、組と価格のハッシュなど）は基準なしとして扱い、通知せず新しい形で保存する。条件・有効状態の変更後は基準をリセットし、次の評価を初回として扱う。通知するとき、基準を更新する・しないときは[外部仕様の通知](external-spec.md#7-10-最安値通知と新着通知の条件)のとおり。
- 新着通知を有効にしたモニターを、最安値通知と同じジョブで評価する。評価した範囲の終わりは `newest_notified_until` に持ち、同じ出品かどうかは `platform` と `external_id` の組で判定する。新着とする範囲、通知するとき、範囲を進める・進めないときは[外部仕様の通知](external-spec.md#7-10-最安値通知と新着通知の条件)のとおり。
- 新着通知の範囲は保存日時（`created_at`）で区切る。保存は別プロセスで並列に動き、ID の順に確定するとは限らないため、ID ではなく日時を使い、直近5分の行は保存のトランザクションが確定するまで次の評価に回す。このため新着通知は保存から約5〜6分後の評価対象となり、5分以上かかる保存のトランザクションがあるとその行を取りこぼす。
- 新着は収集結果として初めて保存された日時で判定するので、`CrawlResultCleaner` が削除した収集結果が、条件を戻したことなどで再び保存された場合も新着になる。これを含む未対応の振る舞いは[外部仕様の通知](external-spec.md#7-10-最安値通知と新着通知の条件)に書く。

## 日次相場の集計

- 取引がない日の扱い、期間の平均の重み付け、抽出条件を変えたときの削除は[外部仕様の日次相場](external-spec.md#7-12-日次相場の計算)のとおり。
- 日次相場は、除外されておらず条件に一致する収集結果のうち、`sold_at` が集計期間に入るものを `external_id` で1件にまとめ、日ごとに平均する。対象の取り出しは `ProductMonitoring::Aggregation::Transactions` にまとめ、集計と取引のAPIで共有する。
- 最安値、収集結果の表示、新着通知は `platform` と `external_id` でまとめる。日次相場は `external_id` だけでまとめるため、判定はそろっていない。未対応。

## 取得と通知の失敗の調べ方

取得は各サイトの画面の構成に依存するので、サイトの変更で予告なく失敗し得る。取得の失敗は、収集設定の一覧・詳細の取得の状況と、取得の失敗の通知で分かる。表示の意味としきい値は[外部仕様の取得の状況](external-spec.md#7-4-取得の状況の判定)を参照する。

```mermaid
flowchart TD
    notice["Discord に取得の失敗が届く\nまたは一覧に「取得が止まっています」"]
    detail["収集設定の詳細で、失敗しているサイトと時刻を見る"]
    logs["ログの Crawl failed for で\n失敗した検索結果URLを特定する"]
    fix{"検索結果URLの問題か"}
    edit["検索結果URLを直す"]
    code["サイトの変更・プロキシの拒否として\n取得の処理を調べる"]
    retry["「取得して保存」で取り直し、成功を確かめる"]
    notice --> detail --> logs --> fix
    fix -->|はい| edit --> retry
    fix -->|いいえ| code --> retry
```

画面と通知には失敗の原因を出さないので、どの検索結果URLでなぜ失敗したかは、失敗した時刻の前後のログで確かめる。成功すると、通知済みなら復旧の通知が届く。取得が動いていないだけのとき（最終成功が古いのに失敗中でない）は取得の失敗の通知が届かないので、Sidekiq の管理画面でキューとプロセスを確かめる。

通知は送信に失敗しても画面に出ない。ローカルではホストのリポジトリルートで `just logs` を実行し、本番では [本番ログの調査](../../development/operations/production-logs.md) の手順で、次の文字列を検索する。

| 症状 | ログの文字列 | 考えられる原因 |
| --- | --- | --- |
| 一部の検索結果URLを取得できない | `Crawl failed for` | サイトの拒否、画面の構成の変更、プロキシの枯渇 |
| サイトの検索結果URLをすべて取得できない | `ListPage::SyncJob` の失敗 | 上と同じ。ジョブは再試行される |
| 接続切れやプロキシの失敗で取り直した | `Crawl retried` | ブラウザサーバーの再起動・クラッシュ、プロキシの不調。続けば取得の失敗になる |
| メルカリの一覧が途中までしか取れない | `Mercari search page not fully rendered` | 描画に要る通信の遮断、画面の構成の変更 |
| 収集設定が定期取得されない | `has an invalid URL` | 対応しなくなった検索結果URL |
| 通知が届かない | `Discord notification failed` | Webhook の削除、Discord の障害 |

## コードとジョブの構成

集める側は `ProductMonitoring::Crawling`、モニタリングする側は `ProductMonitoring::Search`・`ProductMonitoring::Notification`・`ProductMonitoring::Aggregation` に置く。集める側は、サイトごとに一覧用と個別確認用のクラスとジョブを持つ。

| サイト | 一覧（`<サイト>::ListPage::`） | 個別確認（`<サイト>::DetailPage::`） |
| --- | --- | --- |
| メルカリ（`Mercari`） | `SearchUrl` / `Crawler` / `Parser` / `SellerIds` / `Syncer` / `SyncJob` | `Crawler` / `Syncer` / `SyncJob` |
| Yahoo!フリマ（`YahooFleamarket`） | `SearchUrl` / `Crawler` / `SellerIds` / `Syncer` / `SyncJob` | `Crawler` / `Syncer` / `SyncJob` |
| ヤフオク（`YahooAuction`） | `SearchUrl` / `Crawler` / `Parser` / `SellerIds` / `Syncer` / `SyncJob` | なし |
| イオシス（`Iosys`） | `SearchUrl` / `Crawler` / `Syncer` / `SyncJob` | なし |
| じゃんぱら（`Janpara`） | `SearchUrl` / `Crawler` / `Parser` / `Syncer` / `SyncJob` | なし |
| トレファク（`TreasureFactory`） | `SearchUrl` / `Crawler` / `Syncer` / `SyncJob` | なし |

- `SearchUrl` は、ホスト・検索パス・サイト名と、検索ワードからの検索結果URLの組み立て、登録する検索結果URLの検証を持つ。
- 一覧の `Crawler` は、設定の検索結果URLのうちそのサイトの分を、ページを送りながら取得して出品を返す。失敗したURLはログと[取得の状況](#取得の状況)に残して次のURLへ進み、全URLが失敗したらジョブを失敗にして再試行する。イオシス・じゃんぱら・メルカリ・Yahoo!フリマは、全URLを最後のページまで取得できたかも返す。メルカリ・ヤフオク・じゃんぱらは1ページの解析を `Parser` に分ける。1ページの件数が上限（実際の件数より大きい値）を超えたときと、メルカリで全セルを描画しきれなかったときも、一覧を最後まで取得できなかったとする。メルカリで描画しきれなかったときは、原因を追えるよう、ページのエラー（クエリを除く）と失敗した通信の種類・ホストごとの件数を警告ログに出す。
- 一覧の `Syncer` は、取得した出品のうち収集設定の条件に一致するものを保存（upsert と販売状態の更新）し、`CrawlResultCleaner` で条件外を削除する。保存の処理はサイトごとの `Syncer` に置く。イオシス・じゃんぱらの `Syncer` は一覧の売り切れ表示と一覧から消えた出品を販売状態に反映し、メルカリ・Yahoo!フリマの `Syncer` は個別確認の候補を選んで詳細ジョブを積む。
- 個別確認の `Crawler` は個別ページから販売状態と売れた日を返し、個別確認の `Syncer` が同じ出品の行に反映する。詳細ジョブは `Syncer` を呼ぶだけである。
- 条件外の削除は設定更新時にも `CrawlResultCleaner` で行う。
- `UrlRouter` は、収集設定の検索ワード・サイト・検索結果URLを、`PLATFORMS` に並べた各サイトの `SearchUrl` で検証し、サイトごとに取得するURLへ振り分ける。定期取得・手動取得が対象サイトを、各サイトの `Crawler` が取得するURLを、設定の保存時は URL の検証を、これで行う。対応しない URL は取得時も失敗にする。
- 定期取得（`Crawling::EnqueueSyncJob`）は有効な設定ごとに、手動取得はその設定について、対象サイトの一覧ジョブを直接積む。定期取得は、収集設定に最後に一覧ジョブを積んだ時刻（`crawl_enqueued_at`）を持ち、その時刻から取得間隔が経った設定だけ、対象サイトの一覧ジョブをすべて積んで時刻を更新する。時刻の更新では収集設定の `updated_at` を進めない。定期取得のジョブは一覧ジョブと同じプロセスで待たされることがあるので、経過は実行時刻でなく sidekiq-cron の `date_as_argument` が渡す積んだ時刻で判定し、cron の起動の揺れとして5分を許す。手動取得はこの時刻を変えない。ジョブもサービスと同じく、集める側は `Crawling`、モニタリングする側は `Notification`・`Aggregation` の下に置く。
- キューはジョブごとに分かれ、名前は [backend のコーディング規約](../../development/backend/coding-conventions.md#job) に従うので、サイトと一覧・個別確認の別を見分けられる。定期取得と一覧ジョブは `crawl_process`、詳細ジョブは `crawl_process_2`、集計と通知は `general_process` の設定で処理する。
- ブラウザの接続は `Client` を使う。遷移後の URL と HTML サイズの確認、失敗の判定は各サイトの `Crawler` が行う。サイトを追加するときは、そのサイトの `ListPage` 一式を追加して `UrlRouter::PLATFORMS` に登録し、ジョブのキューを `config/sidekiq` に追加する。定期取得は `UrlRouter` で対象サイトを決めるので、スケジュールは変えない。

## API 一覧

- [`GET /api/v1/product_monitoring/crawl_settings`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_settings)
- [`POST /api/v1/product_monitoring/crawl_settings`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_settings)
- [`GET /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_settingsid)
- [`PUT /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#put-apiv1product_monitoringcrawl_settingsid)
- [`DELETE /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringcrawl_settingsid)
- [`POST /api/v1/product_monitoring/crawl_settings/{id}/sync`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_settingsidsync)
- [`GET /api/v1/product_monitoring/crawl_results`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_results)
- [`POST /api/v1/product_monitoring/crawl_results/search`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_resultssearch)
- [`DELETE /api/v1/product_monitoring/crawl_results/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringcrawl_resultsid)
- [`GET /api/v1/product_monitoring/monitors`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitors)
- [`POST /api/v1/product_monitoring/monitors`](../../development/api/schema/README.md#post-apiv1product_monitoringmonitors)
- [`PUT /api/v1/product_monitoring/monitors/{id}`](../../development/api/schema/README.md#put-apiv1product_monitoringmonitorsid)
- [`DELETE /api/v1/product_monitoring/monitors/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringmonitorsid)
- [`POST /api/v1/product_monitoring/monitors/{id}/aggregate_daily_market_prices`](../../development/api/schema/README.md#post-apiv1product_monitoringmonitorsidaggregate_daily_market_prices)
- [`GET /api/v1/product_monitoring/monitors/{id}/crawl_results`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidcrawl_results)
- [`GET /api/v1/product_monitoring/monitors/{id}/summary`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidsummary)
- [`GET /api/v1/product_monitoring/monitors/{id}/transactions`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidtransactions)
- [`GET /api/v1/product_monitoring/daily_market_prices`](../../development/api/schema/README.md#get-apiv1product_monitoringdaily_market_prices)
- [`GET /api/v1/product_monitoring/excluded_sellers`](../../development/api/schema/README.md#get-apiv1product_monitoringexcluded_sellers)
- [`POST /api/v1/product_monitoring/excluded_sellers`](../../development/api/schema/README.md#post-apiv1product_monitoringexcluded_sellers)
- [`DELETE /api/v1/product_monitoring/excluded_sellers/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringexcluded_sellersid)
- [`GET /api/v1/product_monitoring/excluded_listings`](../../development/api/schema/README.md#get-apiv1product_monitoringexcluded_listings)
- [`POST /api/v1/product_monitoring/excluded_listings`](../../development/api/schema/README.md#post-apiv1product_monitoringexcluded_listings)
- [`DELETE /api/v1/product_monitoring/excluded_listings/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringexcluded_listingsid)

## テーブル一覧

- [`product_monitoring_crawl_settings`](../../development/database/schema/backend-db/product_monitoring_crawl_settings.md)
- [`product_monitoring_crawl_statuses`](../../development/database/schema/backend-db/product_monitoring_crawl_statuses.md)
- [`product_monitoring_crawl_results`](../../development/database/schema/backend-db/product_monitoring_crawl_results.md)
- [`product_monitoring_excluded_listings`](../../development/database/schema/backend-db/product_monitoring_excluded_listings.md)
- [`product_monitoring_excluded_sellers`](../../development/database/schema/backend-db/product_monitoring_excluded_sellers.md)
- [`product_monitoring_monitors`](../../development/database/schema/backend-db/product_monitoring_monitors.md)
- [`product_monitoring_daily_market_prices`](../../development/database/schema/backend-db/product_monitoring_daily_market_prices.md)

```mermaid
erDiagram
  product_monitoring_crawl_settings {
    bigint id PK
  }
  product_monitoring_crawl_statuses {
    bigint id PK
    bigint crawl_setting_id FK
    string platform
  }
  product_monitoring_crawl_results {
    bigint id PK
    bigint crawl_setting_id FK
    string platform
    string external_id
    string seller_id
  }
  product_monitoring_excluded_listings {
    bigint id PK
    string platform
    string external_id
  }
  product_monitoring_excluded_sellers {
    bigint id PK
    string platform
    string seller_id
  }
  product_monitoring_monitors {
    bigint id PK
  }
  product_monitoring_daily_market_prices {
    bigint id PK
    bigint monitor_id FK
  }
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_results : "has many"
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_statuses : "has many (per platform)"
  product_monitoring_monitors ||--o{ product_monitoring_daily_market_prices : "has many"
  product_monitoring_monitors }o..o{ product_monitoring_crawl_results : "外部キーのない条件抽出"
  product_monitoring_excluded_listings |o..o{ product_monitoring_crawl_results : "外部キーのない platform と external_id の照合"
  product_monitoring_excluded_sellers |o..o{ product_monitoring_crawl_results : "外部キーのない platform と seller_id の照合"
```
