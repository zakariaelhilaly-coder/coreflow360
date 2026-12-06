
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

const coreTools = ['APQP', 'AMDEC', 'Plan de surveillance', 'MSA', 'SPC', 'PPAP']

function App() {
  return (
    <main className="mx-auto max-w-3xl space-y-10 px-5 py-12 sm:py-20">
      <header className="space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">CoreFlow 360</h1>
        <p className="text-lg text-muted-foreground">ENSA Kénitra · Génie Industriel</p>
        <Button asChild><a href="#core-tools">Voir les Core Tools</a></Button>
      </header>

      <section id="core-tools" aria-labelledby="core-tools-title">
        <Card>
          <CardHeader>
            <h2 id="core-tools-title" className="text-2xl font-semibold">Les six Core Tools</h2>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 text-sm sm:grid-cols-2">
              {coreTools.map((tool) => <li key={tool}>{tool}</li>)}
            </ul>
          </CardContent>
        </Card>
      </section>
    </main>
  )
}

export default App
