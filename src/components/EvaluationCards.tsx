import React from 'react';
import {
  Activity,
  Check,
  Crown,
  Minus,
  Plus,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  DIFFICULTY_TABLE,
  MonthlyEvaluationRecord,
  TaskDifficulty,
  WeeklyEvaluationRecord,
} from '../lib/systemEngine';

const RANK_ORDER: TaskDifficulty[] = ['E', 'D', 'C', 'B', 'A', 'S'];

interface MonthlyStatusWindowCardProps {
  record: MonthlyEvaluationRecord;
  onAcceptBossQuest: (record: MonthlyEvaluationRecord) => Promise<void>;
  onDismiss?: () => void;
  compact?: boolean;
}

export const MonthlyStatusWindowCard: React.FC<MonthlyStatusWindowCardProps> = ({
  record,
  onAcceptBossQuest,
  onDismiss,
  compact = false,
}) => {
  const { stats, aiResult } = record;

  const trendConfig =
    aiResult.trend === 'up'
      ? {
          label: 'TREND: UP',
          Icon: TrendingUp,
          cls: 'border-emerald-400/50 bg-emerald-950/40 text-emerald-300',
        }
      : aiResult.trend === 'down'
        ? {
            label: 'TREND: DOWN',
            Icon: TrendingDown,
            cls: 'border-rose-400/50 bg-rose-950/40 text-rose-300',
          }
        : {
            label: 'TREND: FLAT',
            Icon: Minus,
            cls: 'border-sky-400/50 bg-sky-950/40 text-sky-300',
          };

  const TrendIcon = trendConfig.Icon;
  const levelDeltaSign =
    stats.levelChange.delta > 0 ? `+${stats.levelChange.delta}` : `${stats.levelChange.delta}`;

  return (
    <div className="system-panel-active rounded-2xl p-5 sm:p-6 space-y-4 border border-sky-400/40 shadow-[0_0_28px_-10px_rgba(56,189,248,0.45)]">
      {/* Window Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-purple-500/25">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs font-mono uppercase tracking-wider text-sky-300 font-semibold">
              Monthly Status Window
            </span>
            <span className="text-xs font-mono text-purple-300">
              · {stats.monthLabel}
            </span>
          </div>
          <p className="text-[11px] font-mono text-slate-400">
            Compiled {record.generatedDate} · Period {stats.monthKey}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-mono font-semibold ${trendConfig.cls}`}
          >
            <TrendIcon className="w-3.5 h-3.5" />
            <span>{trendConfig.label}</span>
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss Monthly Status Window"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* System Assessment */}
      <p className="text-xs sm:text-sm font-mono text-sky-100 leading-relaxed">
        {aiResult.assessment}
      </p>

      {/* Diagnostic Readout */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 space-y-1">
          <p className="font-mono uppercase tracking-wider text-[10px] text-emerald-300">
            Strongest Area
          </p>
          <p className="text-slate-100 font-medium">{aiResult.strongest_area}</p>
        </div>
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3 space-y-1">
          <p className="font-mono uppercase tracking-wider text-[10px] text-rose-300">
            Weakest Area
          </p>
          <p className="text-slate-100 font-medium">{aiResult.weakest_area}</p>
        </div>
        <div className="rounded-xl border border-purple-500/35 bg-purple-950/25 p-3 space-y-1">
          <p className="font-mono uppercase tracking-wider text-[10px] text-purple-300">
            Next Month Focus
          </p>
          <p className="text-slate-100 font-medium">{aiResult.next_month_focus}</p>
        </div>
      </div>

      {/* Deterministic Numeric Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
          <p className="text-slate-400">XP Gained / Lost</p>
          <p className="font-mono font-bold tabular-nums text-slate-100">
            <span className="text-emerald-300">+{stats.xpGained}</span>
            <span className="text-slate-500 mx-1">/</span>
            <span className="text-rose-400">-{stats.xpLost}</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
          <p className="text-slate-400">Level / Rank</p>
          <p className="font-mono font-bold tabular-nums text-sky-300">
            Lv {stats.levelChange.startLevel}→{stats.levelChange.endLevel} ({levelDeltaSign})
          </p>
          <p className="text-[11px] font-mono text-purple-300">
            {stats.levelChange.startRank} → {stats.levelChange.endRank}-Rank
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
          <p className="text-slate-400">Best Streak</p>
          <p className="font-mono font-bold tabular-nums text-slate-100">
            {stats.bestStreak}d
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
          <p className="text-slate-400">Penalty Dimensions</p>
          <p className="font-mono font-bold tabular-nums text-rose-300 flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>{stats.penaltyDimensionsEntered}</span>
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1">
          <p className="text-slate-400">Goals</p>
          <p className="font-mono font-bold tabular-nums text-slate-100">
            {stats.goalsCompleted} Done · {stats.goalsStalled} Stalled
          </p>
        </div>
      </div>

      {/* Rank Breakdown + Weekly Completion Rates */}
      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-2.5">
            <p className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Quests Completed vs Missed by Rank
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center font-mono text-xs">
              {RANK_ORDER.map((rank) => {
                const pair = stats.questsByRank?.[rank] ?? { completed: 0, missed: 0 };
                return (
                  <div
                    key={rank}
                    className="rounded-lg border border-slate-800/90 bg-slate-900/70 py-2 px-1.5 space-y-0.5"
                  >
                    <p className="text-sky-300 font-bold">{rank}</p>
                    <p className="tabular-nums text-[11px]">
                      <span className="text-emerald-300">{pair.completed}</span>
                      <span className="text-slate-600 mx-0.5">/</span>
                      <span className="text-rose-400">{pair.missed}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 space-y-2">
            <p className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Weekly Completion Rates
            </p>
            <div className="space-y-1.5">
              {stats.weeklyCompletionRates.map((wk, idx) => (
                <div key={`${wk.weekLabel}_${idx}`} className="flex items-center gap-3 text-xs">
                  <span className="w-32 text-slate-300 truncate shrink-0">{wk.weekLabel}</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                    <div
                      className="h-full system-gradient-bar"
                      style={{ width: `${wk.ratePct}%` }}
                    />
                  </div>
                  <span className="w-20 text-right font-mono tabular-nums text-sky-300 shrink-0">
                    {wk.completed}/{wk.total} ({wk.ratePct}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Boss Quest Directive */}
      <div className="rounded-xl border border-purple-500/45 bg-purple-950/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Crown className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-purple-300">
              Monthly Boss Quest · S-Rank (+{DIFFICULTY_TABLE.S.baseXp} XP)
            </p>
            <p className="text-sm font-semibold text-slate-100 break-words">
              {aiResult.boss_quest.title}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={record.bossQuestAdded}
          onClick={() => void onAcceptBossQuest(record)}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
            record.bossQuestAdded
              ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 cursor-default'
              : 'system-btn-primary cursor-pointer'
          }`}
        >
          {record.bossQuestAdded ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Boss Quest Active</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              <span>Accept Boss Quest</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

interface WeeklyEvaluationCardProps {
  record: WeeklyEvaluationRecord;
  onAcceptBossQuest: (record: WeeklyEvaluationRecord) => Promise<void>;
  onDismiss?: () => void;
}

export const WeeklyEvaluationCard: React.FC<WeeklyEvaluationCardProps> = ({
  record,
  onAcceptBossQuest,
  onDismiss,
}) => {
  const { stats, aiResult } = record;

  return (
    <div className="rounded-2xl border border-purple-400/40 bg-slate-950/80 p-5 space-y-3.5 shadow-[0_0_24px_-10px_rgba(168,85,247,0.45)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-xs font-mono uppercase tracking-wider text-purple-300 font-semibold">
            Sunday Weekly Evaluation · {stats.weekKey}
          </span>
          <p className="text-xs font-mono text-slate-400 mt-0.5 tabular-nums">
            Completion: <span className="text-sky-300">{stats.completionRatePct}%</span>
            <span className="mx-1.5">·</span>
            Best Streak: <span className="text-slate-200">{stats.bestStreak}d</span>
            <span className="mx-1.5">·</span>
            Weakest Category: <span className="text-rose-300">{stats.weakestCategory}</span>
          </p>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss weekly evaluation"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="text-xs sm:text-sm font-mono text-sky-100 leading-relaxed">
        {aiResult.assessment}
      </p>

      {stats.restructuredGoals && stats.restructuredGoals.length > 0 && (
        <div className="rounded-xl border border-sky-400/35 bg-sky-950/25 p-3.5 space-y-2">
          <p className="text-[11px] font-mono uppercase tracking-wider text-sky-300 font-semibold">
            Auto-Restructured Long-Term Goals
          </p>
          <div className="space-y-1.5">
            {stats.restructuredGoals.map((g) => (
              <div
                key={g.goalId}
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200 rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-100 truncate">{g.goalTitle}</p>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {g.missedCount} missed · {g.movedTaskCount} task{g.movedTaskCount === 1 ? '' : 's'} rebalanced
                  </p>
                </div>
                <span
                  className={`font-mono text-[11px] px-2 py-0.5 rounded border shrink-0 ${
                    g.extendedDays > 0
                      ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                      : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                  }`}
                >
                  {g.extendedDays > 0
                    ? `Extended +${g.extendedDays}d (${g.targetEndDate})`
                    : `On track (${g.targetEndDate})`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-purple-500/40 bg-purple-950/25 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <Crown className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-wider text-purple-300">
              Weekly Boss Quest · S-Rank (+{DIFFICULTY_TABLE.S.baseXp} XP)
            </p>
            <p className="text-sm font-semibold text-slate-100 break-words">
              {aiResult.boss_quest.title}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={record.bossQuestAdded}
          onClick={() => void onAcceptBossQuest(record)}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
            record.bossQuestAdded
              ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 cursor-default'
              : 'system-btn-primary cursor-pointer'
          }`}
        >
          {record.bossQuestAdded ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Boss Quest Active</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              <span>Accept Boss Quest</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
