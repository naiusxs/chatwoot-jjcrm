module ArticleCategorizable
  extend ActiveSupport::Concern

  included do
    belongs_to :category, optional: true

    validate :category_must_belong_to_portal, if: :will_save_change_to_category_id?
  end

  private

  def category_must_belong_to_portal
    return if category_id.blank?
    return if category&.portal_id == portal_id

    errors.add(:category_id, :invalid)
  end
end
