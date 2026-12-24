'use client'

import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Brain, MessageSquarePlus, PanelLeft, Send, Sparkles, Trash2, X } from 'lucide-react'
import { aiService, type AiMemory, type AiMessage, type AiSessionSummary } from '@/services/ai.service'
import { handleError } from '@/lib/error-handler'
import { useConfirm } from '@/components/ui/app-dialog'

const SUGGESTIONS = [
  'How did sales do this week compared with last week?',
  'Which products should I restock first?',
  'What are my 10 most profitable products this month?',
  'Which customers owe me money?',
  'What was my estimated profit last month?',
  'Which items are not selling and tying up cash?',
]

// ─── Minimal, safe markdown (no HTML injection: everything renders as React text) ───

function inline(text: string, keyBase: string): ReactNode[] {
  const parts: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|_[^_]+_|\*[^*]+\*)/g
  let last = 0
  let match: RegExpExecArray | null
  let i = 0
  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push(text.slice(last, match.index))
    const token = match[0]
    const key = `${keyBase}-${i++}`
    if (token.startsWith('**')) parts.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    else if (token.startsWith('`')) parts.push(<code key={key}>{token.slice(1, -1)}</code>)
    else parts.push(<em key={key}>{token.slice(1, -1)}</em>)
    last = match.index + token.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const key = `b${i}`
    if (!line.trim()) { i += 1; continue }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows: string[][] = []
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) rows.push(lines[i].trim().slice(1, -1).split('|').map((c) => c.trim()))
        i += 1
      }
      const [head, ...body] = rows
      blocks.push(
        <div className="ai-table" key={key}><table>
          <thead><tr>{head?.map((c, j) => <th key={j}>{inline(c, `${key}h${j}`)}</th>)}</tr></thead>
          <tbody>{body.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c, `${key}${ri}${j}`)}</td>)}</tr>)}</tbody>
        </table></div>,
      )
      continue
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    if (heading) { blocks.push(<h4 key={key}>{inline(heading[2], key)}</h4>); i += 1; continue }
    if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line)
      const items: string[] = []
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ''))
        i += 1
      }
      const List = ordered ? 'ol' : 'ul'
      blocks.push(<List key={key}>{items.map((item, j) => <li key={j}>{inline(item, `${key}${j}`)}</li>)}</List>)
      continue
    }
    const para: string[] = []
    while (i < lines.length && lines[i].trim() && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i]) && !/^\s*\|/.test(lines[i]) && !/^#{1,4}\s/.test(lines[i])) {
      para.push(lines[i])
      i += 1
    }
    blocks.push(<p key={key}>{para.map((p, j) => <Fragment key={j}>{j > 0 && <br />}{inline(p, `${key}${j}`)}</Fragment>)}</p>)
  }
  return <div className="ai-markdown">{blocks}</div>
}

// ─── View ───

