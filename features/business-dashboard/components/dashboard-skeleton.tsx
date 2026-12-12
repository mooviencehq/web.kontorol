import type { CSSProperties } from 'react'

/*
 * Skeleton placeholders for the business and platform dashboards.
 *
 * They reuse the real layout classes (kpi-grid, analytics-grid, panel,
 * orders-table, ...) so the page keeps the same shape while data loads and
 * nothing jumps when the real content replaces them.
 */

type BoneProps = {
  width?: CSSProperties['width']
  height?: CSSProperties['height']
  radius?: number
  className?: string
}

export function Bone({ width = '100%', height = 12, radius = 6, className = '' }: BoneProps) {
  return <span aria-hidden="true" className={`skel ${className}`} style={{ width, height, borderRadius: radius }} />
}

function LoadingLabel({ label }: { label: string }) {
  return <span className="sr-only">{label}</span>
}

export function KpiGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="kpi-grid">
      {Array.from({ length: count }, (_, index) => (
        <article className="kpi-card skel-card" key={index}>
          <div className="skel-row skel-between">
            <Bone width="45%" height={11} />
            <Bone width={34} height={34} radius={10} />
          </div>
          <Bone width="60%" height={26} radius={8} />
          <Bone width="40%" height={10} />
        </article>
      ))}
    </div>
  )
}

export function TableRowsSkeleton({ columns, rows = 6 }: { columns: number; rows?: number }) {
  // Vary bone widths a little so the table does not look like a barcode.
  const widths = ['70%', '55%', '80%', '45%', '62%', '50%', '74%']
  return (
    <>
      {Array.from({ length: rows }, (_, rowIndex) => (
        <tr className="skel-table-row" key={rowIndex} aria-hidden="true">
          {Array.from({ length: columns }, (_, columnIndex) => (
            <td key={columnIndex}>
              <Bone width={widths[(rowIndex + columnIndex) % widths.length]} height={11} />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

function ChartSkeleton({ height = 220 }: { height?: number }) {
  const bars = [38, 62, 48, 80, 56, 70, 44, 66, 52, 74]
  return (
    <div className="skel-chart" style={{ height }} aria-hidden="true">
      {bars.map((bar, index) => <Bone key={index} width="100%" height={`${bar}%`} radius={6} />)}
    </div>
  )
}

/** Body of the overview page: KPI cards, sales chart, stock list, orders table. */
export function OverviewSkeleton() {
  return (
    <div className="skel-region" role="status" aria-live="polite" aria-busy="true">
      <LoadingLabel label="Loading business overview" />
      <KpiGridSkeleton />
      <div className="analytics-grid">
        <section className="panel sales-panel">
          <div className="skel-stack">
            <Bone width={130} height={15} />
            <Bone width={210} height={10} />
          </div>
          <ChartSkeleton />
        </section>
        <section className="panel stock-panel">
          <div className="skel-stack">
            <Bone width={120} height={15} />
            <Bone width={190} height={10} />
          </div>
          <div className="skel-list">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="skel-row" key={index}>
                <Bone width={30} height={30} radius={8} />
                <div className="skel-stack skel-grow">
                  <Bone width="70%" height={11} />
                  <Bone width="40%" height={9} />
                </div>
                <Bone width={52} height={18} radius={999} />
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="panel orders-panel">
        <div className="skel-stack">
          <Bone width={120} height={15} />
          <Bone width={220} height={10} />
        </div>
        <div className="table-scroll">
          <table className="orders-table">
            <tbody><TableRowsSkeleton columns={5} rows={5} /></tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

/** Body of a module page (products, orders, finance, ...): summary cards, chart, register table. */
export function ModuleSkeleton({ columns = 6 }: { columns?: number }) {
  return (
    <div className="skel-region" role="status" aria-live="polite" aria-busy="true">
      <LoadingLabel label="Loading records" />
      <div className="module-summary-cards">
        {[0, 1].map((index) => (
          <article className="kpi-card skel-card" key={index}>
            <Bone width="40%" height={10} />
            <Bone width="30%" height={24} radius={8} />
            <Bone width="55%" height={9} />
          </article>
        ))}
      </div>
      <section className="panel module-chart-panel">
        <div className="skel-stack">
          <Bone width={160} height={15} />
          <Bone width={240} height={10} />
        </div>
        <ChartSkeleton height={180} />
      </section>
      <section className="panel workspace-module-panel">
        <div className="skel-row skel-between">
          <div className="skel-stack">
            <Bone width={170} height={15} />
            <Bone width={220} height={10} />
          </div>
          <Bone width={90} height={36} radius={10} />
        </div>
        <Bone width={230} height={36} radius={10} />
        <div className="table-scroll">
          <table className="orders-table workspace-data-table">
            <tbody><TableRowsSkeleton columns={columns} rows={7} /></tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

/**
 * Whole dashboard frame (sidebar, header, page heading, body) shown while the
 * session bootstrap runs, before the user's role and workspace are known.
 */
export function DashboardShellSkeleton({ variant = 'overview' }: { variant?: 'overview' | 'module' }) {
  return (
    <main className="dashboard-shell" aria-busy="true">
      <aside className="dash-sidebar skel-sidebar" aria-hidden="true">
        <Bone width={120} height={26} radius={8} className="skel-on-dark" />
        <Bone height={52} radius={12} className="skel-on-dark" />
        <Bone height={34} radius={10} className="skel-on-dark" />
        <div className="skel-stack skel-nav">
          {Array.from({ length: 9 }, (_, index) => (
            <Bone key={index} width={`${62 + ((index * 13) % 30)}%`} height={14} className="skel-on-dark" />
          ))}
        </div>
      </aside>
      <section className="dash-main">
        <header className="dash-header skel-header" aria-hidden="true">
          <Bone width={240} height={12} />
          <div className="skel-row">
            <Bone width={74} height={34} radius={10} />
            <Bone width={34} height={34} radius={999} />
            <Bone width={34} height={34} radius={999} />
          </div>
        </header>
        <div className="dash-content">
          <div className="dash-page-heading" aria-hidden="true">
            <div className="skel-stack">
              <Bone width={180} height={10} />
              <Bone width={280} height={28} radius={8} />
              <Bone width={220} height={12} />
            </div>
            <div className="skel-row">
              <Bone width={110} height={40} radius={10} />
              <Bone width={160} height={40} radius={10} />
            </div>
          </div>
          {variant === 'overview' ? <OverviewSkeleton /> : <ModuleSkeleton />}
        </div>
      </section>
    </main>
  )
}
