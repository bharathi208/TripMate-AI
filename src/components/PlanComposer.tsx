import { useState } from 'react';
import { ArrowRight, Loader2, SlidersHorizontal } from 'lucide-react';
import type { TravelPlanRequest } from '../types/travel.ts';

const HERO_IMAGE = '/src/assets/images/hero_kyoto_morning_1798019438172.jpg';

const STARTER_TRIPS: Array<{
  title: string;
  meta: string;
  image: string;
  alt: string;
  request: TravelPlanRequest;
}> = [
  {
    title: 'Amalfi & Positano Coast',
    meta: '5 days · 2 travelers · USD 4,400',
    image: '/src/assets/images/dest_coastal_mediterranean_1798019439507.jpg',
    alt: 'Mediterranean cliffside town above calm deep teal sea at sunrise',
    request: {
      prompt:
        'Plan a 5-day coastal getaway to the Amalfi Coast from London for 2 adults with a relaxed pace, boutique cliffside stays, scenic boat rides, and local seafood dining under $4,400 total.',
      origin: 'London (LHR)',
      destination: 'Amalfi Coast',
      travelers: 2,
      budget: 4400,
      currency: 'USD',
      accommodationStyle: 'boutique',
      pace: 'relaxed',
    },
  },
  {
    title: 'Swiss Alpine Rail Loop',
    meta: '6 days · 2 travelers · USD 5,200',
    image: '/src/assets/images/dest_alpine_railway_1798019439641.jpg',
    alt: 'Alpine mountain valley with red train curving across stone viaduct',
    request: {
      prompt:
        'Design a 6-day scenic train itinerary through Lucerne, Interlaken, and Zermatt starting from Frankfurt for 2 travelers. Balance mountain excursions, lakeside walks, and mid-range historic hotels.',
      origin: 'Frankfurt (FRA)',
      destination: 'Swiss Alps (Lucerne & Zermatt)',
      travelers: 2,
      budget: 5200,
      currency: 'USD',
      accommodationStyle: 'mid-range',
      pace: 'balanced',
    },
  },
  {
    title: 'Tokyo Design & Food',
    meta: '5 days · 1 traveler · USD 3,200',
    image: '/src/assets/images/dest_tokyo_evening_1798019440026.jpg',
    alt: 'Quiet Tokyo architectural side street glowing at blue hour twilight',
    request: {
      prompt:
        'Build a 5-day solo trip to Tokyo from San Francisco focused on contemporary architecture, specialty coffee shops, quiet neighborhoods like Yanaka and Daikanyama, and regional ramen spots under $3,200.',
      origin: 'San Francisco (SFO)',
      destination: 'Tokyo',
      travelers: 1,
      budget: 3200,
      currency: 'USD',
      accommodationStyle: 'boutique',
      pace: 'balanced',
    },
  },
];

interface PlanComposerProps {
  isRunning: boolean;
  onSubmit: (request: TravelPlanRequest) => void;
  validationError: string | null;
}

