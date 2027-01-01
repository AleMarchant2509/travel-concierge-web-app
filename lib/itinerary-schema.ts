import { z } from 'zod'

export const itinerarySchema = z.object({
  title: z.string().describe('An evocative journey title, max 8 words, no emojis.'),
  summary: z.string().describe('Two sentences describing the arc of the journey.'),
  days: z.array(
    z.object({
      day: z.number().int().min(1).describe('Day number starting at 1.'),
      location: z.string().describe('Town or island, and country.'),
      theme: z.string().describe('Short title for the day, max 6 words.'),
      morning: z.string().describe('One specific sentence.'),
      afternoon: z.string().describe('One specific sentence.'),
      evening: z.string().describe('One specific sentence, often a dinner recommendation.'),
      stay: z.string().describe('Name of a real, well-regarded hotel or villa style for the night.'),
    }),
  ),
  insiderNotes: z
    .array(z.string())
    .length(3)
    .describe('Three practical insider tips for this journey.'),
})

export type Itinerary = z.infer<typeof itinerarySchema>
