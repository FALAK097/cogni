export function getAgentTestSuiteVersion(cases: readonly { id: string; updatedAt: string }[]) {
  return JSON.stringify(
    [...cases]
      .map(({ id, updatedAt }) => [id, updatedAt] as const)
      .sort(([leftId], [rightId]) => leftId.localeCompare(rightId)),
  );
}
