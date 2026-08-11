import type { LibraryResource } from "./library-query";
import {
  isReadLaterStatus,
  type ReadLaterState,
  type ReadLaterStatus
} from "../domain/read-later";

export type ReadLaterLibraryFilters = {
  view: "all" | "saved";
  status?: ReadLaterStatus;
};

type QueryInput = Record<string, string | string[] | undefined>;

export function normalizeReadLaterLibraryFilters(
  input: QueryInput
): ReadLaterLibraryFilters {
  const view = first(input.view) === "saved" ? "saved" : "all";
  const statusValue = first(input.readStatus);
  const status = view === "saved" && isReadLaterStatus(statusValue)
    ? statusValue
    : undefined;
  return { view, status };
}

export function filterResourcesByReadLater(
  resources: LibraryResource[],
  states: ReadLaterState[],
  filters: ReadLaterLibraryFilters
): LibraryResource[] {
  if (filters.view === "all") return resources;
  const byResource = readLaterStateMap(states);

  return resources.filter((resource) => {
    const state = byResource.get(resource.id);
    if (!state) return false;
    if (filters.status) return state.status === filters.status;
    return state.status !== "archived";
  });
}

export function readLaterStateMap(states: ReadLaterState[]) {
  return new Map(states.map((state) => [state.resourceId, state]));
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
