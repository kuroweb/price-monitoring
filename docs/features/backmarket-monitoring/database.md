# Backmarket モニタリングの DB

Backmarket モニタリングのテーブル間の関連の意味を確認する開発者向けに、関連を説明する。ER 図とカラム・インデックス・外部キー、各カラムの意味は、DB から生成した [Backmarket モニタリングのテーブル](../../development/database/backend/viewpoint-backmarket-monitoring.md)、保存の仕方は [内部仕様](internal-spec.md) を参照する。

## アソシエーション

収集結果は収集設定に外部キーで属し、収集設定と出品（`listing_id`）の組ごとに履歴として並ぶ。収集設定を削除すると、その収集結果もアプリが一緒に消す。外部キーは参照されている行の削除を拒むだけで、一緒には消さない。
