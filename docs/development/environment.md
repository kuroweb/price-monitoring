# ローカル開発環境の接続先

開発参加者向けに、メインと worktree の接続先と、API の接続経路を示す。

用語（ホスト・メイン・worktree・開発ホストなど）は [GLOSSARY.md](../../GLOSSARY.md#開発)、アプリのコマンドの実行場所は [AGENTS.md](../../AGENTS.md#コマンドの実行場所) の表を参照する。

## 接続先

| 接続先 | メイン | worktree |
| --- | --- | --- |
| frontend・BFF | https://dev.price-monitoring.com/ | `https://dev.price-monitoring.com:<port>/` |
| Provider | https://dev.auth-provider.com/ | `https://dev.auth-provider.com:<port>/` |

`<port>` は worktree の `.env` の `WORKTREE_HTTPS_PORT`。`just url` で、実行したディレクトリの環境の URL を表示できる。

## API の接続経路

ブラウザからの API リクエストは、`NEXT_PUBLIC_API_URL` が未設定ならページと同じ origin に送る。worktree ではポート付きになる。別 origin の API を使う環境だけ `NEXT_PUBLIC_API_URL` を設定する。

Next.js サーバーは `NEXT_PRIVATE_API_URL` で Compose 内の `backend` に直接接続する。公開ポートを変えても、frontend のこの設定は変えなくてよい。development の CORS は `localhost:8080` を許可しないので、画面は nginx の URL から開く。
