# Backmarket モニタリングの内部仕様

## 概要

- Backmarket の出品者が出している出品のうち、収集設定で指定したモデルのものを Backmarket から定期的に受け取って収集結果として持ち、表示と変化通知に使う機能である。
- 外から受け取るものは、利用者が登録する収集設定と、Backmarket の出品者ページと検索 API の応答である。
- 持つものは、収集設定と、出品の値が変わるたびに行を足す収集結果の履歴である。
- 外へ渡すものは、画面への応答と、Discord への変化通知である。

## システム構成

```mermaid
flowchart LR
    browser(["ブラウザ"])
    frontend["frontend"]
    bff["BFF"]
    batch["batch"]
    mysql["MySQL"]
    redis["Redis"]
    proxylist(["プロキシの一覧の提供元"])
    proxy(["プロキシ"])
    backmarket(["Backmarket"])
    discord(["Discord"])
    browser -->|"画面を開く、フォームを送る"| frontend
    frontend -->|"サーバー側から API を呼ぶ"| bff
    bff -->|"収集設定を読み書きし、収集結果を読む"| mysql
    batch -->|"収集設定を読み、収集結果を足す"| mysql
    batch -->|"ジョブを受け取る、プロキシの一覧をキャッシュする"| redis
    batch -->|"プロキシの一覧を受け取る"| proxylist
    batch -->|"出品者ページと検索 API に問い合わせる"| proxy
    proxy --> backmarket
    batch -->|"変化通知を送る"| discord
```

## 機能一覧

