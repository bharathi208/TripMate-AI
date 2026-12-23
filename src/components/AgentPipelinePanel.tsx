import { ArrowRight, Check, Clock, Loader2 } from 'lucide-react';
import type { AgentNodeRecord, CheckpointSnapshot, ThreadSession } from '../types/travel.ts';

export interface LiveNodeState {
  node: AgentNodeRecord['node'];
  label: string;
  description: string;
  status: 'idle' | 'running' | 'completed' | 'error';
  record?: AgentNodeRecord;
}

const ORDERED_NODES: Array<{
  node: AgentNodeRecord['node'];
  step: string;
  label: string;
  role: string;
}> = [
  {
    node: 'intake_agent',
    step: '01',
    label: 'Intake & Parser',
    role: 'Validates natural-language prompt into structured dates, budget, and constraints',
  },
  {
    node: 'flight_agent',
    step: '02',
    label: 'Flight Research',
    role: 'Searches airlines, routing, durations, and round-trip fares via web grounding',
  },
  {
    node: 'hotel_agent',
    step: '03',
    label: 'Hotel Research',
    role: 'Identifies neighborhood stays matched to budget tier and travel style',
  },
  {
    node: 'itinerary_agent',
    step: '04',
    label: 'Itinerary Planner',
    role: 'Clusters nearby sites into realistic morning, afternoon, and evening slots',
  },
  {
    node: 'synthesizer_agent',
    step: '05',
    label: 'Budget & Synthesis',
    role: 'Reconciles itemized totals and drafts practical guidance and trade-offs',
  },
];

interface AgentPipelinePanelProps {
  thread: ThreadSession | null;
  liveNodes: LiveNodeState[];
  isRunning: boolean;
  selectedVersion: number | null;
  onSelectVersion: (version: number) => void;
  activeCheckpoint: CheckpointSnapshot | null;
}

