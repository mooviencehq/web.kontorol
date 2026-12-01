# Mock sign-in data

These accounts are for local demo use only. The login flow checks these values
in the browser and does not provide production authentication or secure access
control. Do not reuse these credentials in a real environment.

All accounts use the same demo one-time password: `123456`.

| Email | Password | Role | Redirect |
|---|---|---|---|
| `owner@freshmart.com` | `FreshMart123!` | Business owner (`business_owner`) | `/workspace/freshmart/dashboard?role=business_owner` |
| `cashier@freshmart.com` | `FreshMart123!` | Cashier (`cashier`) | `/workspace/freshmart/dashboard?role=cashier` |
| `manager@cornershop.com` | `CornerShop123!` | Branch manager (`branch_manager`) | `/workspace/corner-shop/dashboard?role=branch_manager` |
| `admin@kontorol.com` | `KontorolAdmin123!` | Platform administrator (`platform_admin`) | `/platform-admin` |

The demo credentials and OTP are defined in `features/auth/mock-users.ts`.

## Dashboard preview data

Business-module records and form fields are defined in
`features/business-dashboard/mock-module-data.ts`. Platform-wide tenant,
user, subscription, analytics, settings, support, and activity records are
defined in `features/platform-admin/mock-platform-data.ts`.

Create, edit, duplicate, delete, and workflow actions are frontend-only demo
interactions. They do not call APIs or change a real account, payment, stock
balance, or subscription; changes reset when the page is reloaded.