- [収集設定の管理](#1-収集設定の管理)
- [出品の定期取得](#2-出品の定期取得)
- [収集結果の表示](#3-収集結果の表示)
- [変化通知](#4-変化通知)

## 機能詳細

### 1. 収集設定の管理

#### 1-1. 概要

- 利用者の登録・編集・複製・削除を受けて、収集設定を作り、変え、消す。削除では、その収集設定の収集結果も消す。

#### 1-2. 収集設定の保存

- 複製は、複製元の値を入れた登録のフォームを開くだけで、登録と同じ API を使う。
- 出品者ページの URL を変えると、収集設定が持つ出品者の数値の ID を消す。この ID は出品者ページから読む値なので、次の取得で読み直させる（[出品の定期取得](#2-出品の定期取得)）。

#### 1-3. 入力の検証

- BFF は入力をそろえてから、出品者ページの URL とモデルの形だけを確かめ、Backmarket には問い合わせない。通らなければ 400 を返す。どの項目が通らなかったかは返さないので、フォームは追加か更新に失敗したことだけを表示する。

#### 1-4. 画面のキャッシュの破棄

- 登録・更新・削除の後、frontend は収集設定の画面だけでなく、収集結果の画面のキャッシュも捨てる。収集結果の画面も、収集設定の名前と出品者ページの URL を表示するためである。

#### 1-5. 処理の流れ

```mermaid
sequenceDiagram
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    browser->>frontend: フォームを送る
    frontend->>bff: 登録・更新・削除の API を呼ぶ
    bff->>bff: 入力をそろえて検証する
    bff->>mysql: 収集設定を書く（削除では収集結果も消す）
    bff-->>frontend: 結果
    frontend->>frontend: 収集設定と収集結果の画面のキャッシュを捨てる
    frontend-->>browser: 結果を表示する
```

### 2. 出品の定期取得

#### 2-1. 概要

- 有効な収集設定ごとに取得間隔が経つたびに、その出品者のそのモデルの出品をすべて Backmarket から受け取り、値が変わった出品と、取得に無くなった出品の収集結果を足す。

#### 2-2. 起動と収集設定の選択

- 取得間隔の経過は、前回、取得間隔が経ったと判定した時刻から測る。時刻には、ジョブを実行した時刻でなく、起動を予定した時刻を使う。
- 取得間隔の選択肢は、起動の間隔の倍数に限る。選択肢は frontend、BFF、API スキーマの説明がそれぞれ持つので、変えるときはすべてをそろえる。
- 同じ収集設定の取得のジョブが、キューにあるか、実行中か、再試行を待っている間は、重ねてキューに入れない。重ねて入れなかった回も、取得間隔が経ったと判定した時刻はその回の時刻に進むので、次の取得は、その回からさらに取得間隔が経つまで始まらない。
- 起動したジョブは、失敗しても再試行しない。取得間隔が経った収集設定は、次の起動でまた選ぶ。

#### 2-3. 出品の問い合わせ

- 出品は、Backmarket の出品者ページが使っている検索 API に、出品者とモデルを条件にして問い合わせて受け取る。問い合わせは、ブラウザを使わず、Chrome の通信を装う HTTP クライアントで、プロキシを経由して行う。
- 検索 API は出品者を数値の ID で絞るが、出品者ページの URL にはその ID が無い。そのため、収集設定がまだ ID を持たないときだけ、出品者ページを取得して ID を読み、収集設定に保存する。
- Backmarket への接続に失敗したときと、Backmarket に止められたとき（2xx 以外の応答、Backmarket の外への転送、チャレンジのページ）は、別のプロキシで取り直す。決めた回数で取得できなければ、取得を失敗にする。
- 検索 API が示す件数より受け取った出品が少ないとき、または読めない出品があるときは、取得を失敗にする。出品が欠けたまま保存に進むと、欠けた出品を売り切れとして保存するためである。
- 取得の失敗は取得のジョブの失敗になり、Sidekiq がジョブを再試行する。再試行でも取得できなければ、その回は何も保存せず、次に取得間隔が経ったときに取得し直す。

#### 2-4. 収集結果の保存

- 出品が1件も無いときは、[収集結果の保存](external-spec.md#収集結果の保存)のとおり何も保存せず、警告のログを残す。
- [収集結果の保存](external-spec.md#収集結果の保存)の「値が同じなら保存しない」は、取得した出品ごとに最新の収集結果と比べて判定する。比べるのは、出品の ID と取得日時を除く、保存するすべての値である。足した収集結果は[変化通知](#4-変化通知)に渡す。
- 取得に無い出品の在庫0の収集結果は、最新の収集結果で在庫があった出品にだけ足し、変化通知には渡さない。その出品がまた現れたときは、[変化通知](#4-変化通知)がこの在庫0の行を1つ前の収集結果として読み、入荷と判定する。
- 保存は出品ごとに確定し、取得の全体を1つのトランザクションにしない。

#### 2-5. 処理の流れ

```mermaid
sequenceDiagram
    participant batch as batch
    participant redis as Redis
    participant mysql as MySQL
    participant backmarket as Backmarket（プロキシ経由）
    Note over batch: 一定の間隔で起動する
    batch->>mysql: 有効で、取得間隔が経った収集設定を選ぶ
    batch->>redis: 収集設定ごとに取得のジョブをキューに入れる
    redis->>batch: 取得のジョブを渡す
    opt 収集設定が出品者の ID を持っていない
        batch->>backmarket: 出品者ページを取得する
        batch->>mysql: ページから読んだ出品者の ID を保存する
    end
    batch->>backmarket: 出品者の ID とモデルで、検索 API に1回問い合わせる
    backmarket-->>batch: 出品の一覧（すべての出品）
    alt 出品が0件
        Note over batch: 何も保存せず、警告のログを残して終える
    else 出品が1件以上
        batch->>mysql: 出品ごとの最新の収集結果を読む
        loop 取得した出品ごと
            opt 最新の収集結果と値が違う
                batch->>mysql: 収集結果を足す
                Note over batch: 足した収集結果を変化通知に渡す
            end
        end
        batch->>mysql: 前回在庫があり、今回の取得に無い出品に、在庫0の収集結果を足す
    end
```

### 3. 収集結果の表示

#### 3-1. 概要

- 収集結果の画面に、収集設定ごとに、表示する出品のいまの値を返す。

#### 3-2. 画面の組み立て

- 収集設定の一覧は、収集設定ごとの「編集」でフォームを開くために使う。
- 2つの API のどちらかが失敗したときは、画面全体をエラーの表示にする。

#### 3-3. 表示する出品の読み出し

- [表示する出品](external-spec.md#表示する出品)は、出品ごとの最新の収集結果から選ぶ。出品の定期取得が前回の値として比べるのと同じ行である。
- [収集結果の表示](external-spec.md#3-収集結果の表示)の並び順は、BFF が読むときに価格の安い順に並べて返す。frontend は返った順のまま表示する。
- ページには分けず、当てはまる出品をすべて返す。

#### 3-4. 処理の流れ

```mermaid
sequenceDiagram
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    browser->>frontend: 収集結果の画面を開く
    par 収集結果
        frontend->>bff: 収集結果の API を呼ぶ
        bff->>mysql: 表示する出品を読む
        bff-->>frontend: 収集設定ごとにまとめた収集結果
    and 収集設定の一覧
        frontend->>bff: 収集設定の一覧の API を呼ぶ
        bff->>mysql: 収集設定を読む
        bff-->>frontend: 収集設定の一覧
    end
    frontend-->>browser: 画面を表示する
```

### 4. 変化通知

#### 4-1. 概要

- 出品の定期取得が、取得した出品の収集結果を足すたびに、その出品が値下がりしたか入荷したかを判定し、そうであれば Discord に送る。

#### 4-2. 呼び出し

- 変化通知は、出品の定期取得のジョブの中で、取得した出品の収集結果を1件足すたびにその場で呼ばれる。通知のためのキューは持たない。
- [通知の条件](external-spec.md#通知の条件)の初回の取得は、収集設定に収集結果が1件も無い状態で始まった取得とみなし、その取得では呼ばない。

#### 4-3. 送るかの判定

- 通知する理由は、足した収集結果と、その出品の1つ前の収集結果だけから決める。条件は[通知の条件](external-spec.md#通知の条件)のとおり。
- [通知の条件](external-spec.md#通知の条件)の、同じ値で何度も送らない判定は、送った通知の記録を持たず、収集結果の履歴で行う。直近の期間に保存した、同じ出品の収集結果の値と比べる。

#### 4-4. 送信

- 送信先は Discord の Webhook で、環境変数 `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL` で与える。未設定か、Discord の Webhook の URL でなければ送らない。
- 送信に失敗したときは、エラーのログを残すだけで、ジョブを失敗にしない。収集結果の保存は取り消さず、送り直さない。

#### 4-5. 処理の流れ

```mermaid
sequenceDiagram
    participant batch as batch
    participant mysql as MySQL
    participant discord as Discord
    Note over batch: 出品の定期取得が、取得した出品の収集結果を1件足す
    batch->>batch: 足した収集結果と1つ前の収集結果から、通知する理由を決める
    opt 通知する理由がある
        batch->>mysql: 直近の期間の、同じ出品の収集結果を読む
        opt 同じ値の収集結果が無い
            batch->>discord: Webhook に本文を送る
        end
    end
```

## API 一覧

| API | 役割 |
| --- | --- |
| [`GET /api/v1/backmarket_monitoring/watch_targets`](../../development/api/schema/README.md#get-apiv1backmarket_monitoringwatch_targets) | 収集設定の管理で一覧を表示し、収集結果の表示で「編集」のフォームを開くために呼ぶ |
| [`POST /api/v1/backmarket_monitoring/watch_targets`](../../development/api/schema/README.md#post-apiv1backmarket_monitoringwatch_targets) | 収集設定の管理で、登録と複製のときに呼ぶ |
| [`PUT /api/v1/backmarket_monitoring/watch_targets/{id}`](../../development/api/schema/README.md#put-apiv1backmarket_monitoringwatch_targetsid) | 収集設定の管理で、編集のときに呼ぶ |
| [`DELETE /api/v1/backmarket_monitoring/watch_targets/{id}`](../../development/api/schema/README.md#delete-apiv1backmarket_monitoringwatch_targetsid) | 収集設定の管理で、削除のときに呼ぶ |
| [`GET /api/v1/backmarket_monitoring/watch_results`](../../development/api/schema/README.md#get-apiv1backmarket_monitoringwatch_results) | 収集結果の表示で、表示する出品を読むために呼ぶ |

## テーブル一覧

| テーブル | 役割 |
| --- | --- |
| [`backmarket_monitoring_watch_targets`](../../development/database/schema/backend-db/backmarket_monitoring_watch_targets.md) | 収集設定の管理が読み書きする。出品の定期取得が、取得する収集設定を選ぶために読み、出品者の ID と、取得間隔が経ったと判定した時刻を書く |
| [`backmarket_monitoring_watch_results`](../../development/database/schema/backend-db/backmarket_monitoring_watch_results.md) | 出品の定期取得が足す。出品の定期取得と変化通知が前回の値との比較に、収集結果の表示が表示する出品を選ぶために読む。収集設定の削除で消える |

```mermaid
erDiagram
  backmarket_monitoring_watch_targets {
    bigint id PK
  }
  backmarket_monitoring_watch_results {
    bigint id PK
    bigint watch_target_id FK
  }
  backmarket_monitoring_watch_targets ||--o{ backmarket_monitoring_watch_results : "has many"
```

## 非機能要件

### パフォーマンス

- 時間の目標は決めていない。いまの作りは、収集設定ごとの取得が、選んだ取得間隔ごとに始まることを前提にしている。
- 取得のジョブは、商品モニタリングの一覧の取得と同じ batch のプロセス（Compose service `backend-batch-1`）で動き、同時に動けるジョブの数はそのプロセスの設定で決まる。商品モニタリングの取得がプロセスを占めている間は、Backmarket の取得は待たされ、取得間隔より遅れて始まる。
- 1つの収集設定の取得は、出品の数によらず、検索 API への1回の問い合わせで終わる。出品の数が1回で受け取れる上限を超えると、取得は失敗する（[出品の定期取得](external-spec.md#2-出品の定期取得)）。
- 収集結果の行は、値が変わるたびに増え、収集設定を消すまで消えない。出品ごとの最新の行は、収集設定の履歴の全体から探すので、履歴が増えるほど、保存の前の比較と表示で読む量が増える。表示はページに分けないので、在庫のある出品が増えるほど、応答も大きくなる。

### 信頼性

- 取得は、Backmarket の検索 API、プロキシ、プロキシの一覧の提供元に頼る。検索 API は Backmarket が自社の画面のために使っているもので、外向けに提供された API ではないので、予告なく変わって取得できなくなり得る。
- 頼っているものが止まっている間は、取得が失敗し、その間の値の変化は収集結果にも通知にも残らない。原因が直れば、次に取得間隔が経ったときから、人の作業なしで取得が戻り、止まる前の最新の収集結果と比べて保存と通知を続ける。
- 取得のジョブを再試行しても、収集結果と通知は重ならない。前回と同じ値の出品は、保存も通知もしないためである。ただし、収集設定の初回の取得が保存の途中で失敗すると、再試行は初回とみなされず、残りの出品を入荷として通知する。
- Discord への送信に失敗した通知は、失われる。Discord が止まっていても、取得と保存は続く。

### セキュリティ

- この機能の画面と API は、ログインを求めず、呼び出した人を確かめない。管理操作の認可は、[認証基盤の構成](../../development/auth-provider/architecture.md#会員登録とログイン) にあるとおり、方針が決まっていない。
- 利用者が入れる出品者ページの URL は、batch が接続する先になる。BFF は出品者ページの形の URL だけを受け付け、batch も接続先を Backmarket の HTTPS のホストに限る。モデルは検索 API の条件式に入るので、BFF は条件式を壊す文字を受け付けない。
- Backmarket から受け取った商品名などは Discord への本文に入るので、メンションを無効にして送る。
- 秘密の値は、プロキシの一覧の URL、プロキシの認証情報、Discord の Webhook URL である。URL は環境変数で与え、コードと DB に持たない。プロキシの認証情報は、プロキシの一覧の提供元から受け取り、Redis にそのままキャッシュする。個人の情報は持たない。

### オブザーバビリティ

- ジョブの例外は Bugsnag に送る。Bugsnag に送った例外は、環境変数 `BUGSNAG_DISCORD_WEBHOOK_URL` があれば Discord にも送る。取得の失敗はジョブの例外になるので、Bugsnag と Discord で気づける。
- 本番と integration では、Datadog が Sidekiq のジョブの実行をトレースする。
- BFF の API で起きた予期しない例外も Bugsnag に送り、本番と integration では Datadog が BFF のリクエストもトレースする。
- 出品が0件で返ったことと、Discord への送信に失敗したことは、例外にならず、ログにだけ残る。本番のログは [本番ログの調査](../../development/operations/production-logs.md) の手順で、ジョブの状態と再試行は Sidekiq の管理画面（`/sidekiq`）で見る。
- 取得が始まらないことと遅れていることは、知らせる仕組みが無く、Datadog のトレースや Sidekiq の管理画面を見に行くまで気づけない。出品が0件で返ることと送信の失敗も、ログを見に行くまで気づけない。
