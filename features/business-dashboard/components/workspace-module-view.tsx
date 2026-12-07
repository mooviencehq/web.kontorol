'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowDownToLine, ArrowRight, Ellipsis, Eye, Pencil, Plus, Search, Trash2, Copy, X } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { workspaceModules, type MockField, type MockModuleConfig, type MockRecord } from '../mock-module-data'
import { fetchModuleRows, getModuleCrud } from '../module-data-adapters'
import type { BusinessRole } from '../roles'

type ModuleRow = MockRecord & { _rowId: string; _backendId?: string }
type DialogState =
  | { kind: 'create' }
  | { kind: 'edit' | 'view' | 'delete'; row: ModuleRow }
  | { kind: 'action'; action: string; row?: ModuleRow }
  | null

type WorkspaceModuleViewProps = {
  section: string
  role?: BusinessRole
  config?: MockModuleConfig
  readOnly?: boolean
  branch?: string
}

function createRows(records: readonly MockRecord[]): ModuleRow[] {
  return records.map((record, index) => ({ ...record, _rowId: `initial-${index}` }))
}

function createFormValues(fields: readonly MockField[], record?: MockRecord) {
  return Object.fromEntries(fields.map((item) => [item.key, record?.[item.key] ?? '']))
}

function getFieldValue(value: string, field: MockField) {
  return field.type === 'number' ? value.replace(/[^\d.-]/g, '') : value
}

function getRelevantActionFields(config: MockModuleConfig, action: string) {
  const normalizedAction = action.toLowerCase()
  let pattern: RegExp

  if (/status|ready|availability|visible|condition|fulfill/.test(normalizedAction)) {
    pattern = /status|visibility|condition|availability|sync/i
  } else if (/stock|quantity|receive|transfer|adjust|count|damaged|expired/.test(normalizedAction)) {
    pattern = /product|sku|stock|quantity|on.?hand|reorder|outlet|condition/i
  } else if (/assign|cashier|owner|staff/.test(normalizedAction)) {
    pattern = /assign|cashier|owner|staff|user/i
  } else if (/payment|refund|return|balance|reconcile/.test(normalizedAction)) {
    pattern = /payment|amount|balance|status|reference|account/i
  } else if (/price|barcode|visibility|featured/.test(normalizedAction)) {
    pattern = /price|barcode|visibility|featured|sku/i
  } else {
    pattern = new RegExp(normalizedAction.split(/\s+/).filter((word) => word.length > 3).join('|'), 'i')
  }

  const matchedFields = config.fields.filter((item) => pattern.test(`${item.key} ${item.label}`))
  return matchedFields.length ? matchedFields : []
}

function getActionFormFields(config: MockModuleConfig, action: string, isRowAction: boolean) {
  if (!isRowAction && /^(add|create|new|open|invite|connect|receive)/i.test(action)) {
    return config.fields
  }
  return getRelevantActionFields(config, action)
}

