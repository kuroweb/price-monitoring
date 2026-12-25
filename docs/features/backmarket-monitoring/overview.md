# Backmarket モニタリング

Backmarket モニタリングを変更・調査する開発者と AI エージェント向けに、機能ごとの振る舞いと実装の要点を示す。

## 読み方

機能ごとに、次の2つの節に分けて書く。

| 節 | 書いてあること |
| --- | --- |
| 振る舞い | 利用者から見える決まり。変えると仕様変更になる |
| 実装の要点 | 振る舞いを実現する仕組みのうち、コードを1か所読んでも分からない理由、制約、構成要素をまたぐ流れ。変えるときは、書いてある制約を守る |

## 概要

- Backmarket の特定の出品者が出している、特定のモデルの出品の、値下がりと入荷に気づくための機能。
- Backmarket の出品者とモデルを収集設定として登録すると、収集設定ごとに選んだ取得間隔で、その出品者のそのモデルの出品を取得し、出品ごとに収集結果を保存する。値下がりと入荷は Discord に通知する。収集結果は取得した時点のもので、リアルタイムではない。

## ユースケース

```mermaid
flowchart LR
    user((利用者))
    target["収集設定を登録する"]
    result["出品を見る"]
    notice["変化通知を受ける"]
    user --> target
    user --> result
    user --> notice
```

## 画面一覧

| 画面 | パス | 役割 |
| --- | --- | --- |
| 収集結果 | `/backmarket-monitoring` | 収集設定ごとに、在庫のある出品を見る |
| 収集設定 | `/backmarket-monitoring/watch-targets` | 収集設定の一覧を見て、追加・編集・複製・削除する |

## 画面遷移図

```mermaid
flowchart LR
    sidebar(["サイドバー"])
    results["収集結果"]
    targets["収集設定"]
    seller(["出品者ページ（Backmarket）"])
    product(["商品ページ（Backmarket）"])
    sidebar -->|"「Backmarket モニタリング」"| results
    results -->|"タブ「収集設定」"| targets
    targets -->|"タブ「収集結果」"| results
    results -->|"収集設定の名前"| seller
    results -->|"商品名"| product
    targets -->|"出品者ページの URL"| seller
```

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

