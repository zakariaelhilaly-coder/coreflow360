import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ChevronRight, MailPlus, ShieldCheck, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { changeAssignment, changeMembership, inviteMember, loadDirectory } from '@/services/permissions/access'
import type { AccessContext, AccessData, Directory, MemberType } from '@/services/permissions/access'

const englishRoles: Record<string, string> = {
  admin: 'Customer administrator', chef: 'Project manager', qualite: 'Quality engineer',
  methodes: 'Methods engineer', operateur: 'Operator / inspector', atelier: 'Workshop supervisor',
  auditeur: 'Auditor / customer', consultant: 'Consultant',
}

const emailInvitationsEnabled = import.meta.env.VITE_QNEXUS_EMAIL_INVITES === 'true'

export function UserAdministration({ context, catalogue, actor }: {
  context: AccessContext; catalogue: AccessData['catalogue']; actor: string
}) {
  const { t, i18n } = useTranslation()
  const [directory, setDirectory] = useState<Directory>()
  const [selected, setSelected] = useState<string>()
  const [roleToAssign, setRoleToAssign] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [reload, setReload] = useState(0)
  const member = directory?.membres.find(candidate => candidate.id === selected)
  const assignableRoles = catalogue.filter(role => !member || member.type === 'interne'
    || (member.type === 'externe' && role.id === 'auditeur')
    || (member.type === 'consultant' && role.id === 'consultant'))

  useEffect(() => {
    let live = true
    void loadDirectory(context.site_id).then(
      data => { if (live) setDirectory(data) },
      () => {
        if (live) {
          setDirectory(undefined)
          setError('contextUnavailable')
        }
      },
    )
    return () => { live = false }
  }, [context.site_id, reload])

  function roleName(role: string) {
    const label = catalogue.find(entry => entry.id === role)?.libelle ?? role
    return i18n.language === 'en' ? englishRoles[role] ?? label : label
  }

  async function act(task: () => Promise<void>, message = 'saved') {
    if (busy) return false
    setBusy(true)
    setError('')
    setFeedback('')
    try {
      await task()
      setFeedback(message)
      setReload(value => value + 1)
      return true
    } catch (failure) {
      const code = (failure as { code?: string } | null)?.code
      setError(code === '42501' ? 'actionForbidden' : code === '23514' ? 'actionInvalid' : 'unavailable')
      return false
    } finally {
      setBusy(false)
    }
  }

  async function submitInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    if (await act(() => inviteMember(context.site_id, String(values.get('email')).trim(),
      String(values.get('type')) as MemberType), 'pendingInvite')) form.reset()
  }

  function submitAssignment(event: FormEvent<HTMLFormElement>, memberId: string) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    void act(() => changeAssignment(context.site_id, memberId, String(values.get('role')),
      String(values.get('project')) || null, true))
  }

  return <section className="admin-screen" aria-labelledby="admin-title">
    <div className="admin-heading"><p>{t('administration')}</p><h1 id="admin-title">{t('users')}</h1>
      <span>{t('directoryIntro')}</span></div>
    {feedback && <p className="auth-notice" role="status">{t(feedback)}</p>}
    {error && <p className="auth-error" role="alert">{t(error)}</p>}
    <div className="admin-layout">
      <div className="admin-directory">
        {emailInvitationsEnabled && <form onSubmit={submitInvitation} className="admin-card admin-invite">
          <h2><MailPlus size={21} aria-hidden="true" />{t('inviteMember')}</h2>
          <div className="admin-form-grid">
            <label>{t('email')}<input name="email" type="email" maxLength={254} placeholder={t('emailPlaceholder')} required /></label>
            <label>{t('memberType')}<select name="type">
              <option value="interne">{t('interne')}</option><option value="consultant">{t('consultant')}</option>
              <option value="externe">{t('externe')}</option>
            </select></label>
          </div>
          <button className="admin-primary" type="submit" disabled={busy}>{t(busy ? 'sending' : 'sendInvitation')}</button>
        </form>}
        <section className="admin-card admin-members">
          <h2><UserRound size={21} aria-hidden="true" />{t('directory')}</h2>
          {!directory && !error && <p role="status">{t('contextLoading')}</p>}
          {directory?.membres.length === 0 && <p>{t('emptyDirectory')}</p>}
          <ul>
            {directory?.membres.map(entry => <li key={entry.id}>
              <button type="button" aria-pressed={entry.id === selected} onClick={() => {
                setSelected(entry.id)
                setRoleToAssign('')
              }}>
                <span className="admin-avatar" aria-hidden="true">{entry.nom.slice(0, 2).toUpperCase()}</span>
                <span className="admin-member-name"><strong>{entry.nom}</strong><small>{entry.email}</small></span>
                <span className="admin-status" data-status={entry.statut}>{t(entry.statut)}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </li>)}
          </ul>
        </section>
      </div>
      <div className="admin-directory">
        <section className="admin-card admin-member-detail" aria-label={t('member')}>
          {!member ? <><h2><ShieldCheck size={21} aria-hidden="true" />{t('membership')}</h2>
            <p>{t('selectMember')}</p></> : <>
            <h2><ShieldCheck size={21} aria-hidden="true" />{member.nom}</h2>
            <p>{member.email}</p>
            <div className="admin-membership">
              <h3>{t('membership')}</h3>
              <p>{t(member.type)} · {t(member.statut)}{member.profil_statut === 'suspendu' ? ` · ${t('accountSuspended')}` : ''}</p>
              {member.modifiable ? <button type="button" className="auth-secondary" disabled={busy}
                onClick={() => void act(() => changeMembership(context.site_id, member.id,
                  member.statut === 'actif' ? 'suspendu' : 'actif'))}>
                {t(member.statut === 'actif' ? 'suspend' : 'activate')}
              </button> : <p>{t('membershipRestricted')}</p>}
            </div>
            <h3>{t('assignments')}</h3>
            {!member.affectations.length && <p>{t('noAssignments')}</p>}
            <ul className="admin-assignments">
              {member.affectations.map(({ role, projet_id }) => <li key={role + (projet_id ?? 'site')}>
                <span><strong>{roleName(role)}</strong><small>{projet_id
                  ? directory?.projets.find(projet => projet.id === projet_id)?.libelle
                  : t('siteScope')}</small></span>
                {member.id !== actor && <button className="admin-text-button" type="button" disabled={busy}
                  aria-label={`${t('removeRole')} ${roleName(role)}`}
                  onClick={() => void act(() => changeAssignment(context.site_id, member.id, role, projet_id, false))}>
                  {t('removeRole')}
                </button>}
              </li>)}
            </ul>
            {member.id !== actor && member.statut === 'actif' && member.profil_statut === 'actif' && (
              <form className="admin-assignment-form" onSubmit={event => submitAssignment(event, member.id)}>
                <div className="admin-form-grid">
                  <label>{t('role')}<select name="role" value={roleToAssign} required
                    onChange={event => setRoleToAssign(event.target.value)}><option value="" disabled>—</option>{assignableRoles.map(role =>
                    <option key={role.id} value={role.id}>{roleName(role.id)}</option>)}</select></label>
                  <label>{t('project')}<select name="project" required={roleToAssign === 'auditeur'}>
                    <option value="" disabled={roleToAssign === 'auditeur'}>{t('siteScope')}</option>
                    {directory?.projets.map(projet => <option key={projet.id} value={projet.id}>{projet.libelle}</option>)}
                  </select></label>
                </div>
                <button type="submit" className="admin-primary" disabled={busy}>{t('addRole')}</button>
              </form>
            )}
          </>}
        </section>
        <section className="admin-card admin-catalogue">
          <h2>{t('catalogue')}</h2>
          {catalogue.map(role => <details key={role.id}>
            <summary>{roleName(role.id)}<span>{t('rights', { count: role.rights.length })}</span></summary>
            <p>{role.rights.join(' · ')}</p>
          </details>)}
        </section>
      </div>
    </div>
  </section>
}
