# GLOSSARY.md

## 商品モニタリング

サイトから収集結果を集め、モニターごとに最安値と日次相場を見て、最安値の値下がりを通知する機能。

| 用語 | 英語 | 定義 |
| --- | --- | --- |
| 商品モニタリング | product monitoring | 収集結果の収集から、モニターごとの表示・通知・日次相場までを含む機能全体 |

### 収集設定

| 用語 | 英語 | 定義 |
| --- | --- | --- |
| 収集設定 | crawl setting | サイト・検索ワード・検索結果URLと保存条件からなる、収集結果を集める設定 |
| 検索ワード | search keyword | 選んだサイトの検索に使う語 |
| 検索結果URL | search url | 利用者が収集設定に登録する、サイトの検索結果ページのURL |
| 保存条件 | retention criteria | 収集設定が、収集結果として保存するものを決める条件。必須語・除外語・価格帯からなる |
| 必須語 | required keywords | 保存条件のうち、名前にすべて含まれていなければならない語 |
| 除外語 | negative keywords | 保存条件のうち、1つでも名前に含まれると外れる語 |
| 価格帯 | price range | 保存条件のうち、価格の下限と上限 |
| 取得間隔 | crawl interval | 収集設定ごとに選ぶ、定期取得でサイトから検索結果を取り直す間隔 |
| 取得の状況 | crawl status | 収集設定のサイトごとの、最後に成功した日時と最後に失敗した日時。成功は、そのサイトの検索結果URLをすべて取得できたこと |
| 失敗中 | failing | 取得の状況のうち、最後の成功より後に失敗しているもの |
| 取得が止まっている | stalled | 有効な収集設定のサイトが、失敗中のまま、最後の成功から取得間隔の3倍（最低1時間）経ったこと。収集設定を保存した後は、保存した後の失敗から判断し直す。画面では「長く成功していません」と出す |

### 収集結果

