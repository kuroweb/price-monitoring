import { createParser, parseAsStringLiteral, type inferParserType } from 'nuqs/server'

const SALE_STATUSES = ['all', 'on_sale', 'sold'] as const
const SORTS = ['newest', 'price_asc', 'price_desc'] as const

const parseAsPage = createParser({
  parse(value: string) {
    if (!/^[1-9]\d*$/.test(value)) return null
    const page = Number(value)
    return Number.isSafeInteger(page) ? page : null
  },
  serialize(value: number) {
    return String(value)
  },
}).withDefault(1)

export const crawlResultListParsers = {
  sale_status: parseAsStringLiteral(SALE_STATUSES).withDefault('all'),
  sort: parseAsStringLiteral(SORTS).withDefault('newest'),
  page: parseAsPage,
}

export type CrawlResultListQuery = inferParserType<typeof crawlResultListParsers>
