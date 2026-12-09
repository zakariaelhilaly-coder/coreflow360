import { createRoot } from 'react-dom/client'
import { IntelligenceDashboard } from '@/features/dashboard/intelligence'
import { fixture } from './fixture'

createRoot(document.getElementById('root')!).render(<IntelligenceDashboard snapshot={fixture} preview />)
