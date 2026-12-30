import "@typespec/http";
import "@typespec/openapi";
import "./common.tsp";

using Http;
using OpenAPI;

namespace PriceMonitoring.BackmarketMonitoring;

@doc("収集設定")
@extension("additionalProperties", false)
model WatchTarget {
  @doc("収集設定の id")
  id: int64;

  @doc("名前")
  name: string;

  @doc("出品者ページの URL")
  seller_url: string;

  @doc("出品者の数値 ID。初回の同期で読むまでは null")
  merchant_id: int32 | null;

  @doc("モデル。小文字")
  models: string[];

  @doc("取得を定期実行するか")
  enabled: boolean;

  @doc("定期取得の取得間隔（分）")
  crawl_interval_minutes: int32;

  @doc("定期取得で最後に同期ジョブを積んだ日時。まだ積んでいないときは null")
  crawl_enqueued_at: offsetDateTime | null;

  @doc("作成日時")
  created_at: offsetDateTime;

  @doc("更新日時")
  updated_at: offsetDateTime;
}

@doc("収集設定の一覧")
@extension("additionalProperties", false)
model WatchTargetList {
  @doc("収集設定。id の新しい順")
  watch_targets: WatchTarget[];
}

@doc("収集設定の登録内容")
@extension("additionalProperties", false)
model CreateWatchTargetRequest {
  @doc("名前。空白だけは不可")
  @minLength(1)
  @maxLength(255)
  name: string;

  @doc("出品者ページの URL（`https://www.backmarket.co.jp/ja-jp/s/<出品者>/<UUID>`）。`?` と `#` 以降は保存しない。保存する部分は255文字以内")
  seller_url: string;

  @doc("モデル。各100文字以内、`\"` と `\\` は不可。小文字にし、重複を除いて保存する")
  @minItems(1)
  @maxItems(20)
  models: string[];

  @doc("取得を定期実行するか")
  enabled?: boolean = true;

  @doc("取得間隔（分）。10・20・30・40・50・60・120・180・240・360・480・720・1440 のいずれか")
  crawl_interval_minutes?: int32 = 60;
}

@doc("収集設定の更新内容。省略した項目は変えない。出品者ページの URL を変えると `merchant_id` は null に戻り、次の同期で読み直す")
@extension("additionalProperties", false)
model UpdateWatchTargetRequest {
  @doc("名前。空白だけは不可")
  @minLength(1)
  @maxLength(255)
  name?: string;

  @doc("出品者ページの URL。登録と同じ制約")
  seller_url?: string;

  @doc("モデル。登録と同じ制約")
  @minItems(1)
  @maxItems(20)
  models?: string[];

  @doc("取得を定期実行するか")
  enabled?: boolean;

  @doc("取得間隔（分）。登録と同じ選択肢")
  crawl_interval_minutes?: int32;
}

@doc("出品ごとの最新の収集結果")
@extension("additionalProperties", false)
model WatchResult {
  @doc("出品の ID")
  listing_id: int64;

  @doc("商品名")
  name: string;

  @doc("構成（CPU・容量・メモリなど）")
  description: string | null;

  @doc("グレード。`Aグレード` など")
  grade: string | null;

  @doc("価格（円）")
  price: int32;

  @doc("在庫")
  stock: int32;

  @doc("出品の商品ページの URL")
  product_url: string;

  @doc("取得日時")
  crawled_at: offsetDateTime;
}

@doc("収集設定ごとの収集結果")
@extension("additionalProperties", false)
model WatchResultSection {
  @doc("収集設定の id")
  watch_target_id: int64;

  @doc("収集設定の名前")
  watch_target_name: string;

  @doc("出品者ページの URL")
  seller_url: string;

  @doc("在庫のある出品の最新の収集結果。価格の安い順")
  watch_results: WatchResult[];
}

@doc("収集結果の一覧")
@extension("additionalProperties", false)
model WatchResultList {
  @doc("収集設定ごとの収集結果。収集設定の id の新しい順で、在庫のある出品が無い収集設定は含めない")
  watch_result_sections: WatchResultSection[];
}

@tag("BackmarketMonitoring")
@route("/api/v1/backmarket_monitoring/watch_targets")
interface WatchTargets {
  @doc("収集設定を id の新しい順に返す")
  @get
  list(): WatchTargetList;

  @doc("収集設定を保存し、保存した収集設定を返す")
  @post
  create(@body body: CreateWatchTargetRequest):
    | WatchTarget
    | Common.BadRequestResponse;

  @doc("収集設定を更新し、更新した収集設定を返す")
  @put
  @route("{id}")
  update(
    @doc("収集設定の id") @path id: int64,
    @body body: UpdateWatchTargetRequest,
  ): WatchTarget | Common.BadRequestResponse | Common.NotFoundResponse;

  @doc("収集設定と、その収集結果を削除する")
  @delete
  @route("{id}")
  delete(@doc("収集設定の id") @path id: int64):
    | {
        @statusCode statusCode: 200;
        @body body: Common.EmptyResponse;
      }
    | Common.NotFoundResponse;
}

@tag("BackmarketMonitoring")
@route("/api/v1/backmarket_monitoring/watch_results")
interface WatchResults {
  @doc("収集設定ごとに、在庫のある出品の最新の収集結果を返す")
  @get
  list(): WatchResultList;
}
