RSpec.configure do |config|
  config.add_setting :committee_options
  config.committee_options = {
    # docker-compose.yml で volumes/api-schema/generated をマウントした先
    schema_path: "/api-schema/openapi.yaml",
    strict_reference_validation: true,
    query_hash_key: "rack.request.query_hash",
    parse_response_by_content_type: false
  }

  config.include Committee::Rails::Test::Methods, type: :request
end
