import crypto from 'crypto';
import {
  GEMINI_MODEL,
  extractCitations,
  getGeminiClient,
  parseJsonSafe,
  withRetry,
} from './gemini.ts';
import {
  generateCheckpointId,
  generateThreadId,
  saveThread,
} from './checkpointStore.ts';
import type {
  AgentEvent,
  AgentNodeRecord,
  BudgetBreakdown,
  BudgetCategory,
  CheckpointSnapshot,
  FinalRecommendations,
  FlightOption,
  HotelOption,
  ItineraryDay,
  SourceCitation,
  ThreadSession,
  TravelIntent,
  TravelPlanRequest,
} from '../src/types/travel.ts';

type EmitFn = (event: AgentEvent) => void;

const INTENT_SCHEMA = {
  type: 'object',
  properties: {
    origin: { type: 'string' },
    destination: { type: 'string' },
    country: { type: 'string' },
    startDate: { type: 'string', description: 'YYYY-MM-DD' },
    endDate: { type: 'string', description: 'YYYY-MM-DD' },
    durationDays: { type: 'integer' },
    travelers: { type: 'integer' },
    budget: { type: 'number' },
    currency: { type: 'string' },
    accommodationStyle: {
      type: 'string',
      enum: ['budget', 'mid-range', 'boutique', 'luxury'],
    },
    pace: { type: 'string', enum: ['relaxed', 'balanced', 'packed'] },
    interests: { type: 'array', items: { type: 'string' } },
    constraints: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
  required: [
    'origin',
    'destination',
    'country',
    'startDate',
    'endDate',
    'durationDays',
    'travelers',
    'budget',
    'currency',
    'accommodationStyle',
    'pace',
    'interests',
    'constraints',
    'summary',
  ],
};

const FLIGHTS_SCHEMA = {
  type: 'object',
  properties: {
    options: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          airline: { type: 'string' },
          route: { type: 'string' },
          stops: { type: 'string' },
          duration: { type: 'string' },
          cabinClass: { type: 'string' },
          estimatedFarePerPerson: { type: 'number' },
          totalEstimatedFare: { type: 'number' },
          departureWindow: { type: 'string' },
          rationale: { type: 'string' },
          bookingTip: { type: 'string' },
        },
        required: [
          'id',
          'airline',
          'route',
          'stops',
          'duration',
          'cabinClass',
          'estimatedFarePerPerson',
          'totalEstimatedFare',
          'departureWindow',
          'rationale',
          'bookingTip',
        ],
      },
    },
  },
  required: ['options'],
};

const HOTELS_SCHEMA = {
  type: 'object',
  properties: {
    options: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          neighborhood: { type: 'string' },
          style: { type: 'string' },
          estimatedNightlyRate: { type: 'number' },
          totalEstimatedStay: { type: 'number' },
          walkability: { type: 'string' },
          highlights: { type: 'array', items: { type: 'string' } },
          rationale: { type: 'string' },
        },
        required: [
          'id',
          'name',
          'neighborhood',
          'style',
          'estimatedNightlyRate',
          'totalEstimatedStay',
          'walkability',
          'highlights',
          'rationale',
        ],
      },
    },
  },
  required: ['options'],
};

const ITINERARY_SCHEMA = {
  type: 'object',
  properties: {
    days: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dayNumber: { type: 'integer' },
          dateLabel: { type: 'string' },
          theme: { type: 'string' },
          neighborhoodFocus: { type: 'string' },
          diningPick: { type: 'string' },
          slots: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                timeOfDay: {
                  type: 'string',
                  enum: ['Morning', 'Afternoon', 'Evening'],
                },
                timeRange: { type: 'string' },
                title: { type: 'string' },
                location: { type: 'string' },
                description: { type: 'string' },
                estimatedCost: { type: 'number' },
                transitNote: { type: 'string' },
              },
              required: [
                'timeOfDay',
                'timeRange',
                'title',
                'location',
                'description',
                'estimatedCost',
                'transitNote',
              ],
            },
          },
          dailyActivityTotal: { type: 'number' },
        },
        required: [
          'dayNumber',
          'dateLabel',
          'theme',
          'neighborhoodFocus',
          'diningPick',
          'slots',
          'dailyActivityTotal',
        ],
      },
    },
  },
  required: ['days'],
};

