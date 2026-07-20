/**
 * In-App Notifications Routes
 * CRUD operations for notifications stored in PostgreSQL
 * Supports both customers and staff (admin) users
 */

import { Router, RequestHandler } from "express";
import { z } from "zod";
import { eq, and, desc, inArray } from "drizzle-orm";
import type { ApiResponse } from "../../shared/api";
import { db, sessions, inAppNotifications, users } from "../db/connection";

const router = Router();

// Constant for admin notifications - must match client-side ADMIN_USER_ID
const ADMIN_USER_ID = "admin";

type NotificationTarget = {
  userId?: string;
  customerId?: string;
  /** Real staff UUID when inbox is the shared "admin" bucket */
  staffUserId?: string;
};

// Helper to generate unique IDs
const generateId = () => `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// Validation schemas
const createNotificationSchema = z.object({
  type: z.string().min(1),
  title: z.string().min(1),
  titleAr: z.string().min(1),
  message: z.string().min(1),
  messageAr: z.string().min(1),
  link: z.string().optional(),
  linkTab: z.string().optional(),
  linkId: z.string().optional(),
  userId: z.string().optional(),
  customerId: z.string().optional(),
});

// Helper to get staff user ID from token
async function getUserIdFromToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;

  try {
    const sessionResult = await db.select().from(sessions).where(eq(sessions.token, token));
    if (sessionResult.length === 0 || new Date(sessionResult[0].expiresAt) < new Date()) {
      return null;
    }
    return sessionResult[0].userId;
  } catch {
    return null;
  }
}

// Helper to get the notification target (staff user ID or customer ID)
async function getNotificationTarget(token: string | undefined): Promise<NotificationTarget | null> {
  const sessionUserId = await getUserIdFromToken(token);
  if (!sessionUserId) return null;

  // Check if this session belongs to a staff user
  try {
    const userResult = await db.select({ role: users.role }).from(users).where(eq(users.id, sessionUserId));
    if (userResult.length > 0) {
      if (userResult[0].role === "admin") {
        return { userId: ADMIN_USER_ID, staffUserId: sessionUserId };
      }
      // Other staff (e.g. drivers) use their own inbox id
      return { userId: sessionUserId, staffUserId: sessionUserId };
    }
  } catch {
    // fall through to customer
  }

  // Customer session — same sessions table, id is the customer id
  return { customerId: sessionUserId };
}

/** Inbox ids that belong to this auth target (admin may have legacy UUID rows) */
function inboxIdsFor(target: NotificationTarget): string[] {
  if (target.customerId) return [target.customerId];
  const ids = new Set<string>();
  if (target.userId) ids.add(target.userId);
  if (target.staffUserId) ids.add(target.staffUserId);
  return Array.from(ids);
}

// GET /api/notifications - Get notifications for current user/customer
const getNotifications: RequestHandler = async (req, res) => {
  try {
    console.log(`[Notifications] GET request received. Headers:`, { auth: req.headers.authorization ? "present" : "missing", query: req.query });

    const token = req.headers.authorization?.replace("Bearer ", "");
    const target = await getNotificationTarget(token);

    // Prefer authenticated target so clients can't fetch/mark the wrong inbox.
    // Query params are only a fallback when no session is present.
    const queryUserId = req.query.userId as string | undefined;
    const queryCustomerId = req.query.customerId as string | undefined;

    let inboxIds: string[] = [];
    if (target) {
      inboxIds = inboxIdsFor(target);
    } else if (queryCustomerId) {
      inboxIds = [queryCustomerId];
    } else if (queryUserId) {
      // Remap client-passed admin uuid / "admin" to shared inbox only when querying by param
      inboxIds = queryUserId === ADMIN_USER_ID ? [ADMIN_USER_ID] : [queryUserId];
    }

    console.log(`[Notifications] Fetching notifications for inboxIds=${inboxIds.join(",")}`);

    // If not authenticated, return empty list instead of 401
    if (inboxIds.length === 0) {
      console.log(`[Notifications] ⚠️ Not authenticated - returning empty list`);
      const response: ApiResponse<any> = {
        success: true,
        data: [],
      };
      return res.json(response);
    }

    let result = [];
    try {
      result = await db
        .select()
        .from(inAppNotifications)
        .where(
          inboxIds.length === 1
            ? eq(inAppNotifications.userId, inboxIds[0])
            : inArray(inAppNotifications.userId, inboxIds)
        )
        .orderBy(desc(inAppNotifications.createdAt))
        .limit(50);

      // Lazily migrate legacy admin-UUID rows into the shared "admin" inbox
      if (target?.userId === ADMIN_USER_ID && target.staffUserId) {
        const legacy = result.filter((n) => n.userId === target.staffUserId);
        if (legacy.length > 0) {
          await db
            .update(inAppNotifications)
            .set({ userId: ADMIN_USER_ID })
            .where(eq(inAppNotifications.userId, target.staffUserId));
          result = result.map((n) =>
            n.userId === target.staffUserId ? { ...n, userId: ADMIN_USER_ID } : n
          );
        }
      }
    } catch (dbError) {
      console.error(`[Notifications] DB Query failed:`, dbError);
      throw dbError;
    }

    console.log(`[Notifications] ✅ Found ${result.length} notifications`);

    const response: ApiResponse<any> = {
      success: true,
      data: result || [],
    };
    res.json(response);
  } catch (error) {
    console.error("Error fetching notifications:", error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch notifications",
    };
    res.status(500).json(response);
  }
};

// POST /api/notifications - Create notification for a user or customer
const createNotification: RequestHandler = async (req, res) => {
  try {
    const { userId, customerId } = req.body;

    if (!userId && !customerId) {
      const response: ApiResponse<null> = {
        success: false,
        error: "userId or customerId is required",
      };
      return res.status(400).json(response);
    }

    const validation = createNotificationSchema.safeParse(req.body);
    if (!validation.success) {
      const response: ApiResponse<null> = {
        success: false,
        error: validation.error.errors.map((e) => e.message).join(", "),
      };
      return res.status(400).json(response);
    }

    const data = validation.data;

    // Normalize admin inbox target (accept "admin" or any staff admin UUID)
    let targetInboxId = userId || customerId;
    if (targetInboxId && targetInboxId !== ADMIN_USER_ID) {
      try {
        const staff = await db
          .select({ role: users.role })
          .from(users)
          .where(eq(users.id, targetInboxId));
        if (staff.length > 0 && staff[0].role === "admin") {
          targetInboxId = ADMIN_USER_ID;
        }
      } catch {
        // keep original id
      }
    }

    const newNotification = {
      id: generateId(),
      userId: targetInboxId,  // Use customerId if userId not provided (DB only has userId column)
      type: data.type,
      title: data.title,
      titleAr: data.titleAr,
      message: data.message,
      messageAr: data.messageAr,
      link: data.link || undefined,
      linkTab: data.linkTab || undefined,
      linkId: data.linkId || undefined,
      unread: true,
    };

    await db.insert(inAppNotifications).values(newNotification);

    const response: ApiResponse<typeof newNotification> = {
      success: true,
      data: newNotification,
      message: "Notification created",
    };
    res.status(201).json(response);
  } catch (error) {
    console.error("Error creating notification:", error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create notification",
    };
    res.status(500).json(response);
  }
};

// PATCH /api/notifications/:id/read - Mark notification as read
const markAsRead: RequestHandler = async (req, res) => {
  try {
    const id = String(req.params.id);
    const token = req.headers.authorization?.replace("Bearer ", "");
    const target = await getNotificationTarget(token);

    if (!target) {
      const response: ApiResponse<null> = {
        success: false,
        error: "Not authenticated",
      };
      return res.status(401).json(response);
    }

    const allowedOwners = new Set(inboxIdsFor(target));

    const existing = await db
      .select()
      .from(inAppNotifications)
      .where(eq(inAppNotifications.id, id));

    if (existing.length === 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: "Notification not found",
      };
      return res.status(404).json(response);
    }

    const notifOwner = existing[0].userId;
    if (!allowedOwners.has(notifOwner)) {
      const response: ApiResponse<null> = {
        success: false,
        error: "Not authorized to update this notification",
      };
      return res.status(403).json(response);
    }

    const patch: { unread: boolean; userId?: string } = { unread: false };
    // Normalize legacy admin-UUID ownership onto the shared inbox
    if (target.userId === ADMIN_USER_ID && notifOwner !== ADMIN_USER_ID) {
      patch.userId = ADMIN_USER_ID;
    }

    await db
      .update(inAppNotifications)
      .set(patch)
      .where(eq(inAppNotifications.id, id));

    const response: ApiResponse<null> = {
      success: true,
      message: "Notification marked as read",
    };
    res.json(response);
  } catch (error) {
    console.error("Error marking notification as read:", error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : "Failed to mark as read",
    };
    res.status(500).json(response);
  }
};

// PATCH /api/notifications/read-all - Mark all notifications as read
const markAllAsRead: RequestHandler = async (req, res) => {
  try {
    const token = req.headers.authorization?.replace("Bearer ", "");
    const target = await getNotificationTarget(token);

    if (!target) {
      const response: ApiResponse<null> = {
        success: false,
        error: "Not authenticated",
      };
      return res.status(401).json(response);
    }

    const ids = inboxIdsFor(target);
    if (ids.length === 1) {
      await db
        .update(inAppNotifications)
        .set({ unread: false })
        .where(eq(inAppNotifications.userId, ids[0]));
    } else if (ids.length > 1) {
      await db
        .update(inAppNotifications)
        .set({ unread: false })
        .where(inArray(inAppNotifications.userId, ids));
      // Consolidate admin inbox
      if (target.userId === ADMIN_USER_ID && target.staffUserId) {
        await db
          .update(inAppNotifications)
          .set({ userId: ADMIN_USER_ID })
          .where(eq(inAppNotifications.userId, target.staffUserId));
      }
    }

    const response: ApiResponse<null> = {
      success: true,
      message: "All notifications marked as read",
    };
    res.json(response);
  } catch (error) {
    console.error("Error marking all as read:", error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : "Failed to mark all as read",
    };
    res.status(500).json(response);
  }
};

// DELETE /api/notifications/:id - Delete notification
const deleteNotification: RequestHandler = async (req, res) => {
  try {
    const id = String(req.params.id);
    const token = req.headers.authorization?.replace("Bearer ", "");
    const target = await getNotificationTarget(token);

    if (!target) {
      const response: ApiResponse<null> = {
        success: false,
        error: "Not authenticated",
      };
      return res.status(401).json(response);
    }

    const ids = inboxIdsFor(target);
    await db
      .delete(inAppNotifications)
      .where(
        and(
          eq(inAppNotifications.id, id),
          ids.length === 1
            ? eq(inAppNotifications.userId, ids[0])
            : inArray(inAppNotifications.userId, ids)
        )
      );

    const response: ApiResponse<null> = {
      success: true,
      message: "Notification deleted",
    };
    res.json(response);
  } catch (error) {
    console.error("Error deleting notification:", error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete notification",
    };
    res.status(500).json(response);
  }
};

// DELETE /api/notifications - Clear all notifications
const clearAllNotifications: RequestHandler = async (req, res) => {
  try {
    const token = req.headers.authorization?.replace("Bearer ", "");
    const target = await getNotificationTarget(token);

    if (!target) {
      const response: ApiResponse<null> = {
        success: false,
        error: "Not authenticated",
      };
      return res.status(401).json(response);
    }

    const ids = inboxIdsFor(target);
    if (ids.length === 1) {
      await db.delete(inAppNotifications).where(eq(inAppNotifications.userId, ids[0]));
    } else if (ids.length > 1) {
      await db.delete(inAppNotifications).where(inArray(inAppNotifications.userId, ids));
    }

    const response: ApiResponse<null> = {
      success: true,
      message: "All notifications cleared",
    };
    res.json(response);
  } catch (error) {
    console.error("Error clearing notifications:", error);
    const response: ApiResponse<null> = {
      success: false,
      error: error instanceof Error ? error.message : "Failed to clear notifications",
    };
    res.status(500).json(response);
  }
};

// Register routes
// IMPORTANT: Static routes must come BEFORE parameterized routes
router.get("/", getNotifications);
router.post("/", createNotification);
router.patch("/read-all", markAllAsRead);  // Must be before /:id/read
router.patch("/:id/read", markAsRead);
router.delete("/", clearAllNotifications); // Must be before /:id
router.delete("/:id", deleteNotification);

export default router;