export function PlanComposer({ isRunning, onSubmit, validationError }: PlanComposerProps) {
  const [prompt, setPrompt] = useState(
    'Plan a 5-day trip to Kyoto from San Francisco for 2 travelers focused on quiet temples, wooden architecture, morning gardens, and local dining with a $4,200 total budget.'
  );
  const [showOptions, setShowOptions] = useState(true);
  const [origin, setOrigin] = useState('San Francisco (SFO)');
  const [destination, setDestination] = useState('Kyoto');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [travelers, setTravelers] = useState(2);
  const [budget, setBudget] = useState(4200);
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY'>('USD');
  const [accommodationStyle, setAccommodationStyle] = useState<
    'budget' | 'mid-range' | 'boutique' | 'luxury'
  >('boutique');
  const [pace, setPace] = useState<'relaxed' | 'balanced' | 'packed'>('balanced');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      prompt,
      origin: origin.trim() || undefined,
      destination: destination.trim() || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      travelers: Number(travelers) || 2,
      budget: Number(budget) || undefined,
      currency,
      accommodationStyle,
      pace,
    });
  };

  const applyStarter = (req: TravelPlanRequest) => {
    setPrompt(req.prompt);
    setOrigin(req.origin ?? '');
    setDestination(req.destination ?? '');
    setTravelers(req.travelers ?? 2);
    setBudget(req.budget ?? 3500);
    setCurrency((req.currency as typeof currency) ?? 'USD');
    setAccommodationStyle(req.accommodationStyle ?? 'mid-range');
    setPace(req.pace ?? 'balanced');
    setShowOptions(true);
  };

  return (
    <div className="space-y-12">
      {/* Editorial 2-column hero split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[#64748B]">
              Multi-agent travel desk · Grounded web research · Checkpointed sessions
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#0F172A] leading-[1.1] text-balance">
              Turn a travel brief into a coordinated itinerary.
            </h1>
            <p className="text-base text-[#475569] leading-relaxed max-w-[60ch]">
              TripMate AI routes your request across five specialized agents for flight lookup, neighborhood stays, day-by-day scheduling, and budget reconciliation—saving every session checkpoint so you can refine plans without starting over.
            </p>
          </div>

          {/* Primary composer form */}
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="trip-prompt" className="text-sm font-medium text-[#0F172A]">
                  Describe your trip
                </label>
                <button
                  type="button"
                  onClick={() => setShowOptions((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  {showOptions ? 'Hide details' : 'Add details'}
                </button>
              </div>
              <textarea
                id="trip-prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Where are you heading, how many days, who is traveling, and what matters most?"
                className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F5257] focus:outline-none focus:ring-2 focus:ring-[#0F5257]/15 resize-none"
                disabled={isRunning}
              />
            </div>

            {showOptions && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-[#E2E8F0]">
                <label className="space-y-1">
                  <span className="text-xs text-[#475569]">Origin</span>
                  <input
                    type="text"
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="City or airport"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F5257] focus:outline-none"
                    disabled={isRunning}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#475569]">Destination</span>
                  <input
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="City or region"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F5257] focus:outline-none"
                    disabled={isRunning}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#475569]">Travelers</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={travelers}
                    onChange={(e) => setTravelers(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] tabular-nums focus:border-[#0F5257] focus:outline-none"
                    disabled={isRunning}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#475569]">Budget ({currency})</span>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    value={budget}
                    onChange={(e) => setBudget(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] tabular-nums focus:border-[#0F5257] focus:outline-none"
                    disabled={isRunning}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#475569]">Start date</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F5257] focus:outline-none"
                    disabled={isRunning}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#475569]">End date</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F5257] focus:outline-none"
                    disabled={isRunning}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#475569]">Stay style</span>
                  <select
                    value={accommodationStyle}
                    onChange={(e) =>
                      setAccommodationStyle(e.target.value as typeof accommodationStyle)
                    }
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0F5257] focus:outline-none"
                    disabled={isRunning}
                  >
                    <option value="budget">Budget</option>
                    <option value="mid-range">Mid-range</option>
                    <option value="boutique">Boutique</option>
                    <option value="luxury">Luxury</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs text-[#475569]">Pace & currency</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={pace}
                      onChange={(e) => setPace(e.target.value as typeof pace)}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-2 text-xs text-[#0F172A] focus:border-[#0F5257] focus:outline-none"
                      disabled={isRunning}
                    >
                      <option value="relaxed">Relaxed</option>
                      <option value="balanced">Balanced</option>
                      <option value="packed">Packed</option>
                    </select>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as typeof currency)}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2 py-2 text-xs text-[#0F172A] focus:border-[#0F5257] focus:outline-none"
                      disabled={isRunning}
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                      <option value="INR">INR</option>
                      <option value="JPY">JPY</option>
                    </select>
                  </div>
                </label>
              </div>
            )}

            {validationError && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                {validationError}
              </p>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
              <span className="text-xs text-[#64748B]">
                Saves a unique thread checkpoint for follow-up edits.
              </span>
              <button
                type="submit"
                disabled={isRunning}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F5257] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0B3F43] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isRunning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Planning trip...
                  </>
                ) : (
                  <>
                    Generate Travel Plan
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Hero photograph */}
        <div className="lg:col-span-5 min-h-[280px] rounded-xl overflow-hidden border border-[#E2E8F0] relative bg-gradient-to-br from-[#1E293B] to-[#0F5257]">
          <img
            src={HERO_IMAGE}
            alt="Quiet Kyoto historic canal street with wooden townhouses at early morning light"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex flex-col justify-end p-6">
            <p className="text-xs text-white/80">Featured route · Japan</p>
            <p className="font-display text-lg font-semibold text-white">
              Kyoto Historic Canal Walk
            </p>
            <p className="text-xs text-white/80 mt-0.5">
              Best explored early morning before temple crowds arrive.
            </p>
          </div>
        </div>
      </section>

      {/* Starter itineraries row */}
      <section className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E8F0] pb-3">
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Start from a sample brief
          </h2>
          <p className="text-xs text-[#64748B]">
            Click any destination to populate the request form above
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STARTER_TRIPS.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => applyStarter(item.request)}
              disabled={isRunning}
              className="group text-left bg-white border border-[#E2E8F0] rounded-xl overflow-hidden hover:border-[#94A3B8] transition-colors cursor-pointer disabled:opacity-60"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#334155] to-[#0F5257]">
                <img
                  src={item.image}
                  alt={item.alt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4 space-y-1">
                <p className="text-xs text-[#64748B] tabular-nums">{item.meta}</p>
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  {item.title}
                </h3>
                <p className="text-xs text-[#475569] line-clamp-2 leading-relaxed">
                  {item.request.prompt}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
