# Rails の migration の書き方

Rails のアプリ（backend・auth-provider）で migration を書く開発者と AI エージェント向けに、migration と、それに伴う model の書き方の決まりを定める。

## カラムを消すときは、model の `ignored_columns` に入れる

本番のデプロイでは migrate と Pod の入れ替えが並行して走る。カラムを消す前の列の一覧を読んで起動した Pod は、消したあとの INSERT にその列を含めて失敗する。

```ruby
self.ignored_columns += %w[discord_enabled]
```
