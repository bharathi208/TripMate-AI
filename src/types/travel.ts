export interface SourceCitation {
  title: string;
  url: string;
}

export interface TravelIntent {
  origin: string;
  destination: string;
  country: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  travelers: number;
  budget: number;
  currency: string;
  accommodationStyle: 'budget' | 'mid-range' | 'boutique' | 'luxury';
  pace: 'relaxed' | 'balanced' | 'packed';
  interests: string[];
  constraints: string[];
  summary: string;
}

export interface FlightOption {
  id: string;
  airline: string;
  route: string;
  stops: string;
  duration: string;
  cabinClass: string;
  estimatedFarePerPerson: number;
  totalEstimatedFare: number;
  departureWindow: string;
  rationale: string;
  bookingTip: string;
}

export interface HotelOption {
  id: string;
  name: string;
  neighborhood: string;
  style: string;
  estimatedNightlyRate: number;
  totalEstimatedStay: number;
  walkability: string;
  highlights: string[];
  rationale: string;
}

export interface ActivitySlot {
  timeOfDay: 'Morning' | 'Afternoon' | 'Evening';
  timeRange: string;
  title: string;
  location: string;
  description: string;
  estimatedCost: number;
  transitNote: string;
}

export interface ItineraryDay {
  dayNumber: number;
  dateLabel: string;
  theme: string;
  neighborhoodFocus: string;
  diningPick: string;
  slots: ActivitySlot[];
  dailyActivityTotal: number;
}

export interface BudgetCategory {
  category: string;
  amount: number;
  sharePercent: number;
  notes: string;
}

export interface BudgetBreakdown {
  currency: string;
  targetBudget: number;
  estimatedTotal: number;
  perPersonTotal: number;
  differenceFromTarget: number;
  status: 'within' | 'tight' | 'over';
  categories: BudgetCategory[];
  costSavingTips: string[];
}

export interface FinalRecommendations {
  executiveSummary: string;
  selectedFlightId: string;
  selectedHotelId: string;
  packingEssentials: string[];
  localTips: string[];
  safetyAndEtiquette: string[];
  seasonalNote: string;
  transparencyNotice: string;
}

export interface AgentNodeRecord {
  node: 'intake_agent' | 'flight_agent' | 'hotel_agent' | 'itinerary_agent' | 'synthesizer_agent';
  label: string;
  status: 'completed' | 'error';
  startedAt: string;
  completedAt: string;
  durationMs: number;
  summary: string;
  citationCount: number;
}

export interface CheckpointSnapshot {
  checkpointId: string;
  version: number;
  timestamp: string;
  triggerPrompt: string;
  kind: 'initial_plan' | 'refinement';
  nodeTrace: AgentNodeRecord[];
  intent: TravelIntent;
  flights: FlightOption[];
  hotels: HotelOption[];
  itinerary: ItineraryDay[];
  budget: BudgetBreakdown;
  recommendations: FinalRecommendations;
  citations: {
    flights: SourceCitation[];
    hotels: SourceCitation[];
  };
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  checkpointVersion?: number;
}

export interface ThreadSession {
  threadId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ConversationMessage[];
  checkpoints: CheckpointSnapshot[];
  latest: CheckpointSnapshot;
}

export interface ThreadSummary {
  threadId: string;
  title: string;
  destination: string;
  origin: string;
  durationDays: number;
  travelers: number;
  budget: number;
  estimatedTotal: number;
  currency: string;
  budgetStatus: 'within' | 'tight' | 'over';
  checkpointCount: number;
  updatedAt: string;
}

export interface TravelPlanRequest {
  prompt: string;
  origin?: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
  travelers?: number;
  budget?: number;
  currency?: string;
  accommodationStyle?: 'budget' | 'mid-range' | 'boutique' | 'luxury';
  pace?: 'relaxed' | 'balanced' | 'packed';
  interests?: string[];
}

export type AgentEvent =
  | { type: 'thread_started'; threadId: string; kind: 'initial_plan' | 'refinement'; version: number }
  | { type: 'node_start'; node: AgentNodeRecord['node']; label: string; description: string }
  | { type: 'node_complete'; record: AgentNodeRecord }
  | { type: 'checkpoint_saved'; threadId: string; checkpointId: string; version: number }
  | { type: 'complete'; thread: ThreadSession }
  | { type: 'error'; message: string; node?: string };

export interface ValidationCheckResult {
  valid: boolean;
  parsed?: TravelPlanRequest;
  issues: Array<{ field: string; message: string }>;
  warnings: string[];
}

export interface EvaluationCheck {
  id: string;
  objective: string;
  name: string;
  passed: boolean;
  latencyMs: number;
  detail: string;
}

export interface EvaluationReport {
  runAt: string;
  overallPassed: boolean;
  passedCount: number;
  totalCount: number;
  checks: EvaluationCheck[];
}

export interface CurriculumFile {
  path: string;
  objective: number;
  title: string;
  language: string;
  description: string;
  content: string;
}