- [収集設定の管理](#収集設定の管理)
- [出品の定期取得](#出品の定期取得)
- [収集結果の表示](#収集結果の表示)
- [変化通知](#変化通知)

## 収集設定の管理

### 収集設定の管理の振る舞い

- 一覧は登録の新しい順に並び、名前・出品者ページの URL・モデル・取得間隔・有効を表示する。
- 「収集設定を追加」でフォームを開き、名前・出品者ページの URL・モデル・取得間隔・有効を登録する。登録できるものは[収集の対象](#収集の対象)と[取得間隔](#取得間隔)のとおり。
- 出品者ページは、Backmarket の商品ページの出品者名から開く。モデルを絞った URL を貼ってもよい。
- モデルは、カンマか改行で区切って入れる。
- 入力できる形式と上限（モデルの件数と長さなど）は [API スキーマ（TypeSpec）](../../../volumes/api-schema/backmarket-monitoring.tsp) を参照する。
- 一覧の各行の操作は「…」にまとめ、編集・複製・削除を選ぶ。削除の前に対象の名前を示して確認し、削除の処理中は削除を重ねて操作できない。無効と削除の違いは[収集設定の無効と削除](#収集設定の無効と削除)のとおり。
- 登録・編集のフォームは、画面に重ねて表示する。送信中は表示を変えてボタンを無効にし、再送信を防ぐ。

<details>
<summary>収集設定を登録する</summary>

```mermaid
sequenceDiagram
    actor user as 利用者
    participant app as Backmarket モニタリング
    participant bm as Backmarket
    user->>bm: 商品ページの出品者名から出品者ページを開く
    user->>app: 収集設定の画面で「収集設定を追加」を押す
    app-->>user: フォームを表示する
    user->>app: 名前・出品者ページの URL・モデル・取得間隔・有効を入れて登録する
    app-->>user: 収集設定の一覧に表示する
    Note over app: 次の定期取得から、その出品者のそのモデルの出品を取得する
```

</details>

#### 収集の対象

- 収集設定は、出品者ページの URL と、1つ以上のモデルを持つ。
- モデルは、出品者ページの絞り込みの「モデル」と同じ名前（例: `Mac Studio`）で指定する。大文字と小文字は区別しない。

#### 収集設定の無効と削除

- 無効にした収集設定は取得しない。
- 収集設定を削除すると、その収集結果も消える。取得を止めて収集結果を残すときは、無効にする。

### 収集設定の管理の実装の要点

#### 収集設定の保存

- 複製は、複製元の値を入れた登録のフォームを開くだけで、登録と同じ API を使う。
- 出品者ページの URL を変えると、収集設定が持つ出品者の数値の ID を消す。この ID は出品者ページから読む値なので、次の取得で読み直させる（[出品の定期取得](#出品の定期取得)）。

#### 入力の検証

- BFF は入力を正規化してから、名前があること、出品者ページの URL の形式、モデルの件数と形式、取得間隔が選択肢にあることを確かめる。Backmarket には問い合わせない。通らなければ 400 を返す。どの項目が通らなかったかは返さないので、フォームは追加か更新に失敗したことだけを表示する。

#### 画面のキャッシュの破棄

- 登録・更新・削除の後、frontend は収集設定の画面だけでなく、収集結果の画面のキャッシュも捨てる。収集結果の画面も、収集設定の名前と出品者ページの URL を表示するためである。

#### 収集設定の管理の処理の流れ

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

## 出品の定期取得

### 出品の定期取得の振る舞い

- 有効な収集設定の出品を、収集設定ごとの[取得間隔](#取得間隔)で取得し、[収集結果の保存](#収集結果の保存)のとおりに保存する。画面から手動で取得する操作は無い。登録した収集設定の出品は、次の定期取得の後に収集結果の画面に表示する。
- 1つの収集設定で取得できる出品は、1000件まで。超えると、その取得を失敗にする。
- Backmarket への1回の問い合わせは、5秒で応答が無ければ打ち切る。
- 1つの収集設定の取得は、30分で終わらなければ打ち切り、失敗にする。
- 取得に失敗しても、画面には表示しない。調べ方は[本番ログの調査](../../development/operations/production-logs.md)を参照する。

#### 取得間隔

- 収集設定ごとに、取り直す間隔を「10分」から「50分」までの10分刻み、「1時間」「2時間」「3時間」「4時間」「6時間」「8時間」「12時間」「1日」から選ぶ。既定は1時間。時間帯は区切らず、1日中その間隔で取り直す。間隔を変えると、次の定期取得から新しい間隔を使う。間隔を長くすると、値下がりや入荷が収集結果と通知に反映されるまでも長くなる。

#### 収集結果の保存

- 新しく現れた出品と、前回の収集結果から値が変わった出品は、収集結果を保存する。
- 出品ごとに、前回の収集結果とすべての値が同じときは保存しない。そのため、取得日時は値が変わった時刻であり、最後に取得した時刻ではない。前回あった出品が取得に無いときは、在庫0の収集結果を残す。
- 取得した出品が1件も無いときは、何も保存しない。Backmarket 側の変更で出品を取得できなくなったときに、すべての出品を売り切れとして扱わないためである。そのため、出品者がモデルの出品をすべて取り下げたときも、収集結果は在庫ありのまま残る。

### 出品の定期取得の実装の要点

#### 起動と収集設定の選択

- 取得間隔の経過は、前回ジョブを入れた時刻から測る。時刻には、ジョブを実行した時刻でなく、起動を予定した時刻を使う。
- 取得間隔の選択肢は、起動の間隔の倍数に限る。選択肢は frontend、BFF、API スキーマの説明がそれぞれ持つので、変えるときはすべてをそろえる。
- 同じ収集設定の取得のジョブが、キューにあるか、実行中か、再試行を待っている間は、重ねてキューに入れない。重ねて入れなかった回は、ジョブを入れた時刻を進めないので、次の起動でまた選ぶ。
- 取得のジョブをキューに入れるジョブは、失敗しても再試行しない。取得間隔が経った収集設定は、次の起動でまた選ぶ。

#### 出品の問い合わせ

- 出品は、Backmarket の出品者ページが使っている検索 API に、出品者とモデルを条件にして問い合わせて受け取る。問い合わせは、ブラウザを使わず、Chrome の通信を装う HTTP クライアントで、プロキシを経由して行う。
- 検索 API は出品者を数値の ID で絞るが、出品者ページの URL にはその ID が無い。そのため、収集設定がまだ ID を持たないときだけ、出品者ページを取得して ID を読み、収集設定に保存する。
- Backmarket への接続に失敗したときと、Backmarket に止められたとき（2xx 以外の応答、Backmarket の外への転送、チャレンジのページ）は、別のプロキシで取り直す。決めた回数で取得できなければ、取得を失敗にする。
- 検索 API が示す件数より受け取った出品が少ないとき、または読めない出品があるときは、取得を失敗にする。出品が欠けたまま保存に進むと、欠けた出品を売り切れとして保存するためである。
- 取得の失敗は取得のジョブの失敗になり、Sidekiq がジョブを再試行する。再試行でも取得できなければ、その回は何も保存せず、次に取得間隔が経ったときに取得し直す。

#### 収集結果の保存の仕組み

- 収集結果は、出品の値が変わるたびに行を足す履歴として保存する。
- 出品が1件も無いときは、[収集結果の保存](#収集結果の保存)のとおり何も保存せず、警告のログを残す。
- [収集結果の保存](#収集結果の保存)の「値が同じなら保存しない」は、取得した出品ごとに最新の収集結果と比べて判定する。比べるのは、出品の ID と取得日時を除く、保存するすべての値である。足した収集結果は[変化通知](#変化通知)に渡す。
- 取得に無い出品の在庫0の収集結果は、最新の収集結果で在庫があった出品にだけ足し、変化通知には渡さない。その出品がまた現れたときは、[変化通知](#変化通知)がこの在庫0の行を1つ前の収集結果として読み、入荷と判定する。
- 保存は出品ごとに確定し、取得の全体を1つのトランザクションにしない。

#### 出品の定期取得の処理の流れ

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

## 収集結果の表示

### 収集結果の表示の振る舞い

- 収集設定ごとに、出品を安い順に並べる。表示する出品は[表示する出品](#表示する出品)のとおり。
- 各行は、商品名・構成（CPU・容量・メモリなど）・グレード・価格・在庫・取得日時を表示する。商品名を押すと、その出品の商品ページを開く。収集設定の名前を押すと、出品者ページを開く。「編集」で、その収集設定のフォームを開く。

<details>
<summary>出品を見る</summary>

```mermaid
sequenceDiagram
    actor user as 利用者
    participant app as Backmarket モニタリング
    participant bm as Backmarket
    loop 収集設定ごとの取得間隔
        app->>bm: 出品を取得する
        app->>app: 前回と違う出品を収集結果として保存する
    end
    user->>app: 収集結果の画面を開く
    app-->>user: 収集設定ごとに、在庫のある出品を安い順に表示する
    user->>bm: 商品名を押して商品ページを開く
```

</details>

#### 表示する出品

- 収集設定ごとに、在庫のある出品の最新の収集結果を表示する。在庫0の出品は表示しない。在庫のある出品が無い収集設定は表示しない。

### 収集結果の表示の実装の要点

#### 画面の組み立て

- 収集設定の一覧は、収集設定ごとの「編集」でフォームを開くために使う。
- 2つの API のどちらかが失敗したときは、画面全体をエラーの表示にする。

#### 表示する出品の読み出し

- [表示する出品](#表示する出品)は、出品ごとの最新の収集結果から選ぶ。出品の定期取得が前回の値として比べるのと同じ行である。
- [収集結果の表示](#収集結果の表示)の並び順は、BFF が読むときに価格の安い順に並べて返す。frontend は返った順のまま表示する。
- ページには分けず、当てはまる出品をすべて返す。

#### 収集結果の表示の処理の流れ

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

## 変化通知

### 変化通知の振る舞い

- 変化通知は、[通知の条件](#通知の条件)に当たった出品ごとに1件ずつ Discord に届く。
- 通知には、理由・収集設定の名前・商品名・構成・グレード・価格（値下がりのときは前回の価格も）・在庫・商品ページの URL を書く。
- 通知の送信に失敗しても、画面には表示しない。調べ方は[本番ログの調査](../../development/operations/production-logs.md)を参照する。

#### 通知の条件

- 変化通知は、出品ごとに、前回の収集結果と比べ、次のどちらかに当たると通知する。

  | 理由 | 条件 |
  | --- | --- |
  | 入荷 | 前回の取得に無かった出品、または前回が在庫0だった出品が、在庫ありで現れた |
  | 値下がり | 前回も今回も在庫があり、前回より価格が安い |

- 次のときは通知しない。
  - 収集設定を登録して初めての取得（すべての出品が新しく見えるため）
  - 値上がり、在庫だけの変化、売り切れ（出品が消えた）
  - 直近1日に、同じ出品で同じ値の収集結果を保存していたとき（値が行き来しても何度も送らない）

### 変化通知の実装の要点

#### 呼び出し

- 変化通知は、出品の定期取得のジョブの中で、取得した出品の収集結果を1件足すたびにその場で呼ばれる。通知のためのキューは持たない。
- [通知の条件](#通知の条件)の初回の取得は、収集設定に収集結果が1件も無い状態で始まった取得とみなし、その取得では呼ばない。

#### 送るかの判定

- 通知する理由は、足した収集結果と、その出品の1つ前の収集結果だけから決める。条件は[通知の条件](#通知の条件)のとおり。
- [通知の条件](#通知の条件)の、同じ値で何度も送らない判定は、送った通知の記録を持たず、収集結果の履歴で行う。直近の期間に保存した、同じ出品の収集結果の値と比べる。

#### 送信

- 送信先は Discord の Webhook で、環境変数 `BACKMARKET_MONITORING_DISCORD_WEBHOOK_URL` で設定する。未設定か、Discord の Webhook の URL でなければ送らない。
- 送信に失敗したときは、エラーのログを残すだけで、ジョブを失敗にしない。収集結果の保存は取り消さず、送り直さない。

#### 変化通知の処理の流れ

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
| [`backmarket_monitoring_watch_targets`](../../development/database/schema/backend-db/backmarket_monitoring_watch_targets.md) | 収集設定の管理が読み書きする。出品の定期取得が、取得する収集設定を選ぶために読み、出品者の ID と、ジョブを入れた時刻を書く |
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
