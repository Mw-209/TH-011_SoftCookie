import { test, expect, type Page } from "@playwright/test";
import { E2E_TITLE_PREFIX } from "../global-teardown";

/**
 * Sprint 2 Lifecycle E2E Test Suite (Deliverable 2 Checkpoint)
 *
 * TEST-45 [E2E-08] — AC-21, AC-25: Organizer capacity and deadline modification & deadline cutoff.
 * TEST-52 [E2E-09] — AC-26, AC-30: Participant registration cancellation & re-registration.
 * TEST-58 [E2E-10] — AC-31, AC-34: Organizer participant check-in & attendance verification.
 */
const ORGANIZER_EMAIL = "organizer1@university.edu";
const STUDENT1_EMAIL = "student1@university.edu";
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD ?? "";

/** Seeded 20-seat event. */
const EVENT1_CODE = "EVT-2026-0001";

/** Unique title prefix for event created in E2E tests so global-teardown cleans it up. */
const TITLE_PREFIX = `${E2E_TITLE_PREFIX} S2 ${Date.now()}`;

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

/** Opens an event's detail page by its seeded code. */
async function openEvent(page: Page, eventCode: string) {
  await page.goto("/events");
  const card = page.getByRole("listitem").filter({ hasText: eventCode });
  await card.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
}

/**
 * Clears every registration after each test so tests do not leak registrations
 * onto seeded events.
 */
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

