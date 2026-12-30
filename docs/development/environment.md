# ローカル開発環境の接続先

## 接続先

| 接続先 | メイン | worktree |
| --- | --- | --- |
| frontend・BFF | https://dev.price-monitoring.com/ | `https://dev.price-monitoring.com:<port>/` |
| Provider | https://dev.auth-provider.com/ | `https://dev.auth-provider.com:<port>/` |

`<port>` は worktree の `.env` の `WORKTREE_HTTPS_PORT`。`just url` で、実行したディレクトリの環境の URL を表示できる。

## API の接続経路

ブラウザは、API リクエストをページと同じ origin に送る。worktree ではポート付きになる。`/api` を `backend` に流すのは nginx なので、画面は nginx の URL から開く。

Next.js サーバーは `NEXT_PRIVATE_API_URL` で Compose 内の `backend` に直接接続する。公開ポートを変えても、frontend のこの設定は変えなくてよい。
