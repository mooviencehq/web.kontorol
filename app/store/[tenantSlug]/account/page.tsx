import { CustomerAccountPage } from '@/features/customer-account/customer-account-page'

type StoreAccountPageProps = {
  params: Promise<{ tenantSlug: string }>
}

export default async function StoreAccountPage({ params }: StoreAccountPageProps) {
  const { tenantSlug } = await params
  return <CustomerAccountPage storeSlug={tenantSlug} />
}
