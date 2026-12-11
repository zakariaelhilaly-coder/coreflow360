import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ClientPpap, PpapMandates, SignedPsw } from './ppap-official'
import { rpc } from './ppap-profile-service'

vi.mock('./ppap-profile-service', () => ({ rpc: vi.fn() }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: { language: 'en' }, t: (key: string) => key }) }))

const id = '11111111-1111-4111-8111-111111111111'
const sha = 'a'.repeat(64)
const encoded = 'JVBERi0xLjc='

describe('official PPAP circuits', () => {
  beforeEach(() => vi.resetAllMocks())

  it('attests the exact digest of the displayed PSW', async () => {
    vi.mocked(rpc).mockImplementation(async name => name === 'ppap_psw_pdf_lire'
      ? { pdf: encoded, sha256: sha, verifie_le: null }
      : null)
    render(<SignedPsw version={id} canDeposit canVerify />)
    fireEvent.change(await screen.findByLabelText('Signature and version verification statement'), {
      target: { value: 'Checked signed PSW for this version' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Record verification' }))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('ppap_psw_pdf_verifier', {
      p_version: id, p_sha256: sha, p_attestation: 'Checked signed PSW for this version',
    }))
  })

  it('submits client conditions, actions and quantity through the scoped share', async () => {
    vi.mocked(rpc).mockImplementation(async name => name === 'ppap_client_dossier'
      ? { version: id, pdf: encoded, sha256: sha, decisions: [] }
      : id)
    render(<ClientPpap share={id} />)
    fireEvent.change(await screen.findByLabelText('ppapClientDecision'), { target: { value: 'interim_approval' } })
    fireEvent.change(screen.getByLabelText('Conditions'), { target: { value: 'Atlas only' } })
    fireEvent.change(screen.getByLabelText('Actions'), { target: { value: 'Renew validation' } })
    fireEvent.change(screen.getByLabelText('Quantity limit'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'ppapDeliveryRecordDecision' }))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('ppap_client_decider', {
      p_partage: id, p_decision: 'interim_approval', p_conditions: 'Atlas only',
      p_actions: 'Renew validation', p_quantite: 10, p_echeance: null, p_motif: null,
    }))
  })

  it('issues the representative mandate from the selected site catalogue', async () => {
    vi.mocked(rpc).mockImplementation(async name => name === 'ppap_mandats_catalogue'
      ? [{ id, label: 'AX-01', client: 'Atlas', chef_actuel: null, chefs: [], processus: [], profils: [],
        partages: [{ id, label: 'Recipient', actif: false }] }]
      : null)
    render(<PpapMandates site={id} />)
    await screen.findByRole('option', { name: 'AX-01 · Atlas' })
    fireEvent.change(screen.getByLabelText('Dossier'), { target: { value: id } })
    const mandate = screen.getByRole('group', { name: 'Customer representative mandate · Recipient' })
    fireEvent.change(mandate.querySelector('textarea')!, { target: { value: 'Approved scope' } })
    fireEvent.click(screen.getByRole('button', { name: 'Authorize representative' }))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('ppap_mandat_client_modifier', {
      p_partage: id, p_actif: true, p_motif: 'Approved scope',
    }))
  })
})