test.describe("Sprint 2 Core Lifecycle Expansion (Deliverable 2)", () => {
  /**
   * TEST-45 [E2E-08]: Organizer updates capacity and deadline; participant views expired event (AC-21, AC-25)
   */
  test("TEST-45 [E2E-08]: organizer updates capacity and deadline, and expired event blocks registration (F-05)", async ({
    page,
  }) => {
    await signIn(page, ORGANIZER_EMAIL);

    const title = `${TITLE_PREFIX} — F05 Lifecycle Event`;

    // 1. Organizer publishes a new event
    await page.getByRole("link", { name: "Create Event" }).click();
    await expect(page).toHaveURL(/\/events\/new$/);

    await page.getByLabel(/Event Title/).fill(title);
    await page.getByLabel(/Skill Hours/).fill("3");
    await page.getByLabel(/Capacity/).fill("10");
    await page.getByLabel(/Location/).fill("Building 3 Room 301");
    await page.getByLabel(/Registration Deadline/).fill("2026-12-15T23:59");
    await page.getByLabel(/Start Date\/Time/).fill("2026-12-16T09:00");
    await page.getByLabel(/End Date\/Time/).fill("2026-12-16T12:00");
    await page
      .getByLabel(/Description/)
      .fill("Lifecycle testing event for capacity and deadline modification.");

    await page.getByRole("button", { name: "Publish Event" }).click();

    await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
    const eventUrl = page.url();
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByText("10 / 10 seats available")).toBeVisible();

    // 2. Organizer updates capacity from 10 to 15
    const capacityInput = page.getByLabel("Capacity", { exact: true });
    await capacityInput.fill("15");
    await page.getByRole("button", { name: "Save Changes" }).click();

    await expect(page.getByText("Changes saved.")).toBeVisible();
    await expect(page.getByText("15 / 15 seats available")).toBeVisible();

    // Reload verifies persistence of capacity update
    await page.reload();
    await expect(page.getByText("15 / 15 seats available")).toBeVisible();
    await expect(page.getByLabel("Capacity", { exact: true })).toHaveValue("15");

    // 3. Organizer sets registration deadline to a past date (expired event)
    const deadlineInput = page.getByLabel("Registration Deadline");
    await deadlineInput.fill("2020-01-01T12:00");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByText("Changes saved.")).toBeVisible();

    // 4. Participant views the expired event: registration is closed
    await page.getByRole("button", { name: "Log Out" }).click();
    await signIn(page, STUDENT1_EMAIL);
    await page.goto(eventUrl);

    await expect(
      page.getByText("Registration Closed (Deadline Passed)")
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Register for Event" })
    ).toHaveCount(0);
  });

  /**
   * TEST-52 [E2E-09]: Participant cancels registration, verifies freed seat, and re-registers (AC-26, AC-30)
   */
  test("TEST-52 [E2E-09]: participant cancels on My Registrations, verifies freed seat, and re-registers (F-06)", async ({
    page,
  }) => {
    await signIn(page, STUDENT1_EMAIL);
    await openEvent(page, EVENT1_CODE);

    // Initial state: 20 seats available
    await expect(page.getByText("20 / 20 seats available")).toBeVisible();

    // 1. Register for the event
    await page.getByRole("button", { name: "Register for Event" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "You are registered" })
    ).toBeVisible();
    await expect(page.getByText("19 / 20 seats available")).toBeVisible();

    // 2. Open My Registrations and cancel
    await page.getByRole("link", { name: "My Registrations", exact: true }).click();
    await expect(page).toHaveURL(/\/my-registrations$/);
    await expect(page.getByText("REGISTERED").first()).toBeVisible();

    const cancelButton = page
      .getByRole("button", { name: "Cancel Registration" })
      .first();
    await expect(cancelButton).toBeVisible();
    await cancelButton.click();

    // Status transitions to CANCELLED and Cancel button disappears
    await expect(page.getByText("CANCELLED").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Cancel Registration" })
    ).toHaveCount(0);

    // 3. Re-open event page: seat was freed (back to 20/20) and panel shows Re-Register
    await openEvent(page, EVENT1_CODE);
    await expect(page.getByText("20 / 20 seats available")).toBeVisible();
    await expect(page.getByText("Registration Cancelled")).toBeVisible();

    const reRegisterButton = page.getByRole("button", {
      name: "Re-Register for Event",
    });
    await expect(reRegisterButton).toBeVisible();

    // 4. Re-register for the event
    await reRegisterButton.click();
    await expect(
      page.getByRole("status").filter({ hasText: "You are registered" })
    ).toBeVisible();
    await expect(page.getByText("19 / 20 seats available")).toBeVisible();

    // Reload verifies persistence of re-registration
    await page.reload();
    await expect(page.getByText("REGISTERED").first()).toBeVisible();
    await expect(page.getByText("19 / 20 seats available")).toBeVisible();
  });

  /**
   * TEST-58 [E2E-10]: Organizer checks in participant; ATTENDED persists and participant sees updated state (AC-31, AC-34)
   */
  test("TEST-58 [E2E-10]: organizer checks in participant on roster; ATTENDED persists across reload and My Registrations (F-07)", async ({
    page,
  }) => {
    // 1. Participant registers for the event
    await signIn(page, STUDENT1_EMAIL);
    await openEvent(page, EVENT1_CODE);

    await page.getByRole("button", { name: "Register for Event" }).click();
    await expect(
      page.getByRole("status").filter({ hasText: "You are registered" })
    ).toBeVisible();

    const eventUrl = page.url();
    const eventId = eventUrl.split("/").pop();
    expect(eventId).toBeTruthy();

    await page.getByRole("button", { name: "Log Out" }).click();

    // 2. Organizer logs in and opens the roster
    await signIn(page, ORGANIZER_EMAIL);
    await page.goto(`/organizer/events/${eventId}/registrations`);

    await expect(
      page.getByRole("heading", { name: /Registered Participants/ })
    ).toBeVisible();

    // Find the participant's row in the roster
    const participantRow = page
      .locator("tr")
      .filter({ hasText: "student1@university.edu" });
    await expect(participantRow).toBeVisible();
    await expect(participantRow.getByText("REGISTERED")).toBeVisible();

    const checkInButton = participantRow.getByRole("button", {
      name: "Check In",
    });
    await expect(checkInButton).toBeVisible();

    // 3. Perform check-in
    await checkInButton.click();

    // Row transitions to ATTENDED with checked-in timestamp, Check In button is gone
    await expect(participantRow.getByText("ATTENDED")).toBeVisible();
    await expect(participantRow.getByText(/Checked in/)).toBeVisible();
    await expect(
      participantRow.getByRole("button", { name: "Check In" })
    ).toHaveCount(0);

    // Reload verifies persistence of check-in state
    await page.reload();
    await expect(participantRow.getByText("ATTENDED")).toBeVisible();
    await expect(participantRow.getByText(/Checked in/)).toBeVisible();
    await expect(
      participantRow.getByRole("button", { name: "Check In" })
    ).toHaveCount(0);

    await page.getByRole("button", { name: "Log Out" }).click();

    // 4. Participant logs back in and checks My Registrations
    await signIn(page, STUDENT1_EMAIL);
    await page.goto("/my-registrations");

    const registrationRow = page
      .locator("tr, li")
      .filter({ hasText: "Full-Stack TypeScript & Testing Workshop" });
    await expect(registrationRow.getByText("ATTENDED").first()).toBeVisible();

    // Cancel Registration button must NOT be offered for ATTENDED registrations
    await expect(
      registrationRow.getByRole("button", { name: "Cancel Registration" })
    ).toHaveCount(0);
  });
});
