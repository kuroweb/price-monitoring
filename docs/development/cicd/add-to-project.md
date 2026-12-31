---
sources:
  .github/workflows/add-to-project.yml: 73acaea8005f8620
---
# Issue の GitHub Projects への自動追加

[add-to-project.yml](../../../.github/workflows/add-to-project.yml) は、Issue の作成・再オープン時に、その Issue をオーナーの [GitHub Projects](https://github.com/users/kuroweb/projects/4) へ追加する。無料プランでは Projects の組み込みの自動追加が 1 リポジトリ分しか使えないため、GitHub 公式の Action [actions/add-to-project](https://github.com/actions/add-to-project) を使う。

- ラベルでは絞り込まず、すべての Issue を追加する。すでに追加されている Issue は、Action が飛ばす。
- PR は追加しない。紐付いた Issue のカードに出るため。
- `issues` の workflow はデフォルトブランチの定義で動く。変更は master へのマージ後に反映される。

`GITHUB_TOKEN` はユーザーの Projects に書き込めないので、権限をすべて外し、専用の personal access token を使う。`project` スコープを付けた classic のトークンを作り、Settings → Secrets and variables → Actions に `ADD_TO_PROJECT_PAT` として登録する。未登録か期限切れだと、Issue の作成・再オープンのたびに workflow が失敗し、Issue は追加されない。
