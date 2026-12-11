export type ModuleField = {
  key: string
  label: string
  type?: 'text' | 'email' | 'number' | 'date' | 'select' | 'textarea' | 'images' | 'image' | 'color'
  options?: readonly (string | { value: string; label: string })[]
  optionsSource?: 'categories' | 'tenants' | 'products'
  required?: boolean
}

export type ModuleRecord = Record<string, string>
export type MockField = ModuleField
export type MockRecord = ModuleRecord

export type ModuleConfig = {
  title: string
  description: string
  createLabel: string
  columns: readonly { key: string; label: string }[]
  fields: readonly ModuleField[]
  actions: readonly string[]
  rowActions?: readonly string[]
}
export type MockModuleConfig = ModuleConfig & { records?: readonly MockRecord[] }

const field = (
  key: string,
  label: string,
  type: ModuleField['type'] = 'text',
  options?: readonly string[],
): ModuleField => ({ key, label, type, options })

export const workspaceModules: Record<string, ModuleConfig> = {
  pos: {
    title: 'Point of sale',
    description: 'Check out unpaid orders from this outlet and record the payment.',
    createLabel: 'Start a sale',
    columns: [
      { key: 'receipt', label: 'Receipt' },
      { key: 'customer', label: 'Customer' },
      { key: 'items', label: 'Items' },
      { key: 'total', label: 'Total' },
      { key: 'payment', label: 'Payment' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      field('receipt', 'Receipt number'),
      field('createdAt', 'Date and time'),
      field('branch', 'Outlet'),
      field('cashier', 'Cashier'),
      field('customer', 'Customer'),
      field('items', 'Products'),
      field('discount', 'Discount'),
      field('tax', 'Tax'),
      field('total', 'Total amount', 'number'),
      field('payment', 'Payment method', 'select', ['Cash', 'Paystack card', 'Bank transfer', 'POS terminal']),
      field('paymentStatus', 'Payment status'),
      field('status', 'Sale status', 'select', ['Completed', 'Held', 'Refunded']),
    ],
    rowActions: ['Hold sale', 'Resume held sale', 'Process refund', 'Process return'],
    actions: [],
  },
  orders: {
    title: 'Orders',
    description: 'Manage in-store, online, and marketplace orders from one queue.',
    createLabel: 'Create order',
    columns: [
      { key: 'order', label: 'Order' },
      { key: 'customer', label: 'Customer' },
      { key: 'channel', label: 'Channel' },
      { key: 'items', label: 'Items' },
      { key: 'total', label: 'Total' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      field('order', 'Order number'),
      field('customer', 'Customer'),
      field('channel', 'Sales channel', 'select', ['In-store', 'Online store', 'Chowdeck']),
      field('items', 'Items (SKU:quantity, one per line)', 'textarea'),
      field('total', 'Order total', 'number'),
      field('status', 'Order status', 'select', ['New', 'Processing', 'Ready for pickup', 'Fulfilled', 'Completed', 'Cancelled', 'Refunded', 'Returned']),
    ],
    actions: [],
    rowActions: ['Update order status', 'Refund order', 'Cancel order / return', 'Mark ready for pickup', 'Download receipt'],
  },
  products: {
    title: 'Products',
    description: 'Maintain your catalogue, pricing, stock thresholds, and online visibility.',
    createLabel: 'Add product',
    columns: [
      { key: 'name', label: 'Product' },
      { key: 'sku', label: 'SKU / barcode' },
      { key: 'category', label: 'Category' },
      { key: 'price', label: 'Price' },
      { key: 'stock', label: 'Stock' },
      { key: 'activity', label: 'Product status' },
      { key: 'visibility', label: 'Online status' },
    ],
    fields: [
      field('name', 'Product name'),
      field('sku', 'SKU / barcode'),
      { key: 'categoryId', label: 'Category', type: 'select', optionsSource: 'categories' },
      field('description', 'Description', 'textarea'),
      field('price', 'Price', 'number'),
      field('color', 'Colour (optional)'),
      field('images', 'Images', 'images'),
      field('activity', 'Product status', 'select', ['Active', 'Inactive']),
      field('visibility', 'Online visibility', 'select', ['Visible', 'Hidden', 'Featured', 'Prescription required']),
    ],
    actions: [],
    rowActions: ['Adjust availability'],
  },
  inventory: {
    title: 'Inventory',
    description: 'Receive, transfer, count, and adjust stock across outlets.',
    createLabel: 'Record stock movement',
    columns: [
      { key: 'product', label: 'Product' },
      { key: 'sku', label: 'SKU' },
      { key: 'category', label: 'Category' },
      { key: 'outlet', label: 'Outlet' },
      { key: 'onHand', label: 'On hand' },
      { key: 'reorder', label: 'Reorder at' },
      { key: 'value', label: 'Stock value' },
      { key: 'condition', label: 'Status' },
    ],
    fields: [
      field('product', 'Product'),
      field('sku', 'SKU / barcode'),
      field('outlet', 'Outlet'),
      field('onHand', 'Quantity on hand', 'number'),
      field('reorder', 'Reorder point', 'number'),
      field('condition', 'Stock condition', 'select', ['Available', 'Low stock', 'Damaged', 'Expired']),
    ],
    actions: [],
    rowActions: ['Receive stock', 'Transfer stock', 'Adjust stock', 'Record damaged goods', 'Record expired goods'],
  },
  customers: {
    title: 'Customers',
    description: 'Keep customer contacts, groups, credit balances, and loyalty activity up to date.',
    createLabel: 'Add customer',
    columns: [
      { key: 'name', label: 'Customer' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'group', label: 'Group' },
      { key: 'points', label: 'Loyalty points' },
      { key: 'balance', label: 'Balance' },
    ],
    fields: [
      field('name', 'Full name'),
      field('email', 'Email address', 'email'),
      field('phone', 'Phone number'),
      field('group', 'Customer group', 'select', ['Retail', 'Wholesale', 'VIP']),
    ],
    actions: [],
    rowActions: ['Record customer payment', 'Download statement'],
  },
  suppliers: {
    title: 'Suppliers',
    description: 'Manage supplier contacts, balances, statements, and purchasing relationships.',
    createLabel: 'Add supplier',
    columns: [
      { key: 'name', label: 'Supplier' },
      { key: 'contact', label: 'Contact person' },
      { key: 'email', label: 'Email' },
      { key: 'lastSupply', label: 'Last supplied' },
    ],
    fields: [
      field('name', 'Supplier name'),
      field('contact', 'Contact person'),
      field('email', 'Email address', 'email'),
      field('phone', 'Phone number'),
    ],
    actions: [],
    rowActions: ['Record supplier payment', 'Download statement'],
  },
  purchases: {
    title: 'Purchasing',
    description: 'Track purchase requests, purchase orders, goods receiving, and returns.',
    createLabel: 'Create purchase order',
    columns: [
      { key: 'reference', label: 'PO / request' },
      { key: 'supplier', label: 'Supplier' },
      { key: 'outlet', label: 'Outlet' },
      { key: 'items', label: 'Items' },
      { key: 'total', label: 'Total' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      field('reference', 'Purchase order number'),
      field('supplier', 'Supplier'),
      field('total', 'Order total', 'number'),
      field('status', 'Status', 'select', ['Draft', 'Awaiting approval', 'Ordered', 'Partially received', 'Received', 'Returned']),
    ],
    actions: [],
    rowActions: ['Approve purchase order', 'Receive remaining goods', 'Return received goods'],
  },
  finance: {
    title: 'Expenses & income',
    description: 'Review income, expenses, journals, tax activity, and reconciliation items.',
    createLabel: 'Add transaction',
    columns: [
      { key: 'type', label: 'Type' },
      { key: 'reference', label: 'Reference' },
      { key: 'description', label: 'Description' },
      { key: 'date', label: 'Date' },
      { key: 'account', label: 'Account' },
      { key: 'amount', label: 'Amount' },
    ],
    fields: [
      field('type', 'Transaction type', 'select', ['income', 'expense']),
      field('reference', 'Category'),
      field('description', 'Description', 'textarea'),
      field('date', 'Transaction date', 'date'),
      field('account', 'Payment method'),
      field('amount', 'Amount', 'number'),
    ],
    actions: [],
    rowActions: [],
  },
  'cash-register': {
    title: 'Cash register',
    description: 'Open tills, record cash movements, process refunds, and reconcile shifts.',
    createLabel: 'Open register',
    columns: [
      { key: 'register', label: 'Register' },
      { key: 'outlet', label: 'Outlet' },
      { key: 'cashier', label: 'Cashier' },
      { key: 'opening', label: 'Opening cash' },
      { key: 'sales', label: 'Cash sales' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      field('cashier', 'Assigned cashier'),
      field('opening', 'Opening cash', 'number'),
    ],
    actions: [],
    rowActions: ['Close shift', 'Reconcile shift'],
  },
  'online-store': {
    title: 'Online store',
    description: 'Manage storefront products, pricing, visibility, and purchase availability.',
    createLabel: 'Publish product',
    columns: [
      { key: 'name', label: 'Product' },
      { key: 'price', label: 'Online price' },
      { key: 'visibility', label: 'Visible' },
      { key: 'purchasable', label: 'Purchasable' },
      { key: 'status', label: 'Status' },
    ],
    fields: [
      field('price', 'Online price', 'number'),
      field('visibility', 'Visible online', 'select', ['Yes', 'No']),
      field('purchasable', 'Purchasable online', 'select', ['Yes', 'No']),
    ],
    actions: ['Configure storefront', 'Add delivery zone'],
    rowActions: ['Update visibility'],
  },
  marketplace: {
    title: 'Marketplace',
    description: 'Connect Chowdeck and manage product sync, markups, and marketplace orders.',
    createLabel: 'Connect marketplace',
    columns: [
      { key: 'provider', label: 'Provider' },
      { key: 'outlet', label: 'Outlet' },
      { key: 'merchant', label: 'Merchant reference' },
      { key: 'markup', label: 'Markup' },
      { key: 'sync', label: 'Sync status' },
      { key: 'lastSync', label: 'Last sync' },
    ],
    fields: [
      field('provider', 'Marketplace provider', 'select', ['Chowdeck', 'Glovo']),
      field('outlet', 'Fulfilment outlet'),
      field('merchant', 'Merchant reference'),
      field('markup', 'Price markup %', 'number'),
    ],
    actions: [],
    rowActions: ['Sync this outlet', 'Review marketplace orders', 'Disconnect marketplace'],
  },
  'missed-sales': {
    title: 'Missed sales',
    description: 'Match searches with no results to stocked products, catalogue suggestions, or replenishment.',
    createLabel: 'Add missed-sale entry',
    columns: [
      { key: 'term', label: 'Search term' },
      { key: 'missType', label: 'Miss type' },
      { key: 'occurrences', label: 'Occurrences' },
      { key: 'lastSearched', label: 'Last searched' },
      { key: 'match', label: 'Product match' },
      { key: 'outlet', label: 'Outlet' },
    ],
    fields: [
      field('term', 'Search term'),
      field('missType', 'Miss type', 'select', ['Not stocked', 'Out of stock']),
      field('occurrences', 'Occurrence count', 'number'),
    ],
    actions: [],
    rowActions: ['Match to order'],
  },
  reports: {
    title: 'Reports & analytics',
    description: 'Run sales, inventory, customer, supplier, purchase, and profit reports.',
    createLabel: 'Save report snapshot',
    columns: [
      { key: 'name', label: 'Report' },
      { key: 'period', label: 'Period' },
      { key: 'metric', label: 'Key metric' },
      { key: 'updated', label: 'Last updated' },
      { key: 'owner', label: 'Prepared by' },
    ],
    fields: [
      field('name', 'Report type', 'select', ['Sales summary', 'Product performance', 'Inventory valuation', 'Low stock', 'Customer activity', 'Supplier balances', 'Profit & loss', 'Tax report']),
      field('period', 'Reporting period', 'select', ['Today', 'This week', 'This month', 'Custom range']),
      field('metric', 'Metric or focus'),
    ],
    actions: ['Run report', 'Export report'],
    rowActions: [],
  },
  team: {
    title: 'Team & access',
    description: 'Invite employees, assign roles and outlets, and manage access permissions.',
    createLabel: 'Invite employee',
    columns: [
      { key: 'name', label: 'Employee' },
      { key: 'email', label: 'Email' },
      { key: 'role', label: 'Role' },
      { key: 'outlet', label: 'Outlet' },
      { key: 'status', label: 'Status' },
      { key: 'lastActive', label: 'Last active' },
    ],
    fields: [
      field('name', 'Full name'),
      field('email', 'Email address', 'email'),
      field('role', 'Business role', 'select', ['Business owner', 'Branch manager', 'Cashier / POS operator', 'Inventory officer', 'Accountant', 'Procurement officer', 'Sales representative', 'Auditor']),
      field('status', 'Access status', 'select', ['Active', 'Invite pending', 'Suspended']),
    ],
    actions: [],
    rowActions: ['Change role', 'Suspend / reactivate access'],
  },
  settings: {
    title: 'Business settings',
    description: 'Configure business profile, outlets, tax, receipts, and point-of-sale preferences.',
    createLabel: 'Add outlet',
    columns: [
      { key: 'setting', label: 'Setting' },
      { key: 'value', label: 'Current value' },
      { key: 'category', label: 'Category' },
      { key: 'updated', label: 'Last updated' },
      { key: 'owner', label: 'Updated by' },
    ],
    fields: [
      field('setting', 'Setting name'),
      field('value', 'Value'),
      field('category', 'Category', 'select', ['Business profile', 'Outlet', 'Tax', 'Receipt', 'POS']),
      field('updated', 'Updated date', 'date'),
      field('owner', 'Updated by'),
    ],
    actions: [],
    rowActions: ['Edit setting'],
  },
}
