# Orca の worktree

Orca の worktree で、メインと並行して別の開発環境を動かす開発者向けの手順。

## 前提

以下は worktree のリポジトリルートで実行する。

## setup の動作

[orca.yaml](../../../orca.yaml) の setup は、Orca が worktree を作るときに実行され、次を行う。

- gitignore された環境変数・署名鍵・証明書と frontend の `node_modules` をメインからコピーする。worktree にすでにあるものは上書きしない。
- コピーした `.env` から `COMPOSE_PROJECT_NAME` と `COMPOSE_FILE` を消し、`COMPOSE_FILE=docker-compose.yml:docker-compose.worktree.yml` を書き込む。`COMPOSE_PROJECT_NAME` が残っていると、worktree の `just` がメインのコンテナを操作する。
- `.env` に `WORKTREE_HTTPS_PORT` が無ければ 8443 から空きを割り当て、既存の値は維持する。避けるのは他の worktree の `.env` にある番号だけで、他アプリが使っているポートは調べない。

setup が使うのは、作った worktree にある `orca.yaml`、つまり作成元のブランチにコミットされた内容になる。`orca.yaml` の変更は、作成元のブランチにコミットするまで新しい worktree に反映されない。`orca.yaml` を初めて使うときと変更した後は、Orca の確認画面で setup の実行を許可する。

公開 URL と確認方法は [接続先](../environment.md#接続先) を参照する。

## 新規 worktree の初期化

[対象環境の確認](#対象環境の確認) を済ませてから、起動前に次を確認する。

```bash
docker compose config --quiet
just ps
```

削除済み worktree のコンテナが残っている場合は、起動前に [ポートの衝突](#ポートの衝突) の `just down-orphans` を実行する。

`docker compose config --quiet` は `WORKTREE_HTTPS_PORT` が未設定なら失敗する。`just ps` では、project 名が worktree のディレクトリ名になっていることを確認する。

DB はコピーされないので、[初回セットアップの「アプリの初期化と起動」](../setup.md#アプリの初期化と起動) の `just prepare` を実行する。コピーされた署名鍵は生成し直さない。既存 DB の認証設定を変えるときは [Provider の環境準備の「ローカル Provider DB の再作成」](../auth-provider/setup.md#ローカル-provider-db-の再作成) を使う。

frontend はソースを `/app` にマウントしてイメージ内の `node_modules` を隠すので、setup がメインの `node_modules` をコピーする。ブランチの `package-lock.json` がメインと異なるときは、起動前に [依存関係の更新・調査](../operations/dependencies.md) の `npm ci` を実行する。

## 対象環境の確認

シェルで `export` した `COMPOSE_FILE` / `COMPOSE_PROJECT_NAME` / `WORKTREE_HTTPS_PORT` は `.env` より優先される。残っていると別の環境を操作するので、worktree で Docker Compose / just を実行する前に `unset` する。`docker compose -p` も付けない。認証設定の詳細は [Provider の環境準備の「OIDC クライアント登録」](../auth-provider/setup.md#oidc-クライアント登録) を参照する。

## ポートの衝突

worktree を削除してもコンテナは残る。setup は削除済み worktree のポートを空きとみなすので、新しい worktree の `just up` が残ったコンテナとポートで衝突する。`just down-orphans` で、ディレクトリが無くなった worktree の Compose project を `docker compose down` する。ボリュームは削除しない。

実行前に次の一覧で、worktree 用設定を持つコンテナの project 名と作業ディレクトリを確認する。`down-orphans` は全 Compose project を調べ、該当する project 名を指定して停止する。同じ project 名が存在する別の worktree と共有されている場合、そのコンテナも停止するため実行しない。停止してよい対象か判断できない場合も実行しない。

```bash
docker ps -a --format '{{.Label "com.docker.compose.project"}} | {{.Label "com.docker.compose.project.working_dir"}} | {{.Label "com.docker.compose.project.config_files"}} | {{.Ports}}'
```

一覧で作業ディレクトリが存在することも確認する。worktree の削除・再作成と並行して実行しない。停止後は `just ps` で対象環境を確認し、起動をやり直す。

複数の worktree を同時に作ると、setup が同じ `WORKTREE_HTTPS_PORT` を割り当てることがある。`just up` でポートが衝突したら、`.env` の `WORKTREE_HTTPS_PORT` を空き番号に変え、[Provider の環境準備の「ローカル Provider DB の再作成」](../auth-provider/setup.md#ローカル-provider-db-の再作成) と起動を行う。OIDC 用の値を `.env` に追加する必要はない。

ポート変更で Cookie 名も変わるため、再ログインが必要になる。新しい URL で、[認証の検証の「ログインとログアウトの確認」](../auth-provider/verification.md#ログインとログアウトの確認) を行う。frontend の API 接続先の設定は変えなくてよい。

## worktree 削除時の後片付け

Orca の削除時には `orca.yaml` の `archive` が対象 worktree で `just archive` を実行し、その Compose project のコンテナ・ネットワーク・ボリューム（DB・bundle・Redis）を削除する。`just archive` は `.env` に `docker-compose.worktree.yml` が無いと何も削除せずに失敗するので、メインでは動かない。シェルの `COMPOSE_PROJECT_NAME` / `COMPOSE_FILE` は外して実行する。削除時の確認画面で archive の実行を許可する。フックを実行しなかった場合、Orca 以外で worktree を削除した場合や、Compose 設定から削除済みのサービスのコンテナが残った場合は、[ポートの衝突](#ポートの衝突) の手順で確認する。
