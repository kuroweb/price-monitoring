# 文書の索引

## 機能

- [商品モニタリング](features/product-monitoring/overview.md)
- [Backmarket モニタリング](features/backmarket-monitoring/overview.md)

## 開発の共通

- [初回セットアップ](development/setup.md)
- [ローカル開発環境の接続先](development/environment.md)
- [テスト](development/testing.md)
- [コーディング規約](development/coding-conventions.md)
- [AI-DLC](development/ai-dlc.md)

## backend

- [backend のコーディング規約](development/backend/coding-conventions.md)
- [Rails バージョンアップ](development/backend/operations/rails-upgrade.md)
- [Seed データの投入](development/backend/operations/seeds.md)

## frontend

- [frontend のコーディング規約](development/frontend/coding-conventions.md)
- [frontend の Lint の構成](development/frontend/lint.md)

## 認証基盤

- [認証基盤の構成](development/auth-provider/architecture.md)
- [Provider の環境準備](development/auth-provider/setup.md)
- [認証の検証](development/auth-provider/verification.md)
- [認証基盤の Kubernetes 運用](development/auth-provider/kubernetes.md)

## API

- [API の定義ルール](development/api/coding-conventions.md)
- [API スキーマの生成](development/api/schema-generation.md)
- [Price Monitoring API](development/api/schema/README.md)

## DB

- [DB の定義ルール](development/database/coding-conventions.md)
- [スキーマの生成](development/database/schema-generation.md)
- [backend-db](development/database/schema/backend-db/README.md)
- [auth-provider-db](development/database/schema/auth-provider-db/README.md)

## CI/CD と自動レビュー

- [CI/CD のパイプライン](development/cicd/pipeline.md)
- [Dependabot による依存関係の更新](development/cicd/dependabot.md)
- [PR の自動レビュー](development/cicd/code-review.md)

## 運用手順

- [ローカル環境の起動と状態確認](development/operations/local-environment.md)
- [依存関係の更新・調査](development/operations/dependencies.md)
- [本番ログの調査](development/operations/production-logs.md)
- [本番ログ調査用 MCP のセットアップ](development/operations/mcp-setup.md)

## Orca

- [Orca の worktree](development/orca/worktree.md)
- [Orca の SSH target で別の Mac から開発する](development/orca/ssh-target.md)

## 文書

- [文書の構成](development/documentation/structure.md)
- [機能文書の設計](development/documentation/feature-docs.md)
- [文書の書き方](development/documentation/writing.md)
- [文書の品質ゲート](development/documentation/quality-gates.md)
