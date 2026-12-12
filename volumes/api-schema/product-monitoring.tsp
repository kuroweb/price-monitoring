import "@typespec/http";
import "@typespec/openapi";
import "./common.tsp";

using Http;
using OpenAPI;

namespace PriceMonitoring.ProductMonitoring;

@doc("収集設定")
@extension("additionalProperties", false)
model CrawlSetting {
  @doc("収集設定の id")
  id: int64;

  @doc("名前。1〜255文字")
  name: string;

  @doc("取得を定期実行するか")
  enabled: boolean;

  @doc("定期取得の取得間隔（分）")
  crawl_interval_minutes: int32;

  @doc("検索ワード。無いときは null")
  search_keyword: string | null;

  @doc("サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory`")
  platforms: string[];

  @doc("検索結果URL")
  search_urls: string[];

  @doc("必須語")
  required_keywords: string[];

  @doc("除外語")
  negative_keywords: string[];

  @doc("必須語の入力欄の表記。入力したダブルクォートを残して画面に戻すためのもので、照合には使わない。表記を保存していないときは null")
  required_keywords_text: string | null;

  @doc("除外語の入力欄の表記。必須語の表記と同じ扱い")
  negative_keywords_text: string | null;

  @doc("価格の下限。下限なしは null")
  min_price: int32 | null;

  @doc("価格の上限。上限なしは null")
  max_price: int32 | null;

  @doc("作成日時")
  created_at: offsetDateTime;

  @doc("更新日時")
  updated_at: offsetDateTime;

  @doc("定期取得で最後に一覧ジョブを積んだ日時。まだ積んでいないときは null")
  crawl_enqueued_at: offsetDateTime | null;

  @doc("サイトごとの取得の状況。サイトの並びは `platform` の昇順。一覧ジョブをまだ積んでいないサイトは含まない")
  crawl_statuses: CrawlStatus[];
}

@doc("収集設定のサイトごとの取得の状況")
@extension("additionalProperties", false)
model CrawlStatus {
  @doc("サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory`")
  platform: string;

  @doc("そのサイトの検索結果URLをすべて取得できた最後の日時。まだ無いときは null")
  last_succeeded_at: offsetDateTime | null;

  @doc("最後に取得に失敗した日時。成功しても消さない。まだ無いときは null")
  last_failed_at: offsetDateTime | null;

  @doc("最後の成功より後に失敗しているか")
  failing: boolean;

  @doc("有効な設定で失敗中のまま、最後の成功（一度も成功していなければ初めて一覧ジョブを積んだ時刻）から取得間隔の3倍（最低1時間）が経ったか。収集設定を保存した後は、保存した後に失敗するまで false で、保存した時刻からも数え直す")
  stalled: boolean;
}

@doc("収集設定の一覧")
@extension("additionalProperties", false)
model CrawlSettingList {
  @doc("収集設定。id の新しい順")
  crawl_settings: CrawlSetting[];
}

@doc("収集設定の登録・更新の内容。更新でも、省略した項目は既定値で保存する")
@extension("additionalProperties", false)
model CrawlSettingRequest {
  @doc("名前。空白だけは不可")
  @minLength(1)
  @maxLength(255)
  name: string;

  @doc("取得を定期実行するか")
  enabled?: boolean = false;

  @doc("取得間隔（分）。10・20・30・40・50・60・120・180・240・360・480・720・1440 のいずれか")
  crawl_interval_minutes?: int32 = 10;

  @doc("検索ワード。255文字以内。前後の空白を除き、空なら null で保存する。検索ワードとサイトは両方指定するか両方空にする")
  search_keyword?: string | null;

  @doc("サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`、`iosys`、`janpara`、`treasure_factory`。Yahoo!フリマを含むときは、検索ワードに `/` と制御文字を使えない")
  platforms?: string[] = #[];

  @doc("検索結果URL。1件2048バイトまで、重複は不可。各サイトの HTTPS の検索URLで、イオシスの `t=g` とじゃんぱらの `KEYWORDS` が空のものは不可。検索ワードとサイトが空なら1件以上必要")
  @maxItems(5)
  search_urls?: string[] = #[];

  @doc("必須語。各255文字以内。前後の空白を除き、空と重複を除いて保存する")
  @maxItems(50)
  required_keywords?: string[] = #[];

  @doc("除外語。必須語と同じ制約")
  @maxItems(50)
  negative_keywords?: string[] = #[];

  @doc("必須語の入力欄の表記。照合には使わず、そのまま保存して返す。65535バイト以内。null は表記なし")
  required_keywords_text?: string | null;

  @doc("除外語の入力欄の表記。必須語の表記と同じ扱い")
  negative_keywords_text?: string | null;

  @doc("価格の下限。null は下限なし")
  @minValue(0)
  min_price?: int32 | null;

  @doc("価格の上限。null は上限なし。下限より小さくできない")
  @minValue(0)
  max_price?: int32 | null;
}

