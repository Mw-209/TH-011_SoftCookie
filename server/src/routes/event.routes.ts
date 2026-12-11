import { Router, type NextFunction, type Request, type Response } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  createEvent,
  getEventById,
  getEventRoster,
  getEventSummary,
  listEvents,
  parseEventListFilter,
  updateEvent,
  validateEventInput,
} from "../services/event.service.js";
import {
  checkInRegistration,
  registerForEvent,
} from "../services/registration.service.js";

export const eventRouter = Router();

// Every event endpoint requires a session (F-02 7.1, 7.2).
eventRouter.use(requireAuth);

// POST /api/events — ORGANIZER only (BR-04)
eventRouter.post(
  "/",
  requireRole("ORGANIZER"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = validateEventInput(req.body);
      // Ownership comes from the session, never from the payload (BR-04).
      const event = await createEvent(req.currentUser!.id, input);

      res.status(201).json({ data: { event } });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/events — any authenticated user (supports F-08 search, filter, sort)
eventRouter.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = parseEventListFilter(req.query as Record<string, unknown>);
    res.status(200).json({ data: { events: await listEvents(filter) } });
  } catch (error) {
    next(error);
  }
});

// GET /api/events/:id — any authenticated user, 404 when unknown
eventRouter.get(
  "/:id",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(200).json({ data: { event: await getEventById(req.params.id) } });
    } catch (error) {
      next(error);
    }
  }
);

// PATCH /api/events/:id — owning ORGANIZER only (F-05 3.2, BR-04, BR-05)
eventRouter.patch(
  "/:id",
  requireRole("ORGANIZER"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Ownership is checked against the session user inside the service;
      // only capacity and registrationDeadline are read from the body.
      const event = await updateEvent(
        req.params.id,
        req.currentUser!.id,
        req.body
      );

      res.status(200).json({ data: { event } });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/events/:id/registrations — PARTICIPANT only (F-03 7.1, BR-04)
eventRouter.post(
  "/:id/registrations",
  requireRole("PARTICIPANT"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // The body is ignored: identity comes from the session, and status is
      // always REGISTERED on creation (BR-04).
      const result = await registerForEvent(req.currentUser!.id, req.params.id);

      res.status(201).json({ data: result });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/events/:id/registrations — ORGANIZER only (F-04 7.1, BR-04, BR-05)
eventRouter.get(
  "/:id/registrations",
  requireRole("ORGANIZER"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const roster = await getEventRoster(req.params.id, req.currentUser!.id);
      res.status(200).json({ data: roster });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/events/:id/registrations/:regId/check-in — owning ORGANIZER only (F-07 3.2, BR-04, BR-05, BR-09)
eventRouter.post(
  "/:id/registrations/:regId/check-in",
  requireRole("ORGANIZER"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Body is ignored; organizer identity comes from the session (BR-04).
      const registration = await checkInRegistration(
        req.params.id,
        req.params.regId,
        req.currentUser!.id
      );
      res.status(200).json({ data: { registration } });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/events/:id/summary — owning ORGANIZER only (F-08, FR-11, BR-04, BR-05, BR-10)
eventRouter.get(
  "/:id/summary",
  requireRole("ORGANIZER"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const summary = await getEventSummary(
        req.params.id,
        req.currentUser!.id
      );
      res.status(200).json({ data: { summary } });
    } catch (error) {
      next(error);
    }
  }
);