| 用語 | 英語 | 定義 |
| --- | --- | --- |
| 収集結果 | crawl result | 収集設定がサイトから集めて保存した、1件分の名前・価格などの情報。サイト上の同じものを複数の収集設定が集めると、収集設定ごとにある |
| 販売状態 | sale status | 収集結果が、集めた時点でサイト上で販売中か売り切れか。分からないものは「不明」とする。リアルタイムの在庫ではない |
| 売れた日 | sold date | 収集結果がサイト上で売れた日 |
| 出品 | listing | サイト上の1件の売り物。サイトと出品IDの組で区別する。複数の収集設定が同じ出品を集めると、収集結果は収集設定ごとにある |
| 除外した出品 | excluded listing | 利用者が収集結果のカードから除外した、サイトと出品IDの組。その出品の収集結果を、どの収集設定のものも計測全体の表示・通知・集計から外す |
| 出品者ID | seller id | サイト上で出品者を表すID。メルカリ・Yahoo!フリマ・ヤフオクの一覧から読む。サイトごとに別の名前空間で、大文字小文字まで区別する |
| 除外する出品者 | excluded seller | 利用者が登録した、サイトと出品者IDの組。その出品者の収集結果を計測全体の表示・通知・集計から外す。出品者IDが分からない収集結果は外さない |
| 新着順 | newest | 収集結果を新しい順に並べる順。販売中と販売状態が不明な収集結果は初めて保存した時刻、売れた日がある売り切れはその売れた日で比べる。売れた日が無い売り切れの扱いと、画面ごとの件数は[収集結果の表示](features/product-monitoring/crawl-results.md#収集結果の表示)を参照する |

### モニター

| 用語 | 英語 | 定義 |
| --- | --- | --- |
| モニター | monitor | モニタリングしたい商品（例: iPhone 15 128GB）を、抽出条件で指定する設定。収集設定とは結び付かない |
| 抽出条件 | extraction criteria | 収集結果から、モニターで見るものを抽出する条件。必須語・除外語・価格帯からなる |
| 必須語 | required keywords | 抽出条件のうち、名前にすべて含まれていなければならない語 |
| 除外語 | negative keywords | 抽出条件のうち、1つでも名前に含まれると外れる語 |
| 価格帯 | price range | 抽出条件のうち、価格の下限と上限 |
| 最安値 | lowest price | 抽出条件に一致する、販売中の収集結果の最も安い価格。販売状態が不明な収集結果は含めない |
| 最安値の変化 | lowest price change | 最安値の価格が、前回の最安値から変わったこと。最安値に並ぶ収集結果が入れ替わっても、価格が同じなら変化ではない。最安値の収集結果が一度なくなったときは、なくなる前の最安値と比べる |
| 最安値通知 | lowest price notification | 最安値の変化のうち、前回より下がったものを、通知先に知らせること |
| 新着通知 | newest notification | 抽出条件に一致する販売中の収集結果のうち、サイト上の同じものが初めて保存されたものを、通知先に知らせること。販売状態が不明な収集結果は含めない |

### 日次相場

| 用語 | 英語 | 定義 |
| --- | --- | --- |
| 日次相場 | daily market price | モニターごと・日ごとの、平均取引価格、取引価格の中央値、最安取引価格、最高取引価格、取引件数 |
| 取引 | transaction | 抽出条件に一致し、売れた日が分かる収集結果。サイト上で成立した取引を表す |
| 平均取引価格 | average transaction price | 取引の価格の平均 |
| 取引価格の中央値 | median transaction price | 取引を価格の順に並べたときの中央の価格。件数が偶数なら中央の2件の平均。画面の表とグラフでは「中央値」と出す |
| 最安取引価格 | lowest transaction price | 取引の最も安い価格。販売中の収集結果から求める最安値とは別のもの。画面の表とグラフでは「最安」と出す |
| 最高取引価格 | highest transaction price | 取引の最も高い価格。画面の表とグラフでは「最高」と出す |
| 取引件数 | transaction count | 取引の件数 |
| サイト別の相場 | transaction prices by platform | 表示期間の取引をサイトごとに分けて求めた、取引価格の中央値・平均・最安・最高と取引件数 |
| 日次相場の集計 | daily market price aggregation | モニターの取引から、日次相場を作り直すこと |

## Backmarket モニタリング

Backmarket の出品者が出している出品のうち、指定したモデルのものを定期的に取得し、値下がりと入荷を通知する機能。商品モニタリングと語はそろえるが、定義はこの節のものを使い、データも共有しない。

| 用語 | 英語 | 定義 |
| --- | --- | --- |
| Backmarket モニタリング | backmarket monitoring | 収集設定に沿った出品の取得から、収集結果の表示と変化通知までを含む機能全体 |
| 収集設定 | watch target | 利用者が登録する、出品者（出品者ページの URL）とモデルの組。無効にすると取得しない |
| 取得間隔 | crawl interval | 収集設定ごとに、出品を取り直す間隔 |
| 出品者 | seller | Backmarket で商品を出品している事業者。出品者ページの URL で指定する |
| モデル | model | Backmarket が商品に付けるモデル名（例: Mac Studio、Mac mini）。出品者ページの絞り込みの「モデル」と同じ |
| 出品 | listing | 出品者が出している、構成・グレードごとの1件の売り物。listing_id で区別する |
| 収集結果 | watch result | 出品を取得した時点の商品名・構成・グレード・価格・在庫・商品ページの URL |
| グレード | grade | Backmarket が商品の外観の状態を表す等級（A・B・C など） |
| 変化通知 | change notification | 値下がりと入荷を、通知先に知らせること |
| 入荷 | arrival | 前回の取得に無かった出品、または在庫0から戻った出品が現れること |

## 開発

アプリの呼び名と、ローカル開発・文書の語。`docs/`・`README.md`・`AGENTS.md` ではこの語を使う。

### アプリ

| 用語 | 英語 | 定義 |
| --- | --- | --- |
| backend | backend | `volumes/backend` の Rails アプリ。BFF と batch からなる |
| BFF | BFF | backend のうち、frontend からの API と OIDC のログインを受けるプロセス。Compose service は `backend` |
| batch | batch | backend のうち、Sidekiq で job を実行するプロセス。Compose service は `backend-batch-1`〜`backend-batch-3` で、コードは BFF と共通 |
| frontend | frontend | `volumes/frontend` の Next.js のアプリ |
| Provider | provider | `volumes/auth-provider` の Rails アプリ。OIDC Provider として会員登録とログインを受け持つ |
| Client | client | Provider にログインを任せるアプリ。このリポジトリでは BFF |
| 認証基盤 | authentication platform | Provider と Client の組 |
| コンポーネント | component | backend・frontend・Provider のように、アプリごとに分けた開発の領域 |
| レイヤー | layer | アプリの中で責務ごとに分けたコードの区分。backend の controller・model・service・job、frontend の page・component・api など |

### ローカル開発

| 用語 | 英語 | 定義 |
| --- | --- | --- |
| ホスト | host | Docker を動かしているマシン。コンテナの外側 |
| メイン | main | リポジトリの元のチェックアウト。worktree の setup のコピー元 |
| worktree | worktree | Orca か `git worktree add` で作る、メインとは別のチェックアウト。Compose project もメインと分かれる |
| 開発ホスト | development host | 別の Mac から使うときの、環境を動かしているマシン |
| 実行場所 | execution location | コマンドを実行するマシンとコンテナ。アプリのコマンドの実行場所は [AGENTS.md](../AGENTS.md#コマンドの実行場所) の表で決める |

### 文書

| 用語 | 英語 | 定義 |
| --- | --- | --- |
| 正本 | canonical document | ある話題の詳細を書く、ただ一つの文書。ほかの文書は正本へリンクする |
| 一次情報 | primary source | 実際の動作・定義そのものであるコード・スキーマ・設定。文書はその写しを持たない |
| スキーマ | schema | DB の comment を説明の正本として、schema.rb から作った DB を tbls が読んで生成する、テーブル・カラム・インデックス・外部キーの文書。DB ごとに1つ作り、`docs/development/database/schema/<db_name>/` に置く |
| 一次情報の照合 | docs sources check | 文書の front matter の `sources` に書いた一次情報のハッシュを、CI でファイルの今の内容と比べる検査。食い違ったら文書を確かめてハッシュを更新する |
| 運用手順 | operations | 開発・本番の環境を動かし保つ手順。`docs/development/` の `operations/` に置く |
