import { z } from 'zod';
import type { TravelPlanRequest, ValidationCheckResult } from '../src/types/travel.ts';

export const TravelPlanRequestSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(10, 'Describe your trip in at least 10 characters (destination, duration, or style).')
    .max(1200, 'Keep your trip request under 1,200 characters.'),
  origin: z.string().trim().max(80, 'Origin city name is too long.').optional().or(z.literal('')),
  destination: z.string().trim().max(80, 'Destination name is too long.').optional().or(z.literal('')),
  startDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must use YYYY-MM-DD format.')
    .optional()
    .or(z.literal('')),
  endDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must use YYYY-MM-DD format.')
    .optional()
    .or(z.literal('')),
  travelers: z
    .number()
    .int('Travelers must be a whole number.')
    .min(1, 'At least 1 traveler is required.')
    .max(16, 'Maximum supported group size is 16 travelers.')
    .optional(),
  budget: z
    .number()
    .finite('Budget must be a valid number.')
    .min(100, 'Budget must be at least 100.')
    .max(250000, 'Budget exceeds the supported planning ceiling (250,000).')
    .optional(),
  currency: z
    .enum(['USD', 'EUR', 'GBP', 'INR', 'JPY', 'SGD', 'AUD', 'CAD'])
    .optional(),
  accommodationStyle: z.enum(['budget', 'mid-range', 'boutique', 'luxury']).optional(),
  pace: z.enum(['relaxed', 'balanced', 'packed']).optional(),
  interests: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
});

export const RefinementRequestSchema = z.object({
  instruction: z
    .string()
    .trim()
    .min(5, 'Enter a refinement instruction of at least 5 characters.')
    .max(800, 'Keep refinement instructions under 800 characters.'),
});

export function validateTravelPlanRequest(payload: unknown): ValidationCheckResult {
  const result = TravelPlanRequestSchema.safeParse(payload);
  const issues: Array<{ field: string; message: string }> = [];
  const warnings: string[] = [];

  if (!result.success) {
    for (const issue of result.error.issues) {
      issues.push({
        field: issue.path.join('.') || 'request',
        message: issue.message,
      });
    }
    return { valid: false, issues, warnings };
  }

  const data = result.data;

  if (data.startDate && data.endDate) {
    const start = new Date(`${data.startDate}T00:00:00Z`);
    const end = new Date(`${data.endDate}T00:00:00Z`);
    if (end.getTime() < start.getTime()) {
      issues.push({
        field: 'endDate',
        message: 'End date cannot be earlier than start date.',
      });
    } else {
      const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      if (diffDays > 14) {
        issues.push({
          field: 'endDate',
          message: 'Trip duration is capped at 14 days per generated itinerary.',
        });
      }
      if (data.budget && diffDays > 0) {
        const perDayPerPerson = data.budget / (diffDays * (data.travelers ?? 1));
        if (perDayPerPerson < 75 && (data.currency ?? 'USD') === 'USD') {
          warnings.push(
            `Tight daily allocation ($${Math.round(perDayPerPerson)}/person/day); flights may consume most of this budget.`
          );
        }
      }
    }
  }

  if (!data.origin) {
    warnings.push('No origin city specified; the intake agent will infer or use a sensible departure hub.');
  }

  if (issues.length > 0) {
    return { valid: false, issues, warnings };
  }

  const cleaned: TravelPlanRequest = {
    prompt: data.prompt,
    origin: data.origin || undefined,
    destination: data.destination || undefined,
    startDate: data.startDate || undefined,
    endDate: data.endDate || undefined,
    travelers: data.travelers,
    budget: data.budget,
    currency: data.currency ?? 'USD',
    accommodationStyle: data.accommodationStyle,
    pace: data.pace,
    interests: data.interests,
  };

  return { valid: true, parsed: cleaned, issues, warnings };
}
