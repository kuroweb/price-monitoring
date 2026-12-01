import "@typespec/http";
import "./common.tsp";
import "./backmarket-monitoring.tsp";

using Http;

@service(#{ title: "Price Monitoring API" })
@doc("BFF（Rails）が frontend に返す API の契約。日時は ISO 8601 の文字列。")
namespace PriceMonitoring;
