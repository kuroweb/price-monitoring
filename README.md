# price-monitoring

[![CI/CD (Integration)](https://github.com/kuroweb/price-monitoring/actions/workflows/cicd-integration.yml/badge.svg)](https://github.com/kuroweb/price-monitoring/actions/workflows/cicd-integration.yml) [![CI/CD (Production)](https://github.com/kuroweb/price-monitoring/actions/workflows/cicd-production.yml/badge.svg)](https://github.com/kuroweb/price-monitoring/actions/workflows/cicd-production.yml)

Web上の商品の最安値と相場を調べるツールで、自宅のホームラボで動かしている。

要件定義、設計、開発、デプロイ、運用監視まで、このリポジトリで一通り検証できる。

AI 駆動開発の実験もしていて、いまは AI-DLC（方法論と aidlc-workflows）を試している。手順は [AI-DLC での開発](docs/development/ai-dlc.md) にある。

## 技術スタック

### Frontend

- Next.js
- TypeScript
- TailwindCSS

### Backend

- Rails
- OpenID Connect

### API スキーマ

- TypeSpec（OpenAPI 3.0 を出力）

### 運用監視

- Datadog
- BugSnag

## インフラ構成

### Development

Docker Composeで各コンテナを起動する。

```mermaid
flowchart LR
  subgraph environment["Docker Compose"]
    subgraph ingress["Gateway"]
      gateway["Nginx"]
    end

    subgraph application["アプリケーション"]
      subgraph frontend["Frontend"]
        nextjs["Next.js"]
      end

      subgraph backend["Backend（BFF）"]
        rails["Rails（OIDC Client）"]
      end

      subgraph batch["Backend（Batch）"]
        sidekiq["Sidekiq"]
        playwright["Playwright"]
      end

      subgraph backend_data["BFF / Batch用データストア"]
        mysql[(MySQL)]
        redis[(Redis)]
      end

      subgraph auth["Auth Provider"]
        auth_rails["Rails（OIDC Provider）"]
      end

      subgraph auth_data["Auth Provider用データストア"]
        auth_mysql[(MySQL)]
        auth_redis[(Redis)]
      end
    end
  end

  subgraph vps["VPS"]
    proxy["Proxy"]
  end

  client["クライアント"] --> gateway
  gateway --> nextjs
  gateway --> rails
  gateway -->|認証ホスト| auth_rails
  rails -->|OIDC / HTTPS| gateway
  rails --> backend_data
  sidekiq --> backend_data
  auth_rails --> auth_data
  sidekiq --> playwright --> proxy
```

### Production

自宅のKubernetesクラスタ（Master Node × 1、Worker Node × 3）で稼働する。アプリは同じnamespaceで管理し、BFF / BatchとAuth ProviderのMySQL・Redisは分ける。

Integrationも同じ構成で、アプリのnamespaceは`price-monitoring-integration`を使用する。

```mermaid
flowchart LR
  subgraph environment["Kubernetesクラスタ"]
    subgraph ingress["ingress-nginx namespace"]
      gateway["Nginx Ingress Controller"]
    end

    subgraph application["price-monitoring-production namespace"]
      subgraph frontend["Frontend"]
        nextjs["Next.js"]
      end

      subgraph backend["Backend（BFF）"]
        rails["Rails（OIDC Client）"]
      end

      subgraph batch["Backend（Batch）"]
        sidekiq["Sidekiq"]
        playwright["Playwright"]
      end

      subgraph backend_data["BFF / Batch用データストア"]
        mysql[(MySQL)]
        redis[(Redis)]
      end

      subgraph auth["Auth Provider"]
        auth_rails["Rails（OIDC Provider）"]
      end

      subgraph auth_data["Auth Provider用データストア"]
        auth_mysql[(MySQL)]
        auth_redis[(Redis)]
      end
    end
  end

  subgraph vps["VPS"]
    proxy["Proxy"]
  end

  client["クライアント"] --> gateway
  gateway --> nextjs
  gateway --> rails
  gateway -->|認証ホスト| auth_rails
  rails -->|OIDC / HTTPS| gateway
  rails --> backend_data
  sidekiq --> backend_data
  auth_rails --> auth_data
  sidekiq --> playwright --> proxy
```

## 開発・運用の入口

| 知りたいこと | 文書 |
| --- | --- |
| 開発環境を初めて準備する手順 | [初回セットアップ](docs/development/setup.md) |
| 開発・設計・運用の文書の一覧 | [文書の索引](docs/README.md) |
| プロジェクトの用語 | [GLOSSARY.md](GLOSSARY.md) |
| AI エージェントの実行制約と作業判断 | [AGENTS.md](AGENTS.md) |
| Rails BFF / batch のディレクトリの入口 | [backend](volumes/backend/README.md) |
| Next.js の画面のディレクトリの入口 | [frontend](volumes/frontend/README.md) |
| OIDC Provider のディレクトリの入口 | [auth-provider](volumes/auth-provider/README.md) |
| API スキーマ（TypeSpec）のディレクトリの入口 | [api-schema](volumes/api-schema/README.md) |