@doc("収集結果")
@extension("additionalProperties", false)
model CrawlResult {
  @doc("収集結果の id")
  id: int64;

  @doc("収集設定の id")
  crawl_setting_id: int64;

  @doc("サイト")
  platform: string;

  @doc("サイト上の出品ID")
  external_id: string;

  @doc("出品名")
  name: string;

  @doc("出品URL")
  product_url: string;

  @doc("サムネイルURL。無いときは null")
  thumbnail_url: string | null;

  @doc("価格")
  price: int32;

  @doc("即決価格。無いときは null")
  buyout_price: int32 | null;

  @doc("売り切れなら true、販売中なら false、不明なら null")
  sold: boolean | null;

  @doc("売れた日。無いときは null")
  sold_at: offsetDateTime | null;

  @doc("終了日時。無いときは null")
  ends_at: offsetDateTime | null;

  @doc("作成日時")
  created_at: offsetDateTime;

  @doc("更新日時")
  updated_at: offsetDateTime;

  @doc("新着順の時刻。売れた日が無い売り切れは null")
  recency_at: offsetDateTime | null;

  @doc("サイト上の出品者ID。メルカリ・Yahoo!フリマ・ヤフオクの一覧で分かったときだけ。分からないときは null")
  seller_id: string | null;
}

@doc("収集設定と販売状態ごとの収集結果の件数")
@extension("additionalProperties", false)
model CrawlResultCount {
  @doc("収集設定の id")
  crawl_setting_id: int64;

  @doc("その件数の販売状態。収集結果の `sold` と同じ")
  sold: boolean | null;

  @doc("件数")
  count: int32;
}

@doc("収集結果の一覧")
@extension("additionalProperties", false)
model CrawlResultList {
  @doc("収集結果。`crawl_setting_id` が無いときは収集設定ごとに id の新しい順で最大8件、あるときはその収集設定の行を id の新しい順にすべて")
  crawl_results: CrawlResult[];

  @doc("販売状態ごとの件数。`crawl_setting_id` が無いときだけ返す")
  counts?: CrawlResultCount[];
}

@doc("販売状態。`all`（すべて）、`on_sale`（販売中。`sold` が true でないもの。不明を含む）、`sold`（売り切れ。`sold` が true）")
enum SaleStatus {
  all,
  on_sale,
  sold,
}

@doc("並び。`newest`（新着順。`recency_at` の降順、空は末尾、同じ位置は id の降順）、`price_asc`（価格の安い順）、`price_desc`（価格の高い順）。価格が同じときは id の降順")
enum CrawlResultSort {
  newest,
  price_asc,
  price_desc,
}

@doc("収集結果の検索条件")
@extension("additionalProperties", false)
model CrawlResultSearchRequest {
  @doc("必須語。各255文字以内")
  @maxItems(50)
  required_keywords?: string[] = #[];

  @doc("除外語。各255文字以内")
  @maxItems(50)
  negative_keywords?: string[] = #[];

  @doc("価格の下限。null は下限なし")
  @minValue(0)
  min_price?: int32 | null;

  @doc("価格の上限。null は上限なし。下限より小さくできない")
  @minValue(0)
  max_price?: int32 | null;

  sale_status?: SaleStatus = SaleStatus.all;
  sort?: CrawlResultSort = CrawlResultSort.newest;

  @doc("ページ。1から")
  @minValue(1)
  page?: int32 = 1;
}

@doc("収集結果の1ページ")
@extension("additionalProperties", false)
model CrawlResultPage {
  @doc("収集結果。同じ出品は1件。該当なしは空の配列")
  crawl_results: CrawlResult[];

  @doc("指定したページ")
  page: int32;

  @doc("1ページの上限。12")
  per_page: int32;

  @doc("同じ条件の次のページがあるか")
  has_more: boolean;
}

@doc("モニター")
@extension("additionalProperties", false)
model Monitor {
  @doc("モニターの id")
  id: int64;

  @doc("名前。1〜255文字")
  name: string;

  @doc("最安値の通知評価を行うか")
  enabled: boolean;

  @doc("新着の通知評価を行うか")
  newest_notification_enabled: boolean;

  @doc("必須語")
  required_keywords: string[];

  @doc("除外語")
  negative_keywords: string[];

  @doc("必須語の入力欄の表記。入力したダブルクォートを残して画面に戻すためのもので、照合には使わない。表記を保存していないときは null")
  required_keywords_text: string | null;

  @doc("除外語の入力欄の表記。必須語の表記と同じ扱い")
  negative_keywords_text: string | null;

  @doc("価格の下限。下限なしは null")
  min_price: int32 | null;

  @doc("価格の上限。上限なしは null")
  max_price: int32 | null;

  @doc("作成日時")
  created_at: offsetDateTime;

  @doc("更新日時")
  updated_at: offsetDateTime;
}

