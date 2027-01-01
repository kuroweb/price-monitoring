# CI/CD のパイプライン

## 環境と実行契機

実行条件の一次情報はリンク先の workflow。

| 環境 | CI/CD workflow | 自動実行 | 全イメージの手動デプロイ |
| --- | --- | --- | --- |
| Integration | [cicd-integration.yml](../../../.github/workflows/cicd-integration.yml) | `develop` への push | [deploy-integration.yml](../../../.github/workflows/deploy-integration.yml) |
| Production | [cicd-production.yml](../../../.github/workflows/cicd-production.yml) | `master` への push | [deploy-production.yml](../../../.github/workflows/deploy-production.yml) |

CI/CD は `workflow_dispatch` による手動実行にも対応する。全イメージの手動デプロイは `workflow_dispatch` のみ。

## Pull Request の自動テスト

[ci-pr.yml](../../../.github/workflows/ci-pr.yml) は、レビュー可の Pull Request の作成・更新・再オープン時と、下書きをレビュー可にした時に、変更されたアプリのテストを実行する。送信先ブランチや作成者による制限はなく、Dependabot が作成した Pull Request も対象となる。変更対象にかかわらず、[一次情報の照合](../documentation/quality-gates.md#一次情報の照合) も実行する。

下書きの間は、作業の途中の push で課金対象の分数を使わないように、すべてのジョブを飛ばす。Pull Request は次の順で出す。

1. 下書きで開く（`gh pr create --draft`）。作業中の検証は、ローカルで [テスト手順](../testing.md) に従って行う。
2. 変更が固まったら、最後の push のあとにレビュー可にする（`gh pr ready <番号>`）。ここで CI が動き、その後は push のたびに動く。
3. CI が動き出したことを確かめる。`gh pr checks <番号>` で `check_changes` が `pending` か `pass` なら動いている。`skipping` のままなら動いていない。
4. 動いていなければ、下書きに戻し（`gh pr ready <番号> --undo`）、もう一度レビュー可にして、3 からやり直す。飛ばされた実行の再実行は、下書きだった時のイベントのまま動いてまた飛ばされるので、使わない。

3 の確認は省かない。push の直後にレビュー可にすると、レビュー可のイベントの実行が作られなかったり、下書きの push の実行に打ち切られたりして、CI が動かないことがある。飛ばされたジョブは失敗に数えられないので、チェックの欄やコミットの印が緑でも、CI が動いたとは限らない。

レビュー可にした後で大きく直すときは、下書きに戻す。動いている CI は止まらず、次の push で打ち切られる。

下書きの判定は `check_changes` と `docs_sources` の `if` にだけ書く。ほかのジョブは `check_changes` を `needs` に持つので、一緒に飛ばされる。

| 変更対象 | 実行するテスト |
| --- | --- |
| `volumes/backend/**` / `containers/backend/**` | `backend` コンテナで RuboCop を実行し、テスト DB を準備して RSpec を実行 |
| `volumes/auth-provider/**` / `containers/auth-provider/**` | `auth-provider` コンテナで RuboCop を実行し、テスト DB と Tailwind アセットを準備して RSpec を実行 |
| `volumes/frontend/**` / `containers/frontend/**` | `frontend` コンテナで `npm ci` 後、OpenAPI から型を作り直し、lint・型検査・Vitest を実行。作り直した `types/api-schema.ts` がコミットと違えば落とす |
| `volumes/api-schema/**` / `containers/api-schema/**` / `docs/development/api/schema/**` | `api-schema` コンテナで TypeSpec から OpenAPI と API の一覧を出力し直し、`volumes/api-schema/generated/` か `docs/development/api/schema/` がコミットと違えば落とす |
| `volumes/api-schema/generated/**` | 出力した OpenAPI を読むので、backend と frontend の検証も実行 |
| `containers/mysql/**` | DB の初期化を変えるので、backend と Provider の検証と、スキーマの照合を実行 |
| 各アプリの `db/schema.rb` / `Gemfile.lock`、`docs/development/database/schema/` の生成したスキーマ、`containers/tbls/**` | backend と Provider の両方について、schema.rb を空の DB に流し込み、[スキーマの照合](../documentation/quality-gates.md#スキーマの照合)（`tbls lint` と `tbls diff`）を実行 |
| `docker-compose.yml` / `.github/workflows/ci-pr.yml` | 上記すべての検証を実行 |
| `.github/actions/dev-image-cache/**` | backend と Provider の検証と、スキーマの照合を実行 |
| `.github/workflows/cicd-integration.yml` / `.github/workflows/cicd-production.yml` | frontend・backend・Provider の検証を実行 |

frontend CI は `--no-deps` で実行し、backend・DB・Provider の起動を必要としない。Playwright の独立したテストジョブは定義していない。同じ Pull Request に更新が入った場合は、実行中のテストをキャンセルして最新の変更を検証する。

backend と Provider の RuboCop と RSpec は、アプリごとに1つのジョブ（`backend_ci` / `auth_provider_ci`）で順に実行する。起動の条件もイメージも同じで、ジョブは1分単位で切り上げて課金されるので、イメージの準備を1回で済ませる。RuboCop が落ちても RSpec は動き、どちらが落ちたかはジョブのステップで分かる。スキーマの照合は、起動の条件も役割も違うので、別のジョブ（`db_table_docs`）で動かす。

Docker を使わず短く終わる `check_changes` と `docs_sources` は、1分あたりの料金が標準の3分の1の [`ubuntu-slim`](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) で動かす。CI/CD の `check_changes` と [PR の自動レビュー](code-review.md) も同じにする。`ubuntu-slim` は 1 CPU で、15分を超えるジョブは打ち切られ、Docker は使えない。

この workflow はリポジトリのシークレットを必要とせず、デプロイ処理を含まない。マージ後は「環境と実行契機」の push による CI/CD が実行される。

## 開発用イメージのキャッシュ

backend と Provider の CI ジョブは、開発用イメージのビルドで Docker のレイヤーを GitHub Actions キャッシュから読み、apt や `bundle install` をやり直さない。runner の Docker は従来のイメージストアだとこのキャッシュを扱えないため、ジョブの最初に containerd のイメージストアへ切り替える。切り替えと設定は composite action の [dev-image-cache](../../../.github/actions/dev-image-cache/action.yml) にまとめてあり、キャッシュの設定 [compose.yml](../../../.github/actions/dev-image-cache/compose.yml) を `COMPOSE_FILE` で `docker-compose.yml` に重ねる。ローカルの `docker compose` はこのファイルを読まない。

| workflow | キャッシュ |
| --- | --- |
| [cicd-production.yml](../../../.github/workflows/cicd-production.yml) | 読み書きする |
| [ci-pr.yml](../../../.github/workflows/ci-pr.yml) / [cicd-integration.yml](../../../.github/workflows/cicd-integration.yml) | 読むだけ |

Pull Request と `develop` のジョブが読めるのは、自分のブランチとデフォルトブランチのキャッシュだけなので、`master` で書いたキャッシュを使う。書き込みを `master` の CI に絞り、リポジトリのキャッシュ容量を分け合う CD のキャッシュを追い出さないようにしている。
Dockerfile や `Gemfile.lock` が変わると、変わった層から後をビルドし直す。キャッシュが無いときや取得に失敗したときは、すべての層をビルドする。

## 変更検出と CI/CD

| 対象 | 変更検出するパス | CI | CD |
| --- | --- | --- | --- |
| backend | `volumes/backend/**` / `containers/backend/**` / `.github/actions/dev-image-cache/**` | `backend` コンテナで RuboCop・DB 作成・migration・RSpec | CI 成功後、spec 以外のアプリファイルまたはコンテナ定義の変更時 |
| Provider | `volumes/auth-provider/**` / `containers/auth-provider/**` / `.github/actions/dev-image-cache/**` | `auth-provider` コンテナで RuboCop・テスト DB・Tailwind アセット準備・RSpec | CI 成功後、spec 以外のアプリファイルまたはコンテナ定義の変更時 |
| frontend | `volumes/frontend/**` / `containers/frontend/**` | `frontend` コンテナで `npm ci`・lint・型検査・Vitest | CI 成功後、変更検出時 |
| Playwright | `containers/backend_playwright/**` | 独立した CI ジョブなし | 変更検出時 |

CI/CD の手動実行では変更の有無にかかわらず各ジョブを実行する。backend・Provider・frontend の CD は、それぞれの CI ジョブの成功が前提。
frontend CI は `docker-compose.yml` と各環境自身の CI/CD workflow の変更時にも実行する。これらだけの変更では frontend CD は実行しない。
spec 以外の判定など正確な glob は workflow の `check_changes` を参照する。

CD の共通処理は [reusable-cd.yml](../../../.github/workflows/reusable-cd.yml) に定義している。

1. GitHub Actions runner を Tailscale に接続し、レジストリまでの経路（直接接続か DERP 中継か）を `tailscale ping` でジョブログに残す。public リポジトリのため、宛先の IP:ポートは伏せる。経路確認が失敗してもデプロイは続ける。
2. runner の make / Docker Buildx で対象イメージをビルドする。`cache=true` / `push=true` により GitHub Actions キャッシュを利用し、レジストリへ直接 push する。
3. [k8s リポジトリ](https://github.com/kuroweb/k8s) の `manifests/price-monitoring` で対象環境のイメージタグを更新し、commit / push する。競合時は最新の `master` を取り直し、更新から最大 5 回試行する。
4. ArgoCD がマニフェストを同期し、DB と Redis、backend の migration、アプリ（backend・batch・frontend・Playwright・Provider）の順にクラスタへ適用する。migration が失敗すると、どのアプリも更新されず、前のイメージのまま動き続ける。MySQL はスキーマの変更を巻き戻せないので、失敗するまでに済んだ変更は DB に残る。Provider の migration はこの順番の対象ではなく、アプリの更新と同時に動く。

```mermaid
sequenceDiagram
  participant pm as price-monitoring
  participant actions as GitHub Actions
  participant registry as Docker Registry
  participant k8s as k8s リポジトリ
  participant argocd as ArgoCD
  participant cluster as Kubernetes

  pm->>actions: push / workflow_dispatch
  actions->>actions: 変更検出・対象 CI・Tailscale 接続
  actions->>registry: Buildx でビルド・push
  actions->>k8s: 対象環境のイメージタグを更新・push
  argocd->>k8s: Auto Sync
  argocd->>cluster: DB と Redis を適用
  argocd->>cluster: backend の migration を実行
  alt migration が成功
    argocd->>cluster: アプリを更新
  else migration が失敗
    Note over cluster: アプリは前のイメージのまま動く
  end
```

## 本番への反映の確認

MCP `ai-k8s-viewer`（[登録](../operations/mcp-setup.md)）で、次の順に見る。

1. **同期**: namespace `argocd` の Application `price-monitoring-production` が `Synced` / `Healthy` で、`Revision` がイメージタグを更新した k8s リポジトリのコミットか、それより新しい。
2. **migration**: namespace `price-monitoring-production` で、次の表のとおりに成功している。
3. **イメージ**: 同じ namespace の Deployment のイメージタグが、リリースした `master` のコミットで、`Ready` と `Up-to-date` がレプリカ数にそろっている。タグが変わるのは CD が動いた対象だけで、ほかの Deployment は前のコミットのまま残る。

| migration | 動かすもの | 成功の見方 | 失敗したとき |
| --- | --- | --- | --- |
| BFF / batch | リリースごとの Job `backend-migrate-<イメージタグ>` | Job が `Complete` | ラベル `server=backend-migrate` の Pod のログを見る。Job が成功するまで、frontend と Provider を含むアプリの Deployment は更新されない |
| Provider | 常駐の Deployment `auth-provider-migrate-deployment` | Pod のログに、migration の後に起動する Rails サーバーの `Listening on` が出ている | Pod が再起動を繰り返すので、`previous` 付きでログを見る |

## 全イメージの手動デプロイ

各環境の `deploy-*.yml` は CI の実行を含まない。デプロイ対象の検証を済ませてから実行する。
GitHub Actions runner を Tailscale に接続し、runner 上の make / Docker Buildx で backend、Playwright、frontend、Provider の全イメージをビルドする。
この経路は再利用 CD と異なり、ビルド後に個別の push タスクを実行する。その後、対象環境の全イメージタグをまとめて更新し、k8s リポジトリへ commit / push する。

ビルド・push タスクは [Makefile](../../../Makefile) を参照する。Provider のイメージ名は `auth-provider-backend-<environment>`、マニフェスト更新時の `IMAGE` は `auth-provider-backend`。
Kubernetes の全体構成は [ルート README](../../../README.md#production)、認証基盤の Kubernetes 上の構成と手動作業は [認証基盤の Kubernetes 運用](../auth-provider/kubernetes.md) を参照する。
