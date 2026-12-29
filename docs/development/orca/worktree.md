# Orca の worktree

## 前提

以下は worktree のリポジトリルートで実行する。

## setup の動作

Orca が worktree を作るときに、[orca.yaml](../../../orca.yaml) の setup が `just setup` を実行する。Orca を使わずに `git worktree add` で作ったときや、準備をやり直すときは、自分で `just setup` を実行する。メインで実行しても何もしない。

`just setup` は次を行う。

- gitignore された環境変数・署名鍵・証明書と frontend の `node_modules` をメインからコピーする。worktree にすでにあるものは上書きしない。
- `.env` に次の変数を書き足す。やり直しても値は変わらない。

| 変数 | 値 |
| --- | --- |
| `COMPOSE_PROJECT_NAME` | `price-monitoring-<ディレクトリ名>`。ディレクトリ名は小文字にし、英数字・`_`・`-` だけを残す。何も残らなければ、代わりにパスから求めた番号を付ける。違う値があれば、この値に変える |
| `WORKTREE_HTTPS_PORT` | 8443 から順に、他の worktree の `.env` に無く、起動中のアプリも使っていない番号。すでに値があれば変えない |

[docker-compose.yml](../../../docker-compose.yml) は `WORKTREE_HTTPS_PORT` から、公開するポート、issuer と redirect URI、Cookie 名を決める。未設定なら、メインの値（ポート 443）になる。

setup が使うのは、作った worktree にある `orca.yaml` と `justfile`、つまり作成元のブランチにコミットされた内容になる。変更は、作成元のブランチにコミットするまで新しい worktree に反映されない。`orca.yaml` を初めて使うときと変更した後は、Orca の確認画面で setup の実行を許可する。

setup・archive・down-orphans の変更は `just check-worktree-setup` で確かめる。使い捨てのリポジトリと偽の `docker` で動かすので、メインや他の worktree には影響しない。

公開 URL と確認方法は [接続先](../environment.md#接続先) を参照する。

## 新規 worktree の初期化

起動前に、[対象環境の確認](#対象環境の確認) を行う。削除済み worktree のコンテナが残っている場合は、[ポートの衝突](#ポートの衝突) の `just down-orphans` を実行する。

DB はコピーされないので、[初回セットアップの「アプリの初期化と起動」](../setup.md#アプリの初期化と起動) の `just prepare` を実行する。コピーされた署名鍵は生成し直さない。既存 DB の認証設定を変えるときは [Provider の環境準備の「ローカル Provider DB の再作成」](../auth-provider/setup.md#ローカル-provider-db-の再作成) を使う。

frontend はソースを `/app` にマウントしてイメージ内の `node_modules` を隠すので、setup がメインの `node_modules` をコピーする。ブランチの `package-lock.json` がメインと異なるときは、起動前に [依存関係の更新・調査](../operations/dependencies.md) の `npm ci` を実行する。

## 対象環境の確認

```bash
just url
```

project 名が `price-monitoring-<ディレクトリ名>` で、URL にポートが付いていることを確認する。違うときは `just setup` を実行する。

`just up` と `just prepare` は、worktree の `.env` に `WORKTREE_HTTPS_PORT` が無いと、メインの 443 とぶつかるので起動せずに失敗する。`docker compose up` はこの確認をしないので、起動には `just` を使う。

`just` は、[justfile](../../../justfile) の先頭で `unexport` した変数を、シェルで `export` していても無視する。`docker compose` を直接実行するときは、これらが `.env` より優先され、別の環境を操作することがある。`docker compose -p` も付けない。認証設定の詳細は [Provider の環境準備の「OIDC クライアント登録」](../auth-provider/setup.md#oidc-クライアント登録) を参照する。

## ポートの衝突

setup は、他の worktree の `.env` にある番号と、その時点で使われているポートを避ける。あとから起動した別のアプリや、[後片付け](#worktree-削除時の後片付け) をせずに消した worktree のコンテナが同じポートを使うと、`just up` が衝突する。

消した worktree のコンテナが原因なら、`just down-orphans` で、チェックアウトが無くなった worktree の Compose project を `docker compose down` する。ボリュームとイメージは削除しない。

`down-orphans` は全 Compose project のうち、名前が `price-monitoring-` で始まり、作業ディレクトリに `docker-compose.yml` が無いものを、project 名を指定して停止する。実行前に、次の一覧で project 名と作業ディレクトリを確認する。同じ project 名が存在する別の worktree と共有されている場合、そのコンテナも停止するため実行しない。停止してよい対象か判断できない場合も実行しない。

```bash
docker ps -a --format '{{.Label "com.docker.compose.project"}} | {{.Label "com.docker.compose.project.working_dir"}} | {{.Ports}}'
```

worktree の削除・再作成と並行して実行しない。停止後は `just ps` で対象環境を確認し、起動をやり直す。

別のアプリが原因なら、`.env` の `WORKTREE_HTTPS_PORT` を空き番号に変え、[Provider の環境準備の「ローカル Provider DB の再作成」](../auth-provider/setup.md#ローカル-provider-db-の再作成) と起動を行う。OIDC 用の値を `.env` に追加する必要はない。

ポート変更で Cookie 名も変わるため、再ログインが必要になる。新しい URL で、[認証の検証の「ログインとログアウトの確認」](../auth-provider/verification.md#ログインとログアウトの確認) を行う。frontend の API 接続先の設定は変えなくてよい。

## worktree 削除時の後片付け

Orca で worktree を削除すると、`orca.yaml` の archive が対象の worktree で `just archive` を実行し、その Compose project の環境を片付ける。削除時の確認画面で archive の実行を許可する。Orca を使わずに削除するときは、先に自分で `just archive` を実行する。

| 対象 | `just archive` | `just down-orphans` |
| --- | --- | --- |
| コンテナ・ネットワーク | 消す | 消す |
| ボリューム（DB・bundle・Redis） | 消す | 残す |
| その worktree でビルドしたイメージ（`api-schema` と tbls を含む） | 消す | 残す |
| 取得したイメージ（MySQL・Redis・nginx）とビルドキャッシュ | 残す。メインや他の worktree と共有する | 残す |

`just archive` は、メインと、setup をしていない worktree では、何も削除せずに失敗する。環境は project 名だけで見分けるので、同じディレクトリ名の worktree を別の場所に作ると、DB とイメージを共有し、`just archive` で両方の分が消える。

`just archive` を通さずに worktree を削除した場合は、[ポートの衝突](#ポートの衝突) の `just down-orphans` でコンテナを消す。残ったボリュームとイメージは次で探し、`docker volume rm` と `docker image rm` で消す。名前の先頭で探すと、`foo` を片付けるときに `foo-bar` の DB も一覧に出るので、project のラベルで絞る。

```bash
docker volume ls --filter label=com.docker.compose.project=price-monitoring-<ディレクトリ名>
docker image ls --filter label=com.docker.compose.project=price-monitoring-<ディレクトリ名>
```
