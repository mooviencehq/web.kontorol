import api from './api'

export interface AppNotification {
  id: string
  type: string
  title: string
  message: string
  data?: Record<string, any> | null
  read: boolean
  createdAt: string
}

/** The signed-in user's notifications: personal ones plus business-wide alerts. */
export const notificationService = {
  list: async (params: { page?: number; limit?: number; unreadOnly?: boolean } = {}) => {
    const res = await api.get('/notifications', { params })
    return res.data.data as { items: AppNotification[]; total: number; unread: number }
  },
  unreadCount: async () => {
    const res = await api.get('/notifications/unread-count')
    return Number(res.data.data?.count || 0)
  },
  markRead: async (ids: string[]) => {
    const res = await api.post('/notifications/read', { ids })
    return Number(res.data.data?.count || 0)
  },
  markAllRead: async () => {
    const res = await api.post('/notifications/read', { all: true })
    return Number(res.data.data?.count || 0)
  },
}

export default notificationService