@doc("モニターの一覧")
@extension("additionalProperties", false)
model MonitorList {
  @doc("モニター。id の新しい順")
  monitors: Monitor[];

  @doc("通知先が使える形で設定されているか")
  discord_configured: boolean;
}

@doc("モニターの登録・更新の内容。更新でも、省略した項目は既定値で保存する")
@extension("additionalProperties", false)
model MonitorRequest {
  @doc("名前。空白だけは不可")
  @minLength(1)
  @maxLength(255)
  name: string;

  @doc("最安値の通知評価を行うか")
  enabled?: boolean = false;

  @doc("新着の通知評価を行うか")
  newest_notification_enabled?: boolean = false;

  @doc("必須語。各255文字以内。前後の空白を除き、空と重複を除いて保存する")
  @maxItems(50)
  required_keywords?: string[] = #[];

  @doc("除外語。必須語と同じ制約")
  @maxItems(50)
  negative_keywords?: string[] = #[];

  @doc("必須語の入力欄の表記。照合には使わず、そのまま保存して返す。65535バイト以内。null は表記なし")
  required_keywords_text?: string | null;

  @doc("除外語の入力欄の表記。必須語の表記と同じ扱い")
  negative_keywords_text?: string | null;

  @doc("価格の下限。null は下限なし")
  @minValue(0)
  min_price?: int32 | null;

  @doc("価格の上限。null は上限なし。下限より小さくできない")
  @minValue(0)
  max_price?: int32 | null;
}

@doc("モニターに合う収集結果。`sale_status`・`sort`・`page` のいずれかを指定したときは詳細の1ページ、どれも無いときは一覧")
@extension("additionalProperties", false)
model MonitorCrawlResultList {
  @doc("収集結果。同じ出品は1件。一覧は新着順の最大8件で、売れた日が無い売り切れを含まない。詳細は指定した並びの最大12件で、売れた日が無い売り切れは新着順の末尾に含む")
  crawl_results: CrawlResult[];

  @doc("詳細のページ。1から。一覧のときは無い")
  page?: int32;

  @doc("詳細の1ページの件数。12。一覧のときは無い")
  per_page?: int32;

  @doc("詳細で、同じ条件の次のページがあるか。一覧のときは無い")
  has_more?: boolean;
}

@doc("販売中の最安値と直近の平均取引価格")
@extension("additionalProperties", false)
model MonitorSummary {
  @doc("一覧の8件の外も含めた販売中の最安値。該当がなければ null")
  lowest_price: int32 | null;

  @doc("平均取引価格のある最新の日の平均取引価格。該当がなければ null")
  latest_average_transaction_price: int32 | null;
}

@doc("取引の一覧")
@extension("additionalProperties", false)
model TransactionList {
  @doc("抽出条件に合い、売れた日が期間内の収集結果。売れた日の新しい順")
  transactions: CrawlResult[];
}

@doc("日次相場")
@extension("additionalProperties", false)
model DailyMarketPrice {
  @doc("日次相場の id")
  id: int64;

  @doc("日付")
  date: plainDate;

  @doc("平均取引価格。取引がなければ null")
  average_transaction_price: int32 | null;

  @doc("取引件数")
  transaction_count: int32;

  @doc("作成日時")
  created_at: offsetDateTime;

  @doc("更新日時")
  updated_at: offsetDateTime;

  @doc("モニターの id")
  monitor_id: int64;
}

@doc("日次相場の一覧")
@extension("additionalProperties", false)
model DailyMarketPriceList {
  @doc("日次相場。モニターの id と日付の順")
  daily_market_prices: DailyMarketPrice[];
}

@doc("除外する出品者")
@extension("additionalProperties", false)
model ExcludedSeller {
  @doc("除外する出品者の id")
  id: int64;

  @doc("サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction`")
  platform: string;

  @doc("サイト上の出品者ID")
  seller_id: string;

  @doc("登録日時")
  created_at: offsetDateTime;

  @doc("更新日時")
  updated_at: offsetDateTime;
}

@doc("除外する出品者の一覧")
@extension("additionalProperties", false)
model ExcludedSellerList {
  @doc("除外する出品者。id の新しい順")
  excluded_sellers: ExcludedSeller[];
}

