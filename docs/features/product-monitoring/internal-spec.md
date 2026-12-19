# 商品モニタリングの内部仕様

## 概要

- 6つのサイト（メルカリ、Yahoo!フリマ、ヤフオク、イオシス、じゃんぱら、トレファク）の検索結果と個別ページから出品を集め、収集結果として保存する。保存した収集結果から、モニターの抽出条件に合うものを選んで画面に表示し、最安値通知と新着通知を Discord に送り、日次相場を集計する。
- 利用者が登録するのは、収集設定、モニター、除外する出品者、除外した出品である。
- 収集結果のほかに、収集設定とサイトごとの取得の状況と、モニターごとの通知の基準と日次相場を保存する。取得が止まったサイトと、その復旧は、Discord に通知する。

## システム構成

```mermaid
flowchart LR
    browser(["ブラウザ"])
    frontend["frontend"]
    bff["BFF"]
    crawl["batch（一覧の取得）"]
    detail["batch（個別ページの確認）"]
    general["batch（通知と集計）"]
    playwright["Playwright サーバー"]
    mysql["MySQL"]
    redis["Redis"]
    proxylist(["プロキシの一覧の提供元"])
    proxy(["プロキシ"])
    sites(["サイト"])
    discord(["Discord"])
    browser -->|"画面を開く、操作する、サムネイルを読む"| frontend
    frontend -->|"サーバー側から API を呼ぶ"| bff
    bff -->|"設定と除外を読み書きし、収集結果を読む、日次相場を集計する"| mysql
    bff -->|"取得のジョブを入れる"| redis
    crawl -->|"ジョブを受け取り、個別ページの確認のジョブを入れる、プロキシの一覧をキャッシュする"| redis
    crawl -->|"収集設定を読み、収集結果と取得の状況を書く"| mysql
    detail -->|"ジョブを受け取る、プロキシの一覧をキャッシュする"| redis
    detail -->|"収集結果の販売状態を書く"| mysql
    crawl -->|"プロキシの一覧を受け取る"| proxylist
    detail -->|"プロキシの一覧を受け取る"| proxylist
    crawl -->|"プロキシを渡してページを開かせる"| playwright
    detail -->|"プロキシを渡してページを開かせる"| playwright
    playwright -->|"ページを開く"| proxy
    proxy --> sites
    general -->|"ジョブを受け取る"| redis
    general -->|"モニターと収集結果を読み、評価の基準と日次相場を書く"| mysql
    general -->|"通知を送る"| discord
```

## 機能一覧

