# Dependabot による依存関係の更新

[dependabot.yml](../../../.github/dependabot.yml) をデフォルトブランチの `master` に配置すると、以下の依存関係を週次で確認し、更新する Pull Request を `master` 向けに作成する。

| 対象 | 依存関係ファイル |
| --- | --- |
| backend | `volumes/backend/Gemfile` / `Gemfile.lock` |
| Provider | `volumes/auth-provider/Gemfile` / `Gemfile.lock` |
| frontend | `volumes/frontend/package.json` / `package-lock.json` |
| API スキーマ（TypeSpec・swagger-markdown） | `volumes/api-schema/package.json` / `package-lock.json` |
| GitHub Actions | `.github/workflows/*.yml` / `.github/actions/*/action.yml` |
| tbls（スキーマの生成） | `containers/tbls/Dockerfile` の `FROM` |

マイナー・パッチ更新は対象ごとに一つの Pull Request にまとめ、メジャー更新は個別に作成する。通常のバージョン更新で同時に開く Pull Request は、各対象で最大 5 件とする。この上限と週次スケジュールはセキュリティ更新の実行頻度・件数を制御するものではない。

backend と Provider の更新では「[Pull Request の自動テスト](pipeline.md#pull-request-の自動テスト)」に従って RuboCop と RSpec が動き、frontend の更新では lint・型検査・Vitest が動く。ローカルでの確認は [テスト手順](../testing.md)を参照する。Dependabot の更新 PR も「[PR の自動レビュー](code-review.md)」の対象となる。

tbls 以外の Docker イメージと Dockerfile 内の `npm install` / `pip install` は、この設定の対象に含めない。Playwright のクライアントとサーバーはメジャー・マイナーバージョンをそろえる必要がある ([公式仕様](https://playwright.dev/docs/api/class-browsertype))。そのため `playwright-ruby-client` のメジャー・マイナー更新は Dependabot の対象から除外し、サーバーと合わせて手動で更新する。更新時は `containers/backend_playwright/**` の指定と `ProductMonitoring::Crawling::Client` の接続APIを合わせて確認する。このイメージには独立したCIジョブがないため、Dockerfileのビルドと接続確認を行う。

tbls の更新で生成する文書の形が変わると、Pull Request の [スキーマの照合](../documentation/quality-gates.md#スキーマの照合) が落ちる。差分が更新による意図どおりのものなら、[スキーマの生成](../database/schema-generation.md#運用) の手順で生成し直し、PR のブランチに push する。

TypeSpec と swagger-markdown の更新では、Pull Request の CI が OpenAPI と API の一覧を出力し直し、出力が変わると落ちる。出力の差分が更新による意図どおりのものなら、[API スキーマの生成](../api/schema-generation.md#運用) の方法で出力し直してコミットする。

GitHub Actions の更新が、文書の `sources` に書いた workflow を書き換えると、[一次情報の照合](../documentation/quality-gates.md#一次情報の照合) が落ちる。Dependabot はハッシュを更新しないので、[落ちたときの手順](../documentation/quality-gates.md#落ちたときの手順) で文書を確かめ、ハッシュの更新を PR のブランチに push する。

frontend の `openapi-typescript` は peer dependency の `typescript` が 5 系なので、`package.json` の `overrides` で frontend の `typescript`（6 系）を使わせている。openapi-typescript が 6 系に対応したら `overrides` を外す。

frontend の `typescript` は 7 系への更新を Dependabot の対象から除外する。typescript-eslint が TypeScript 7 に対応しておらず、7 系では lint が動かないためである。typescript-eslint の peer の範囲に 7 系が入ったら除外を外して更新する。

Dependabot alerts とセキュリティ更新 PR の自動作成は、GitHub のリポジトリ設定で別途有効化する。設定項目の意味は [GitHub の公式資料](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference)を参照する。

## 更新 PR を取り込むときの確認

更新 PR は、テストとレビューに加えて Socket Security の結果を確認してから取り込む。テストは既知の動作の破損を、Socket Security は新しいバージョンに入ったマルウェア・インストールスクリプト・不審な通信などのサプライチェーン攻撃の兆候を検出する。

```mermaid
flowchart TD
    A[Dependabot が更新 PR を作成] --> B[CI・自動レビュー・Socket Security が PR を検査]
    B --> C{Pull Request Alerts の結果}
    C -- Success --> D{CI とレビューに問題が無いか}
    C -- Failure --> E[PR のコメントで警告の内容と対象パッケージを確認]
    C -- Neutral --> F[読めなかった依存関係ファイルを確認し、手で差分を確認]
    E --> G{誤検知か}
    G -- はい --> H[PR に @SocketSecurity ignore とコメント]
    H --> C
    G -- いいえ --> I[PR を閉じ、必要なら dependabot.yml の ignore に追加]
    F --> D
    D -- はい --> J[マージ]
    D -- いいえ --> K[原因を直すか PR を閉じる]
```

1. PR のチェック「Socket Security: Pull Request Alerts」を確認する。Block の警告が一つでもあると Failure、Warn だけなら Success になり、警告は PR のコメントに一覧で出る。Neutral は依存関係ファイルの一部を読めなかったことを示す。
2. 警告があれば、コメントに書かれたパッケージと警告の種類を確認する。誤検知と判断した場合だけ、PR の本体のコメントの先頭に `@SocketSecurity ignore <パッケージ>@<バージョン>` と書く。インラインのレビューコメントでは効かない。除外を取り消すときは、そのコメントを編集または削除する。
3. 誤検知でなければ PR をマージせずに閉じる。同じバージョンを再び提案させないため、必要なら [dependabot.yml](../../../.github/dependabot.yml) の `ignore` にそのバージョンを加える。
4. Socket Security・CI・自動レビューのいずれにも問題が無ければマージする。

無料プランの Socket Security は GitHub Actions のエコシステムを検査しない。GitHub Actions の更新 PR は、更新されたアクションのリリースノートと差分を手で確認する。

チェックとコメントの意味は [Socket の公式資料](https://docs.socket.dev/docs/socket-for-github-pull-request-scanning)、警告の除外は [警告の除外](https://docs.socket.dev/docs/ignoring-pull-request-alerts) を参照する。

## Socket Security の準備

Socket Security の GitHub App をリポジトリにインストールすると、すべての PR を検査し、依存関係ファイルが変わった PR にチェックとコメントを付ける。GitHub App は API キーやシークレットを使わず、workflow も追加しない。設定ファイル `socket.yml` は置かず、既定の設定（全依存関係ファイルを検査し、全 PR でチェックを付ける）で動かす。

| 対象 | 依存関係ファイル | 無料プランでの検査 |
| --- | --- | --- |
| backend・Provider | `Gemfile.lock` | 対象 |
| frontend・API スキーマ（TypeSpec） | `package-lock.json` | 対象 |
| GitHub Actions | `.github/workflows/*.yml` / `.github/actions/*/action.yml` | 対象外（有料プランの機能） |

無料プランは公開・非公開のリポジトリを問わず使え、スキャンは月 1,000 回、開発者の席は 1 人までである。席は直近 90 日に対象リポジトリへコミットした人で数える。上限は [Socket の料金表](https://socket.dev/pricing) を参照する。

リポジトリのオーナーが、ブラウザで次の順に設定する。

1. [Socket Security の GitHub App](https://github.com/apps/socket-security) を開き、インストールする。
2. インストール先のリポジトリに `kuroweb/price-monitoring` を選ぶ。対象のリポジトリは後から [インストールの設定](https://github.com/apps/socket-security/installations/new) で変えられる。

手順の詳細は [Socket の公式資料](https://docs.socket.dev/docs/socket-for-github-installation) を参照する。インストール後、依存関係ファイルを変える PR を開くか既存の PR に push すると、チェック「Socket Security: Pull Request Alerts」が付く。