@doc("除外する出品者の登録内容")
@extension("additionalProperties", false)
model ExcludedSellerRequest {
  @doc("サイト。`mercari`、`yahoo_fleamarket`、`yahoo_auction` のいずれか")
  platform: string;

  @doc("サイト上の出品者ID。英数字と `_`・`.`・`-` で255文字以内。前後の空白を除き、大文字小文字を区別してそのまま保存する")
  seller_id: string;
}

@doc("除外した出品")
@extension("additionalProperties", false)
model ExcludedListing {
  @doc("除外した出品の id")
  id: int64;

  @doc("サイト")
  platform: string;

  @doc("サイト上の出品ID")
  external_id: string;

  @doc("除外した日時")
  created_at: offsetDateTime;

  @doc("更新日時")
  updated_at: offsetDateTime;
}

@doc("表示用の項目を付けた除外した出品。名前・商品ページ・画像は、同じ出品（`platform` と `external_id` の組）の収集結果のうち id が最も大きい行から引く")
@extension("additionalProperties", false)
model DisplayedExcludedListing {
  ...ExcludedListing;

  @doc("出品名。同じ出品の収集結果が残っていなければ null")
  name: string | null;

  @doc("出品URL。同じ出品の収集結果が残っていなければ null")
  product_url: string | null;

  @doc("サムネイルURL。無いとき、または同じ出品の収集結果が残っていなければ null")
  thumbnail_url: string | null;
}

@doc("除外した出品の一覧")
@extension("additionalProperties", false)
model ExcludedListingList {
  @doc("除外した出品。id の新しい順")
  excluded_listings: DisplayedExcludedListing[];
}

@doc("除外する出品の登録内容")
@extension("additionalProperties", false)
model ExcludedListingRequest {
  @doc("サイト。`mercari`、`iosys`、`janpara`、`yahoo_fleamarket`、`yahoo_auction`、`treasure_factory` のいずれか")
  platform: string;

  @doc("サイト上の出品ID。前後の空白を除いて1〜255文字")
  external_id: string;
}

alias EmptyOk = {
  @statusCode statusCode: 200;
  @body body: Common.EmptyResponse;
};

@tag("ProductMonitoring")
@route("/api/v1/product_monitoring/crawl_settings")
interface CrawlSettings {
  @doc("収集設定を id の新しい順に返す")
  @get
  list(): CrawlSettingList;

  @doc("収集設定を検証して保存し、保存した収集設定を返す")
  @post
  create(@body body: CrawlSettingRequest):
    | CrawlSetting
    | Common.BadRequestResponse;

  @doc("収集設定を返す")
  @get
  @route("{id}")
  read(@doc("収集設定の id") @path id: int64):
    | CrawlSetting
    | Common.NotFoundResponse;

  @doc("収集設定を検証して保存し、保存後の収集設定を返す。必須語・除外語・価格帯を変えたときは、新しい条件に合わない保存済みの収集結果を削除する")
  @put
  @route("{id}")
  update(
    @doc("収集設定の id") @path id: int64,
    @body body: CrawlSettingRequest,
  ): CrawlSetting | Common.BadRequestResponse | Common.NotFoundResponse;

  @doc("収集設定を削除する。削除できなかったときは 400 を返す")
  @delete
  @route("{id}")
  delete(@doc("収集設定の id") @path id: int64):
    | EmptyOk
    | Common.BadRequestResponse
    | Common.NotFoundResponse;

  @doc("保存済みの条件で取得して保存するジョブを受け付ける。取得は応答のあとで、応答の時点で完了しているとは限らない。保存済みの検索結果URLが検索URLとして不正なときは 400 を返す")
  @post
  @route("{id}/sync")
  sync(@doc("収集設定の id") @path id: int64):
    | {
        @statusCode statusCode: 202;
        @body body: Common.EmptyResponse;
      }
    | Common.BadRequestResponse
    | Common.NotFoundResponse;
}

@tag("ProductMonitoring")
@route("/api/v1/product_monitoring/crawl_results")
interface CrawlResults {
  @doc("除外した出品と除外する出品者の出品を除いた収集結果を返す")
  @get
  list(
    @doc("収集設定の id。指定するとその収集設定の収集結果をすべて返し、`counts` は返さない")
    @query
    crawl_setting_id?: int64,
  ): CrawlResultList;

  @doc("保存済みの収集結果から、抽出条件に合う出品を1ページ返す。除外した出品と除外する出品者の出品は含めない。収集や保存は実行しない")
  @post
  @route("search")
  search(@body body: CrawlResultSearchRequest):
    | CrawlResultPage
    | Common.BadRequestResponse;

