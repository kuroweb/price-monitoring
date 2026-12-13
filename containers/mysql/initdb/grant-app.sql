-- MYSQL_USER は MYSQL_DATABASE にしか権限が付かず、db:create で development・test の DB を作れないため
GRANT ALL PRIVILEGES ON `backend\_%`.* TO 'app'@'%';
