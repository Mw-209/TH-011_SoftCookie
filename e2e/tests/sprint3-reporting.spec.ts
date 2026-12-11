import { test, expect, type Page } from "@playwright/test";

/**
 * TEST-65 [E2E-11] — AC-35..AC-39 (Sprint 3 Final: F-08 Reporting & Filtering)
 *
 * Verifies:
 * 1. Participant catalog search, category filter, availability toggle, empty state, and filter reset.
 * 2. Organizer attendance summary metrics card on the roster after participant registration and check-in.
 */
const ORGANIZER_EMAIL = "organizer1@university.edu";
const STUDENT1_EMAIL = "student1@university.edu";
const STUDENT2_EMAIL = "student2@university.edu";
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD ?? "";

const EVENT1_CODE = "EVT-2026-0001";
const EVENT3_CODE = "EVT-2026-0003";

test.beforeAll(() => {
  if (!DEMO_PASSWORD || DEMO_PASSWORD === "change-me") {
    throw new Error(
      "Set DEMO_USER_PASSWORD to the seeded demo password before running the E2E suite."
    );
  }
});

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel(/Email Address/).fill(email);
  await page.getByLabel(/Password/).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Sign In" }).click();
  await expect(page.getByRole("button", { name: "Log Out" })).toBeVisible();
}

async function clearRegistrations() {
  const { execFileSync } = await import("node:child_process");
  const { fileURLToPath } = await import("node:url");

  try {
    execFileSync(
      process.execPath,
      [
        fileURLToPath(
          new URL("../../server/node_modules/prisma/build/index.js", import.meta.url)
        ),
        "db",
        "execute",
        "--stdin",
        "--schema",
        "prisma/schema.prisma",
      ],
      {
        cwd: fileURLToPath(new URL("../../server", import.meta.url)),
        input: "DELETE FROM registrations;",
        stdio: ["pipe", "pipe", "pipe"],
      }
    );
  } catch (error) {
    console.warn(
      "[e2e registrations cleanup] could not delete registrations:",
      error instanceof Error ? error.message : error
    );
  }
}

test.afterEach(async () => {
  await clearRegistrations();
});

test.describe("Sprint 3 Attendance Reporting & Catalog Filtering (F-08)", () => {
  test("TEST-65 [E2E-11]: participant searches and filters event catalog, and organizer views updated attendance summary", async ({
    page,
  }) => {
    // 1. Participant signs in and tests catalog search, category filter, and empty state
    await signIn(page, STUDENT1_EMAIL);
    await page.goto("/events");
    await expect(page.getByText(EVENT1_CODE)).toBeVisible();

    // Filter by keyword matching EVT-2026-0003
    await page.getByLabel("Search Events").fill(EVENT3_CODE);
    await expect(page.getByText(EVENT3_CODE)).toBeVisible();
    await expect(page.getByText(EVENT1_CODE)).toHaveCount(0);

    // Search with no results shows empty filter state and Clear filters button
    await page.getByLabel("Search Events").fill("ZZZZ-NO-MATCH");
    await expect(page.getByText("No matching events")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).first().click();

    await expect(page.getByText(EVENT1_CODE)).toBeVisible();

    // Filter by category TECHNICAL + Available seats only
    await page.getByLabel("Skill Category").selectOption("TECHNICAL");
    await page.getByLabel("Available seats only").check();
    await expect(page.getByText(EVENT1_CODE)).toBeVisible();

    // Reset filters, open EVT-2026-0001 and register
    await page.getByRole("button", { name: "Clear filters" }).first().click();
    const event1Card = page.getByRole("listitem").filter({ hasText: EVENT1_CODE });
    await event1Card.getByRole("link").first().click();
    await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);

    const eventId = page.url().split("/").pop();
    expect(eventId).toBeTruthy();

    await page.getByRole("button", { name: "Register for Event" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "You are registered" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Log Out" }).click();

    // 2. Second participant registers so active registrations = 2
    await signIn(page, STUDENT2_EMAIL);
    await page.goto(`/events/${eventId}`);
    await page.getByRole("button", { name: "Register for Event" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "You are registered" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Log Out" }).click();

    // 3. Organizer signs in, checks in 1 participant, and verifies Attendance Summary Panel updates
    await signIn(page, ORGANIZER_EMAIL);
    await page.goto(`/organizer/events/${eventId}/registrations`);

    const summaryRegion = page.getByRole("region", { name: /attendance summary/i });
    await expect(summaryRegion).toBeVisible();
    await expect(summaryRegion).toContainText("0%");
    await expect(summaryRegion).toContainText("0 / 2");

    const student1Row = page.locator("tr").filter({ hasText: STUDENT1_EMAIL });
    await student1Row.getByRole("button", { name: "Check In" }).click();
    await expect(student1Row.getByText("ATTENDED")).toBeVisible();

    await expect(summaryRegion).toContainText("50%");
    await expect(summaryRegion).toContainText("1 / 2");
  });
});
