export type SatisfactionCohortResponse = {
  cohortDate: string;
  rating: "positive" | "negative";
};

export function aggregateSatisfactionByCohort(responses: readonly SatisfactionCohortResponse[]): {
  positive: number;
  negative: number;
  daily: Map<string, { positive: number; negative: number }>;
} {
  let positive = 0;
  let negative = 0;
  const daily = new Map<string, { positive: number; negative: number }>();

  for (const response of responses) {
    const counts = daily.get(response.cohortDate) ?? { positive: 0, negative: 0 };
    if (response.rating === "positive") {
      positive += 1;
      counts.positive += 1;
    } else {
      negative += 1;
      counts.negative += 1;
    }
    daily.set(response.cohortDate, counts);
  }

  return { positive, negative, daily };
}
