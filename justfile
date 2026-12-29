# シェルに残った値は .env より優先され、別の環境を操作してしまう
unexport COMPOSE_PROJECT_NAME
unexport COMPOSE_FILE
unexport COMPOSE_ENV_FILES
unexport COMPOSE_DISABLE_ENV_FILE
unexport WORKTREE_HTTPS_PORT

@_list:
	just -l

prepare: _check-worktree-port
	docker compose run --rm backend bundle exec rails db:prepare
	docker compose run --rm auth-provider bundle exec rails db:prepare db:seed
	docker compose up -d

up: _check-worktree-port
	docker compose up -d

down:
	docker compose down

ps:
	docker compose ps

setup:
	#!/usr/bin/env sh
	set -eu
	# .git は、worktree ではファイル、メインではディレクトリになる
	[ -f .git ] || exit 0
	# リンク先がメインの .env だと、メインの設定を書き換えてしまう
	[ ! -L .env ] || { echo "setup: .env がシンボリックリンクなので、設定を書き込まない" >&2; exit 1; }

	# gitignore されているファイルをメインからコピーする
	main=$(git worktree list --porcelain | sed -n '1s/^worktree //p')
	rm -rf .setup-tmp
	mkdir .setup-tmp
	# .env は最後にコピーする。先に置いて途中で止まると、メインの project 名のまま残る
	for file in \
		volumes/auth-provider/.env \
		volumes/auth-provider/certs/private.pem \
		volumes/nginx/certs/fullchain.pem \
		volumes/nginx/certs/privkey.pem \
		volumes/nginx/certs/auth-provider/fullchain.pem \
		volumes/nginx/certs/auth-provider/privkey.pem \
		volumes/frontend/node_modules \
		.env
	do
		# worktree で変えた鍵や設定、入れ直した依存関係を、再実行で消さない
		if [ ! -e "$file" ] && [ -e "$main/$file" ]; then
			mkdir -p "$(dirname "$file")"
			# 途中で止まったコピーを、次の実行でコピー済みとみなさない
			cp -Rc "$main/$file" .setup-tmp/
			mv ".setup-tmp/$(basename "$file")" "$file"
		fi
	done
	rmdir .setup-tmp

	# メインの .env からコピーした値があっても、Compose は後に書いた値を使う
	name=$(basename "$PWD" | tr '[:upper:]' '[:lower:]' | tr -cd 'a-z0-9_-')
	# 日本語だけのディレクトリ名では name が空になる
	project="price-monitoring-${name:-$(pwd | cksum | cut -d ' ' -f 1)}"
	[ "$(just _worktree-project)" = "$project" ] || printf '\nCOMPOSE_PROJECT_NAME=%s\n' "$project" >> .env

	# Orca は worktree を同時に作るので、採番は1つずつ行う。このロックは、強制終了しても OS が外す
	exec 9> "$(git rev-parse --git-common-dir)/price-monitoring-setup.lock"
	perl -MFcntl=:flock -e 'flock(STDIN, LOCK_EX) or die $!' <&9
	if ! grep -qs '^WORKTREE_HTTPS_PORT=.' .env; then
		# .env の無い worktree があっても止めない
		used=$(git worktree list --porcelain | sed -n 's/^worktree //p' | while read -r dir; do
			grep -hs '^WORKTREE_HTTPS_PORT=' "$dir/.env" || true
		done)
		port=8443
		while echo "$used" | grep -qw "$port" || nc -z 127.0.0.1 "$port" 2>/dev/null; do
			port=$((port + 1))
		done
		printf '\nWORKTREE_HTTPS_PORT=%s\n' "$port" >> .env
	fi

_worktree-project:
	#!/usr/bin/env sh
	grep -hs '^COMPOSE_PROJECT_NAME=' .env | tail -n 1 | sed -n 's/^COMPOSE_PROJECT_NAME=\(price-monitoring-..*\)/\1/p'

_check-worktree-port:
	#!/usr/bin/env sh
	if [ -f .git ] && ! grep -qs '^WORKTREE_HTTPS_PORT=.' .env; then
		echo "worktree の .env に WORKTREE_HTTPS_PORT が無く、メインの 443 とぶつかるので起動しない。just setup を実行する" >&2
		exit 1
	fi

