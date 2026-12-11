import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchEvents,
  SKILL_CATEGORIES,
  SKILL_CATEGORY_LABELS,
  type EventListFilters,
  type EventSortOption,
  type EventSummary,
  type SkillCategory,
} from "../api/events";
import SeatBadge from "../components/SeatBadge";
import ClockIcon from "../components/ClockIcon";
import MapPinIcon from "../components/MapPinIcon";
import DeadlineChip from "../components/DeadlineChip";
import { formatEventDateRange, formatTimeRange } from "../lib/datetime";

export default function EventCatalogPage() {
  const [events, setEvents] = useState<EventSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState<SkillCategory | "">("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [sort, setSort] = useState<EventSortOption>("startAt_asc");

  useEffect(() => {
    if (searchInput === "") {
      setDebouncedSearch("");
      return;
    }

    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 150);

    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    const filters: EventListFilters = {};

    if (debouncedSearch.trim()) {
      filters.search = debouncedSearch.trim();
    }
    if (category) {
      filters.category = category;
    }
    if (onlyAvailable) {
      filters.onlyAvailable = true;
    }
    if (sort !== "startAt_asc") {
      filters.sort = sort;
    }

    fetchEvents(filters)
      .then((data) => {
        if (active) {
          setError(null);
          setEvents(data);
        }
      })
      .catch(() => {
        if (active) {
          setError(
            "We could not load events right now. Please refresh and try again."
          );
        }
      });

    return () => {
      active = false;
    };
  }, [debouncedSearch, category, onlyAvailable, sort]);

  const hasActiveFilters = Boolean(
    debouncedSearch.trim() || category || onlyAvailable || sort !== "startAt_asc"
  );

  function clearFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setCategory("");
    setOnlyAvailable(false);
    setSort("startAt_asc");
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="mb-1 text-2xl font-bold text-cookie-cocoa">
        Events
      </h1>
      <p className="mb-6 text-sm text-cookie-cocoa/80">
        Published university skill-building events. Search by keyword, filter by
        skill category or seat availability, and sort by schedule.
      </p>

      <section
        aria-label="Filter and sort events"
        className="mb-6 rounded-lg border border-cookie-border bg-cookie-surface p-4 shadow-sm"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-2">
            <label
              htmlFor="catalog-search"
              className="mb-1 block text-xs font-medium text-cookie-cocoa"
            >
              Search Events
            </label>
            <input
              id="catalog-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search title, location, or code..."
              className="w-full rounded border border-cookie-border bg-white px-3 py-2 text-sm text-cookie-cocoa placeholder:text-cookie-cocoa/50 focus:border-cookie-caramel focus:outline-none focus:ring-1 focus:ring-cookie-caramel"
            />
          </div>

          <div>
            <label
              htmlFor="catalog-category"
              className="mb-1 block text-xs font-medium text-cookie-cocoa"
            >
              Skill Category
            </label>
            <select
              id="catalog-category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as SkillCategory | "")
              }
              className="w-full rounded border border-cookie-border bg-white px-3 py-2 text-sm text-cookie-cocoa focus:border-cookie-caramel focus:outline-none focus:ring-1 focus:ring-cookie-caramel"
            >
              <option value="">All Categories</option>
              {SKILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {SKILL_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="catalog-sort"
              className="mb-1 block text-xs font-medium text-cookie-cocoa"
            >
              Sort By
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as EventSortOption)}
              className="w-full rounded border border-cookie-border bg-white px-3 py-2 text-sm text-cookie-cocoa focus:border-cookie-caramel focus:outline-none focus:ring-1 focus:ring-cookie-caramel"
            >
              <option value="startAt_asc">Soonest First</option>
              <option value="startAt_desc">Latest First</option>
              <option value="createdAt_desc">Newest Published</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-cookie-border/60 pt-3">
          <label
            htmlFor="catalog-only-available"
            className="inline-flex cursor-pointer items-center gap-2 text-sm text-cookie-cocoa"
          >
            <input
              id="catalog-only-available"
              type="checkbox"
              checked={onlyAvailable}
              onChange={(event) => setOnlyAvailable(event.target.checked)}
              className="h-4 w-4 rounded border-cookie-border text-cookie-caramel focus:ring-cookie-caramel"
            />
            <span>Available seats only</span>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-cookie-caramel hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded border border-cookie-errorText/30 bg-cookie-errorBg px-4 py-3 text-sm font-medium text-cookie-errorText"
        >
          {error}
        </div>
      )}

      {!error && events === null && (
        <p role="status" className="text-sm text-cookie-cocoa/80">
          Loading events...
        </p>
      )}

      {!error && events?.length === 0 && !hasActiveFilters && (
        <div className="rounded-lg border border-cookie-border bg-cookie-surface p-8 text-center shadow-sm">
          <p className="font-medium text-cookie-cocoa">No events yet</p>
          <p className="mt-1 text-sm text-cookie-cocoa/80">
            Published events will appear here once an organizer creates one.
          </p>
        </div>
      )}

      {!error && events?.length === 0 && hasActiveFilters && (
        <div className="rounded-lg border border-cookie-border bg-cookie-surface p-8 text-center shadow-sm">
          <p className="font-medium text-cookie-cocoa">No matching events</p>
          <p className="mt-1 text-sm text-cookie-cocoa/80">
            Try adjusting your search keyword or filters to see available events.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 rounded bg-cookie-caramel px-4 py-2 text-sm font-medium text-white hover:bg-cookie-cocoa"
          >
            Clear filters
          </button>
        </div>
      )}

      {!error && events && events.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {events.map((event) => (
            <li
              key={event.id}
              className="flex flex-col rounded-lg border border-cookie-border bg-cookie-surface p-5 shadow-sm"
            >
              {/* Primary block: what, when, where, and whether seats are left. */}
              <div className="mb-2 flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold text-cookie-cocoa">
                  <Link
                    to={`/events/${event.id}`}
                    className="hover:text-cookie-caramel hover:underline"
                  >
                    {event.title}
                  </Link>
                </h2>
                <DeadlineChip
                  registrationDeadline={event.registrationDeadline}
                  className="mt-0.5"
                />
              </div>

              <p className="text-sm font-semibold text-cookie-caramel">
                {formatEventDateRange(event.startAt, event.endAt)}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-cookie-cocoa">
                <ClockIcon className="text-cookie-cocoa/70" />
                {formatTimeRange(event.startAt, event.endAt)}
              </p>

              <p className="mb-4 mt-1 flex items-start gap-1.5 text-sm text-cookie-cocoa/80">
                <MapPinIcon className="mt-0.5 text-cookie-cocoa/60" />
                <span>{event.location}</span>
              </p>

              <div className="mb-4">
                <SeatBadge
                  remainingSeats={event.remainingSeats}
                  capacity={event.capacity}
                />
              </div>

              {/* Secondary block: reference details, kept quiet at the bottom.
                  Organizer and registration deadline live on the detail view. */}
              <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-cookie-border pt-3 text-xs text-cookie-cocoa/70">
                <span className="font-mono">{event.eventCode}</span>
                <span aria-hidden="true">·</span>
                <span>{SKILL_CATEGORY_LABELS[event.skillCategory]}</span>
                <span aria-hidden="true">·</span>
                <span>{event.skillHours} skill hours</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