export function AgentPipelinePanel({
  thread,
  liveNodes,
  isRunning,
  selectedVersion,
  onSelectVersion,
  activeCheckpoint,
}: AgentPipelinePanelProps) {
  const traceMap = new Map<string, AgentNodeRecord>();
  if (activeCheckpoint) {
    for (const rec of activeCheckpoint.nodeTrace) {
      traceMap.set(rec.node, rec);
    }
  }
  const liveMap = new Map<string, LiveNodeState>();
  for (const state of liveNodes) {
    liveMap.set(state.node, state);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#E2E8F0] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#64748B]">
            Directed multi-agent workflow · Shared state graph
          </p>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
            Execution Trace & Checkpoints
          </h2>
        </div>
        {thread && (
          <div className="flex items-center gap-3 text-xs text-[#475569] font-mono tabular-nums">
            <span>Thread: {thread.threadId}</span>
            <span aria-hidden="true">·</span>
            <span>{thread.checkpoints.length} saved checkpoint(s)</span>
          </div>
        )}
      </div>

      {/* Horizontal visual state graph diagram */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 overflow-x-auto">
        <div className="min-w-[760px] grid grid-cols-[1fr_auto_1.25fr_auto_1fr_auto_1fr] items-center gap-3">
          {/* Intake */}
          <GraphNodeBox
            step="01"
            label="Intake & Parser"
            state={getNodeStatus('intake_agent', isRunning, liveMap, traceMap)}
          />
          <ArrowRight className="w-4 h-4 text-[#94A3B8] mx-auto" aria-hidden="true" />
          {/* Parallel Research */}
          <div className="space-y-3">
            <GraphNodeBox
              step="02"
              label="Flight Research"
              state={getNodeStatus('flight_agent', isRunning, liveMap, traceMap)}
            />
            <GraphNodeBox
              step="03"
              label="Hotel Research"
              state={getNodeStatus('hotel_agent', isRunning, liveMap, traceMap)}
            />
          </div>
          <ArrowRight className="w-4 h-4 text-[#94A3B8] mx-auto" aria-hidden="true" />
          {/* Itinerary */}
          <GraphNodeBox
            step="04"
            label="Itinerary Planner"
            state={getNodeStatus('itinerary_agent', isRunning, liveMap, traceMap)}
          />
          <ArrowRight className="w-4 h-4 text-[#94A3B8] mx-auto" aria-hidden="true" />
          {/* Synthesizer */}
          <GraphNodeBox
            step="05"
            label="Budget & Synthesis"
            state={getNodeStatus('synthesizer_agent', isRunning, liveMap, traceMap)}
          />
        </div>
        <p className="mt-4 text-xs text-[#64748B]">
          Nodes 02 and 03 run in parallel with live web search grounding before passing shared travel state downstream to itinerary scheduling and deterministic budget reconciliation.
        </p>
      </div>

      {/* Checkpoint version selector */}
      {thread && thread.checkpoints.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Saved Checkpoint History
            </h3>
            <span className="text-xs text-[#64748B]">
              Select any version to inspect its itinerary, budget, and node trace
            </span>
          </div>
          <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
            {thread.checkpoints.map((ckpt) => {
              const isSelected = (selectedVersion ?? thread.latest.version) === ckpt.version;
              return (
                <button
                  key={ckpt.checkpointId}
                  type="button"
                  onClick={() => onSelectVersion(ckpt.version)}
                  className={`w-full text-left px-5 py-4 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                    isSelected ? 'bg-[#0F5257]/[0.05]' : 'hover:bg-[#F8F9FA]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#475569]">
                      <span className={`font-mono ${isSelected ? 'text-[#0F5257] font-semibold' : ''}`}>
                        v{ckpt.version}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ckpt.kind === 'initial_plan' ? 'Initial plan' : 'Refinement'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[#64748B]">{ckpt.checkpointId}</span>
                      {isSelected && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0F5257] font-semibold">Viewing</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-[#0F172A] truncate max-w-2xl">
                      {ckpt.triggerPrompt}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#64748B] font-mono tabular-nums shrink-0">
                    <span>
                      {ckpt.budget.currency} {ckpt.budget.estimatedTotal.toLocaleString()}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {new Date(ckpt.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Detailed per-node log table */}
      <div className="space-y-3">
        <h3 className="font-display text-base font-semibold text-[#0F172A]">
          Node Execution Details
        </h3>
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8F9FA] text-xs font-medium text-[#475569]">
                  <th className="py-3 px-4 w-16">Step</th>
                  <th className="py-3 px-4 w-44">Agent</th>
                  <th className="py-3 px-4 w-28">State</th>
                  <th className="py-3 px-4">Output Summary</th>
                  <th className="py-3 px-4 text-right w-24">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {ORDERED_NODES.map((meta) => {
                  const live = liveMap.get(meta.node);
                  const record = live?.record ?? traceMap.get(meta.node);
                  const status = getNodeStatus(meta.node, isRunning, liveMap, traceMap);
                  return (
                    <tr key={meta.node} className="align-top">
                      <td className="py-3.5 px-4 font-mono text-xs text-[#64748B] tabular-nums">
                        {meta.step}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                        {meta.label}
                      </td>
                      <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                        {status === 'completed' && (
                          <span className="inline-flex items-center gap-1.5 text-[#15803D] font-medium">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Done
                          </span>
                        )}
                        {status === 'running' && (
                          <span className="inline-flex items-center gap-1.5 text-[#0F5257] font-medium">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            Running
                          </span>
                        )}
                        {status === 'error' && (
                          <span className="text-[#DC2626] font-medium">Error</span>
                        )}
                        {status === 'idle' && (
                          <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            Ready
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-[#475569] leading-relaxed">
                        {record?.summary ?? live?.description ?? meta.role}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                        {record ? `${(record.durationMs / 1000).toFixed(1)}s` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Message thread preview */}
      {thread && thread.messages.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Session Conversation History
          </h3>
          <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0]">
            {thread.messages.map((msg) => (
              <div key={msg.id} className="px-5 py-4 space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#64748B]">
                  <span className="font-medium text-[#0F172A]">
                    {msg.role === 'user' ? 'Traveler' : 'TripMate AI'}
                  </span>
                  {msg.checkpointVersion && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">Checkpoint v{msg.checkpointVersion}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-sm text-[#334155] leading-relaxed max-w-[75ch]">
                  {msg.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function getNodeStatus(
  node: AgentNodeRecord['node'],
  isRunning: boolean,
  liveMap: Map<string, LiveNodeState>,
  traceMap: Map<string, AgentNodeRecord>
): LiveNodeState['status'] {
  if (isRunning) {
    return liveMap.get(node)?.status ?? 'idle';
  }
  const rec = traceMap.get(node);
  if (rec) return rec.status === 'completed' ? 'completed' : 'error';
  return liveMap.get(node)?.status ?? 'idle';
}

function GraphNodeBox({
  step,
  label,
  state,
}: {
  step: string;
  label: string;
  state: LiveNodeState['status'];
}) {
  const borderClass =
    state === 'running'
      ? 'border-[#0F5257] bg-[#0F5257]/[0.05]'
      : state === 'completed'
        ? 'border-[#CBD5E1] bg-white'
        : state === 'error'
          ? 'border-[#FCA5A5] bg-[#FEF2F2]'
          : 'border-[#E2E8F0] bg-[#F8F9FA]';

  return (
    <div className={`border rounded-lg px-4 py-3 transition-colors ${borderClass}`}>
      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] font-mono">
        <span>{step}</span>
        {state === 'completed' && <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />}
        {state === 'running' && (
          <Loader2 className="w-3.5 h-3.5 text-[#0F5257] animate-spin" aria-hidden="true" />
        )}
      </div>
      <div className="mt-1 text-sm font-semibold text-[#0F172A] whitespace-nowrap">{label}</div>
    </div>
  );
}
