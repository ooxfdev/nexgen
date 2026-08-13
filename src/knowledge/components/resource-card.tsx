import Link from "next/link";
import { Badge } from "@/core/ui/badge";
import { Card } from "@/core/ui/card";
import { Icon } from "@/core/ui/icon";

export type ResourceCardResource = {
  id: string;
  title: string;
  description: string | null;
  originalCreator: string | null;
  coverUrl: string | null;
  category: { name: string } | null;
  tags: Array<{ slug: string; name: string }>;
};

export function ResourceCard({
  resource,
  typeLabel,
  openLabel,
  readLaterLabel,
  favoriteLabel
}: {
  resource: ResourceCardResource;
  typeLabel: string;
  openLabel: string;
  readLaterLabel?: string;
  favoriteLabel?: string;
}) {
  return (
    <Card className="group overflow-hidden transition hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-card)]">
      <Link
        href={`/library/${resource.id}`}
        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--focus-ring)]"
      >
        <div className="relative aspect-[16/10] overflow-hidden border-b border-[var(--border)] bg-[var(--surface-raised)]">
          {resource.coverUrl ? (
            // Covers are metadata controlled by the curated Knowledge workflow.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resource.coverUrl}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="grid h-full place-items-center bg-[radial-gradient(circle_at_25%_20%,color-mix(in_srgb,var(--accent)_16%,transparent),transparent_42%),linear-gradient(145deg,var(--surface-raised),var(--surface))]">
              <div className="grid h-14 w-14 place-items-center rounded-[var(--radius-lg)] border border-[color-mix(in_srgb,var(--accent)_18%,transparent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] text-[var(--accent)]">
                <Icon name="book" size={24} />
              </div>
            </div>
          )}
          <div className="absolute left-3 top-3 flex flex-wrap gap-2">
            <Badge>{typeLabel}</Badge>
            {resource.category ? <Badge tone="info">{resource.category.name}</Badge> : null}
            {readLaterLabel ? <Badge tone="positive">{readLaterLabel}</Badge> : null}
            {favoriteLabel ? <Badge tone="info">{favoriteLabel}</Badge> : null}
          </div>
        </div>

        <div className="p-4 md:p-5">
          <h2 className="line-clamp-2 text-base font-semibold tracking-[-.02em] text-[var(--text)]">
            {resource.title}
          </h2>
          {resource.originalCreator ? (
            <p className="mt-1 truncate text-xs text-[var(--text-subtle)]">
              {resource.originalCreator}
            </p>
          ) : null}
          {resource.description ? (
            <p className="mt-3 line-clamp-2 text-sm leading-6 text-[var(--text-muted)]">
              {resource.description}
            </p>
          ) : null}

          {resource.tags.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {resource.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag.slug}
                  className="rounded-full border border-[var(--border)] bg-[var(--surface-raised)] px-2 py-1 text-[10px] font-medium text-[var(--text-muted)]"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs font-semibold text-[var(--accent)]">
            <span>{openLabel}</span>
            <Icon name="arrow" size={15} />
          </div>
        </div>
      </Link>
    </Card>
  );
}
