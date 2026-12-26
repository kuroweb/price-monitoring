# ローカル環境の起動と状態確認

[初回セットアップ](../setup.md) を済ませた環境を前提とする。

以下はホストの、対象のチェックアウトのリポジトリルートで実行する。メインと worktree のどちらを操作するかは、実行したディレクトリで決まる。

日常の起動は `just up`、状態確認は `just ps` を使う。`just up` は DB の準備や削除を行わない。ログ確認・再起動・停止も、Compose 全体または指定 service に対して行う。

```bash
just up
just ps
just url
just logs
just restart backend
just restart-all
just attach backend
just down
```

- `url` は、実行したディレクトリの環境の project 名と、frontend・BFF と Provider の URL を表示する。画面のタブのタイトルとヘッダーにも project 名が出るので、メインと worktree のどちらを開いているかを見分けられる。
- `logs` はログをフォローするので、終了は Ctrl-C で行う。
- `attach` はコンテナのメインプロセスに接続する。シェルを開く用途には使わない。

全コマンドと引数の定義は [justfile](../../../justfile) を参照する。
