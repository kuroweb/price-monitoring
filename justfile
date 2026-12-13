@_list:
	just -l

prepare:
	docker compose run --rm backend bundle exec rails db:prepare
	docker compose run --rm auth-provider bundle exec rails db:prepare db:seed
	docker compose up -d

up:
	docker compose up -d

down:
	docker compose down

ps:
	docker compose ps

down-orphans:
	#!/usr/bin/env sh
	set -eu
	docker ps -a --format '{{{{.Label "com.docker.compose.project"}}	{{{{.Label "com.docker.compose.project.working_dir"}}	{{{{.Label "com.docker.compose.project.config_files"}}' \
		| sort -u \
		| while IFS='	' read -r project dir files; do
			case "$files" in *docker-compose.worktree.yml*) ;; *) continue ;; esac
			[ -d "$dir" ] && continue
			echo "down: $project ($dir)"
			docker compose -p "$project" down --remove-orphans
		done

archive:
	#!/usr/bin/env sh
	set -eu
	grep -q docker-compose.worktree.yml .env || { echo "archive: .env に docker-compose.worktree.yml が無いので、worktree 以外では実行しない" >&2; exit 1; }
	# シェルの値は .env より優先されるので外し、grep で確かめた .env とディレクトリ名の project で動かす
	unset COMPOSE_PROJECT_NAME COMPOSE_FILE
	docker compose down -v --remove-orphans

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

check-docs-sources:
	scripts/docs-sources.sh check

update-docs-sources *docs:
	scripts/docs-sources.sh update {{docs}}