function downloadCsv(config: MockModuleConfig, rows: readonly ModuleRow[]) {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
  const header = config.columns.map((column) => escape(column.label)).join(',')
  const body = rows
    .map((row) => config.columns.map((column) => escape(row[column.key] ?? '')).join(','))
    .join('\r\n')
  const blob = new Blob([`${header}\r\n${body}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${config.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}

function downloadRecordReceipt(config: MockModuleConfig, row: ModuleRow) {
  const contents = [
    `${config.title.toUpperCase()} DEMO RECEIPT`,
    ...config.columns.map((column) => `${column.label}: ${row[column.key] ?? ''}`),
    '',
    'Demo document only · no payment was processed.',
  ].join('\n')
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/plain;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${(row[config.columns[0]?.key] ?? 'record').replace(/[^a-z0-9-]+/gi, '-')}-receipt.txt`
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function WorkspaceModuleView({ section, role, config: suppliedConfig, readOnly: forcedReadOnly, branch }: WorkspaceModuleViewProps) {
  const config = suppliedConfig ?? workspaceModules[section]
  const branchScopedRecords = useMemo(() => {
    if (!branch) return config.records
    return config.records.map((record) => {
      const locationKey = Object.keys(record).find((key) => /^(outlet|branch|location)$/i.test(key))
      return locationKey ? { ...record, [locationKey]: branch } : record
    })
  }, [branch, config.records])
  const [rows, setRows] = useState<ModuleRow[]>(() => [])
  const [search, setSearch] = useState('')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [targetRowId, setTargetRowId] = useState('')
  const [toast, setToast] = useState('')
  const readOnly = forcedReadOnly ?? role === 'auditor'

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(''), 2800)
    return () => window.clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    let cancelled = false
    fetchModuleRows(section).then((data) => {
      if (cancelled || !Array.isArray(data)) return
      setRows(createRows(data as any))
    })
    return () => { cancelled = true }
  }, [section])

  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return rows
    return rows.filter((row) =>
      config.columns.some((column) => row[column.key]?.toLowerCase().includes(query)),
    )
  }, [config.columns, rows, search])
  const chartColumn = config.columns.find((column) =>
    /status|condition|visibility|sync/i.test(`${column.key} ${column.label}`),
  ) ?? config.columns[0]
  const chartData = useMemo(() => {
    if (!chartColumn) return []
    const groups = new Map<string, number>()
    rows.forEach((row) => {
      const label = row[chartColumn.key]?.trim() || 'Unspecified'
      groups.set(label, (groups.get(label) ?? 0) + 1)
    })
    return [...groups.entries()].map(([label, count]) => ({ label, count })).slice(0, 6)
  }, [chartColumn, rows])
  const attentionCount = chartColumn
    ? rows.filter((row) => /low|out|pending|awaiting|overdue|damaged|expired|failed|draft|new|processing/i.test(row[chartColumn.key] ?? '')).length
    : 0

  function openCreateDialog() {
    setFormValues(createFormValues(config.fields))
    setDialog({ kind: 'create' })
  }

  function openActionDialog(action: string) {
    setFormValues(createFormValues(getActionFormFields(config, action, false)))
    setTargetRowId('')
    setDialog({ kind: 'action', action })
  }

  function openRowAction(action: string, row: ModuleRow) {
    setOpenMenuId(null)
    setFormValues(createFormValues(getRelevantActionFields(config, action), row))
    setDialog({ kind: 'action', action, row })
  }

  function openRowDialog(kind: 'view' | 'edit' | 'delete', row: ModuleRow) {
    setOpenMenuId(null)
    if (kind === 'edit') setFormValues(createFormValues(config.fields, row))
    setDialog({ kind, row })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dialog) return

    const crud = getModuleCrud(section)

    if (dialog.kind === 'create') {
      if (crud) {
        try {
          const res = await crud.create(formValues)
          setRows((current) => [{ ...formValues, _rowId: crypto.randomUUID(), _backendId: res?.id || res?._id } as ModuleRow, ...current])
          setToast(`${config.title} record created.`)
          setDialog(null)
          return
        } catch {
          // fall back to local demo mutation
        }
      }
      setRows((current) => [{ ...formValues, _rowId: crypto.randomUUID() }, ...current])
      setToast(`${config.title} record created.`)
    } else if (dialog.kind === 'edit') {
      if (crud && dialog.row._backendId) {
        try {
          await crud.update(dialog.row._backendId, formValues)
        } catch {
          // fall back to local demo mutation
        }
      }
      setRows((current) =>
        current.map((row) => row._rowId === dialog.row._rowId
          ? ({ ...formValues, _rowId: row._rowId, _backendId: row._backendId } as ModuleRow)
          : row),
      )
      setToast(`${config.title} record updated.`)
    } else if (dialog.kind === 'action') {
      if (dialog.action.toLowerCase().includes('export')) {
        downloadCsv(config, visibleRows)
        setToast(`${config.title} exported as CSV.`)
      } else if (/print|receipt/i.test(dialog.action)) {
        const receiptRow = dialog.row ?? rows.find((row) => row._rowId === targetRowId)
        if (!receiptRow) {
          setToast('Choose a record before preparing its receipt.')
          return
        }
        downloadRecordReceipt(config, receiptRow)
        setToast(`Receipt for ${receiptRow[config.columns[0]?.key] ?? config.title} downloaded.`)
      } else if (dialog.row && Object.keys(formValues).length) {
        setRows((current) =>
          current.map((row) => row._rowId === dialog.row?._rowId
            ? { ...row, ...formValues, _rowId: row._rowId }
            : row),
        )
        setToast(`${dialog.action} updated ${config.title.toLowerCase()} record.`)
      } else if (targetRowId && Object.keys(formValues).length) {
        const targetRow = rows.find((row) => row._rowId === targetRowId)
        if (!targetRow) {
          setToast('The selected record is no longer available. Choose another record.')
          return
        }
        setRows((current) =>
          current.map((row) => row._rowId === targetRowId
            ? { ...row, ...formValues, _rowId: row._rowId }
            : row),
        )
        setToast(`${dialog.action} updated ${targetRow[config.columns[0]?.key] ?? config.title}.`)
      } else if (/^(add|create|new|record|receive|open|invite|connect)/i.test(dialog.action)) {
        setRows((current) => [{ ...formValues, _rowId: crypto.randomUUID() }, ...current])
        setToast(`${dialog.action} completed with demo data.`)
      } else {
        setToast(`${dialog.action} prepared for this demo workspace.`)
      }
    }

    setDialog(null)
  }

  async function handleDelete() {
    if (dialog?.kind !== 'delete') return
    const crud = getModuleCrud(section)
    if (crud && dialog.row._backendId) {
      try {
        await crud.remove(dialog.row._backendId)
      } catch {
        // ignore; still remove locally
      }
    }
    setRows((current) => current.filter((row) => row._rowId !== dialog.row._rowId))
    setToast(`${config.title} record deleted.`)
    setDialog(null)
  }

  function handleDuplicate(row: ModuleRow) {
    const duplicate: ModuleRow = { ...row, _rowId: crypto.randomUUID() }
    const keyColumn = config.columns[0]?.key
    if (keyColumn && duplicate[keyColumn]) duplicate[keyColumn] = `${duplicate[keyColumn]} (copy)`
    setRows((current) => [duplicate, ...current])
    setOpenMenuId(null)
    setToast(`${config.title} record duplicated.`)
  }

  const activeDialogTitle = dialog?.kind === 'create'
    ? config.createLabel
    : dialog?.kind === 'edit'
      ? `Edit ${config.title.toLowerCase()}`
      : dialog?.kind === 'view'
        ? `${config.title} details`
        : dialog?.kind === 'delete'
          ? `Delete ${config.title.toLowerCase()} record?`
          : dialog?.kind === 'action'
            ? dialog.action
            : ''
  const eyebrow = role ? `${role.replace(/_/g, ' ').toUpperCase()} WORKSPACE` : 'PLATFORM ADMINISTRATION'
  const isExportDialog = dialog?.kind === 'action' && dialog.action.toLowerCase().includes('export')
  const needsActionTarget = dialog?.kind === 'action'
    && !dialog.row
    && (/print|receipt/i.test(dialog.action)
      || (Object.keys(formValues).length > 0 && /mark|update|process|return|refund/i.test(dialog.action)))

  return (
    <>
      <div className="workspace-module-heading">
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h1>{config.title}</h1>
          <p>{config.description}</p>
        </div>
        <div className="workspace-module-actions">
          {!readOnly && config.actions.map((action) => (
            <button className="outline-button" type="button" key={action} onClick={() => openActionDialog(action)}>
              {action}
            </button>
          ))}
          {!readOnly && (
            <button className="primary-button" type="button" onClick={openCreateDialog}>
              <Plus size={15} /> {config.createLabel}
            </button>
          )}
        </div>
      </div>

      <div className="module-summary-cards">
        <article className="kpi-card"><span>Total records</span><b>{rows.length}</b><small>In this demo workspace</small></article>
        <article className="kpi-card"><span>Needs attention</span><b>{attentionCount}</b><small>{chartColumn?.label ?? 'Records'} flagged for follow-up</small></article>
        <article className="kpi-card"><span>Current scope</span><b className="module-summary-label">{branch ?? 'All tenants'}</b><small>Demo data · local to this session</small></article>
      </div>

      <section className="panel module-chart-panel" aria-label={`${config.title} overview chart`}>
        <div className="panel-heading"><div><h2>{chartColumn ? `Records by ${chartColumn.label.toLowerCase()}` : 'Records overview'}</h2><p>A live breakdown of the current demo records.</p></div><span className="module-chart-total">{rows.length} total</span></div>
        {chartData.length ? (
          <div className="module-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#f0edf4" strokeDasharray="3 4" vertical={false}/>
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#89838e', fontSize: 10 }} dy={8}/>
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#89838e', fontSize: 10 }}/>
                <Tooltip cursor={{ fill: '#f8f5fc' }} contentStyle={{ border: '1px solid #eeeaf4', borderRadius: 10, fontSize: 11 }}/>
                <Bar dataKey="count" name="Records" fill="#8053d4" radius={[5, 5, 0, 0]} maxBarSize={42}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="module-chart-empty">No records to summarize yet.</p>}
      </section>

      <section className="panel workspace-module-panel">
        <div className="panel-heading">
          <div><h2>{config.title} register</h2><p>Search, review, and manage the records for this module.</p></div>
          {!readOnly && (
            <button className="outline-button" type="button" onClick={() => openActionDialog('Export CSV')}>
              <ArrowDownToLine size={14} /> Export
            </button>
          )}
        </div>
        <div className="section-tools">
          <div className="table-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${config.title.toLowerCase()}...`}
              aria-label={`Search ${config.title}`}
            />
          </div>
          <span className="module-record-count">{visibleRows.length} records</span>
        </div>
        <div className="table-scroll">
          <table className="orders-table workspace-data-table">
            <thead>
              <tr>{config.columns.map((column) => <th key={column.key}>{column.label.toUpperCase()}</th>)}<th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {visibleRows.length ? visibleRows.map((row) => (
                <tr key={row._rowId}>
                  {config.columns.map((column) => (
                    <td
                      key={column.key}
                      data-label={column.label}
                      aria-label={`${column.label}: ${row[column.key] || '—'}`}
                    >
                      {column.key.toLowerCase().includes('status') || column.key === 'condition' || column.key === 'visibility' || column.key === 'sync'
                        ? <span className={`status-pill ${/active|connected|complete|visible|available|fulfilled|open/i.test(row[column.key] ?? '') ? 'green' : 'amber'}`}><i />{row[column.key] || '—'}</span>
                        : row[column.key] || '—'}
                    </td>
                  ))}
                  <td className="action-cell">
                    <button
                      className="more-button row-more"
                      type="button"
                      aria-label={`Actions for ${row[config.columns[0]?.key] ?? config.title}`}
                      aria-expanded={openMenuId === row._rowId}
                      onClick={() => setOpenMenuId(openMenuId === row._rowId ? null : row._rowId)}
                    >
                      <Ellipsis size={18} />
                    </button>
                    {openMenuId === row._rowId && (
                      <div className="row-menu">
                        <button type="button" onClick={() => openRowDialog('view', row)}><Eye size={13} /> View details</button>
                        {!readOnly && <>
                          {config.rowActions?.map((action) => (
                            <button type="button" key={action} onClick={() => openRowAction(action, row)}>{action}</button>
                          ))}
                          <button type="button" onClick={() => openRowDialog('edit', row)}><Pencil size={13} /> Edit</button>
                          <button type="button" onClick={() => handleDuplicate(row)}><Copy size={13} /> Duplicate</button>
                          <button className="danger-option" type="button" onClick={() => openRowDialog('delete', row)}><Trash2 size={13} /> Delete</button>
                        </>}
                      </div>
                    )}
                  </td>
                </tr>
              )) : (
                <tr><td className="module-empty-state" colSpan={config.columns.length + 1}>No records match this search.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>Showing <b>{visibleRows.length}</b> {config.title.toLowerCase()} records</span><span>Demo data · local to this session</span></div>
      </section>

      {toast && (
        <div className="toast-message" role="status">
          <span><ArrowRight size={14} /></span>{toast}
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast('')}><X size={14} /></button>
        </div>
      )}

      {dialog && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialog(null)
        }}>
          <section className="action-dialog workspace-crud-dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title">
            <button className="dialog-close" type="button" aria-label="Close dialog" onClick={() => setDialog(null)}><X size={18} /></button>
            <div className="dialog-icon"><Ellipsis size={19} /></div>
            <h2 id="workspace-dialog-title">{activeDialogTitle}</h2>
            {dialog.kind === 'view' ? (
              <>
                <p>Review the saved demo information.</p>
                <dl className="record-detail-list">
                  {config.fields.map((item) => (
                    <div key={item.key}><dt>{item.label}</dt><dd>{dialog.row[item.key] || '—'}</dd></div>
                  ))}
                </dl>
                <div className="dialog-actions"><button className="primary-button" type="button" onClick={() => setDialog(null)}>Done</button></div>
              </>
            ) : dialog.kind === 'delete' ? (
              <>
                <p>This removes <strong>{dialog.row[config.columns[0]?.key]}</strong> from the local demo data.</p>
                <div className="dialog-actions">
                  <button className="outline-button" type="button" onClick={() => setDialog(null)}>Keep record</button>
                  <button className="primary-button destructive-button" type="button" onClick={handleDelete}>Delete record</button>
                </div>
              </>
            ) : (
              <>
                <p>{isExportDialog
                  ? `Download a CSV file containing ${visibleRows.length} visible ${config.title.toLowerCase()} records.`
                  : dialog.kind === 'action'
                    ? `Complete ${dialog.action.toLowerCase()} using the demo form.`
                    : 'Enter the details below. Changes are local to this demo session.'}</p>
                <form onSubmit={handleSubmit}>
                  {!isExportDialog && (dialog.kind !== 'action' || Object.keys(formValues).length > 0 || needsActionTarget) && (
                    <div className="workspace-form-grid">
                      {needsActionTarget && (
                        <label className="workspace-form-wide">
                          <span>Select {config.title.toLowerCase()} record</span>
                          <select required value={targetRowId} onChange={(event) => setTargetRowId(event.target.value)}>
                            <option value="" disabled>Choose a record</option>
                            {rows.map((row) => (
                              <option value={row._rowId} key={row._rowId}>
                                {row[config.columns[0]?.key] ?? config.title}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {(dialog.kind === 'action' ? getActionFormFields(config, dialog.action, Boolean(dialog.row)) : config.fields).map((item) => (
                        <label className={item.type === 'textarea' ? 'workspace-form-wide' : ''} key={item.key}>
                          <span>{item.label}</span>
                          {item.type === 'select' ? (
                            <select
                              value={formValues[item.key] ?? ''}
                              required
                              onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                            >
                              <option value="" disabled>Select {item.label.toLowerCase()}</option>
                              {item.options?.map((option) => <option value={option} key={option}>{option}</option>)}
                            </select>
                          ) : item.type === 'textarea' ? (
                            <textarea
                              value={formValues[item.key] ?? ''}
                              required
                              rows={3}
                              onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                            />
                          ) : (
                            <input
                              type={item.type ?? 'text'}
                              value={getFieldValue(formValues[item.key] ?? '', item)}
                              required
                              onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                            />
                          )}
                        </label>
                      ))}
                    </div>
                  )}
                  <div className="dialog-actions">
                    <button className="outline-button" type="button" onClick={() => setDialog(null)}>Cancel</button>
                    <button className="primary-button" type="submit">{isExportDialog ? 'Download CSV' : dialog.kind === 'edit' ? 'Save changes' : dialog.kind === 'action' ? Object.keys(formValues).length ? 'Apply changes' : 'Confirm' : 'Save record'} <ArrowRight size={14} /></button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}
