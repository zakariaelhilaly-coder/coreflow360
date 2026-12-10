import { useMemo } from 'react'
import type { AccessContext } from '@/services/permissions/access'
import { confirmationTransport, loadSelections, prepareMobile } from './service'
import { useNetwork } from '@/hooks/use-network'
import { Workshop } from './workshop'

export function AtelierWorkspace({ context, actor }: { context: AccessContext; actor: string }) {
  const online = useNetwork()
  const scope = useMemo(() => ({ actor, company: context.entreprise_id, site: context.site_id,
    project: context.projet_id ?? '' }), [actor, context.entreprise_id, context.site_id, context.projet_id])
  return <Workshop scope={scope} online={online} transport={confirmationTransport} load={loadSelections} prepare={prepareMobile} />
}
