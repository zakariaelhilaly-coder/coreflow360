import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { changePpapProof, searchPpapProofs, type PpapCompleteness, type PpapLinkedProof, type PpapProofCandidate } from './ppap-profile-service'
import { ProofDetails } from './ppap-documents'
import { proofStateLabels } from './ppap-catalog'
import type { PpapElement } from './ppap-types'

const pageSize = 25

export function PpapEvidenceEditor({ element, states, onChanged }: {
  element: PpapElement
  states: Map<string, PpapLinkedProof['etat']>
  onChanged: () => void
}) {
  const { t } = useTranslation()
  const [searchText, setSearchText] = useState('')
  const [filter, setFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const [results, setResults] = useState<PpapProofCandidate[]>()
  const [readError, setReadError] = useState(false)
  const [actionError, setActionError] = useState('')
  const [summary, setSummary] = useState<PpapCompleteness>()
  const [busy, setBusy] = useState(false)
  const requests = useRef(new Map<string, string>())
  const changing = useRef(false)
  const canAdd = element.applicabilite && element.numero !== 7 && element.numero !== 18

  useEffect(() => {
    if (!canAdd) return
    let active = true
    void searchPpapProofs(element.id, filter, offset).then(data => {
      if (active) setResults(data)
    }).catch(() => {
      if (active) setReadError(true)
    })
    return () => { active = false }
  }, [canAdd, element.id, filter, offset, revision])

  function refresh(page: number) {
    setResults(undefined)
    setReadError(false)
    setOffset(page)
    setRevision(value => value + 1)
  }

  async function change(versionId: string, add: boolean) {
    if (changing.current) return
    const key = `${versionId}:${add}`
    const request = requests.current.get(key) ?? crypto.randomUUID()
    requests.current.set(key, request)
    changing.current = true
    setBusy(true)
    setActionError('')
    try {
      setSummary(await changePpapProof(element.id, versionId, add, request))
      requests.current.delete(key)
      refresh(0)
      onChanged()
    } catch (error) {
      const obsolete = error && typeof error === 'object' && 'message' in error && error.message === 'ppap_proof_obsolete'
      setActionError(obsolete ? 'ppapProofObsolete' : 'ppapProofActionError')
      if (obsolete) refresh(0)
    } finally {
      changing.current = false
      setBusy(false)
    }
  }

  return <div className="ppap-evidence-editor">
    {element.proofs.map(proof => <div key={proof.version_document_id} className="ppap-evidence-link">
      {states.get(proof.version_document_id) !== 'invisible' && <ProofDetails proof={proof} elementNumber={element.numero} previewOnly={false} />}
      {states.has(proof.version_document_id) && <span>{t(proofStateLabels[states.get(proof.version_document_id)!])}</span>}
      <Button type="button" variant="outline" disabled={busy} onClick={() => void change(proof.version_document_id, false)}>
        {t('ppapProofRemove')}{proof.version && ` · v${proof.version.numero}`}
      </Button>
    </div>)}
    {canAdd && <>
      <form className="ppap-evidence-search" onSubmit={event => {
        event.preventDefault()
        setFilter(searchText.trim())
        refresh(0)
      }}>
        <label>{t('ppapProofSearch')}<input value={searchText} maxLength={160} onChange={event => setSearchText(event.target.value)} /></label>
        <Button type="submit" variant="outline">{t('ppapProofSearchAction')}</Button>
      </form>
      {readError ? <p role="alert">{t('ppapProofSearchError')}</p>
        : !results ? <p role="status">{t('ppapLoading')}</p>
          : results.length === 0 ? <p>{t('ppapProofNoResults')}</p>
            : <ul className="ppap-evidence-options">{results.slice(0, pageSize).map(candidate => <li key={candidate.id}>
              <span>{candidate.libelle} · v{candidate.numero} · {candidate.type}</span>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void change(candidate.id, true)}>{t('ppapProofAdd')}</Button>
            </li>)}</ul>}
      {(offset > 0 || (results?.length ?? 0) > pageSize) && <div className="ppap-form-actions">
        <Button type="button" variant="outline" disabled={offset === 0} onClick={() => refresh(offset - pageSize)}>{t('ppapProofPrevious')}</Button>
        <Button type="button" variant="outline" disabled={(results?.length ?? 0) <= pageSize} onClick={() => refresh(offset + pageSize)}>{t('ppapProofNext')}</Button>
      </div>}
    </>}
    {summary && <p role="status">{t('ppapProfileCompleteness', { satisfied: summary.satisfaits, total: summary.attendus })}</p>}
    {actionError && <p role="alert">{t(actionError)}</p>}
  </div>
}
