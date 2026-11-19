export type ApiNotification = {
  id: string
  type: string
  title: string
  detail: string
  entityType?: string
  entityId?: string
  readAt: string | null
  createdAt: string
}

export type WorkspaceNotice = {
  id: string
  type: string
  title: string
  detail: string
  date: string
  readAt: string | null
}

export function mapNotifications(rows: ApiNotification[]): WorkspaceNotice[] {
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    detail: row.detail,
    date: row.createdAt,
    readAt: row.readAt,
  }))
}