- [収集設定の管理](#1-収集設定の管理)
- [出品の取得](#2-出品の取得)
- [取得の状況の表示](#3-取得の状況の表示)
- [モニターの管理](#4-モニターの管理)
- [収集結果の表示](#5-収集結果の表示)
- [収集結果の検索](#6-収集結果の検索)
- [出品者の除外](#7-出品者の除外)
- [出品の除外](#8-出品の除外)
- [最安値通知と新着通知](#9-最安値通知と新着通知)
- [取得の失敗の通知](#10-取得の失敗の通知)
- [日次相場の集計](#11-日次相場の集計)
- [日次相場の表示](#12-日次相場の表示)

## 機能詳細

### 1. 収集設定の管理

#### 1-1. 概要

- 利用者の登録・編集・複製・削除に応じて、収集設定を作成・更新・削除する。変更で条件に合わなくなった収集結果と取得の状況も削除し、収集設定を削除したときは、その収集設定の収集結果と取得の状況をすべて削除する。

#### 1-2. 入力の検証

- 検索ワードとサイト、検索結果URLは、BFF が、出品の取得と同じ判定でサイトに振り分けて確かめる。振り分けられない URL が1つでもあれば保存しない。このため、保存できた収集設定は、保存した時点の判定で取得できる。
- 判定は、URL が HTTPS で、ユーザー情報と既定以外のポートの指定が無く、ホストとパスがいずれかのサイトの検索のページのものかを見る。検索ワードは、エンコードしてサイトの検索のページの URL に入れる。どちらも batch がアクセスする先になるためである。
- 検証に通らなければ、BFF は 400 と理由の文を返し、フォームはその文を表示する。
- 入力の上限は、BFF の検証と API スキーマがそれぞれ持つ。検索結果URLの件数と、名前・検索ワードの長さの上限は、frontend のフォームも持つ。変えるときはすべてをそろえる。

#### 1-3. 変更と削除で消すもの

- 保存条件が変わったときは、収集設定の保存と同じトランザクションで、その収集設定の収集結果を新しい保存条件で判定し直す（[収集の対象](external-spec.md#収集の対象)）。
- 振り分け先に無くなったサイトの取得の状況を消す。取得の状況の行は取得のジョブを入れるときにしか作らない（[取得の状況の記録](#3-2-取得の状況の記録)）ので、外したサイトのジョブが後から終わっても、行は戻らない。
- 収集設定を削除すると、その収集設定の収集結果と取得の状況を消す。除外した出品、除外する出品者、日次相場は消さない。

#### 1-4. 処理の流れ

```mermaid
sequenceDiagram
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    browser->>frontend: フォームを送る
    frontend->>bff: 登録・更新・削除の API を呼ぶ
    bff->>bff: 入力を正規化し、URL をサイトに振り分けて検証する
    alt 検証に通らない
        bff-->>frontend: 400 と理由の文
        frontend-->>browser: 理由の文をフォームに表示する
    else 検証に通る
        bff->>mysql: 収集設定を書く
        opt 保存条件が変わった
            bff->>mysql: 保存条件に合わない収集結果を消す
        end
        bff->>mysql: 振り分け先に無いサイトの取得の状況を消す
        bff-->>frontend: 保存した収集設定
        frontend-->>browser: 一覧を表示し直す
    end
```

### 2. 出品の取得

#### 2-1. 概要

- 有効な収集設定ごとに、取得間隔が経つたびと、「取得して保存」を押したときに、検索結果のページから出品を取得し、保存条件に合うものを収集結果に保存する。メルカリと Yahoo!フリマでは個別ページも取得し、販売状態と売れた日を更新する。取得の成否は、取得の状況に記録する。

#### 2-2. 起動と収集設定の選択

- 取得間隔の経過は、前回ジョブを入れた時刻から測る。時刻には、ジョブを実行した時刻でなく、起動を予定した時刻を使う。
- 取得間隔の選択肢は、起動の間隔の倍数に限る。選択肢は frontend、BFF、API スキーマの説明がそれぞれ持つので、変えるときはすべてをそろえる。
- ジョブを入れるときに URL をサイトに振り分けられない収集設定は、エラーのログを残して飛ばし、ほかの収集設定のジョブは入れる。保存した後に判定を厳しくすると、保存済みの収集設定が判定に通らなくなるためである。
- ジョブを入れた時刻は、収集設定の更新日時を進めずに書く（[失敗中と取得が止まっているかの判定](#3-3-失敗中と取得が止まっているかの判定)）。
- 同じ収集設定とサイトの取得のジョブが、キューにあるか、実行中か、再試行を待っている間は、重ねて入れない。重ねて入れなかった回も、ジョブを入れた時刻はその回の時刻に進む。
- 「取得して保存」のジョブは、定期の取得のジョブと別のジョブとして扱うので、同じ収集設定とサイトで両方が同時に動くことがある。

#### 2-3. ページの取得

- ページは、Playwright サーバーのブラウザで、プロキシの一覧から選んだプロキシを経由して開く。プロキシの一覧は、環境変数で設定した提供元から受け取り、Redis に一定時間キャッシュする。
- ブラウザサーバーとの接続が切れたときと、プロキシの通信に失敗したときは、別のプロキシと新しい接続でページを開き直し、開き直したことをログに残す。待ちの時間切れでは開き直さない。サイトの描画待ちでも起き、開き直すと取得が長引くためである。
- ページを開くときは、画像・フォントと、広告・計測などの決めた通信を止める。出品を読むのに要らず、プロキシの通信量と待ちの時間を増やすためである。サイトによっては、描画に要るスクリプトやスタイルシートだけを通す。
- 開いた後は、転送された先がそのサイトの HTTPS のホストかと、ページの大きさが上限の中かを確かめ、外れていればそのページを失敗とする。
- 1件の検索結果URLは、次のページが無くなるか、決めたページ数に達するまでページを送る。出品を1件も読めず、空の検索結果の表示も無いページは失敗とする。空のページとして扱うと、一覧から出品が消えたとみなして、売り切れにしたり個別ページを確かめたりする（[販売状態の確認](#2-5-販売状態の確認)）ためである。
- 1件の検索結果URLは、すべてのページを取得できたときだけ、その出品を使う。途中で失敗した URL は、クエリを除いた URL と原因をログに残し、失敗を取得の状況に記録して出品を捨て、そのサイトのほかの URL の取得を続ける。そのサイトのすべての URL が失敗したら取得のジョブを失敗にし、Sidekiq がジョブを再試行する。
- 取得のジョブは、決めた時間を超えると打ち切って失敗にする。
- 取得のジョブは、そのサイトのすべての URL を最後のページまで取得できたかを、保存に渡す。一部の URL の失敗、ページ数や1ページの件数の上限での打ち切り、メルカリの一覧を描画しきれなかったときは、最後まで取得できなかったものとする。
- メルカリの一覧を描画しきれなかったときは、ページのエラーと失敗した通信をログに残す。取得の失敗にはならないので、サイトの変更で描画が止まったときに原因を追えるようにするためである。

#### 2-4. 収集結果の保存

- 保存は、取得のジョブが、1つのトランザクションで、保存条件に合い価格を読めた出品の書き込みと、その収集設定の収集結果のうち保存条件に合わないものの削除を行う（[収集の対象](external-spec.md#収集の対象)）。
- 保存条件の判定は、モニターの抽出条件の判定と別に実装してある。両者が同じ判定であることは外部仕様の決まり（[必須語・除外語・価格帯の判定](external-spec.md#必須語除外語価格帯の判定)）なので、変えるときは両方を同時に変える。
- 出品は収集設定と出品IDの組で1行にし、行があれば書き換える。1回の取得で同じ出品を複数の URL から読んだときは、最初に読んだものを使う。
- 収集結果の次の値には、ほかの処理が依存しているので、どの書き込みでもこの決まりを守る。
  - 初めて保存した日時は、書き換えない。新着通知が、新着かをこの日時で決める（[新着の評価](#9-4-新着の評価)）。
  - 更新日時は、名前・価格などの内容が変わったときと、個別ページを確かめたときだけ進める。出品者IDを補っただけでは進めない。個別ページを確かめる時期と、一覧から消えた出品を売り切れにする時期を、この日時から決める（[販売状態の確認](#2-5-販売状態の確認)）。
  - 売れた日は、最初に記録した日を保つ。
  - 新着順の時刻は、販売状態を変える書き込みのたびに、同じ書き込みで決め直す。販売中と販売状態が不明なものは初めて保存した日時、売り切れは売れた日にする。
  - 出品者IDは、分かったときだけ書き、分からないときは前の値を保つ（[出品者IDの読み取り](#7-2-出品者idの読み取り)）。

#### 2-5. 販売状態の確認

- 販売状態と売れた日の決め方、個別ページで確かめる出品と、一覧から消えた出品を売り切れにする条件は、[販売状態](external-spec.md#販売状態)のとおり。
- メルカリと Yahoo!フリマの取得のジョブは、保存の後に確かめる出品を選び、出品ごとに確認のジョブを入れる。同じ出品のジョブがキューにあるか、実行中か、再試行を待っている間は重ねて入れないので、複数の収集設定が同じ出品を選んでも、確認は1回になる。確認の結果は、その出品を集めたすべての収集設定の収集結果に書く。
- 個別ページで販売状態を判定できなかったときと、確認のジョブの再試行を使い切ったときは、更新日時だけを進めて、次の確認を後に回す（[収集結果の保存](#2-4-収集結果の保存)）。
- イオシスとじゃんぱらでは、取得のジョブが、保存と同じトランザクションで、一覧から消えた出品を売り切れにする。

#### 2-6. 処理の流れ

```mermaid
sequenceDiagram
    participant bff as BFF
    participant crawl as batch（一覧の取得）
    participant redis as Redis
    participant mysql as MySQL
    participant playwright as Playwright サーバー
    participant site as サイト（プロキシ経由）
    participant detail as batch（個別ページの確認）
    alt 定期の取得
        Note over crawl: 一定の間隔で起動する
        crawl->>mysql: 取得間隔が経った有効な収集設定を選ぶ
        crawl->>mysql: 取得の状況の行が無ければ作る
        crawl->>redis: 収集設定とサイトごとに取得のジョブを入れる
        crawl->>mysql: ジョブを入れた時刻を書く
    else 「取得して保存」
        bff->>mysql: 取得の状況の行が無ければ作る
        bff->>redis: 収集設定のサイトごとに取得のジョブを入れる
    end
    redis->>crawl: 取得のジョブを渡す
    loop 検索結果URLごと、ページごと
        crawl->>playwright: プロキシを渡してページを開かせる
        playwright->>site: 検索結果のページを開く
        site-->>playwright: ページ
        playwright-->>crawl: HTML
        opt ページを読めない
            crawl->>mysql: 取得の状況に失敗の時刻を書き、その URL の出品を捨てる
        end
    end
    crawl->>mysql: 保存条件に合う出品を書き、合わない収集結果を消す（1つのトランザクション）
    crawl->>mysql: 取得の状況に成功の時刻を書く
    opt メルカリと Yahoo!フリマ
        crawl->>redis: 確かめる出品ごとに確認のジョブを入れる
        redis->>detail: 確認のジョブを渡す
        detail->>playwright: 個別ページを開かせる
        playwright-->>detail: HTML
        detail->>mysql: 同じ出品のすべての収集結果に販売状態を書く、または収集結果を消す
    end
```

### 3. 取得の状況の表示

#### 3-1. 概要

- 収集設定の一覧と詳細に、サイトごとの取得の状況を、失敗中か、取得が止まっているかの判定結果とともに返す。

#### 3-2. 取得の状況の記録

- 行は、定期の取得と「取得して保存」が取得のジョブを入れるときに、無ければ作る。取得のジョブは行を書き換えるだけで、作らない。
- 失敗の時刻は、検索結果URLの取得に失敗するたびと、取得のジョブが例外で終わったときに書く。成功の時刻は、取得のジョブが終わったときに、そのジョブを始めてから失敗の時刻が書かれていなければ書く。成功しても失敗の時刻は消さない。
- 成功を失敗の時刻との前後で決めるので、同じ収集設定とサイトで「取得して保存」と定期の取得のジョブが重なると、一方の失敗で、他方の成功が記録されないことがある。
- 失敗の原因は持たない。原因は、出品の取得が失敗した URL ごとにログに残す（[ページの取得](#2-3-ページの取得)）。

#### 3-3. 失敗中と取得が止まっているかの判定

- 判定は1か所にあり、BFF の応答と[取得の失敗の通知](#10-取得の失敗の通知)が同じものを使う。条件は[取得の状況の判定](external-spec.md#取得の状況の判定)のとおり。
- 判定は、収集設定の更新日時を、利用者が収集設定を保存し直した時刻として使う。このため、利用者の保存のほかでは、収集設定の更新日時を進めない。

#### 3-4. 処理の流れ

```mermaid
sequenceDiagram
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    browser->>frontend: 収集設定の一覧か詳細を開く
    frontend->>bff: 収集設定の API を呼ぶ
    bff->>mysql: 収集設定と取得の状況を読む
    bff->>bff: 行ごとに、失敗中か、取得が止まっているかを判定する
    bff-->>frontend: 判定結果を付けた収集設定
    frontend-->>browser: サイトごとの取得の状況を表示する
```

### 4. モニターの管理

#### 4-1. 概要

- 利用者の登録・編集・複製・削除に応じて、モニターを作成・更新・削除する。受け取る通知か抽出条件を変えたときは通知の基準を、抽出条件を変えたときは日次相場も削除する。

#### 4-2. 入力の検証

- 抽出条件の検証と正規化は、[収集結果の検索](#6-収集結果の検索)と同じものを使う。このため、検索で使えた条件は、そのままモニターとして保存できる。
- 検証に通らなければ、BFF は 400 と理由の文を返し、フォームはその文を表示する。

#### 4-3. 評価の基準と日次相場の消去

- 更新は、モニターの行をロックして行う。最安値通知・新着通知の評価と日次相場の集計も同じ行をロックするので、評価や集計の途中で抽出条件が変わることはない。
- 最安値通知の選択か抽出条件が変わると、前回の最安値を消す。新着通知の選択か抽出条件が変わると、評価済みの範囲を消す。消した後の最初の評価は、初回として扱う（[最安値通知と新着通知の条件](external-spec.md#最安値通知と新着通知の条件)）。
- 抽出条件が変わると、そのモニターの日次相場を消す。作り直すのは次の集計である。
- モニターを削除すると、そのモニターの日次相場も消す。

#### 4-4. 処理の流れ

```mermaid
sequenceDiagram
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    browser->>frontend: フォームを送る
    frontend->>bff: 登録・更新・削除の API を呼ぶ
    bff->>bff: 抽出条件を正規化して検証する
    bff->>mysql: モニターの行をロックする（更新）
    bff->>mysql: モニターを書き、変わった条件に応じて評価の基準を消す
    opt 抽出条件が変わった
        bff->>mysql: 日次相場を消す
    end
    bff-->>frontend: 保存したモニター
    frontend-->>browser: 画面を表示し直す
```

### 5. 収集結果の表示

#### 5-1. 概要

- 収集設定とモニターの画面に、除外の対象を除いた収集結果を返す。モニターの画面には、すべての収集設定の収集結果から、抽出条件に合うものを選んで返す。カードの「削除」では、その収集結果を削除する。

#### 5-2. 収集設定の画面の読み出し

- 一覧には、すべての収集設定の新着順の先頭の収集結果を、1回の問い合わせで返す。
- 詳細には、その収集設定の収集結果をすべて返し、販売状態の切り替え、並び替え、ページ分けは frontend が行う。1つの収集設定では出品ごとに1行なので、出品ごとにまとめる処理は要らない。

#### 5-3. モニターの画面の読み出し

- 一覧の画面は、モニターごとに、新着の収集結果と、最安値・直近の平均取引価格を、別々の API で受け取る。最安値は、最安値通知と同じ読み出し（[最安値の評価](#9-3-最安値の評価)）で求める。直近の平均取引価格は、保存した日次相場のうち、平均取引価格のある最も新しい日の値である。
- 詳細には、BFF がページに分けて返す。必須語・除外語は、出品名と語句を正規化してから比べる（[必須語・除外語・価格帯の判定](external-spec.md#必須語除外語価格帯の判定)）ので SQL では絞らない。価格帯と販売状態で絞った候補を、選んだ並びの順に少しずつ読み、抽出条件で判定して出品ごとに1件にまとめ、表示するページの次の1件が見つかったところで読み出しを打ち切る。次のページがあるかは、この1件で決める。
- 少しずつ読む間に収集結果が書き換わっても読んだ範囲がずれないよう、1回の読み出しを1つのトランザクションで行う。MySQL の既定の分離レベルでは、トランザクションを始めた時点のスナップショットを読む。

#### 5-4. サムネイルの読み込み

- サムネイルは、ブラウザが frontend の画像の最適化を通して読む。frontend は、設定に並べたホストの画像しか読まない。サイトが画像のホストを変えたときは、取得が保存する画像の URL と、frontend の設定の両方を確かめる。

#### 5-5. 収集結果の削除

- カードの「削除」では、BFF が選んだ収集結果の行だけを消す。frontend は、消した後に商品モニタリングのすべての画面を読み直す。

#### 5-6. 処理の流れ

```mermaid
sequenceDiagram
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    browser->>frontend: 収集設定かモニターの画面を開く
    alt 収集設定の画面
        frontend->>bff: 収集結果の API を呼ぶ
        bff->>mysql: 除外の対象を除いた収集結果を読む
        bff-->>frontend: 収集結果
    else モニターの詳細
        frontend->>bff: モニターの収集結果の API を呼ぶ
        loop 次のページの1件が見つかるまで
            bff->>mysql: 価格帯と販売状態で絞った候補を、並びの順に少しずつ読む
            bff->>bff: 抽出条件で判定し、出品ごとに1件にまとめる
        end
        bff-->>frontend: 1ページの収集結果と、次のページがあるか
    end
    frontend-->>browser: カードを表示する
```

### 6. 収集結果の検索

#### 6-1. 概要

- 利用者が入力した抽出条件に合う収集結果を、すべての収集設定から選んで返す。抽出条件は保存しない。

#### 6-2. 条件の検証と読み出し

- 抽出条件の検証と正規化は、モニターの保存と同じものを使う（[入力の検証](#4-2-入力の検証)）。検証に通らない抽出条件と、販売状態・並び・ページの不正な値には、400 を返す。
- 読み出しはモニターの詳細と同じ（[モニターの画面の読み出し](#5-3-モニターの画面の読み出し)）なので、同じ抽出条件のモニターの詳細と、同じ収集結果を同じ順に返す。
- 検索の条件をアドレスに残すことと、「この条件でモニターを作成」でフォームに条件を入れることは、frontend だけで行う。

#### 6-3. 処理の流れ

```mermaid
sequenceDiagram
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    browser->>frontend: 条件を入れて検索する
    frontend->>bff: 検索の API を呼ぶ
    bff->>bff: 抽出条件を検証し、保存しないモニターを組み立てる
    loop 次のページの1件が見つかるまで
        bff->>mysql: 価格帯と販売状態で絞った候補を、並びの順に少しずつ読む
        bff->>bff: 抽出条件で判定し、出品ごとに1件にまとめる
    end
    bff-->>frontend: 1ページの収集結果と、次のページがあるか
    frontend->>frontend: 検索に使った条件をアドレスに残す
    frontend-->>browser: カードを表示する
```

### 7. 出品者の除外

#### 7-1. 概要

- 利用者が登録した出品者（サイトと出品者ID）を保存し、その出品者の収集結果を、収集結果を使うすべての機能の対象から除く。

#### 7-2. 出品者IDの読み取り

- 出品者IDは、出品の取得が、一覧を開いたときに受け取ったデータから読む。メルカリでは、ブラウザが一覧の描画のために受け取る検索の API の応答から、Yahoo!フリマとヤフオクでは、ページに埋め込まれたデータから読む。出品者IDを読むためにリクエストを足さない。
- 同じ出品に違う出品者IDが付いているときと、形式に合わないときは、分からないものとする。出品者IDを読めなくても、一覧の取得は失敗にしない。
- 出品者IDを読めた件数は、取得ごとにログに残す。読めなくても取得は失敗にならないので、サイトの構造が変わって読めなくなったことに、ログで気づけるようにするためである。

#### 7-3. 登録

- BFF は、出品者IDの前後の空白だけを除き、形式を確かめて登録する。サイトと出品者IDの組が重なると DB の一意性で 409 を返し、frontend は登録済みと表示する。
- 大文字小文字を区別して照合するため、除外する出品者と収集結果の両方の出品者IDの列に、区別する照合順序を付けている。どちらかの列を変えるときは、もう一方もそろえる。

#### 7-4. 照合

- 照合の条件は1か所にあり、収集結果を読むすべての処理（収集結果の表示と検索、最安値と新着の評価、取引の取り出し）が、除外した出品の条件と合わせて使う。収集結果を読む処理を足すときは、2つの条件を両方とも付ける。
- 同じ出品の収集結果のうち、どれか1行の出品者IDが一致すれば、その出品の収集結果をすべて外す。
- 収集結果を書き換えないので、解除すると、次に読むときから元に戻る。保存した日次相場と最安値通知の基準は、登録・解除のときには作り直さない（[除外する出品者](external-spec.md#除外する出品者)）。

#### 7-5. 処理の流れ

```mermaid
sequenceDiagram
    participant crawl as batch（一覧の取得）
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    crawl->>mysql: 一覧から読んだ出品者IDを収集結果に書く
    browser->>frontend: 出品者を登録する
    frontend->>bff: 登録の API を呼ぶ
    bff->>mysql: サイトと出品者IDの組を書く
    alt 登録済み
        bff-->>frontend: 409
    else 登録できた
        bff-->>frontend: 登録した出品者
    end
    frontend-->>browser: 画面を読み直す
    Note over bff,mysql: 以後、収集結果を読むたびに、一致する出品の収集結果を外す
```

### 8. 出品の除外

#### 8-1. 概要

- 利用者がカードから除外した出品（サイトと出品ID）を保存し、その出品の収集結果を、収集結果を使うすべての機能の対象から除く。除外した出品の一覧を返す。

#### 8-2. 登録

- BFF は、サイトを取得できるサイトに限り、出品IDの前後の空白だけを除いて登録する。組が重なると DB の一意性で 409 を返し、frontend は除外済みと表示して画面を読み直す。

#### 8-3. 除外した出品の一覧

- 除外した出品の名前・商品ページ・画像は、同じ出品の収集結果のうち最後に作った行から読む。収集結果が残っていなければ空で返し、frontend は出品IDを表示する。

#### 8-4. 処理の流れ

```mermaid
sequenceDiagram
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    browser->>frontend: カードの「除外」を選ぶ
    frontend->>bff: 登録の API を呼ぶ
    bff->>mysql: サイトと出品IDの組を書く
    bff-->>frontend: 登録した出品、または 409
    frontend-->>browser: 画面を読み直す
    browser->>frontend: 除外した出品の画面を開く
    frontend->>bff: 除外した出品の API を呼ぶ
    bff->>mysql: 除外した出品と、同じ出品の最後の収集結果を読む
    bff-->>frontend: 名前・商品ページ・画像を付けた除外した出品
    frontend-->>browser: 一覧を表示する
```

### 9. 最安値通知と新着通知

#### 9-1. 概要

- 通知を選んだモニターを一定の間隔で評価し、抽出条件に合う収集結果の最安値が前回より下がったときと、前回の評価の後に新しい収集結果が保存されたときに、Discord に通知を送る。前回の評価の結果は、モニターに保存する。

#### 9-2. 評価の直列化

- 同じモニターの評価のジョブは、キューにあるか実行中の間は重ねて入れない。
- 評価は、通知ごとにモニターの行をロックし、比較から送信、基準の書き込みまでをロックの中で行う（[評価の基準と日次相場の消去](#4-3-評価の基準と日次相場の消去)）。ロックは Discord への送信の間も持つので、Discord の応答が遅いと、そのモニターの更新と削除は待たされる。

#### 9-3. 最安値の評価

- 最安値は、価格帯で絞った、販売中と分かっている候補（販売状態が不明なものは含めない。[販売状態](external-spec.md#販売状態)）を価格の安い順に少しずつ読み、抽出条件に合う最初の価格を超えたところで読み出しを打ち切って求める。
- 基準は前回の最安値の価格で、モニターの行に持つ。比べ方と、基準を書き換えるときは[最安値通知と新着通知の条件](external-spec.md#最安値通知と新着通知の条件)のとおり。

#### 9-4. 新着の評価

- 新着は、評価済みの範囲の終わりより後に初めて保存された、販売中と分かっている収集結果（販売状態が不明なものは含めない。[販売状態](external-spec.md#販売状態)）から選ぶ（[最安値通知と新着通知の条件](external-spec.md#最安値通知と新着通知の条件)）。範囲の終わりはモニターの行に持つ。
- 出品の取得は初めて保存した日時を書き換えない（[収集結果の保存](#2-4-収集結果の保存)）ので、この日時が新しくなるのは、収集結果が消されてから保存し直されたときだけである。
- 範囲の終わりは評価の時刻より一定時間前に置き、それより後に保存された収集結果は次の評価に回す。保存のトランザクションがこの時間より長くかかると、その収集結果は新着の評価から漏れる。

#### 9-5. 送信

- 送信先は環境変数 `PRODUCT_MONITORING_DISCORD_WEBHOOK_URL` で設定する。Discord の Webhook の URL でなければ送らない。BFF はモニターの一覧の API で送信先が使えるかを返し、モニターの詳細はそれで送信先の案内を表示するかを決める。
- 本文は、メンションを無効にして送る。出品名など、サイトから受け取った文字列が入るためである。
- 送信に失敗したときは、エラーのログを残し、基準を書かない。次の評価で、そのとき条件に合う収集結果で送り直す。送信先が無いときの扱いは[最安値通知と新着通知の条件](external-spec.md#最安値通知と新着通知の条件)のとおり。

#### 9-6. 処理の流れ

```mermaid
sequenceDiagram
    participant general as batch（通知と集計）
    participant redis as Redis
    participant mysql as MySQL
    participant discord as Discord
    Note over general: 一定の間隔で起動する
    general->>mysql: どちらかの通知を選んだモニターを読む
    general->>redis: モニターごとに評価のジョブを入れる
    redis->>general: 評価のジョブを渡す
    general->>mysql: モニターの行をロックする
    general->>mysql: 抽出条件に合い、販売中と分かっている収集結果の最安値を読む
    opt 最安値が基準より下がった
        general->>discord: 最安値通知を送る
    end
    general->>mysql: 基準を書き、ロックを解く
    general->>mysql: モニターの行をロックする
    general->>mysql: 評価済みの範囲より後に初めて保存された収集結果を読む
    opt 新着がある
        general->>discord: 新着通知を送る
    end
    general->>mysql: 評価済みの範囲を進め、ロックを解く
```

### 10. 取得の失敗の通知

#### 10-1. 概要

- 一定の間隔で取得の状況を調べ、取得が止まったサイトと復旧したサイトを、それぞれ1回ずつ Discord に通知する。通知したことは、取得の状況に記録する。

#### 10-2. 判定と送信

- 取得が止まっているかは、取得の状況の表示と同じ判定を使う（[失敗中と取得が止まっているかの判定](#3-3-失敗中と取得が止まっているかの判定)）。
- 取得が止まっていて、送った記録が無ければ取得の失敗を送り、送れたら記録を書く。記録があり、失敗中でなくなっていれば復旧を送り、送れたら記録を消す。送れなければ記録を変えず、次の起動で送り直す。
- 送信先と送り方は、最安値通知と新着通知と同じである（[送信](#9-5-送信)）。
- 送信先が無いときは判定もしない。このため、送信先を設定した後の最初の起動で、それまでに止まっていたサイトの通知をまとめて送る。

#### 10-3. 処理の流れ

```mermaid
sequenceDiagram
    participant general as batch（通知と集計）
    participant mysql as MySQL
    participant discord as Discord
    Note over general: 一定の間隔で起動する
    general->>mysql: 有効な収集設定の取得の状況を読む
    loop 取得の状況の行ごと
        alt 取得が止まっていて、送った記録が無い
            general->>discord: 取得の失敗を送る
            general->>mysql: 送れたら、送った記録を書く
        else 送った記録があり、失敗中でない
            general->>discord: 復旧を送る
            general->>mysql: 送れたら、送った記録を消す
        end
    end
```

### 11. 日次相場の集計

#### 11-1. 概要

- 毎日と、利用者が「直近1年を集計」を押したときに、モニターごとに、抽出条件に合う取引から日ごとの平均取引価格と取引件数を求め、日次相場として保存する。

#### 11-2. 取引の取り出し

- 取引は、除外の対象を除いた収集結果のうち、売れた日が期間に入るものを、抽出条件で判定して取り出す。[日次相場の表示](#12-日次相場の表示)の取引の API も同じ取り出しを使うので、グラフと取引のカードは同じ取引から作る。
- 同じ出品を複数の収集設定が集めていると1件にまとめるが、まとめる単位は出品IDだけで、サイトを含まない。ほかの処理は、サイトと出品IDの組でまとめる。

#### 11-3. 日次相場の書き込み

- 書き込みは、モニターの行をロックして行う（[評価の基準と日次相場の消去](#4-3-評価の基準と日次相場の消去)）。
- 日次相場はモニターと日の組で1行にし、期間のすべての日の行を、取引が無い日も含めて書き直す。期間より前の日の行は変えない。
- 集計の期間の日数は、backend、frontend、API スキーマの説明がそれぞれ持つ。変えるときはすべてをそろえる。

#### 11-4. 処理の流れ

```mermaid
sequenceDiagram
    participant general as batch（通知と集計）
    participant bff as BFF
    participant redis as Redis
    participant mysql as MySQL
    alt 毎日の集計
        general->>mysql: すべてのモニターを読む
        general->>redis: モニターごとに集計のジョブを入れる
        redis->>general: 集計のジョブを渡す
        general->>mysql: モニターの行をロックする
        general->>mysql: 売れた日が期間に入る、除外の対象を除いた収集結果を読む
        general->>general: 抽出条件で判定し、日ごとに平均と件数を求める
        general->>mysql: 期間のすべての日の日次相場を書き、ロックを解く
    else 「直近1年を集計」
        bff->>mysql: モニターの行をロックする
        bff->>mysql: 売れた日が期間に入る、除外の対象を除いた収集結果を読む
        bff->>bff: 抽出条件で判定し、日ごとに平均と件数を求める
        bff->>mysql: 期間のすべての日の日次相場を書き、ロックを解く
    end
```

### 12. 日次相場の表示

#### 12-1. 概要

- モニターの詳細に、日次相場と、その期間の取引を返す。

#### 12-2. 日次相場と取引の読み出し

- 日次相場の API は、すべてのモニターの日次相場を返し、frontend がそのモニターの分を選ぶ。
- frontend は、保存した日次相場の最も新しい日から、集計の期間の日数だけさかのぼった範囲を使い、その範囲の取引を1回で受け取る。日次相場が無いモニターでは、取引を受け取らない。
- 取引の API は、取引を売れた日の新しい順に返す（取り出し方は[取引の取り出し](#11-2-取引の取り出し)）。

#### 12-3. 処理の流れ

```mermaid
sequenceDiagram
    participant browser as ブラウザ
    participant frontend as frontend
    participant bff as BFF
    participant mysql as MySQL
    browser->>frontend: モニターの詳細を開く
    frontend->>bff: 日次相場の API を呼ぶ
    bff->>mysql: すべてのモニターの日次相場を読む
    bff-->>frontend: 日次相場
    frontend->>frontend: そのモニターの分と、表示に使う範囲を選ぶ
    opt 日次相場がある
        frontend->>bff: その範囲の取引の API を呼ぶ
        bff->>mysql: 売れた日が範囲に入る、除外の対象を除いた収集結果を読む
        bff->>bff: 抽出条件で判定する
        bff-->>frontend: 売れた日の新しい順の取引
    end
    frontend-->>browser: グラフと取引のカードを表示する
```

## API 一覧

| API | 役割 |
| --- | --- |
| [`GET /api/v1/product_monitoring/crawl_settings`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_settings) | 収集設定の管理と取得の状況の表示で、収集設定の一覧の画面を組み立てるために呼ぶ |
| [`POST /api/v1/product_monitoring/crawl_settings`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_settings) | 収集設定の管理で、登録と複製のときに呼ぶ |
| [`GET /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_settingsid) | 収集設定の管理と取得の状況の表示で、収集設定の詳細の画面を組み立てるために呼ぶ |
| [`PUT /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#put-apiv1product_monitoringcrawl_settingsid) | 収集設定の管理で、編集のときに呼ぶ |
| [`DELETE /api/v1/product_monitoring/crawl_settings/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringcrawl_settingsid) | 収集設定の管理で、削除のときに呼ぶ |
| [`POST /api/v1/product_monitoring/crawl_settings/{id}/sync`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_settingsidsync) | 出品の取得で、「取得して保存」の取得のジョブを入れるために呼ぶ |
| [`GET /api/v1/product_monitoring/crawl_results`](../../development/api/schema/README.md#get-apiv1product_monitoringcrawl_results) | 収集結果の表示で、収集設定の一覧と詳細のカードを読むために呼ぶ |
| [`POST /api/v1/product_monitoring/crawl_results/search`](../../development/api/schema/README.md#post-apiv1product_monitoringcrawl_resultssearch) | 収集結果の検索で、条件に合う収集結果を1ページ読むために呼ぶ |
| [`DELETE /api/v1/product_monitoring/crawl_results/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringcrawl_resultsid) | 収集結果の表示で、カードの「削除」のときに呼ぶ |
| [`GET /api/v1/product_monitoring/monitors`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitors) | モニターの管理で一覧と詳細を組み立て、最安値通知と新着通知で送信先が使えるかを表示するために呼ぶ |
| [`POST /api/v1/product_monitoring/monitors`](../../development/api/schema/README.md#post-apiv1product_monitoringmonitors) | モニターの管理で、登録・複製と、収集結果の検索の条件からの登録のときに呼ぶ |
| [`PUT /api/v1/product_monitoring/monitors/{id}`](../../development/api/schema/README.md#put-apiv1product_monitoringmonitorsid) | モニターの管理で、編集のときに呼ぶ |
| [`DELETE /api/v1/product_monitoring/monitors/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringmonitorsid) | モニターの管理で、削除のときに呼ぶ |
| [`GET /api/v1/product_monitoring/monitors/{id}/crawl_results`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidcrawl_results) | 収集結果の表示で、モニターの一覧の新着と、モニターの詳細の1ページを読むために呼ぶ |
| [`GET /api/v1/product_monitoring/monitors/{id}/summary`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidsummary) | 収集結果の表示で、モニターの一覧の最安値と直近の平均取引価格を読むために呼ぶ |
| [`POST /api/v1/product_monitoring/monitors/{id}/aggregate_daily_market_prices`](../../development/api/schema/README.md#post-apiv1product_monitoringmonitorsidaggregate_daily_market_prices) | 日次相場の集計で、「直近1年を集計」のときに呼ぶ |
| [`GET /api/v1/product_monitoring/daily_market_prices`](../../development/api/schema/README.md#get-apiv1product_monitoringdaily_market_prices) | 日次相場の表示で、モニターの詳細のグラフを組み立てるために呼ぶ |
| [`GET /api/v1/product_monitoring/monitors/{id}/transactions`](../../development/api/schema/README.md#get-apiv1product_monitoringmonitorsidtransactions) | 日次相場の表示で、取引のカードを読むために呼ぶ |
| [`GET /api/v1/product_monitoring/excluded_sellers`](../../development/api/schema/README.md#get-apiv1product_monitoringexcluded_sellers) | 出品者の除外で、除外する出品者の画面を組み立てるために呼ぶ |
| [`POST /api/v1/product_monitoring/excluded_sellers`](../../development/api/schema/README.md#post-apiv1product_monitoringexcluded_sellers) | 出品者の除外で、画面とカードから登録するときに呼ぶ |
| [`DELETE /api/v1/product_monitoring/excluded_sellers/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringexcluded_sellersid) | 出品者の除外で、解除のときに呼ぶ |
| [`GET /api/v1/product_monitoring/excluded_listings`](../../development/api/schema/README.md#get-apiv1product_monitoringexcluded_listings) | 出品の除外で、除外した出品の画面を組み立てるために呼ぶ |
| [`POST /api/v1/product_monitoring/excluded_listings`](../../development/api/schema/README.md#post-apiv1product_monitoringexcluded_listings) | 出品の除外で、カードの「除外」のときに呼ぶ |
| [`DELETE /api/v1/product_monitoring/excluded_listings/{id}`](../../development/api/schema/README.md#delete-apiv1product_monitoringexcluded_listingsid) | 出品の除外で、「取り消す」のときに呼ぶ |

## テーブル一覧

| テーブル | 役割 |
| --- | --- |
| [`product_monitoring_crawl_settings`](../../development/database/schema/backend-db/product_monitoring_crawl_settings.md) | 収集設定の管理が読み書きする。出品の取得が、取得する収集設定を選ぶために読み、ジョブを入れた時刻を書く。取得の状況の判定が、保存し直した時刻を読む |
| [`product_monitoring_crawl_statuses`](../../development/database/schema/backend-db/product_monitoring_crawl_statuses.md) | 出品の取得が、成功と失敗の時刻を書く。取得の状況の表示が判定のために読み、取得の失敗の通知が読んで、送った記録を書く。収集設定の管理が、外したサイトの行を消す |
| [`product_monitoring_crawl_results`](../../development/database/schema/backend-db/product_monitoring_crawl_results.md) | 出品の取得が書き、保存条件に合わない行と、個別ページが無くなった出品の行を消す。収集結果の表示と検索、通知、日次相場の集計と表示が読む。収集結果の表示の「削除」と収集設定の削除で消える |
| [`product_monitoring_monitors`](../../development/database/schema/backend-db/product_monitoring_monitors.md) | モニターの管理が読み書きする。最安値通知と新着通知が評価の基準を読み書きし、評価と日次相場の集計の間ロックする |
| [`product_monitoring_daily_market_prices`](../../development/database/schema/backend-db/product_monitoring_daily_market_prices.md) | 日次相場の集計が書き、日次相場の表示と、モニターの一覧の直近の平均取引価格が読む。モニターの管理が、抽出条件を変えたときと削除で消す |
| [`product_monitoring_excluded_sellers`](../../development/database/schema/backend-db/product_monitoring_excluded_sellers.md) | 出品者の除外が読み書きする。収集結果を読むすべての処理が、外す出品を決めるために読む |
| [`product_monitoring_excluded_listings`](../../development/database/schema/backend-db/product_monitoring_excluded_listings.md) | 出品の除外が読み書きする。収集結果を読むすべての処理が、外す出品を決めるために読む |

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
  product_monitoring_monitors {
    bigint id PK
  }
  product_monitoring_daily_market_prices {
    bigint id PK
    bigint monitor_id FK
  }
  product_monitoring_excluded_sellers {
    bigint id PK
    string platform
    string seller_id
  }
  product_monitoring_excluded_listings {
    bigint id PK
    string platform
    string external_id
  }
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_statuses : "has many"
  product_monitoring_crawl_settings ||--o{ product_monitoring_crawl_results : "has many"
  product_monitoring_monitors ||--o{ product_monitoring_daily_market_prices : "has many"
  product_monitoring_monitors }o..o{ product_monitoring_crawl_results : "外部キーのない、抽出条件での抽出"
  product_monitoring_excluded_sellers |o..o{ product_monitoring_crawl_results : "外部キーのない、platform と seller_id の照合"
  product_monitoring_excluded_listings |o..o{ product_monitoring_crawl_results : "外部キーのない、platform と external_id の照合"
```

## 非機能要件

### パフォーマンス

- 1回の取得が開くページの数と大きさ、取得のジョブにかかる時間には上限があり、取得は際限なく長引かない（[ページの取得](#2-3-ページの取得)）。
- ページを開くときは、出品を読むのに要らない通信をしない（[ページの取得](#2-3-ページの取得)）。
- 取得が遅れても、待っている定期の取得のジョブは、収集設定とサイトの組ごとに1つまでで、キューは際限なく伸びない（[起動と収集設定の選択](#2-2-起動と収集設定の選択)）。
- 個別ページの確認は、同じ出品を重ねて開かず、1回の取得で確かめる数と、確かめ直すまでの間隔に限りがある（[販売状態の確認](#2-5-販売状態の確認)）。
- 一覧の取得、個別ページの確認、通知と集計は別々の batch のプロセスで動き、どれかのジョブが溜まっても、ほかのジョブを待たせない（[システム構成](#システム構成)）。
- 収集設定の一覧の収集結果は、収集設定の数によらず、1回の問い合わせで読む（[収集設定の画面の読み出し](#5-2-収集設定の画面の読み出し)）。
- モニターの詳細と収集結果の検索は1ページ分だけを返し、最安値の評価とともに、要る収集結果が見つかったところで読み出しを打ち切る（[モニターの画面の読み出し](#5-3-モニターの画面の読み出し)、[最安値の評価](#9-3-最安値の評価)）。

### 信頼性

- 取得を再試行しても、同じ出品を複数の URL から読んでも、収集結果は収集設定と出品の組で1行のままで、重ならない（[収集結果の保存](#2-4-収集結果の保存)）。
- 保存条件に合う出品の書き込みと、合わない収集結果の削除は、途中で失敗しても片方だけが残らない（[収集結果の保存](#2-4-収集結果の保存)）。
- 途中までしか取得できなかった検索結果URLの出品は保存せず、取得が欠けた一覧から、出品が消えたと判断しない（[ページの取得](#2-3-ページの取得)、[販売状態の確認](#2-5-販売状態の確認)）。
- ブラウザサーバーとの接続やプロキシの通信が一時的に失敗しても、別のプロキシで開き直して取得を続ける（[ページの取得](#2-3-ページの取得)）。
- 1件の検索結果URLや1つの収集設定が失敗しても、ほかの検索結果URLと収集設定の取得は止まらない（[起動と収集設定の選択](#2-2-起動と収集設定の選択)、[ページの取得](#2-3-ページの取得)）。
- 最安値通知・新着通知の評価と、日次相場の集計は、同じモニターの更新と同時に動かず、途中で抽出条件が変わらない。同じモニターの評価どうしも同時に動かず、同じ変化を重ねて送らない（[評価の基準と日次相場の消去](#4-3-評価の基準と日次相場の消去)、[評価の直列化](#9-2-評価の直列化)）。
- 送れなかった最安値通知、新着通知、取得の失敗の通知は失わず、次の評価で送り直す（[送信](#9-5-送信)、[判定と送信](#10-2-判定と送信)）。
- 新着通知は、評価の時点で保存の途中だった収集結果も次の評価で拾い、取得の再試行で同じ収集結果を新着として送り直さない（[新着の評価](#9-4-新着の評価)）。
- モニターの詳細と収集結果の検索は、読み出しの途中で収集結果が書き換わっても、1回の応答の中で同じ出品を重ねたり、抜かしたりしない（[モニターの画面の読み出し](#5-3-モニターの画面の読み出し)）。
- 日次相場の集計をやり直しても、日次相場はモニターと日の組で1行のままで、重ならない（[日次相場の書き込み](#11-3-日次相場の書き込み)）。

### セキュリティ

- 利用者が入力した検索結果URLと検索ワードで、batch が対象のサイトの検索のページ以外へアクセスしない（[入力の検証](#1-2-入力の検証)、[ページの取得](#2-3-ページの取得)）。
- サイトから受け取った出品名などを Discord の本文に入れても、メンションを起こさない（[送信](#9-5-送信)）。
- 送信先の設定を誤っても、Discord の Webhook 以外へは送らない（[送信](#9-5-送信)）。
- frontend の画像の最適化は、設定に並べたホストの画像しか読まない（[サムネイルの読み込み](#5-4-サムネイルの読み込み)）。
- 秘密情報（Discord の Webhook URL、プロキシの一覧の URL）は環境変数で設定し、コードと DB に持たない（[ページの取得](#2-3-ページの取得)、[送信](#9-5-送信)）。

### オブザーバビリティ

- 検索結果URLの取得が失敗し続けていることに、画面と Discord で気づける（[取得の状況の記録](#3-2-取得の状況の記録)、[失敗中と取得が止まっているかの判定](#3-3-失敗中と取得が止まっているかの判定)、[判定と送信](#10-2-判定と送信)）。
- 取得の失敗と取り直しの原因、Discord への送信の失敗は、ログで調べられる。取得の失敗にならない取りこぼし（メルカリの一覧を描画しきれなかったこと、出品者IDを読めなくなったこと）も、ログに残る（[ページの取得](#2-3-ページの取得)、[出品者IDの読み取り](#7-2-出品者idの読み取り)、[送信](#9-5-送信)）。
- 取得のジョブと個別ページの確認のジョブの失敗、BFF の予期しない例外は、Bugsnag に送られ、環境変数で設定していれば Discord にも届く（[ページの取得](#2-3-ページの取得)）。
- 本番と integration では、Datadog が BFF のリクエストと Sidekiq のジョブの実行をトレースする。