const SYNTHESIZER_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { type: 'string' },
    selectedFlightId: { type: 'string' },
    selectedHotelId: { type: 'string' },
    mealsPerDayPerPerson: { type: 'number' },
    localTransitTotal: { type: 'number' },
    contingencyPercent: { type: 'number' },
    costSavingTips: { type: 'array', items: { type: 'string' } },
    packingEssentials: { type: 'array', items: { type: 'string' } },
    localTips: { type: 'array', items: { type: 'string' } },
    safetyAndEtiquette: { type: 'array', items: { type: 'string' } },
    seasonalNote: { type: 'string' },
  },
  required: [
    'executiveSummary',
    'selectedFlightId',
    'selectedHotelId',
    'mealsPerDayPerPerson',
    'localTransitTotal',
    'contingencyPercent',
    'costSavingTips',
    'packingEssentials',
    'localTips',
    'safetyAndEtiquette',
    'seasonalNote',
  ],
};

function defaultDateRange(durationDays = 5): { startDate: string; endDate: string } {
  const start = new Date();
  start.setDate(start.getDate() + 30);
  const end = new Date(start);
  end.setDate(start.getDate() + Math.max(1, durationDays - 1));
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

function formatDateLabel(startDate: string, offsetDays: number): string {
  const base = new Date(`${startDate}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    return `Day ${offsetDays + 1}`;
  }
  base.setUTCDate(base.getUTCDate() + offsetDays);
  return base.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

async function runIntakeAgent(
  prompt: string,
  overrides: Partial<TravelPlanRequest>,
  priorIntent: TravelIntent | null
): Promise<TravelIntent> {
  const ai = getGeminiClient();
  const fallbackDates = defaultDateRange(5);

  const systemInstruction =
    'You are the TripMate AI Intake & Requirement Parser Agent. ' +
    'Extract structured travel planning parameters from natural-language requests. ' +
    'Respect any explicit overrides or prior thread context, updating only what the user asked to change. ' +
    'Clamp durationDays between 2 and 10 days unless the user explicitly specifies up to 14. ' +
    'If dates are omitted, use the suggested upcoming dates. If origin is omitted, pick a realistic major international hub based on language/currency or default to "New York (JFK)". ' +
    'Always return valid JSON matching the schema.';

  const inputPayload = JSON.stringify({
    today: new Date().toISOString().slice(0, 10),
    userRequest: prompt,
    explicitOverrides: overrides,
    priorIntent,
    defaultDatesIfMissing: fallbackDates,
  });

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: `Parse this travel planning input into structured TravelIntent JSON:\n${inputPayload}`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: INTENT_SCHEMA,
      },
      store: false,
    })
  );

  const parsed = parseJsonSafe<TravelIntent>(interaction.output_text, 'intake_agent');
  const durationDays = Math.min(14, Math.max(1, Math.round(Number(parsed.durationDays) || 5)));
  const travelers = Math.min(16, Math.max(1, Math.round(Number(overrides.travelers ?? parsed.travelers) || 2)));
  const budget = Math.max(150, Math.round(Number(overrides.budget ?? parsed.budget) || 3000));
  const currency = overrides.currency || parsed.currency || 'USD';

  return {
    ...parsed,
    origin: overrides.origin || parsed.origin || 'New York (JFK)',
    destination: overrides.destination || parsed.destination,
    startDate: overrides.startDate || parsed.startDate || fallbackDates.startDate,
    endDate: overrides.endDate || parsed.endDate || fallbackDates.endDate,
    durationDays,
    travelers,
    budget,
    currency,
    accommodationStyle: overrides.accommodationStyle || parsed.accommodationStyle || 'mid-range',
    pace: overrides.pace || parsed.pace || 'balanced',
    interests:
      overrides.interests && overrides.interests.length > 0
        ? overrides.interests
        : parsed.interests?.length
          ? parsed.interests
          : ['culture', 'food', 'landmarks'],
    constraints: parsed.constraints ?? [],
  };
}

async function runFlightAgent(
  intent: TravelIntent,
  refinementNote?: string
): Promise<{ options: FlightOption[]; citations: SourceCitation[]; summary: string }> {
  const ai = getGeminiClient();

  const researchPrompt =
    `Research realistic round-trip commercial flight options from ${intent.origin} to ${intent.destination}, ${intent.country} ` +
    `for ${intent.travelers} traveler(s), departing around ${intent.startDate} for ${intent.durationDays} days. ` +
    `Total trip budget is ${intent.budget} ${intent.currency}. ` +
    (refinementNote ? `Special traveler instruction: ${refinementNote}. ` : '') +
    `Provide 3 distinct realistic options (e.g. best value, fastest/nonstop, balanced schedule) with airline names, airport codes, typical stops, approximate flight duration, typical round-trip fare ranges in ${intent.currency}, and practical booking advice.`;

  const grounded = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are the TripMate AI Flight Research Agent. Use web search grounding to verify real airline routes, airports, typical durations, and realistic round-trip fare bands.',
      input: researchPrompt,
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: 'low' },
      store: false,
    })
  );

  const citations = extractCitations(grounded);

  const structured = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'Convert the flight research notes into strictly structured JSON with 3 flight options. ' +
        'Assign ids "flight_1", "flight_2", "flight_3". ' +
        `Ensure totalEstimatedFare = estimatedFarePerPerson * ${intent.travelers}. ` +
        `Express all fares as numeric values in ${intent.currency} (no currency symbols).`,
      input: `Traveler count: ${intent.travelers}\nCurrency: ${intent.currency}\nResearch notes:\n${grounded.output_text ?? ''}`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: FLIGHTS_SCHEMA,
      },
      store: false,
    })
  );

  const parsed = parseJsonSafe<{ options: FlightOption[] }>(structured.output_text, 'flight_agent');
  const options = (parsed.options ?? []).slice(0, 3).map((opt, idx) => {
    const perPerson = Math.max(0, Math.round(Number(opt.estimatedFarePerPerson) || 0));
    return {
      ...opt,
      id: opt.id || `flight_${idx + 1}`,
      estimatedFarePerPerson: perPerson,
      totalEstimatedFare: perPerson * intent.travelers,
    };
  });

  const cheapest = options.length > 0 ? Math.min(...options.map((o) => o.totalEstimatedFare)) : 0;
  return {
    options,
    citations,
    summary: `Identified ${options.length} route options from ${intent.origin} to ${intent.destination} (from ${intent.currency} ${cheapest.toLocaleString()} total), grounded with ${citations.length} web source(s).`,
  };
}

async function runHotelAgent(
  intent: TravelIntent,
  refinementNote?: string
): Promise<{ options: HotelOption[]; citations: SourceCitation[]; summary: string }> {
  const ai = getGeminiClient();
  const nights = Math.max(1, intent.durationDays - 1);
  const rooms = Math.max(1, Math.ceil(intent.travelers / 2));

  const researchPrompt =
    `Research 3 real, well-reviewed hotels or boutique stays in ${intent.destination}, ${intent.country} ` +
    `suited for a ${intent.accommodationStyle} trip, ${nights} night(s) around ${intent.startDate} (${rooms} room(s) for ${intent.travelers} traveler(s)). ` +
    `Interests: ${intent.interests.join(', ')}. Total trip budget: ${intent.budget} ${intent.currency}. ` +
    (refinementNote ? `Special traveler instruction: ${refinementNote}. ` : '') +
    `Include hotel name, exact neighborhood, walkability/transit access, typical nightly rate in ${intent.currency}, and key highlights.`;

  const grounded = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'You are the TripMate AI Accommodation Research Agent. Use web search grounding to suggest real properties and accurate neighborhood details.',
      input: researchPrompt,
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: 'low' },
      store: false,
    })
  );

  const citations = extractCitations(grounded);

  const structured = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction:
        'Convert the hotel research notes into strictly structured JSON with 3 hotel options. ' +
        'Assign ids "hotel_1", "hotel_2", "hotel_3". ' +
        `Ensure totalEstimatedStay = estimatedNightlyRate * ${nights} * ${rooms} (covering ${rooms} room(s) for ${nights} night(s)). ` +
        `Express all prices as numeric values in ${intent.currency}.`,
      input: `Nights: ${nights}\nRooms: ${rooms}\nCurrency: ${intent.currency}\nResearch notes:\n${grounded.output_text ?? ''}`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: HOTELS_SCHEMA,
      },
      store: false,
    })
  );

  const parsed = parseJsonSafe<{ options: HotelOption[] }>(structured.output_text, 'hotel_agent');
  const options = (parsed.options ?? []).slice(0, 3).map((opt, idx) => {
    const nightly = Math.max(0, Math.round(Number(opt.estimatedNightlyRate) || 0));
    return {
      ...opt,
      id: opt.id || `hotel_${idx + 1}`,
      estimatedNightlyRate: nightly,
      totalEstimatedStay: nightly * nights * rooms,
      highlights: (opt.highlights ?? []).slice(0, 4),
    };
  });

  return {
    options,
    citations,
    summary: `Researched ${options.length} ${intent.accommodationStyle} stays in ${intent.destination} for ${nights} night(s) across ${rooms} room(s), grounded with ${citations.length} web source(s).`,
  };
}

async function runItineraryAgent(
  intent: TravelIntent,
  flights: FlightOption[],
  hotels: HotelOption[],
  refinementNote?: string
): Promise<{ days: ItineraryDay[]; summary: string }> {
  const ai = getGeminiClient();

  const systemInstruction =
    'You are the TripMate AI Itinerary Architect Agent. ' +
    `Create a cohesive, logistically realistic ${intent.durationDays}-day itinerary in ${intent.destination}, ${intent.country}. ` +
    'Cluster nearby neighborhoods on the same day to avoid unnecessary transit backtracking. ' +
    'Each day MUST have exactly 3 slots: Morning, Afternoon, and Evening, with realistic timings, specific landmark/neighborhood names, dining suggestion, transit tip, and estimated total activity cost for the ENTIRE group (excluding hotel & meals). ' +
    `Respect pace "${intent.pace}" and interests: ${intent.interests.join(', ')}. ` +
    'Return clean JSON matching the schema.';

  const contextPayload = {
    intent,
    flightPreview: flights[0] ? `${flights[0].airline} (${flights[0].duration}, ${flights[0].stops})` : undefined,
    recommendedStayArea: hotels[0]?.neighborhood,
    refinementNote,
  };

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: `Build the ${intent.durationDays}-day itinerary:\n${JSON.stringify(contextPayload)}`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ITINERARY_SCHEMA,
      },
      store: false,
    })
  );

  const parsed = parseJsonSafe<{ days: ItineraryDay[] }>(interaction.output_text, 'itinerary_agent');
  const days = (parsed.days ?? []).slice(0, intent.durationDays).map((day, idx) => {
    const slots = (day.slots ?? []).map((slot) => ({
      ...slot,
      estimatedCost: Math.max(0, Math.round(Number(slot.estimatedCost) || 0)),
    }));
    const dailyTotal = slots.reduce((sum, s) => sum + s.estimatedCost, 0);
    return {
      ...day,
      dayNumber: idx + 1,
      dateLabel: day.dateLabel || formatDateLabel(intent.startDate, idx),
      slots,
      dailyActivityTotal: dailyTotal,
    };
  });

  const activityCount = days.reduce((acc, d) => acc + d.slots.length, 0);
  return {
    days,
    summary: `Scheduled ${days.length} day(s) with ${activityCount} time-slotted experiences aligned to a ${intent.pace} pace.`,
  };
}

interface SynthesizerRawOutput {
  executiveSummary: string;
  selectedFlightId: string;
  selectedHotelId: string;
  mealsPerDayPerPerson: number;
  localTransitTotal: number;
  contingencyPercent: number;
  costSavingTips: string[];
  packingEssentials: string[];
  localTips: string[];
  safetyAndEtiquette: string[];
  seasonalNote: string;
}

async function runSynthesizerAgent(
  intent: TravelIntent,
  flights: FlightOption[],
  hotels: HotelOption[],
  itinerary: ItineraryDay[],
  refinementNote?: string
): Promise<{
  budget: BudgetBreakdown;
  recommendations: FinalRecommendations;
  summary: string;
}> {
  const ai = getGeminiClient();

  const systemInstruction =
    'You are the TripMate AI Budget Reconciliation & Recommendation Synthesizer Agent. ' +
    'Select the best matching flightId and hotelId given the target budget and traveler preferences. ' +
    'Estimate realistic daily food cost per person (numeric) and total group local transit cost (numeric) in the trip currency, plus a sensible contingencyPercent (between 5 and 12). ' +
    'Provide clear, concise executive summary, practical cost-saving tips, packing essentials, local tips, safety/etiquette advice, and seasonal context. ' +
    'Avoid fabricated marketing fluff.';

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: JSON.stringify({
        intent,
        flights: flights.map((f) => ({
          id: f.id,
          airline: f.airline,
          totalEstimatedFare: f.totalEstimatedFare,
          stops: f.stops,
        })),
        hotels: hotels.map((h) => ({
          id: h.id,
          name: h.name,
          neighborhood: h.neighborhood,
          totalEstimatedStay: h.totalEstimatedStay,
        })),
        activityTotalFromItinerary: itinerary.reduce((sum, d) => sum + d.dailyActivityTotal, 0),
        refinementNote,
      }),
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SYNTHESIZER_SCHEMA,
      },
      store: false,
    })
  );

  const parsed = parseJsonSafe<SynthesizerRawOutput>(interaction.output_text, 'synthesizer_agent');

  const selectedFlight =
    flights.find((f) => f.id === parsed.selectedFlightId) ??
    [...flights].sort((a, b) => a.totalEstimatedFare - b.totalEstimatedFare)[0];
  const selectedHotel =
    hotels.find((h) => h.id === parsed.selectedHotelId) ??
    [...hotels].sort((a, b) => a.totalEstimatedStay - b.totalEstimatedStay)[0];

  // Deterministic budget reconciliation math (never trust LLM arithmetic directly)
  const flightsCost = selectedFlight?.totalEstimatedFare ?? 0;
  const lodgingCost = selectedHotel?.totalEstimatedStay ?? 0;
  const activitiesCost = itinerary.reduce((sum, d) => sum + d.dailyActivityTotal, 0);
  const mealsPerDay = Math.max(15, Math.round(Number(parsed.mealsPerDayPerPerson) || 45));
  const diningCost = mealsPerDay * intent.travelers * intent.durationDays;
  const transitCost = Math.max(0, Math.round(Number(parsed.localTransitTotal) || 60 * intent.travelers));
  const subtotal = flightsCost + lodgingCost + activitiesCost + diningCost + transitCost;
  const contingencyPct = Math.min(15, Math.max(5, Number(parsed.contingencyPercent) || 8));
  const bufferCost = Math.round(subtotal * (contingencyPct / 100));
  const estimatedTotal = subtotal + bufferCost;

  const rawCategories: Array<{ category: string; amount: number; notes: string }> = [
    {
      category: 'Flights',
      amount: flightsCost,
      notes: selectedFlight ? `${selectedFlight.airline} · ${selectedFlight.stops}` : 'Estimated round-trip airfare',
    },
    {
      category: 'Accommodation',
      amount: lodgingCost,
      notes: selectedHotel ? `${selectedHotel.name} (${selectedHotel.neighborhood})` : 'Estimated nightly stay',
    },
    {
      category: 'Dining',
      amount: diningCost,
      notes: `${intent.currency} ${mealsPerDay}/person/day across ${intent.durationDays} day(s)`,
    },
    {
      category: 'Activities & Entry',
      amount: activitiesCost,
      notes: `Scheduled visits across ${itinerary.length} day(s)`,
    },
    {
      category: 'Local Transit',
      amount: transitCost,
      notes: 'Airport transfers, metro/rail passes, and regional rides',
    },
    {
      category: 'Contingency Buffer',
      amount: bufferCost,
      notes: `${contingencyPct}% reserve for tips, taxes, and spontaneous stops`,
    },
  ];

  const categories: BudgetCategory[] = rawCategories.map((c) => ({
    ...c,
    sharePercent: estimatedTotal > 0 ? Math.round((c.amount / estimatedTotal) * 100) : 0,
  }));

  const differenceFromTarget = Math.round(intent.budget - estimatedTotal);
  let status: BudgetBreakdown['status'] = 'within';
  if (differenceFromTarget < 0) {
    status = 'over';
  } else if (differenceFromTarget < intent.budget * 0.1) {
    status = 'tight';
  }

  const budget: BudgetBreakdown = {
    currency: intent.currency,
    targetBudget: intent.budget,
    estimatedTotal,
    perPersonTotal: Math.round(estimatedTotal / Math.max(1, intent.travelers)),
    differenceFromTarget,
    status,
    categories,
    costSavingTips: (parsed.costSavingTips ?? []).slice(0, 5),
  };

  const recommendations: FinalRecommendations = {
    executiveSummary: parsed.executiveSummary,
    selectedFlightId: selectedFlight?.id ?? '',
    selectedHotelId: selectedHotel?.id ?? '',
    packingEssentials: (parsed.packingEssentials ?? []).slice(0, 6),
    localTips: (parsed.localTips ?? []).slice(0, 5),
    safetyAndEtiquette: (parsed.safetyAndEtiquette ?? []).slice(0, 5),
    seasonalNote: parsed.seasonalNote,
    transparencyNotice:
      'Flight fares, hotel nightly rates, and venue entry costs are AI-synthesized estimates grounded in public web research. Always verify live availability, visa rules, cancellation policies, and final pricing directly with airlines and properties before booking.',
  };

  const deltaLabel =
    differenceFromTarget >= 0
      ? `${intent.currency} ${differenceFromTarget.toLocaleString()} under target`
      : `${intent.currency} ${Math.abs(differenceFromTarget).toLocaleString()} over target`;

  return {
    budget,
    recommendations,
    summary: `Reconciled total estimate of ${intent.currency} ${estimatedTotal.toLocaleString()} (${deltaLabel}) and compiled final recommendations.`,
  };
}

export async function executeTravelPlanningWorkflow(
  input: {
    request: TravelPlanRequest;
    existingThread?: ThreadSession;
    refinementInstruction?: string;
  },
  emit: EmitFn
): Promise<ThreadSession> {
  const isRefinement = Boolean(input.existingThread && input.refinementInstruction);
  const threadId = input.existingThread?.threadId ?? generateThreadId();
  const nextVersion = (input.existingThread?.checkpoints.length ?? 0) + 1;
  const triggerPrompt = input.refinementInstruction ?? input.request.prompt;

  emit({
    type: 'thread_started',
    threadId,
    kind: isRefinement ? 'refinement' : 'initial_plan',
    version: nextVersion,
  });

  const nodeTrace: AgentNodeRecord[] = [];

  // Node 1: Intake & NLP Requirement Parser Agent
  const t1Start = new Date().toISOString();
  const t1Ms = Date.now();
  emit({
    type: 'node_start',
    node: 'intake_agent',
    label: 'Intake & Parser',
    description: isRefinement
      ? 'Updating saved trip constraints from your refinement instruction.'
      : 'Extracting destination, duration, travelers, budget, and preferences.',
  });

  const intent = await runIntakeAgent(
    triggerPrompt,
    isRefinement ? {} : input.request,
    input.existingThread?.latest.intent ?? null
  );

  const intakeRecord: AgentNodeRecord = {
    node: 'intake_agent',
    label: 'Intake & Parser',
    status: 'completed',
    startedAt: t1Start,
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t1Ms,
    summary: `${intent.origin} to ${intent.destination} · ${intent.durationDays} days · ${intent.travelers} traveler(s) · ${intent.currency} ${intent.budget.toLocaleString()} (${intent.accommodationStyle}, ${intent.pace})`,
    citationCount: 0,
  };
  nodeTrace.push(intakeRecord);
  emit({ type: 'node_complete', record: intakeRecord });

  // Nodes 2 & 3 in parallel: Flight Research Agent + Hotel Research Agent (grounded with Google Search)
  const t2Start = new Date().toISOString();
  const t2Ms = Date.now();
  emit({
    type: 'node_start',
    node: 'flight_agent',
    label: 'Flight Research',
    description: `Searching routes, airlines, and round-trip fares from ${intent.origin} to ${intent.destination}.`,
  });
  emit({
    type: 'node_start',
    node: 'hotel_agent',
    label: 'Hotel Research',
    description: `Finding ${intent.accommodationStyle} stays and neighborhoods in ${intent.destination}.`,
  });

  const [flightRes, hotelRes] = await Promise.all([
    runFlightAgent(intent, input.refinementInstruction).then((res) => {
      const record: AgentNodeRecord = {
        node: 'flight_agent',
        label: 'Flight Research',
        status: 'completed',
        startedAt: t2Start,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - t2Ms,
        summary: res.summary,
        citationCount: res.citations.length,
      };
      nodeTrace.push(record);
      emit({ type: 'node_complete', record });
      return res;
    }),
    runHotelAgent(intent, input.refinementInstruction).then((res) => {
      const record: AgentNodeRecord = {
        node: 'hotel_agent',
        label: 'Hotel Research',
        status: 'completed',
        startedAt: t2Start,
        completedAt: new Date().toISOString(),
        durationMs: Date.now() - t2Ms,
        summary: res.summary,
        citationCount: res.citations.length,
      };
      nodeTrace.push(record);
      emit({ type: 'node_complete', record });
      return res;
    }),
  ]);

  // Node 4: Itinerary Planner Agent
  const t4Start = new Date().toISOString();
  const t4Ms = Date.now();
  emit({
    type: 'node_start',
    node: 'itinerary_agent',
    label: 'Itinerary Planner',
    description: `Building a ${intent.durationDays}-day neighborhood-clustered schedule.`,
  });

  const itineraryRes = await runItineraryAgent(
    intent,
    flightRes.options,
    hotelRes.options,
    input.refinementInstruction
  );

  const itineraryRecord: AgentNodeRecord = {
    node: 'itinerary_agent',
    label: 'Itinerary Planner',
    status: 'completed',
    startedAt: t4Start,
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t4Ms,
    summary: itineraryRes.summary,
    citationCount: 0,
  };
  nodeTrace.push(itineraryRecord);
  emit({ type: 'node_complete', record: itineraryRecord });

  // Node 5: Budget Reconciliation & Synthesizer Agent
  const t5Start = new Date().toISOString();
  const t5Ms = Date.now();
  emit({
    type: 'node_start',
    node: 'synthesizer_agent',
    label: 'Budget & Synthesis',
    description: 'Reconciling expenses, checking budget fit, and compiling recommendations.',
  });

  const synthRes = await runSynthesizerAgent(
    intent,
    flightRes.options,
    hotelRes.options,
    itineraryRes.days,
    input.refinementInstruction
  );

  const synthRecord: AgentNodeRecord = {
    node: 'synthesizer_agent',
    label: 'Budget & Synthesis',
    status: 'completed',
    startedAt: t5Start,
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - t5Ms,
    summary: synthRes.summary,
    citationCount: 0,
  };
  nodeTrace.push(synthRecord);
  emit({ type: 'node_complete', record: synthRecord });

  // Persist checkpoint snapshot
  const nowIso = new Date().toISOString();
  const checkpointId = generateCheckpointId(nextVersion);

  const checkpoint: CheckpointSnapshot = {
    checkpointId,
    version: nextVersion,
    timestamp: nowIso,
    triggerPrompt,
    kind: isRefinement ? 'refinement' : 'initial_plan',
    nodeTrace,
    intent,
    flights: flightRes.options,
    hotels: hotelRes.options,
    itinerary: itineraryRes.days,
    budget: synthRes.budget,
    recommendations: synthRes.recommendations,
    citations: {
      flights: flightRes.citations,
      hotels: hotelRes.citations,
    },
  };

  const userMsg = {
    id: `msg_${crypto.randomBytes(3).toString('hex')}`,
    role: 'user' as const,
    content: triggerPrompt,
    timestamp: nowIso,
  };

  const assistantMsg = {
    id: `msg_${crypto.randomBytes(3).toString('hex')}`,
    role: 'assistant' as const,
    content: synthRes.recommendations.executiveSummary,
    timestamp: nowIso,
    checkpointVersion: nextVersion,
  };

  const thread: ThreadSession = {
    threadId,
    title: `${intent.destination} (${intent.durationDays}d)`,
    createdAt: input.existingThread?.createdAt ?? nowIso,
    updatedAt: nowIso,
    messages: [...(input.existingThread?.messages ?? []), userMsg, assistantMsg],
    checkpoints: [...(input.existingThread?.checkpoints ?? []), checkpoint],
    latest: checkpoint,
  };

  saveThread(thread);

  emit({
    type: 'checkpoint_saved',
    threadId,
    checkpointId,
    version: nextVersion,
  });

  emit({ type: 'complete', thread });

  return thread;
}
