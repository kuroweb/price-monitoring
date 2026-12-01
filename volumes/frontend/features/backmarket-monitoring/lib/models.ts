export function parseModels(value: string): string[] {
  const models = value.split(/[,、\n]/).map((model) => model.trim())
  return [...new Set(models.filter(Boolean))]
}

export function formatModels(models: readonly string[]): string {
  return models.join(', ')
}
