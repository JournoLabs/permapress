
export interface BaseRecord {
  createdAt?: number
  updatedAt?: number
}
export interface AppState extends BaseRecord {
  id?: string
  key: string
  value: string | boolean | number | string[] | Record<string, unknown> | Record<string, unknown>[]
}
