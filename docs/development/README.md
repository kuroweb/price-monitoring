# 開発

| 文書 | 内容 |
| --- | --- |
| [backend](backend/README.md) | BFF / batch のコーディング規約・運用手順 |
| [frontend](frontend/README.md) | frontend のコーディング規約・Lint の構成 |
| [認証基盤](auth-provider/README.md) | Provider / Client の構成、認証固有の初回準備・検証・Kubernetes 運用 |
| [DB](database/README.md) | migration の comment の規約、BFF / batch と Provider のテーブル文書と、その生成の手順 |
| [CI/CD と自動レビュー](cicd/README.md) | CI/CD、Dependabot、PR 自動レビュー、全イメージの手動デプロイ |
| [運用手順](operations/README.md) | ローカル環境の起動・停止、依存関係の更新、本番ログの調査、調査用 MCP の導入 |
| [ローカル開発環境の接続先](environment.md) | メインと worktree の接続先、API の接続経路 |
| [初回セットアップ](setup.md) | 新しいチェックアウトで環境を準備する |
| [テスト](testing.md) | RSpec・静的検証・frontend のテスト |
| [Orca](orca/README.md) | worktree での並行開発と、別の Mac から SSH target で使う手順 |
| [AI-DLC](ai-dlc.md) | AI-DLC で機能の検討・実装を進める |
| [API スキーマ](api-schema.md) | TypeSpec で API を変え、backend・frontend を合わせる手順と、TypeSpec・request spec・frontend の型の規約 |
| [コーディング規約](coding-conventions.md) | コンポーネントをまたいで当てはまる名前・コメント・テストの説明文の決まりと、変更の範囲の指針 |
| [文書規約](documentation-conventions.md) | 文書の配置・種類とリンクの向き・正本、機能文書の設計、更新規約・記述規約の規則と指針 |
| [文書の品質ゲート](documentation-quality-gates.md) | CI で文書を一次情報や DB と照合する検査と落ちたときの手順、まだ入れていないゲート |
