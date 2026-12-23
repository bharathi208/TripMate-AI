import { useCallback, useEffect, useState } from 'react';
import { Loader2, Menu, Trash2, X } from 'lucide-react';
import type {
  AgentEvent,
  ThreadSession,
  ThreadSummary,
  TravelPlanRequest,
} from './types/travel.ts';
import {
  fetchThread,
  fetchThreads,
  formatCurrency,
  removeThread,
  streamNewPlan,
  streamRefinement,
} from './lib/api.ts';
import { PlanComposer } from './components/PlanComposer.tsx';
import { ItineraryView } from './components/ItineraryView.tsx';
import { ExpensesView } from './components/ExpensesView.tsx';
import {
  AgentPipelinePanel,
  type LiveNodeState,
} from './components/AgentPipelinePanel.tsx';
import { CurriculumAndEvalView } from './components/CurriculumAndEvalView.tsx';

type ActiveTab = 'plan' | 'itinerary' | 'expenses' | 'workflow' | 'curriculum';

function initialLiveNodes(): LiveNodeState[] {
  return [
    { node: 'intake_agent', label: 'Intake & Parser', description: 'Waiting', status: 'idle' },
    { node: 'flight_agent', label: 'Flight Research', description: 'Waiting', status: 'idle' },
    { node: 'hotel_agent', label: 'Hotel Research', description: 'Waiting', status: 'idle' },
    { node: 'itinerary_agent', label: 'Itinerary Planner', description: 'Waiting', status: 'idle' },
    { node: 'synthesizer_agent', label: 'Budget & Synthesis', description: 'Waiting', status: 'idle' },
  ];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('plan');
  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const [activeThread, setActiveThread] = useState<ThreadSession | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [liveNodes, setLiveNodes] = useState<LiveNodeState[]>(initialLiveNodes());
  const [activeBannerText, setActiveBannerText] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadThreads = useCallback(async () => {
    try {
      const list = await fetchThreads();
      setThreads(list);
    } catch {
      // Quiet on initial empty load
    }
  }, []);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  const activeCheckpoint =
    activeThread?.checkpoints.find((c) => c.version === selectedVersion) ??
    activeThread?.latest ??
    null;

  const handleSseEvent = (event: AgentEvent) => {
    if (event.type === 'thread_started') {
      setActiveBannerText(
        event.kind === 'refinement'
          ? `Refining thread ${event.threadId} (checkpoint v${event.version})...`
          : `Starting multi-agent workflow for thread ${event.threadId}...`
      );
      return;
    }

    if (event.type === 'node_start') {
      setActiveBannerText(`${event.label}: ${event.description}`);
      setLiveNodes((prev) =>
        prev.map((n) =>
          n.node === event.node
            ? { ...n, description: event.description, status: 'running' }
            : n
        )
      );
      return;
    }

    if (event.type === 'node_complete') {
      setLiveNodes((prev) =>
        prev.map((n) =>
          n.node === event.record.node
            ? { ...n, status: 'completed', record: event.record }
            : n
        )
      );
      return;
    }

    if (event.type === 'checkpoint_saved') {
      setActiveBannerText(`Saved checkpoint v${event.version} (${event.checkpointId}).`);
      return;
    }

    if (event.type === 'complete') {
      setActiveThread(event.thread);
      setSelectedVersion(event.thread.latest.version);
      setActiveTab('itinerary');
      loadThreads();
      return;
    }

    if (event.type === 'error') {
      setErrorMessage(event.message);
    }
  };

  const handleCreatePlan = async (request: TravelPlanRequest) => {
    setErrorMessage(null);
    setIsRunning(true);
    setLiveNodes(initialLiveNodes());
    setActiveBannerText('Validating travel request...');
    setActiveTab('workflow');

    try {
      await streamNewPlan(request, handleSseEvent);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to generate travel plan.');
      setActiveTab('plan');
    } finally {
      setIsRunning(false);
      setActiveBannerText(null);
    }
  };

  const handleRefinePlan = async (instruction: string) => {
    if (!activeThread) return;
    setErrorMessage(null);
    setIsRunning(true);
    setLiveNodes(initialLiveNodes());
    setActiveBannerText('Resuming thread from latest checkpoint...');
    setActiveTab('workflow');

    try {
      await streamRefinement(activeThread.threadId, instruction, handleSseEvent);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to refine travel plan.');
      setActiveTab('itinerary');
    } finally {
      setIsRunning(false);
      setActiveBannerText(null);
    }
  };

  const handleOpenThread = async (threadId: string) => {
    setErrorMessage(null);
    try {
      const thread = await fetchThread(threadId);
      setActiveThread(thread);
      setSelectedVersion(thread.latest.version);
      setActiveTab('itinerary');
      setDrawerOpen(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load thread.');
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    try {
      await removeThread(threadId);
      if (activeThread?.threadId === threadId) {
        setActiveThread(null);
        setSelectedVersion(null);
        setActiveTab('plan');
      }
      loadThreads();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete thread.');
    }
  };

  const navItems: Array<{ id: ActiveTab; label: string; disabled?: boolean }> = [
    { id: 'plan', label: 'Plan' },
    { id: 'itinerary', label: 'Itinerary', disabled: !activeCheckpoint },
    { id: 'expenses', label: 'Expenses', disabled: !activeCheckpoint },
    { id: 'workflow', label: 'Workflow' },
    { id: 'curriculum', label: 'Curriculum' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0]">
        <div className="max-w-[1360px] mx-auto px-5 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('plan')}
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            TripMate AI
          </button>

          {/* Zone 2: 5 clean single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => setActiveTab(item.id)}
                  className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
                    isActive
                      ? 'text-[#0F5257] border-b-2 border-[#0F5257]'
                      : item.disabled
                        ? 'text-[#CBD5E1] cursor-not-allowed'
                        : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              className="rounded-lg bg-[#0F5257] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B3F43] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Trip
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Toggle saved trips drawer"
              className="lg:hidden rounded-lg border border-[#E2E8F0] p-2 text-[#475569] hover:text-[#0F172A]"
            >
              {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile horizontal tab strip */}
      <nav className="md:hidden bg-white border-b border-[#E2E8F0] px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={item.disabled}
            onClick={() => setActiveTab(item.id)}
            className={`whitespace-nowrap shrink-0 py-1 ${
              activeTab === item.id
                ? 'text-[#0F5257] border-b-2 border-[#0F5257]'
                : item.disabled
                  ? 'text-[#CBD5E1]'
                  : 'text-[#475569]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Live execution banner */}
      {isRunning && activeBannerText && (
        <div className="bg-[#0F5257] text-white text-xs">
          <div className="max-w-[1360px] mx-auto px-5 py-2.5 flex items-center gap-2.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            <span className="truncate">{activeBannerText}</span>
          </div>
        </div>
      )}

      {/* Workspace layout: Sidebar of saved thread checkpoints + main content */}
      <div className="flex-1 max-w-[1360px] w-full mx-auto px-5 py-8 flex gap-8 items-start">
        {/* Desktop saved threads sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-24">
          <SavedThreadsList
            threads={threads}
            activeThreadId={activeThread?.threadId ?? null}
            onOpen={handleOpenThread}
            onDelete={handleDeleteThread}
          />
        </aside>

        {/* Mobile saved threads drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/30"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-72 max-w-[85vw] bg-white h-full p-5 overflow-y-auto border-r border-[#E2E8F0]">
              <div className="flex items-center justify-between mb-4">
                <span className="font-display text-sm font-semibold">Saved Threads</span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close drawer"
                  className="p-1 text-[#64748B]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <SavedThreadsList
                threads={threads}
                activeThreadId={activeThread?.threadId ?? null}
                onOpen={handleOpenThread}
                onDelete={handleDeleteThread}
              />
            </div>
          </div>
        )}

        {/* Main viewport */}
        <main className="flex-1 min-w-0">
          {errorMessage && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 flex items-start justify-between gap-4 text-sm text-[#B91C1C]"
            >
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                aria-label="Dismiss error"
                className="text-[#B91C1C] hover:opacity-75 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {activeTab === 'plan' && (
            <PlanComposer
              isRunning={isRunning}
              onSubmit={handleCreatePlan}
              validationError={null}
            />
          )}

          {activeTab === 'itinerary' && activeThread && activeCheckpoint && (
            <ItineraryView
              thread={activeThread}
              checkpoint={activeCheckpoint}
              isRunning={isRunning}
              onRefine={handleRefinePlan}
              onSwitchToExpenses={() => setActiveTab('expenses')}
            />
          )}

          {activeTab === 'expenses' && activeCheckpoint && (
            <ExpensesView checkpoint={activeCheckpoint} />
          )}

          {activeTab === 'workflow' && (
            <AgentPipelinePanel
              thread={activeThread}
              liveNodes={liveNodes}
              isRunning={isRunning}
              selectedVersion={selectedVersion}
              onSelectVersion={(v) => setSelectedVersion(v)}
              activeCheckpoint={activeCheckpoint}
            />
          )}

          {activeTab === 'curriculum' && <CurriculumAndEvalView />}
        </main>
      </div>
    </div>
  );
}

function SavedThreadsList({
  threads,
  activeThreadId,
  onOpen,
  onDelete,
}: {
  threads: ThreadSummary[];
  activeThreadId: string | null;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="font-display text-xs font-semibold text-[#0F172A]">Saved Trips</h2>
        <span className="text-xs text-[#64748B] font-mono tabular-nums">{threads.length}</span>
      </div>

      {threads.length === 0 ? (
        <div className="border border-dashed border-[#CBD5E1] rounded-xl p-4 text-xs text-[#64748B] leading-relaxed">
          No saved threads yet. Generate a travel plan to store its checkpoint here for future edits.
        </div>
      ) : (
        <div className="space-y-1.5">
          {threads.map((item) => {
            const isActive = item.threadId === activeThreadId;
            return (
              <div
                key={item.threadId}
                className={`group rounded-lg border transition-colors ${
                  isActive
                    ? 'border-[#0F5257] bg-[#0F5257]/[0.05]'
                    : 'border-transparent hover:border-[#E2E8F0] hover:bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-1 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onOpen(item.threadId)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-[#0F172A] truncate">{item.title}</p>
                    <p className="text-xs text-[#64748B] tabular-nums mt-0.5 truncate">
                      {formatCurrency(item.estimatedTotal, item.currency)} · v{item.checkpointCount}
                    </p>
                    <p className="text-[11px] font-mono text-[#94A3B8] mt-0.5 truncate">
                      {item.threadId}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.threadId)}
                    aria-label={`Delete ${item.title}`}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-[#94A3B8] hover:text-[#DC2626] transition-opacity shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
