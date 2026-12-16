import { z } from 'zod'

function qualitativeText() {
  return z
    .string()
    .min(1)
    .max(220)
    .refine(
      (value) =>
        !/[0-9€$£¥%]/.test(value) &&
        !/\b(?:eur|euros?|usd|gbp|dollars?|pounds?)\b/i.test(value),
      'Budget insights must not contain prices or numeric rate claims.',
    )
}

export const budgetInsightsSchema = z.object({
  activitySuggestions: z
    .array(
      z.object({
        day: z.number().int().min(1).max(21),
        period: z.enum(['morning', 'afternoon', 'evening']),
        category: z.enum(['accommodation', 'transport', 'gastronomy', 'activities', 'other']),
        possibleExpense: qualitativeText(),
        lowerCostAlternative: qualitativeText(),
      }),
    )
    .max(8),
  otherPotentialExpenses: z.array(qualitativeText()).max(6),
  serviceLevels: z.object({
    essential: qualitativeText(),
    refined: qualitativeText(),
    grand: qualitativeText(),
  }),
})

export type BudgetInsights = z.infer<typeof budgetInsightsSchema>
