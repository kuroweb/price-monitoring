# 本番を参照する MCP のセットアップ

## 前提

AI クライアントから本番を見るための MCP を、URL で登録する。3つとも本番のクラスタ内で動いているので、手元へのインストールは要らない。参照できる範囲・制約と、サーバー側の導入の正本は、infra リポジトリの [AI 用の MCP サーバー構築](https://github.com/kuroweb/infra/blob/master/docs/setup/ai-viewers.md)。

| MCP | 見るもの | URL | 参照できる範囲・制約 |
| --- | --- | --- | --- |
| `ai-k8s-viewer` | Pod、直前のログ、Event、Argo CD の同期状態 | `https://ai-k8s-viewer.kuroweb.net/mcp` | [ai-k8s-viewer](https://github.com/kuroweb/infra/blob/master/docs/setup/ai-viewers.md#ai-k8s-viewer) |
| `ai-logs-viewer` | VictoriaLogs にある過去のログ | `https://ai-logs-viewer.kuroweb.net/mcp` | [ai-logs-viewer](https://github.com/kuroweb/infra/blob/master/docs/setup/ai-viewers.md#ai-logs-viewer) |
| `ai-db-viewer` | 本番 DB の中身 | `https://ai-db-viewer.kuroweb.net/mcp` | [ai-db-viewer](https://github.com/kuroweb/infra/blob/master/docs/setup/ai-viewers.md#ai-db-viewer) |

内部ネットワークに接続できる端末で、使うクライアントごとに一度だけ登録する。コマンドはホストで実行し、作業ディレクトリは問わない。登録先はユーザー設定なので、どの worktree やプロジェクトからも使える。

`codex mcp add` は同名の登録を置き換えることがあるので、先に `codex mcp list` で確かめる。同名で URL の違う登録があれば、目的を確かめてから直す。設定ファイルには他のサーバーの認証情報も入り得るので、全体をチャットなどに貼らない。

## Claude Code

```bash
claude mcp add --scope user --transport http ai-k8s-viewer https://ai-k8s-viewer.kuroweb.net/mcp
claude mcp add --scope user --transport http ai-logs-viewer https://ai-logs-viewer.kuroweb.net/mcp
claude mcp add --scope user --transport http ai-db-viewer https://ai-db-viewer.kuroweb.net/mcp
```

## Codex

```bash
codex mcp add ai-k8s-viewer --url https://ai-k8s-viewer.kuroweb.net/mcp
codex mcp add ai-logs-viewer --url https://ai-logs-viewer.kuroweb.net/mcp
codex mcp add ai-db-viewer --url https://ai-db-viewer.kuroweb.net/mcp
```

## Cursor

`~/.cursor/mcp.json` に次を書く。ファイルが既にあれば、`mcpServers` に3つの項目だけを足し、他のサーバーや設定は残す。

```json
{
  "mcpServers": {
    "ai-k8s-viewer": { "url": "https://ai-k8s-viewer.kuroweb.net/mcp" },
    "ai-logs-viewer": { "url": "https://ai-logs-viewer.kuroweb.net/mcp" },
    "ai-db-viewer": { "url": "https://ai-db-viewer.kuroweb.net/mcp" }
  }
}
```

## 動作確認

登録したら、クライアントを起動し直す。MCP の利用の承認を求められたら承認し、3つとも接続できていることと、参照用のツールだけが出ることを確かめる。

| クライアント | 確かめ方 |
| --- | --- |
| Claude Code | `claude mcp list` で接続を、`/mcp` でツールを見る |
| Codex | `codex mcp list` で登録を、`/mcp` で接続とツールを見る |
| Cursor | MCP の設定画面で見る。CLI では `cursor-agent mcp list` と `cursor-agent mcp list-tools <MCP の名前>` |

プロジェクトの設定に同名の MCP があると、そちらが優先されることがある。つながらないときや接続先が違うときは、調査するディレクトリで `claude mcp get <MCP の名前>` か `codex mcp get <MCP の名前>` を実行し、有効な設定を見る。

使い分けと調査の進め方は [本番ログの調査](production-logs.md) に従う。

## 削除手順

| クライアント | 消し方 |
| --- | --- |
| Claude Code | `claude mcp remove --scope user <MCP の名前>` |
| Codex | `codex mcp remove <MCP の名前>` |
| Cursor | `~/.cursor/mcp.json` の `mcpServers` から、その MCP の項目だけを消す |

## 参照

- [Claude Code の MCP](https://code.claude.com/docs/en/mcp)
- [Codex の MCP](https://developers.openai.com/codex/mcp/)
- [Cursor の MCP](https://cursor.com/docs/mcp)
