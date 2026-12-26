FROM ruby:4.0.4

#===================
# packageセットアップ
#===================
RUN apt-get update && apt-get install -y \
  python3-venv \
  default-mysql-client \
  libreadline-dev \
  less \
  vim \
  curl \
  sudo

RUN python3 -m venv /opt/curlcffi-venv \
  && /opt/curlcffi-venv/bin/pip install --no-cache-dir curl_cffi

ENV CURL_CFFI_PYTHON_COMMAND=/opt/curlcffi-venv/bin/python

#======================
# プロジェクトセットアップ
#======================
WORKDIR /app

# gem
COPY volumes/backend/Gemfile* .
RUN bundle install

# entrypoint
COPY containers/backend/scripts/entrypoint.sh /entrypoint.sh
RUN chmod 755 /entrypoint.sh

CMD ["/entrypoint.sh"]

EXPOSE 3000
