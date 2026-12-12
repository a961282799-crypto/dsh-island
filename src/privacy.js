// Only pass status across the process boundary when task content is hidden.
// Never mutate the cached activity or ledger: a later settings change must be reversible.
export function statusOnly({ state, activeCount, started, ended }) {
  return { state, activeCount, started, ended, stoppable: false, sessions: [], questions: [], approvals: [], chat: null };
}

export function aggregateStats({ range, from, to, byHour, totals, buckets, scanned }) {
  return { range, from, to, byHour, totals, buckets, scanned, models: [], sessions: [], private: true };
}
