import { z } from 'zod'

const article = z.object({
  id: z.guid(), genre: z.enum(['mode','effet','cause','controle','action']),
  titre: z.string(), revision: z.number().int().positive(), texte: z.string(),
})

export const articlesSchema=z.array(article)
