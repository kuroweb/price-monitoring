# 依存関係の更新・調査

以下はホストのリポジトリルートから、対象の Docker Compose コンテナで実行する。

frontend の npm 依存関係は `frontend` コンテナで追加・更新する。

```bash
docker compose run --rm frontend npm i
```

ブランチを切り替えて `package-lock.json` が変わったときなど、lockfile のとおりに入れ直すときは `npm ci` を使う。`frontend` が起動していなくても使えるよう `run --rm` で実行する。

```bash
docker compose run --rm frontend npm ci
```

TypeSpec の npm 依存関係は `api-schema` コンテナで追加・更新する。`node_modules` はイメージに入れていてホストに置かないので、`package.json` と `package-lock.json` を書き換えたら `just api-schema` でイメージをビルドし直して出力する。

```bash
docker compose run --rm api-schema npm i
just api-schema
```

Ruby の依存関係は対象アプリのコンテナで扱う。BFF / batch は `backend`、Provider は `auth-provider` を使う。読み取り目的の調査も同じ実行場所を使う。

```bash
docker compose run --rm backend bundle install
docker compose run --rm auth-provider bundle install
docker compose exec auth-provider bundle show doorkeeper
```

Backmarket の取得に使う Python の curl_cffi は、`containers/backend/` の各 Dockerfile で版を固定している。真似るブラウザの版は curl_cffi の版で決まる。Dependabot の対象ではないので、更新するときは、すべての Dockerfile の版をそろえて変え、イメージをビルドし直して、Backmarket の検索 API から取得できることを確かめる。

```bash
docker compose build backend backend-batch-1 backend-batch-2 backend-batch-3
```

Rails 自体の更新は [Rails バージョンアップ](rails-upgrade.md) を参照する。
