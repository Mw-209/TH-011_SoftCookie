import { describe, it, expect } from "vitest";
import { parseEventListFilter } from "../../src/services/event.service.js";
import { ApiError } from "../../src/lib/errors.js";

describe("TEST-63 [UNIT-10]: parseEventListFilter validation and normalization (FR-12, AC-39)", () => {
  it("returns an empty filter for empty or whitespace-only query parameters", () => {
    expect(parseEventListFilter({})).toEqual({});
    expect(parseEventListFilter({ search: "   ", category: "", sort: "" })).toEqual({});
    expect(parseEventListFilter({ category: "ALL", availability: "all" })).toEqual({
      onlyAvailable: false,
    });
  });

  it("normalizes search, category, onlyAvailable, availability, and sort parameters", () => {
    expect(
      parseEventListFilter({
        search: "  Docker  ",
        category: "data_ai",
        onlyAvailable: "true",
        sort: "startAt_desc",
      })
    ).toEqual({
      search: "Docker",
      category: "DATA_AI",
      onlyAvailable: true,
      sort: "startAt_desc",
    });

    expect(
      parseEventListFilter({
        availability: "open",
        sort: "createdAt_desc",
      })
    ).toEqual({
      onlyAvailable: true,
      sort: "createdAt_desc",
    });
  });

  it("throws ApiError validation for invalid category, availability, or sort", () => {
    expect(() => parseEventListFilter({ category: "SPORTS" })).toThrow(ApiError);
    expect(() => parseEventListFilter({ onlyAvailable: "yesplease" })).toThrow(ApiError);
    expect(() => parseEventListFilter({ sort: "capacity_desc" })).toThrow(ApiError);
  });
});
