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

[positional-arguments]
down-orphans *args:
	#!/usr/bin/env bash
	set -euo pipefail
	case "${1:-}" in
		"") dry_run=false ;;
		--dry-run) dry_run=true ;;
		*) echo "usage: just down-orphans [--dry-run]" >&2; exit 2 ;;
	esac
	tab=$(printf '\t')
	# シェルで export した値でなく、各 worktree の .env と作業ディレクトリ名から Compose が決める project 名を使う
	protected=$(git worktree list --porcelain | sed -n 's/^worktree //p' | while IFS= read -r path; do
		if [ -d "$path" ]; then
			name=$(cd "$path" && env -u COMPOSE_PROJECT_NAME -u COMPOSE_FILE docker compose config --no-interpolate | sed -n 's/^name: //p') || name=
		else
			name=$(printf '%s' "${path##*/}" | tr 'A-Z' 'a-z' | tr -cd 'a-z0-9_-')
		fi
		[ -n "$name" ] || { echo "error: $path の Compose project 名を決められない" >&2; exit 1; }
		printf '%s\t%s\n' "$name" "$path"
	done)
	keys=$(docker compose -f docker-compose.yml config --volumes --no-interpolate)
	backend_keys=$(printf '%s\n' "$keys" | grep '^backend-')
	containers=$(docker ps -a --filter label=com.docker.compose.project --format '{{{{.Label "com.docker.compose.project"}}	{{{{.Label "com.docker.compose.project.working_dir"}}	{{{{.Label "com.docker.compose.project.config_files"}}' | sort -u)
	volumes=$(docker volume ls --filter label=com.docker.compose.project --format '{{{{.Label "com.docker.compose.project"}}	{{{{.Name}}	{{{{.Label "com.docker.compose.volume"}}' | sort)
	projects=$({ printf '%s\n' "$containers"; printf '%s\n' "$volumes"; } | cut -f1 | sed '/^$/d' | sort -u)
	down_projects=
	rm_volumes=
	while IFS= read -r project; do
		[ -n "$project" ] || continue
		path=$(printf '%s\n' "$protected" | awk -F'\t' -v p="$project" '$1 == p { print $2; exit }')
		if [ -n "$path" ]; then
			echo "skip: $project: git worktree にある ($path)"
			continue
		fi
		project_containers=$(printf '%s\n' "$containers" | awk -F'\t' -v p="$project" '$1 == p')
		reason=
		while IFS="$tab" read -r _ dir files; do
			[ -n "$dir$files" ] || continue
			case ",$files," in
				*"/docker-compose.worktree.yml,"*) ;;
				*) reason="worktree 用の Compose 設定で作られていないコンテナがある ($dir)"; break ;;
			esac
			# 削除済みの worktree でも、再起動を繰り返すコンテナのバインドマウントがディレクトリを作り直すので、Compose 設定の有無で見る
			if [ -f "$dir/docker-compose.worktree.yml" ]; then
				reason="作業ディレクトリに Compose 設定がある ($dir)"
				break
			fi
		done <<< "$project_containers"
		project_volumes=$(printf '%s\n' "$volumes" | awk -F'\t' -v p="$project" '$1 == p')
		if [ -z "$reason" ] && [ -n "$project_volumes" ]; then
			unknown=$(printf '%s\n' "$project_volumes" | awk -F'\t' 'NR == FNR { known[$0]; next } !($3 in known) || $2 != $1 "_" $3 { printf " %s", $2 }' <(printf '%s\n' "$keys") -)
			missing=$(printf '%s\n' "$backend_keys" | while IFS= read -r key; do
				printf '%s\n' "$project_volumes" | cut -f3 | grep -qxF -- "$key" || printf ' %s' "$key"
			done)
			[ -z "$unknown" ] || reason="docker-compose.yml に無い volume がある:$unknown"
			[ -z "$missing" ] || reason="${reason:+$reason / }backend の volume が欠けている:$missing"
		fi
		if [ -n "$reason" ]; then
			echo "skip: $project: $reason"
			continue
		fi
		if [ -n "$project_containers" ]; then
			echo "down: $project ($(printf '%s\n' "$project_containers" | cut -f2 | sort -u | paste -sd ' ' -))"
			down_projects="$down_projects $project"
		fi
		if [ -n "$project_volumes" ]; then
			echo "rm: $project ($(printf '%s\n' "$project_volumes" | cut -f2 | paste -sd ' ' -))"
			rm_volumes="$rm_volumes $(printf '%s\n' "$project_volumes" | cut -f2 | paste -sd ' ' -)"
		fi
	done <<< "$projects"
	if [ -z "$down_projects$rm_volumes" ]; then
		echo "削除する対象は無い"
		exit 0
	fi
	if $dry_run; then
		echo "--dry-run なので削除しない"
		exit 0
	fi
	for project in $down_projects; do
		docker compose -p "$project" down -v --remove-orphans
	done
	for volume in $rm_volumes; do
		if docker volume inspect "$volume" > /dev/null 2>&1; then
			docker volume rm "$volume"
		fi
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

test-frontend *args:
	docker compose exec frontend npm test -- {{args}}

test-frontend-watch *args:
	docker compose exec frontend npm run test:watch -- {{args}}

test-frontend-coverage *args:
	docker compose exec frontend npm run test:coverage -- {{args}}
