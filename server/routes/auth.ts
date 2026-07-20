/**
 * Password reset & auth utility routes
 */

import { Router, RequestHandler } from "express";
import { eq, and, gt, ilike } from "drizzle-orm";
import type { ApiResponse } from "../../shared/api";
import { db, users, passwordResetTokens, generateId } from "../db/connection";
import { hashPassword } from "../lib/password";

const router = Router();

function generateResetToken() {
  return `${Date.now().toString(36)}_${Math.random().toString(36).substr(2, 15)}_${Math.random().toString(36).substr(2, 15)}`;
}

// POST /api/auth/forgot-password
const forgotPassword: RequestHandler = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== "string") {
      const response: ApiResponse<null> = { success: false, error: "Email is required" };
      return res.status(400).json(response);
    }

    const result = await db
      .select()
      .from(users)
      .where(ilike(users.email, email.trim()));

    // Always return success to prevent email enumeration
    const genericMessage =
      "If an account with this email exists, a reset link has been generated.";

    if (result.length === 0) {
      return res.json({ success: true, message: genericMessage });
    }

    const user = result[0];

    // Invalidate previous unused tokens
    await db
      .update(passwordResetTokens)
      .set({ used: true })
      .where(
        and(eq(passwordResetTokens.userId, user.id), eq(passwordResetTokens.used, false))
      );

    const token = generateResetToken();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    await db.insert(passwordResetTokens).values({
      id: generateId("prt"),
      userId: user.id,
      token,
      expiresAt,
      used: false,
    });

    const resetLink = `/reset-password?token=${token}`;
    console.log(`[Password Reset] Reset link for ${user.email}: ${resetLink}`);

    res.json({
      success: true,
      message: genericMessage,
      resetLink,
      token,
    });
  } catch (error) {
    console.error("[Forgot Password Error]", error);
    const response: ApiResponse<null> = {
      success: false,
      error: "Failed to process password reset request",
    };
    res.status(500).json(response);
  }
};

// GET /api/auth/verify-reset-token
const verifyResetToken: RequestHandler = async (req, res) => {
  try {
    const token = req.query.token as string | undefined;
    if (!token) {
      return res.status(400).json({ success: false, valid: false, error: "Token is required" });
    }

    const tokens = await db
      .select({
        token: passwordResetTokens.token,
        email: users.email,
      })
      .from(passwordResetTokens)
      .innerJoin(users, eq(passwordResetTokens.userId, users.id))
      .where(
        and(
          eq(passwordResetTokens.token, token),
          eq(passwordResetTokens.used, false),
          gt(passwordResetTokens.expiresAt, new Date())
        )
      );

    if (tokens.length === 0) {
      return res.json({ success: true, valid: false });
    }

    res.json({ success: true, valid: true, email: tokens[0].email });
  } catch (error) {
    console.error("[Verify Reset Token Error]", error);
    res.status(500).json({ success: false, valid: false, error: "Failed to verify token" });
  }
};

// POST /api/auth/reset-password
const resetPassword: RequestHandler = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      const response: ApiResponse<null> = {
        success: false,
        error: "Token and new password are required",
      };
      return res.status(400).json(response);
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      const response: ApiResponse<null> = {
        success: false,
        error: "Password must be at least 6 characters",
      };
      return res.status(400).json(response);
    }

    const tokens = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.token, token),
          eq(passwordResetTokens.used, false),
          gt(passwordResetTokens.expiresAt, new Date())
        )
      );

    if (tokens.length === 0) {
      const response: ApiResponse<null> = {
        success: false,
        error: "Invalid or expired reset token",
      };
      return res.status(400).json(response);
    }

    const resetToken = tokens[0];
    const hashedPassword = await hashPassword(newPassword);

    await db
      .update(users)
      .set({ password: hashedPassword, updatedAt: new Date() })
      .where(eq(users.id, resetToken.userId));

    await db
      .update(passwordResetTokens)
      .set({ used: true })
      .where(eq(passwordResetTokens.id, resetToken.id));

    const response: ApiResponse<null> = {
      success: true,
      message: "Password has been reset successfully",
    };
    res.json(response);
  } catch (error) {
    console.error("[Reset Password Error]", error);
    const response: ApiResponse<null> = {
      success: false,
      error: "Failed to reset password",
    };
    res.status(500).json(response);
  }
};

// POST /api/auth/admin/users/:id/reset-password (also mounted under /api/admin)
const adminResetPassword: RequestHandler = async (req, res) => {
  try {
    const id = String(req.params.id);
    const { newPassword } = req.body;

    if (!newPassword || typeof newPassword !== "string" || newPassword.length < 6) {
      const response: ApiResponse<null> = {
        success: false,
        error: "New password must be at least 6 characters",
      };
      return res.status(400).json(response);
    }

    const userResult = await db.select().from(users).where(eq(users.id, id));
    if (userResult.length === 0) {
      const response: ApiResponse<null> = { success: false, error: "User not found" };
      return res.status(404).json(response);
    }

    const hashedPassword = await hashPassword(newPassword);
    await db
      .update(users)
      .set({ password: hashedPassword, updatedAt: new Date() })
      .where(eq(users.id, id));

    const response: ApiResponse<null> = {
      success: true,
      message: "Password reset successfully",
    };
    res.json(response);
  } catch (error) {
    console.error("[Admin Reset Password Error]", error);
    const response: ApiResponse<null> = {
      success: false,
      error: "Failed to reset password",
    };
    res.status(500).json(response);
  }
};

router.post("/forgot-password", forgotPassword);
router.get("/verify-reset-token", verifyResetToken);
router.post("/reset-password", resetPassword);
router.post("/admin/users/:id/reset-password", adminResetPassword);

export { adminResetPassword };
export default router;
