const DEFAULTS = {
  minDurationSeconds: 300,  // 5 minutes
  minUserTurns: 5,
  minToolCalls: 10,
  alwaysIfPr: true,
};

export function meetsSummaryThreshold(session, config = {}) {
  const cfg = { ...DEFAULTS, ...config };
  const duration = session.duration_seconds || 0;
  const turns = session.user_turn_count || 0;
  const toolCalls = session.tool_call_count || 0;
  const hasPr = (session.pr_count || 0) > 0;

  if (duration < cfg.minDurationSeconds) return false;

  return (
    turns >= cfg.minUserTurns ||
    toolCalls >= cfg.minToolCalls ||
    (cfg.alwaysIfPr && hasPr)
  );
}