archive:
	#!/usr/bin/env sh
	set -eu
	project=$(just _worktree-project)
	if [ ! -f .git ] || [ -L .env ] || [ -z "$project" ]; then
		echo "archive: setup をした worktree ではないので、何も消さない" >&2
		exit 1
	fi
	docker compose -p "$project" down -v --rmi local --remove-orphans

down-orphans:
	#!/usr/bin/env sh
	set -eu
	# パイプの先頭に置くと、docker ps の失敗が終了コードに出ない
	containers=$(docker ps -a --format '{{{{.Label "com.docker.compose.project"}}	{{{{.Label "com.docker.compose.project.working_dir"}}')
	printf '%s\n' "$containers" \
		| sort -u \
		| while IFS='	' read -r project dir; do
			case "$project" in price-monitoring-*) ;; *) continue ;; esac
			# 消えたディレクトリは Docker がマウント元として空で作り直すことがあるので、ファイルの有無で見る
			[ -f "$dir/docker-compose.yml" ] && continue
			echo "down: $project ($dir)"
			docker compose -p "$project" down --remove-orphans
		done

url:
	#!/usr/bin/env sh
	set -eu
	config=$(docker compose config nginx)
	project=$(printf '%s\n' "$config" | sed -n 's/^name: //p')
	port=$(printf '%s\n' "$config" | sed -n 's/^ *NGINX_HTTPS_PORT: "*\([0-9]*\)"*$/\1/p')
	suffix=$([ "$port" = 443 ] && echo "" || echo ":$port")
	echo "project: $project"
	echo "app:     https://dev.price-monitoring.com$suffix/"
	echo "auth:    https://dev.auth-provider.com$suffix/"

restart-all:
	docker compose restart

restart container-name:
	docker compose restart {{container-name}}

attach container-name:
	docker attach $(docker compose ps -q {{container-name}})

logs:
	docker compose logs -f

rspec-backend *args:
	docker compose exec backend bundle exec rspec {{args}}

rspec-auth-provider *args:
	docker compose exec auth-provider bundle exec rspec {{args}}

[positional-arguments]
rubocop-backend *args:
	docker compose exec backend bundle exec rubocop "$@"

[positional-arguments]
rubocop-auth-provider *args:
	docker compose exec auth-provider bundle exec rubocop "$@"

api-schema:
	docker compose run --rm --build api-schema
	docker compose run --rm --no-deps frontend npm run generate:api-types

test-frontend *args:
	docker compose exec frontend npm test -- {{args}}

test-frontend-watch *args:
	docker compose exec frontend npm run test:watch -- {{args}}

test-frontend-coverage *args:
	docker compose exec frontend npm run test:coverage -- {{args}}

table-docs:
	docker compose run --rm backend bin/rails db:test:prepare
	docker compose run --rm auth-provider bin/rails db:test:prepare
	docker compose run --rm tbls-backend-db doc --rm-dist -c containers/tbls/backend-db.yml
	docker compose run --rm tbls-auth-provider-db doc --rm-dist -c containers/tbls/auth-provider-db.yml

check-table-docs:
	#!/usr/bin/env sh
	set -eu
	docker compose run --rm backend bin/rails db:test:prepare
	docker compose run --rm auth-provider bin/rails db:test:prepare
	status=0
	docker compose run --rm tbls-backend-db lint -c containers/tbls/backend-db.yml || status=1
	docker compose run --rm tbls-auth-provider-db lint -c containers/tbls/auth-provider-db.yml || status=1
	docker compose run --rm tbls-backend-db diff -c containers/tbls/backend-db.yml || status=1
	docker compose run --rm tbls-auth-provider-db diff -c containers/tbls/auth-provider-db.yml || status=1
	exit "$status"

check-worktree-setup:
	scripts/check-worktree-setup.sh

check-docs-sources:
	scripts/docs-sources.sh check

update-docs-sources *docs:
	scripts/docs-sources.sh update {{docs}}
