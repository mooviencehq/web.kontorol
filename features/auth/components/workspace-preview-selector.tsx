'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import {
  businessRoleLabels,
  businessRoles,
  isBusinessRole,
  type BusinessRole,
} from '@/features/business-dashboard/roles'

const demoBusinesses = [
  { slug: 'freshmart', name: 'FreshMart Stores' },
  { slug: 'corner-shop', name: 'Corner Shop' },
]

export function WorkspacePreviewSelector() {
  const [tenantSlug, setTenantSlug] = useState(demoBusinesses[0].slug)
  const [role, setRole] = useState<BusinessRole>('business_owner')

  return (
    <div className="workspace-preview-selector">
      <label>
        Business
        <select value={tenantSlug} onChange={(event) => setTenantSlug(event.target.value)}>
          {demoBusinesses.map((business) => (
            <option key={business.slug} value={business.slug}>{business.name}</option>
          ))}
        </select>
      </label>
      <label>
        Role
        <select
          value={role}
          onChange={(event) => {
            if (isBusinessRole(event.target.value)) setRole(event.target.value)
          }}
        >
          {businessRoles.map((businessRole) => (
            <option key={businessRole} value={businessRole}>{businessRoleLabels[businessRole]}</option>
          ))}
        </select>
      </label>
      <Link className="button-primary workspace-preview-submit" href={`/workspace/${tenantSlug}/dashboard?role=${role}`}>
        Open business preview <ArrowRight size={14} />
      </Link>
    </div>
  )
}
