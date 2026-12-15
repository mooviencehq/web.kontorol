import api from './api'

export type AiSessionSummary = { id: string; title: string; createdAt: string; updatedAt: string }
export type AiMessage = { id: string; role: 'user' | 'assistant'; content: string; toolsUsed?: string[]; createdAt: string }
export type AiMemory = { id: string; fact: string; createdAt: string }

export const aiService = {
  status: async () => (await api.get('/ai/status')).data.data as { enabled: boolean; configured: boolean; available: boolean },
  sessions: async () => (await api.get('/ai/sessions')).data.data as AiSessionSummary[],
  createSession: async (title?: string) => (await api.post('/ai/sessions', { title })).data.data as AiSessionSummary,
  session: async (id: string) => (await api.get(`/ai/sessions/${id}`)).data.data as AiSessionSummary & { messages: AiMessage[] },
  rename: async (id: string, title: string) => (await api.patch(`/ai/sessions/${id}`, { title })).data.data,
  remove: async (id: string) => (await api.delete(`/ai/sessions/${id}`)).data,
  // Answers can take a while when the assistant runs several lookups.
  send: async (id: string, content: string) =>
    (await api.post(`/ai/sessions/${id}/messages`, { content }, { timeout: 180_000 })).data.data as { session: AiSessionSummary; message: AiMessage },
  memories: async () => (await api.get('/ai/memories')).data.data as AiMemory[],
  addMemory: async (fact: string) => (await api.post('/ai/memories', { fact })).data.data as AiMemory,
  removeMemory: async (id: string) => (await api.delete(`/ai/memories/${id}`)).data,
}
