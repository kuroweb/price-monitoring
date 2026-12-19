# Backmarket モニタリングの内部仕様

## 概要

- 収集設定で指定した出品者のモデルの出品を、Backmarket の出品者ページと検索 API から定期的に取得し、収集結果として保存する。保存した収集結果を画面に表示し、値下がりと入荷を Discord に変化通知として送る。
- 収集結果は、出品の値が変わるたびに行を足す履歴として保存する。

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

- 利用者の登録・編集・複製・削除に応じて、収集設定を作成・更新・削除する。収集設定を削除したときは、その収集設定の収集結果も削除する。

#### 1-2. 収集設定の保存

- 複製は、複製元の値を入れた登録のフォームを開くだけで、登録と同じ API を使う。
- 出品者ページの URL を変えると、収集設定が持つ出品者の数値の ID を消す。この ID は出品者ページから読む値なので、次の取得で読み直させる（[出品の定期取得](#2-出品の定期取得)）。

#### 1-3. 入力の検証

- BFF は入力を正規化してから、出品者ページの URL とモデルの形式だけを確かめ、Backmarket には問い合わせない。通らなければ 400 を返す。どの項目が通らなかったかは返さないので、フォームは追加か更新に失敗したことだけを表示する。
- 出品者ページの URL は、Backmarket の出品者ページの形のものだけを受け付ける。batch が接続する先になるためである。
- モデルは、検索 API の条件式に引用符で囲んで入れるので、引用符と `\` を含むものを受け付けない。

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
    bff->>bff: 入力を正規化して検証する
    bff->>mysql: 収集設定を書く（削除では収集結果も消す）
    bff-->>frontend: 結果
    frontend->>frontend: 収集設定と収集結果の画面のキャッシュを捨てる
    frontend-->>browser: 結果を表示する
```

### 2. 出品の定期取得

#### 2-1. 概要

- 有効な収集設定ごとに、取得間隔が経つたびに、その出品者のそのモデルの出品をすべて Backmarket から取得し、値が変わった出品と、今回の取得に無かった出品の収集結果を足す。

#### 2-2. 起動と収集設定の選択

- 取得間隔の経過は、前回、取得間隔が経ったと判定した時刻から測る。時刻には、ジョブを実行した時刻でなく、起動を予定した時刻を使う。
- 取得間隔の選択肢は、起動の間隔の倍数に限る。選択肢は frontend、BFF、API スキーマの説明がそれぞれ持つので、変えるときはすべてをそろえる。
- 同じ収集設定の取得のジョブが、キューにあるか、実行中か、再試行を待っている間は、重ねてキューに入れない。重ねて入れなかった回も、取得間隔が経ったと判定した時刻はその回の時刻に進むので、次の取得は、その回からさらに取得間隔が経つまで始まらない。
- 起動したジョブは、失敗しても再試行しない。取得間隔が経った収集設定は、次の起動でまた選ぶ。

#### 2-3. 出品の問い合わせ

- 出品は、Backmarket の出品者ページが使っている検索 API に、出品者とモデルを条件にして問い合わせ、出品の数によらず1回の問い合わせですべてを受け取る。問い合わせは、ブラウザを使わず、Chrome の通信を装う HTTP クライアントで、プロキシを経由して行う。
- 接続する先は、Backmarket の HTTPS のホストに限り、ほかの URL には接続しない。
- プロキシの一覧は、環境変数で設定した提供元から受け取る。プロキシの認証情報は、プロセスの一覧に出ないよう、引数でなく環境変数で HTTP クライアントに渡す。
- 検索 API は出品者を数値の ID で絞るが、出品者ページの URL にはその ID が無い。そのため、収集設定がまだ ID を持たないときだけ、出品者ページを取得して ID を読み、収集設定に保存する。
- Backmarket への接続に失敗したとき（決めた時間のうちに応答が無いときを含む）と、Backmarket に止められたとき（2xx 以外の応答、Backmarket の外への転送、チャレンジのページ）は、別のプロキシで取り直す。決めた回数で取得できなければ、取得を失敗にする。
- 検索 API が示す件数より受け取った出品が少ないとき、または読めない出品があるときは、取得を失敗にする。出品が欠けたまま保存に進むと、欠けた出品を売り切れとして保存するためである。
- 取得のジョブは、決めた時間を超えると打ち切って失敗にする。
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

- 収集結果の画面に、収集設定ごとに、表示する出品の最新の値を返す。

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

- 出品の定期取得が、取得した出品の収集結果を足すたびに、その出品の値下がりと入荷を判定し、当てはまれば Discord に通知する。

#### 4-2. 呼び出し

- 変化通知は、出品の定期取得のジョブの中で、取得した出品の収集結果を1件足すたびにその場で呼ばれる。通知のためのキューは持たない。
- [通知の条件](external-spec.md#通知の条件)の初回の取得は、収集設定に収集結果が1件も無い状態で始まった取得とみなし、その取得では呼ばない。

#### 4-3. 送るかの判定

- 通知する理由は、足した収集結果と、その出品の1つ前の収集結果だけから決める。条件は[通知の条件](external-spec.md#通知の条件)のとおり。
- [通知の条件](external-spec.md#通知の条件)の、同じ値で何度も送らない判定は、送った通知の記録を持たず、収集結果の履歴で行う。直近の期間に保存した、同じ出品の収集結果の値と比べる。

#### 4-4. 送信

- 送信先は Discord の Webhook で、環境変数 `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL` で設定する。未設定か、Discord の Webhook の URL でなければ送らない。
- 本文は、メンションを無効にして送る。商品名など、Backmarket から受け取った文字列が入るためである。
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

- 1回の取得で Backmarket に送る問い合わせは、取り直しを除いて、出品の数によらず検索 API への1回で、出品者ページは出品者の ID がまだ無いときだけ取得する（[収集設定の保存](#1-2-収集設定の保存)、[出品の問い合わせ](#2-3-出品の問い合わせ)）。
- 1回の問い合わせと取得のジョブにかかる時間には上限があり、取得は際限なく長引かない（[出品の問い合わせ](#2-3-出品の問い合わせ)）。
- 取得が遅れても、待っている取得のジョブは収集設定ごとに1つまでで、キューは際限なく伸びない（[起動と収集設定の選択](#2-2-起動と収集設定の選択)）。

### 信頼性

- 取得を再試行しても、同じ収集設定の取得が重なりかけても、同じ値の収集結果と変化通知を重ねない。値が行き来しても、直近の期間に同じ値を保存した出品では、変化通知を送らない（[起動と収集設定の選択](#2-2-起動と収集設定の選択)、[収集結果の保存](#2-4-収集結果の保存)、[送るかの判定](#4-3-送るかの判定)）。
- 受け取れなかった出品を、売り切れとして保存しない（[出品の問い合わせ](#2-3-出品の問い合わせ)、[収集結果の保存](#2-4-収集結果の保存)）。
- Backmarket への接続に失敗したときと、Backmarket に止められたときは、別のプロキシで取り直して取得を続ける（[出品の問い合わせ](#2-3-出品の問い合わせ)）。
- Discord への送信に失敗しても、取得と収集結果の保存は続く（[送信](#4-4-送信)）。

### セキュリティ

- 利用者が入力した出品者ページの URL で、batch が Backmarket の HTTPS のホスト以外へ接続しない（[入力の検証](#1-3-入力の検証)、[出品の問い合わせ](#2-3-出品の問い合わせ)）。
- 利用者が入力したモデルで、検索 API の条件式を壊さない（[入力の検証](#1-3-入力の検証)）。
- Backmarket から受け取った商品名などを Discord の本文に入れても、メンションを起こさない（[送信](#4-4-送信)）。
- 送信先の設定を誤っても、Discord の Webhook 以外へは送らない（[送信](#4-4-送信)）。
- 秘密情報（プロキシの一覧の URL、Discord の Webhook URL）は環境変数で設定し、コードと DB に持たない。プロキシの認証情報は、プロセスの一覧に出さない（[出品の問い合わせ](#2-3-出品の問い合わせ)、[送信](#4-4-送信)）。

### オブザーバビリティ

- 取得の失敗は取得のジョブの例外になり、Bugsnag に送られ、環境変数で設定していれば Discord にも届く。BFF の予期しない例外も Bugsnag に送られる（[出品の問い合わせ](#2-3-出品の問い合わせ)）。
- 出品が1件も返らなかったことと、Discord への送信の失敗は、ログに残る（[収集結果の保存](#2-4-収集結果の保存)、[送信](#4-4-送信)）。
- 本番と integration では、Datadog が BFF のリクエストと Sidekiq のジョブの実行をトレースする。
