-- MYSQL_USER は MYSQL_DATABASE にしか権限を付けないので、Rails の db:create / db:drop で development・test の DB を作り直せるように backend_ で始まる DB へ権限を付ける
GRANT ALL PRIVILEGES ON `backend\_%`.* TO 'app'@'%';
