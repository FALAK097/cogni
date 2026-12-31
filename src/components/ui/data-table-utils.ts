export type AriaSortValue = "ascending" | "descending" | "none";

export function getAriaSort(sorted: false | "asc" | "desc"): AriaSortValue {
  if (sorted === "asc") return "ascending";
  if (sorted === "desc") return "descending";
  return "none";
}
