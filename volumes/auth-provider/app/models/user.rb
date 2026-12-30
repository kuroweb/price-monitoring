class User < ApplicationRecord
  # Include default devise modules. Others available are:
  # :confirmable, :lockable, :timeoutable, :trackable and :omniauthable
  # メールの送信が未設定で再設定のメールが届かないため、:recoverable を外す
  devise :database_authenticatable, :registerable,
         :rememberable, :validatable,
         :trackable

  validates :name, presence: true, length: { maximum: 255 }
end
