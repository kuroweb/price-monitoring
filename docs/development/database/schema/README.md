# 生成したテーブル文書

| 文書 | 内容 |
| --- | --- |
| [backend-db](backend-db/README.md) | BFF と batch が共有する DB のテーブル・カラム・インデックス・外部キーと説明。backend の schema.rb から生成する |
| [auth-provider-db](auth-provider-db/README.md) | Provider の DB のテーブル・カラム・インデックス・外部キーと説明。auth-provider の schema.rb（primary）から生成し、本番で同じ DB に入りうる Solid Queue・Solid Cache・Solid Cable のテーブルは含めない |
