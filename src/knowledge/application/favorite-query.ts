import type { LibraryResource } from "./library-query";
import type { FavoriteState } from "@/knowledge/domain/favorite";

export function favoriteResourceIdSet(favorites: FavoriteState[]): Set<string> {
  return new Set(favorites.map((favorite) => favorite.resourceId));
}

export function filterResourcesByFavorites(
  resources: LibraryResource[],
  favorites: FavoriteState[],
  favoritesOnly: boolean
): LibraryResource[] {
  if (!favoritesOnly) return resources;
  const favoriteIds = favoriteResourceIdSet(favorites);
  return resources.filter((resource) => favoriteIds.has(resource.id));
}