  @doc("収集結果の行を削除する")
  @delete
  @route("{id}")
  delete(@doc("収集結果の id") @path id: int64):
    | EmptyOk
    | Common.NotFoundResponse;
}

@tag("ProductMonitoring")
@route("/api/v1/product_monitoring/monitors")
interface Monitors {
  @doc("モニターを id の新しい順に返し、通知先が設定されているかも返す")
  @get
  list(): MonitorList;

  @doc("モニターを検証して保存し、保存した設定を返す")
  @post
  create(@body body: MonitorRequest): Monitor | Common.BadRequestResponse;

  @doc("モニターを検証して保存し、保存後の設定を返す。抽出条件を変えたときは、それまでの日次相場を削除する")
  @put
  @route("{id}")
  update(
    @doc("モニターの id") @path id: int64,
    @body body: MonitorRequest,
  ): Monitor | Common.BadRequestResponse | Common.NotFoundResponse;

  @doc("モニターと、その日次相場を削除する")
  @delete
  @route("{id}")
  delete(@doc("モニターの id") @path id: int64):
    | EmptyOk
    | Common.NotFoundResponse;

  @doc("抽出条件に合う、除外されていない収集結果を返す")
  @get
  @route("{id}/crawl_results")
  crawlResults(
    @doc("モニターの id") @path id: int64,
    @doc("詳細の販売状態。省略時は `all`") @query sale_status?: SaleStatus,
    @doc("詳細の並び。省略時は `newest`") @query sort?: CrawlResultSort,
    @doc("詳細のページ。1から。省略時は 1")
    @minValue(1)
    @query
    page?: int32,
  ): MonitorCrawlResultList | Common.BadRequestResponse | Common.NotFoundResponse;

  @doc("販売中の最安値と、平均取引価格のある最新の日の平均取引価格を返す")
  @get
  @route("{id}/summary")
  summary(@doc("モニターの id") @path id: int64):
    | MonitorSummary
    | Common.NotFoundResponse;

  @doc("今日を含む直近365日の日次相場を集計して保存する")
  @post
  @route("{id}/aggregate_daily_market_prices")
  aggregateDailyMarketPrices(@doc("モニターの id") @path id: int64):
    | EmptyOk
    | Common.NotFoundResponse;

  @doc("抽出条件に合い、売れた日が期間内の収集結果を、売れた日の新しい順に返す。終了日が開始日より前、または開始日からの日数が365以上なら 400 を返す")
  @get
  @route("{id}/transactions")
  transactions(
    @doc("モニターの id") @path id: int64,
    @doc("開始日") @query start_date: plainDate,
    @doc("終了日") @query end_date: plainDate,
  ): TransactionList | Common.BadRequestResponse | Common.NotFoundResponse;
}

@tag("ProductMonitoring")
@route("/api/v1/product_monitoring/daily_market_prices")
interface DailyMarketPrices {
  @doc("すべてのモニターの日次相場を、モニターの id と日付の順に返す")
  @get
  list(): DailyMarketPriceList;
}

@tag("ProductMonitoring")
@route("/api/v1/product_monitoring/excluded_sellers")
interface ExcludedSellers {
  @doc("除外する出品者を id の新しい順に返す")
  @get
  list(): ExcludedSellerList;

  @doc("サイトと出品者IDの組を、除外する出品者として登録する。同じ組が登録済みなら 409 を返す")
  @post
  create(@body body: ExcludedSellerRequest):
    | ExcludedSeller
    | Common.BadRequestResponse
    | Common.ConflictResponse;

  @doc("除外する出品者の登録を解除する。収集結果は消さない")
  @delete
  @route("{id}")
  delete(@doc("除外する出品者の id") @path id: int64):
    | EmptyOk
    | Common.NotFoundResponse;
}

@tag("ProductMonitoring")
@route("/api/v1/product_monitoring/excluded_listings")
interface ExcludedListings {
  @doc("除外した出品を id の新しい順に返す")
  @get
  list(): ExcludedListingList;

  @doc("サイトと出品IDの組を、除外した出品として登録する。どの収集設定の収集結果かによらず、同じ組の収集結果をすべて外す。同じ組が登録済みなら 409 を返す")
  @post
  create(@body body: ExcludedListingRequest):
    | ExcludedListing
    | Common.BadRequestResponse
    | Common.ConflictResponse;

  @doc("除外を取り消す。収集結果は消さない")
  @delete
  @route("{id}")
  delete(@doc("除外した出品の id") @path id: int64):
    | EmptyOk
    | Common.NotFoundResponse;
}
