FROM ruby:3.2.2

#===================
# packageセットアップ
#===================
RUN apt-get update && apt-get install -y \
  default-mysql-client \
  less \
  vim \
  curl \
  sudo

#======================
# プロジェクトセットアップ
#======================
WORKDIR /app

# gem
COPY volumes/auth-provider/Gemfile* .
RUN bundle install

# entrypoint
COPY containers/auth-provider/scripts/entrypoint.sh /entrypoint.sh
RUN chmod 755 /entrypoint.sh

CMD ["/entrypoint.sh"]

EXPOSE 3000