export default function AiAssistantView({ role }: { role?: string }) {
  const canTeach = role === 'business_owner' || role === 'branch_manager'
  const [status, setStatus] = useState<{ available: boolean; configured: boolean; enabled: boolean } | null>(null)
  const [sessions, setSessions] = useState<AiSessionSummary[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [messages, setMessages] = useState<AiMessage[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingChat, setLoadingChat] = useState(false)
  const [showList, setShowList] = useState(false)
  const [showMemory, setShowMemory] = useState(false)
  const [memories, setMemories] = useState<AiMemory[]>([])
  const [newFact, setNewFact] = useState('')
  const [confirmAction, confirmDialog] = useConfirm()
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const loadSessions = useCallback(async () => {
    try { setSessions(await aiService.sessions()) } catch { setSessions([]) }
  }, [])

  useEffect(() => {
    void aiService.status().then(setStatus).catch(() => setStatus({ available: false, configured: true, enabled: true }))
    void loadSessions()
  }, [loadSessions])

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, sending])

  async function openSession(id: string) {
    setActiveId(id)
    setShowList(false)
    setLoadingChat(true)
    try {
      const data = await aiService.session(id)
      setMessages(data.messages)
    } catch (error) {
      handleError(error, 'Could not open the conversation')
    } finally {
      setLoadingChat(false)
    }
  }

  function newChat() {
    setActiveId(null)
    setMessages([])
    setShowList(false)
    inputRef.current?.focus()
  }

  async function send(text: string) {
    const content = text.trim()
    if (!content || sending) return
    setSending(true)
    setDraft('')
    const optimistic: AiMessage = { id: `local-${Date.now()}`, role: 'user', content, createdAt: new Date().toISOString() }
    setMessages((current) => [...current, optimistic])
    try {
      let id = activeId
      if (!id) {
        const created = await aiService.createSession()
        id = created.id
        setActiveId(id)
      }
      const result = await aiService.send(id, content)
      setMessages((current) => [...current, result.message])
      void loadSessions()
      if (showMemory) void loadMemories()
    } catch (error) {
      setMessages((current) => current.filter((m) => m.id !== optimistic.id))
      setDraft(content)
      handleError(error, 'The assistant could not answer')
    } finally {
      setSending(false)
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void send(draft)
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void send(draft)
    }
  }

  async function removeSession(session: AiSessionSummary) {
    if (!(await confirmAction({ title: 'Delete this conversation?', text: `"${session.title}" and its messages will be removed.`, confirmLabel: 'Delete conversation', tone: 'danger' }))) return
    try {
      await aiService.remove(session.id)
      if (activeId === session.id) newChat()
      await loadSessions()
    } catch (error) { handleError(error, 'Could not delete the conversation') }
  }

  async function loadMemories() {
    try { setMemories(await aiService.memories()) } catch (error) { handleError(error, 'Could not load saved facts') }
  }

  async function addFact(event: FormEvent) {
    event.preventDefault()
    if (!newFact.trim()) return
    try {
      await aiService.addMemory(newFact.trim())
      setNewFact('')
      await loadMemories()
    } catch (error) { handleError(error, 'Could not save the fact') }
  }

  async function removeFact(memory: AiMemory) {
    try {
      await aiService.removeMemory(memory.id)
      await loadMemories()
    } catch (error) { handleError(error, 'Could not remove the fact') }
  }

  const unavailable = status && !status.available

  return (
    <div className="ai-shell">
      <aside className={`ai-sessions ${showList ? 'open' : ''}`} aria-label="Conversations">
        <div className="ai-sessions-head">
          <button type="button" className="primary-button" onClick={newChat}><MessageSquarePlus size={16} /> New chat</button>
          <button type="button" className="row-action ai-only-mobile" aria-label="Close conversations" onClick={() => setShowList(false)}><X size={16} /></button>
        </div>
        <div className="ai-session-list">
          {sessions.length === 0 && <p className="ai-muted">Your conversations will appear here.</p>}
          {sessions.map((session) => (
            <div key={session.id} className={`ai-session ${session.id === activeId ? 'active' : ''}`}>
              <button type="button" className="ai-session-open" onClick={() => void openSession(session.id)}>
                <strong>{session.title}</strong>
                <span>{new Date(session.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
              </button>
              <button type="button" className="row-action danger" aria-label={`Delete ${session.title}`} title="Delete" onClick={() => void removeSession(session)}><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      </aside>

      <section className="ai-chat" aria-label="Shop assistant chat">
        <header className="ai-chat-head">
          <button type="button" className="row-action ai-only-mobile" aria-label="Show conversations" onClick={() => setShowList(true)}><PanelLeft size={17} /></button>
          <div className="ai-chat-title">
            <span className="ai-badge"><Sparkles size={16} /></span>
            <div>
              <h1>Shop assistant</h1>
              <p>Ask anything about your sales, stock, customers and finances. Answers come from your live business data.</p>
            </div>
          </div>
          <button type="button" className="outline-button" onClick={() => { setShowMemory((v) => !v); if (!showMemory) void loadMemories() }}>
            <Brain size={15} /> What it knows
          </button>
        </header>

        {unavailable && (
          <div className="ai-notice" role="status">
            {status?.enabled === false
              ? 'The AI assistant is currently turned off by the platform administrator.'
              : status?.configured === false
                ? 'The AI assistant is not set up yet. A platform administrator needs to add the Anthropic API key under Platform settings → AI assistant.'
                : 'The AI assistant could not be reached. Check your connection and refresh the page.'}
          </div>
        )}

        <div className="ai-messages" aria-live="polite">
          {loadingChat ? <p className="ai-muted">Loading conversation…</p> : messages.length === 0 ? (
            <div className="ai-empty">
              <span className="ai-badge large"><Sparkles size={26} /></span>
              <h2>What would you like to know?</h2>
              <p>I look up your real numbers before answering, and I remember facts you teach me about how your business works.</p>
              <div className="ai-suggestions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" disabled={Boolean(unavailable) || sending} onClick={() => void send(s)}>{s}</button>
                ))}
              </div>
            </div>
          ) : messages.map((message) => (
            <article key={message.id} className={`ai-message ${message.role}`}>
              {message.role === 'assistant' && <span className="ai-badge small"><Sparkles size={13} /></span>}
              <div className="ai-bubble">
                {message.role === 'assistant' ? <Markdown text={message.content} /> : <p>{message.content}</p>}
                {message.role === 'assistant' && message.toolsUsed && message.toolsUsed.length > 0 && (
                  <small className="ai-sources">Looked at: {message.toolsUsed.join(', ')}</small>
                )}
              </div>
            </article>
          ))}
          {sending && (
            <article className="ai-message assistant">
              <span className="ai-badge small"><Sparkles size={13} /></span>
              <div className="ai-bubble ai-thinking"><i /><i /><i /> <span>Looking at your data…</span></div>
            </article>
          )}
          <div ref={endRef} />
        </div>

        <form className="ai-composer" onSubmit={onSubmit}>
          <textarea
            ref={inputRef}
            value={draft}
            rows={1}
            placeholder={unavailable ? 'The assistant is unavailable' : 'Ask about your business… (Shift+Enter for a new line)'}
            disabled={Boolean(unavailable)}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            maxLength={4000}
          />
          <button type="submit" className="primary-button" disabled={!draft.trim() || sending || Boolean(unavailable)} aria-label="Send">
            <Send size={16} />
          </button>
        </form>
        <p className="ai-disclaimer">AI answers can be wrong. Profit figures are estimates based on current cost prices.</p>
      </section>

      {showMemory && (
        <aside className="ai-memory" aria-label="What the assistant knows">
          <div className="ai-memory-head">
            <h2><Brain size={17} /> What it knows</h2>
            <button type="button" className="row-action" aria-label="Close" onClick={() => setShowMemory(false)}><X size={16} /></button>
          </div>
          <p className="ai-muted">Facts about your business the assistant uses in every conversation. Tell it in chat (&ldquo;remember that…&rdquo;) or add them here.</p>
          {canTeach && (
            <form className="ai-memory-add" onSubmit={addFact}>
              <textarea value={newFact} rows={2} maxLength={500} placeholder="e.g. Our target gross margin is 25%" onChange={(e) => setNewFact(e.target.value)} />
              <button type="submit" className="outline-button" disabled={!newFact.trim()}>Save fact</button>
            </form>
          )}
          <ul className="ai-memory-list">
            {memories.length === 0 && <li className="ai-muted">Nothing saved yet.</li>}
            {memories.map((memory) => (
              <li key={memory.id}>
                <span>{memory.fact}</span>
                {canTeach && <button type="button" className="row-action danger" aria-label="Forget this fact" title="Forget" onClick={() => void removeFact(memory)}><Trash2 size={14} /></button>}
              </li>
            ))}
          </ul>
        </aside>
      )}
      {confirmDialog}
    </div>
  )
}
