import { useState } from 'react';
import {
  ArrowRight,
  Download,
  ExternalLink,
  Loader2,
  MapPin,
  Plane,
  Building2,
} from 'lucide-react';
import type { CheckpointSnapshot, ThreadSession } from '../types/travel.ts';
import { formatCurrency } from '../lib/api.ts';

interface ItineraryViewProps {
  thread: ThreadSession;
  checkpoint: CheckpointSnapshot;
  isRunning: boolean;
  onRefine: (instruction: string) => void;
  onSwitchToExpenses: () => void;
}

export function ItineraryView({
  thread,
  checkpoint,
  isRunning,
  onRefine,
  onSwitchToExpenses,
}: ItineraryViewProps) {
  const [activeDay, setActiveDay] = useState(1);
  const [refinementText, setRefinementText] = useState('');

  const { intent, flights, hotels, itinerary, budget, recommendations, citations } = checkpoint;
  const currentDay = itinerary.find((d) => d.dayNumber === activeDay) ?? itinerary[0];

  const handleRefineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = refinementText.trim();
    if (!cleaned || isRunning) return;
    onRefine(cleaned);
    setRefinementText('');
  };

  const statusText =
    budget.status === 'within'
      ? 'Within target'
      : budget.status === 'tight'
        ? 'Tight margin'
        : 'Over target';

  const statusColor =
    budget.status === 'within'
      ? 'text-[#15803D]'
      : budget.status === 'tight'
        ? 'text-[#B45309]'
        : 'text-[#B91C1C]';

  return (
    <div className="space-y-10">
      {/* Plan header & single-row summary */}
      <header className="space-y-5 border-b border-[#E2E8F0] pb-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-medium text-[#64748B] font-mono tabular-nums">
              {thread.threadId} · Checkpoint v{checkpoint.version} · {intent.origin} → {intent.destination}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] text-balance">
              {intent.destination}, {intent.country}
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed max-w-[70ch]">
              {recommendations.executiveSummary}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={`/api/threads/${encodeURIComponent(thread.threadId)}/export`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8F9FA] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export JSON
            </a>
            <button
              type="button"
              onClick={onSwitchToExpenses}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5257] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0B3F43] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Expenses
            </button>
          </div>
        </div>

        {/* 4-column summary strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <div className="bg-white border border-[#E2E8F0] rounded-lg px-4 py-3">
            <p className="text-xs text-[#64748B]">Duration & dates</p>
            <p className="mt-1 font-display text-lg font-semibold text-[#0F172A] tabular-nums">
              {intent.durationDays} days
            </p>
            <p className="text-xs text-[#475569] tabular-nums">
              {intent.startDate} to {intent.endDate}
            </p>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-lg px-4 py-3">
            <p className="text-xs text-[#64748B]">Group & style</p>
            <p className="mt-1 font-display text-lg font-semibold text-[#0F172A] tabular-nums">
              {intent.travelers} {intent.travelers === 1 ? 'traveler' : 'travelers'}
            </p>
            <p className="text-xs text-[#475569] capitalize">
              {intent.accommodationStyle} · {intent.pace} pace
            </p>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-lg px-4 py-3">
            <p className="text-xs text-[#64748B]">Estimated total</p>
            <p className="mt-1 font-display text-lg font-semibold text-[#0F172A] tabular-nums">
              {formatCurrency(budget.estimatedTotal, budget.currency)}
            </p>
            <p className="text-xs text-[#475569] tabular-nums">
              {formatCurrency(budget.perPersonTotal, budget.currency)} per person
            </p>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-lg px-4 py-3">
            <p className="text-xs text-[#64748B]">Target comparison</p>
            <p className={`mt-1 font-display text-lg font-semibold tabular-nums ${statusColor}`}>
              {statusText}
            </p>
            <p className="text-xs text-[#475569] tabular-nums">
              Target {formatCurrency(budget.targetBudget, budget.currency)}
            </p>
          </div>
        </div>
      </header>

      {/* Continue / Refine session thread */}
      <form
        onSubmit={handleRefineSubmit}
        className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center"
      >
        <div className="flex-1 space-y-1">
          <label htmlFor="refine-input" className="sr-only">
            Refine this travel plan
          </label>
          <input
            id="refine-input"
            type="text"
            value={refinementText}
            onChange={(e) => setRefinementText(e.target.value)}
            placeholder="Continue this thread: e.g., “Switch to a more central boutique stay and keep total under $3,800”"
            className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0F5257] focus:outline-none focus:ring-2 focus:ring-[#0F5257]/15"
            disabled={isRunning}
          />
        </div>
        <button
          type="submit"
          disabled={isRunning || refinementText.trim().length < 5}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F5257] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B3F43] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isRunning ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Updating...
            </>
          ) : (
            <>
              Refine Checkpoint
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      {/* Day-by-day itinerary */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              Day-by-Day Itinerary
            </h2>
            <p className="text-xs text-[#64748B]">
              Geographically clustered activities to minimize daily transit backtracking
            </p>
          </div>
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {itinerary.map((day) => (
              <button
                key={day.dayNumber}
                type="button"
                onClick={() => setActiveDay(day.dayNumber)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  (currentDay?.dayNumber ?? 1) === day.dayNumber
                    ? 'bg-[#0F5257] text-white'
                    : 'bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Day {day.dayNumber}
              </button>
            ))}
          </div>
        </div>

        {currentDay && (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="px-6 py-5 border-b border-[#E2E8F0] flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between bg-[#F8F9FA]/70">
              <div className="space-y-0.5">
                <p className="text-xs text-[#64748B]">
                  Day {currentDay.dayNumber} · {currentDay.dateLabel} · {currentDay.neighborhoodFocus}
                </p>
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  {currentDay.theme}
                </h3>
              </div>
              <div className="text-xs text-[#475569] font-mono tabular-nums shrink-0">
                Activities total: {formatCurrency(currentDay.dailyActivityTotal, budget.currency)}
              </div>
            </div>

            <div className="divide-y divide-[#E2E8F0]">
              {currentDay.slots.map((slot, idx) => (
                <div
                  key={`${currentDay.dayNumber}-${idx}`}
                  className="px-6 py-5 grid grid-cols-1 md:grid-cols-[140px_1fr_auto] gap-4 items-start"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#0F172A]">{slot.timeOfDay}</p>
                    <p className="text-xs text-[#64748B] font-mono tabular-nums">
                      {slot.timeRange}
                    </p>
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <h4 className="text-base font-semibold text-[#0F172A]">{slot.title}</h4>
                    <p className="text-xs text-[#475569] inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
                      {slot.location}
                    </p>
                    <p className="text-sm text-[#475569] leading-relaxed max-w-[68ch]">
                      {slot.description}
                    </p>
                    <p className="text-xs text-[#64748B]">Transit: {slot.transitNote}</p>
                  </div>
                  <div className="md:text-right font-mono text-sm text-[#0F172A] tabular-nums whitespace-nowrap">
                    {slot.estimatedCost > 0
                      ? formatCurrency(slot.estimatedCost, budget.currency)
                      : 'Free'}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-3.5 border-t border-[#E2E8F0] bg-[#F8F9FA]/70 text-xs text-[#475569]">
              <span className="font-medium text-[#0F172A]">Dining suggestion:</span>{' '}
              {currentDay.diningPick}
            </div>
          </div>
        )}
      </section>

      {/* Flight options table */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Plane className="w-4 h-4 text-[#0F5257]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">Flight Options</h2>
          </div>
          <span className="text-xs text-[#64748B]">
            Estimated round-trip fares for {intent.travelers} traveler(s)
          </span>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8F9FA] text-xs font-medium text-[#475569]">
                  <th className="py-3 px-4">Airline & route</th>
                  <th className="py-3 px-4">Stops</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Schedule note</th>
                  <th className="py-3 px-4 text-right">Per person</th>
                  <th className="py-3 px-4 text-right">Group total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {flights.map((flight) => {
                  const isRecommended = flight.id === recommendations.selectedFlightId;
                  return (
                    <tr
                      key={flight.id}
                      className={isRecommended ? 'bg-[#0F5257]/[0.04]' : 'hover:bg-[#F8F9FA]'}
                    >
                      <td className="py-4 px-4">
                        <div className="font-semibold text-[#0F172A]">
                          {flight.airline}
                          {isRecommended && (
                            <span className="ml-2 text-xs font-medium text-[#0F5257]">
                              · Selected
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#64748B] font-mono mt-0.5">
                          {flight.route} · {flight.cabinClass}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-[#475569] whitespace-nowrap">{flight.stops}</td>
                      <td className="py-4 px-4 text-[#475569] font-mono text-xs tabular-nums whitespace-nowrap">
                        {flight.duration}
                      </td>
                      <td className="py-4 px-4 text-xs text-[#475569] max-w-xs">
                        <div>{flight.departureWindow}</div>
                        <div className="text-[#64748B] mt-0.5">{flight.bookingTip}</div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-xs text-[#475569] tabular-nums whitespace-nowrap">
                        {formatCurrency(flight.estimatedFarePerPerson, budget.currency)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-sm font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                        {formatCurrency(flight.totalEstimatedFare, budget.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Hotel options */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#0F5257]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              Accommodation Options
            </h2>
          </div>
          <span className="text-xs text-[#64748B]">
            {Math.max(1, intent.durationDays - 1)} night(s) · {intent.accommodationStyle} tier
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {hotels.map((hotel) => {
            const isRecommended = hotel.id === recommendations.selectedHotelId;
            return (
              <article
                key={hotel.id}
                className={`rounded-xl border p-5 flex flex-col justify-between gap-4 ${
                  isRecommended
                    ? 'border-[#0F5257] bg-[#0F5257]/[0.03]'
                    : 'border-[#E2E8F0] bg-white'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                    <span>{hotel.neighborhood}</span>
                    {isRecommended && (
                      <span className="text-[#0F5257] font-semibold">Selected</span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    {hotel.name}
                  </h3>
                  <p className="text-xs text-[#475569] leading-relaxed">{hotel.rationale}</p>
                  <p className="text-xs text-[#64748B]">Access: {hotel.walkability}</p>
                  {hotel.highlights.length > 0 && (
                    <p className="text-xs text-[#475569] pt-1 border-t border-[#E2E8F0]">
                      {hotel.highlights.join(' · ')}
                    </p>
                  )}
                </div>
                <div className="pt-3 border-t border-[#E2E8F0] flex items-baseline justify-between">
                  <span className="text-xs text-[#64748B] font-mono tabular-nums">
                    {formatCurrency(hotel.estimatedNightlyRate, budget.currency)} / night
                  </span>
                  <span className="font-display text-base font-semibold text-[#0F172A] tabular-nums">
                    {formatCurrency(hotel.totalEstimatedStay, budget.currency)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Recommendations & notes */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#E2E8F0] pt-8">
        <div className="space-y-2.5">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">Local tips</h3>
          <ul className="space-y-2 text-sm text-[#475569] leading-relaxed">
            {recommendations.localTips.map((tip, i) => (
              <li key={i} className="pb-2 border-b border-[#E2E8F0] last:border-b-0">
                {tip}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2.5">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">Packing essentials</h3>
          <ul className="space-y-2 text-sm text-[#475569] leading-relaxed">
            {recommendations.packingEssentials.map((item, i) => (
              <li key={i} className="pb-2 border-b border-[#E2E8F0] last:border-b-0">
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2.5">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">
            Safety & etiquette
          </h3>
          <ul className="space-y-2 text-sm text-[#475569] leading-relaxed">
            {recommendations.safetyAndEtiquette.map((note, i) => (
              <li key={i} className="pb-2 border-b border-[#E2E8F0] last:border-b-0">
                {note}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Grounded web citations */}
      {(citations.flights.length > 0 || citations.hotels.length > 0) && (
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#0F172A]">
            Grounded Web Research Sources
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
            {[...citations.flights, ...citations.hotels].slice(0, 10).map((src, idx) => (
              <a
                key={`${src.url}-${idx}`}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#0F5257] hover:underline truncate"
              >
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{src.title}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* AI Ethics & Governance Transparency Notice */}
      <footer className="text-xs text-[#64748B] leading-relaxed border-t border-[#E2E8F0] pt-5">
        <span className="font-medium text-[#475569]">Seasonal note:</span>{' '}
        {recommendations.seasonalNote} {recommendations.transparencyNotice}
      </footer>
    </div>
  );
}
