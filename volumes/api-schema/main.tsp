import "@typespec/http";
import "./common.tsp";
import "./auth.tsp";
import "./backmarket-monitoring.tsp";
import "./product-monitoring.tsp";

using Http;

@service(#{ title: "Price Monitoring API" })
@doc("BFF（Rails）が frontend に提供する API。日時は ISO 8601 の文字列。")
namespace PriceMonitoring;
