"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/core/ui/button";

export type FavoriteLabels = {
  add: string;
  adding: string;
  remove: string;
  removing: string;
  saved: string;
  unavailable: string;
  mutationFailed: string;
  retry: string;
};

type FavoriteMutation = "favorite" | "unfavorite";

export function FavoriteControl({
  resourceId,
  initialFavorited,
  initialAvailable,
  labels
}: {
  resourceId: string;
  initialFavorited: boolean;
  initialAvailable: boolean;
  labels: FavoriteLabels;
}) {
  const router = useRouter();
  const [favorited, setFavorited] = useState(initialFavorited);
  const [available, setAvailable] = useState(initialAvailable);
  const [pending, setPending] = useState(false);
  const [failedMutation, setFailedMutation] = useState<FavoriteMutation | null>(null);

  async function mutate(action: FavoriteMutation) {
    setPending(true);
    setFailedMutation(null);

    try {
      const response = await fetch(
        `/api/knowledge/resources/${encodeURIComponent(resourceId)}/favorite`,
        {
          method: action === "favorite" ? "POST" : "DELETE",
          credentials: "same-origin",
          cache: "no-store",
          headers: { accept: "application/json" }
        }
      );

      if (!response.ok) throw new Error("FAVORITE_MUTATION_FAILED");

      const payload = (await response.json()) as { favorited?: unknown };
      const expected = action === "favorite";
      if (payload.favorited !== expected) {
        throw new Error("FAVORITE_INVALID_RESPONSE");
      }

      setFavorited(expected);
      setAvailable(true);
      router.refresh();
    } catch {
      setFailedMutation(action);
    } finally {
      setPending(false);
    }
  }

  if (!available) {
    return (
      <div>
        <p className="text-xs leading-5 text-[var(--text-muted)]" role="status">
          {labels.unavailable}
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => router.refresh()}
        >
          {labels.retry}
        </Button>
      </div>
    );
  }

  return (
    <div>
      <Button
        type="button"
        variant={favorited ? "secondary" : "primary"}
        className="w-full"
        disabled={pending}
        aria-pressed={favorited}
        onClick={() => void mutate(favorited ? "unfavorite" : "favorite")}
      >
        {pending
          ? favorited
            ? labels.removing
            : labels.adding
          : favorited
            ? labels.remove
            : labels.add}
      </Button>

      {favorited ? (
        <p className="mt-2 text-xs text-[var(--text-muted)]" aria-live="polite">
          {labels.saved}
        </p>
      ) : null}

      {failedMutation ? (
        <div className="mt-3 flex flex-wrap items-center gap-2" role="alert">
          <span className="text-xs text-[var(--danger)]">{labels.mutationFailed}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() => void mutate(failedMutation)}
          >
            {labels.retry}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
