# コーディング規約

backend・frontend・Provider のコードを書く開発者と AI エージェント向けに、コンポーネントをまたいで当てはまる名前・コメント・テストの説明文の決まりと、変更の範囲の指針を定める。

## 規則

### 機能の名前

- 機能ごとに英語の名前を一つ決め、backend・frontend・DB のどの層でも同じ名前を使う。商品モニタリングは backend の名前空間が `ProductMonitoring::`、frontend のディレクトリが `product-monitoring/`、Backmarket モニタリングは `BackmarketMonitoring::`・`backmarket-monitoring/` である。テーブル名の書き方は [DB の定義ルール](database/coding-conventions.md) に従う。
- 機能どうしはコードを参照しない。同じ処理が要るときも、それぞれの機能に持つ。

### コメント

- コメントには、コードを読んでも分からない理由（外部仕様の制約、回避策、一見おかしく見える判断の根拠）だけを1行で書く。
- コードの言い換え、経緯・変更履歴、docs や PR 本文にある説明、セクションの区切り、使っていないコードのコメントアウトは書かない。

| 書く | 書かない |
| --- | --- |
| `# WAF（SiteGuard）が古い User-Agent を HTTP 500 で拒否するため、新しい User-Agent で取得する` | `# 送信できたら true を返す`（戻り値の言い換え） |
| `// 初期値には入力欄の maxLength が効かないため、name 列の上限 255 文字に収める` | `## associations ##`（セクションの区切り） |

### テストの説明文

- RSpec の `describe`・`context`・`it`・`shared_examples` と、Vitest の `describe`・`it`・`test` の説明文は日本語で書く。クラス・モジュール・メソッド・関数・コンポーネントを指す `describe` はそのまま使う。
- `it`・`test` は振る舞いを「〜こと」で終え、RSpec の `context` は「〜とき」「〜場合」で条件を表す。コード上の識別子や HTTP ステータスはそのまま使ってよい。

## 指針

### 変更の範囲と可読性

- 変更は最小スコープにし、可読性を優先するのを目安にする。
