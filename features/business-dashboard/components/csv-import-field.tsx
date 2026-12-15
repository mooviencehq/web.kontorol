'use client'

import { useRef, useState, type DragEvent } from 'react'
import { CheckCircle2, Download, FileSpreadsheet, UploadCloud, X } from 'lucide-react'

/** Mirrors the backend's loose header matching so the preview shows what will be imported. */
const ALIASES: Record<string, string[]> = {
  Name: ['name', 'productname', 'product', 'item', 'itemname', 'title', 'producttitle'],
  SKU: ['sku', 'skucode', 'code', 'itemcode', 'productcode', 'stockcode', 'handle'],
  Barcode: ['barcode', 'upc', 'ean', 'gtin', 'barcodeno', 'barcodenumber'],
  Description: ['description', 'details', 'productdescription', 'bodyhtml', 'body'],
  'Cost price': ['costprice', 'cost', 'unitcost', 'purchaseprice', 'buyingprice', 'costperitem'],
  'Selling price': ['sellingprice', 'price', 'saleprice', 'retailprice', 'unitprice', 'sellprice', 'variantprice', 'amount'],
  Stock: ['stockqty', 'stock', 'quantity', 'qty', 'qtyonhand', 'onhand', 'inventory', 'stocklevel', 'variantinventoryqty', 'openingstock'],
  'Reorder point': ['reorderpoint', 'reorderlevel', 'minstock', 'lowstockalert', 'reorderqty'],
  Category: ['category', 'categoryname', 'productcategory', 'type', 'producttype', 'department', 'group'],
  Brand: ['brand', 'brandname', 'vendor', 'manufacturer', 'make'],
  Unit: ['unit', 'uom', 'unitofmeasure', 'unitofmeasurement', 'measure'],
  Images: ['image', 'images', 'imageurl', 'imagesrc', 'photo', 'picture'],
  Tags: ['tags', 'tag', 'keywords', 'labels'],
}
const LOOKUP = new Map(Object.entries(ALIASES).flatMap(([field, list]) => list.map((alias) => [alias, field] as const)))
const normalise = (header: string) => header.toLowerCase().replace(/^﻿/, '').replace(/\(.*?\)/g, '').replace(/[^a-z0-9]/g, '')

const TEMPLATE = [
  'Name,SKU,Barcode,Category,Brand,Unit,Cost price,Selling price,Stock,Reorder point,Description,Image',
  'Peak Milk 400g,PEAK-400,6151100001234,Dairy,Peak,pcs,2100,2600,48,10,Full cream powdered milk,',
  'Golden Penny Semovita 1kg,GP-SEMO-1KG,,Grains,Golden Penny,pack,1350,1700,30,8,,',
].join('\n')

function parse(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] || ''
  const count = (ch: string) => first.split(ch).length - 1
  const delimiter = count('\t') > count(',') && count('\t') >= count(';') ? '\t' : count(';') > count(',') ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let value = ''
  let quoted = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (ch === '"' && quoted && text[i + 1] === '"') { value += '"'; i += 1 }
    else if (ch === '"') quoted = !quoted
    else if (ch === delimiter && !quoted) { row.push(value); value = '' }
    else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && text[i + 1] === '\n') i += 1
      row.push(value); rows.push(row); row = []; value = ''
    } else value += ch
  }
  if (value || row.length) { row.push(value); rows.push(row) }
  return rows.filter((r) => r.some((cell) => cell.trim()))
}

type Preview = { fileName: string; headers: string[]; mapped: (string | null)[]; sample: string[][]; rows: number }

export default function CsvImportField({ value, onChange }: { value: string; onChange: (csv: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)

  async function load(file: File | undefined) {
    setError('')
    if (!file) return
    if (!/\.(csv|tsv|txt)$/i.test(file.name) && !/csv|text/.test(file.type)) {
      setError('Choose a .csv file. In Excel or Google Sheets use File → Download / Save as → CSV.')
      return
    }
    if (file.size > 5 * 1024 * 1024) { setError('The file is larger than 5 MB. Split it into smaller files.'); return }
    const text = await file.text()
    const rows = parse(text)
    if (rows.length < 2) { setError('The file needs a header row and at least one product.'); return }
    const headers = rows[0].map((h) => h.trim())
    const mapped = headers.map((h) => LOOKUP.get(normalise(h)) ?? null)
    if (!mapped.includes('Name') || !mapped.includes('Selling price')) {
      setError("We couldn't find a product name and a selling price column. Rename them to 'Name' and 'Selling price', or start from the template.")
    }
    setPreview({ fileName: file.name, headers, mapped, sample: rows.slice(1, 4), rows: rows.length - 1 })
    onChange(text)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    void load(event.dataTransfer.files?.[0])
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'kontorol-products-template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  function clear() {
    setPreview(null)
    setError('')
    onChange('')
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="csv-import">
      {/* Hidden required input keeps the form from submitting without a file. */}
      <input className="csv-import-required" tabIndex={-1} aria-hidden required value={value ? 'ok' : ''} onChange={() => {}} />
      {!preview ? (
        <div
          className={`csv-drop ${dragging ? 'dragging' : ''}`}
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); inputRef.current?.click() } }}
          onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <UploadCloud size={30} />
          <strong>Drop your product CSV here, or click to choose a file</strong>
          <span>Exports from Excel, Google Sheets, Shopify or another POS work. Columns are matched automatically.</span>
        </div>
      ) : (
        <div className="csv-preview">
          <div className="csv-preview-head">
            <FileSpreadsheet size={20} />
            <div>
              <strong>{preview.fileName}</strong>
              <span>{preview.rows.toLocaleString()} product row{preview.rows === 1 ? '' : 's'} ready to import</span>
            </div>
            <button type="button" className="row-action" aria-label="Remove file" title="Remove file" onClick={clear}><X size={16} /></button>
          </div>
          <div className="csv-columns">
            {preview.headers.map((header, i) => (
              <span key={`${header}-${i}`} className={preview.mapped[i] ? 'mapped' : 'ignored'} title={preview.mapped[i] ? `Imported as ${preview.mapped[i]}` : 'Not imported'}>
                {preview.mapped[i] ? <CheckCircle2 size={13} /> : null}
                {header}{preview.mapped[i] && preview.mapped[i]!.toLowerCase() !== header.toLowerCase() ? ` → ${preview.mapped[i]}` : ''}
              </span>
            ))}
          </div>
          <div className="csv-sample">
            <table>
              <thead><tr>{preview.headers.map((h, i) => <th key={i} className={preview.mapped[i] ? '' : 'ignored'}>{h}</th>)}</tr></thead>
              <tbody>{preview.sample.map((row, r) => <tr key={r}>{preview.headers.map((_, c) => <td key={c} className={preview.mapped[c] ? '' : 'ignored'}>{row[c] ?? ''}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </div>
      )}
      <input ref={inputRef} type="file" accept=".csv,.tsv,.txt,text/csv" hidden onChange={(event) => void load(event.target.files?.[0])} />
      {error && <p className="module-error" role="alert">{error}</p>}
      <p className="csv-help">
        Needs <b>Name</b> and <b>Selling price</b>. Optional: SKU (generated if blank), Barcode, Category, Brand, Unit, Cost price, Stock, Reorder point, Description, Image URL. New categories and brands are created for you.
        {' '}<button type="button" className="link-button" onClick={downloadTemplate}><Download size={13} /> Download template</button>
      </p>
    </div>
  )
}
