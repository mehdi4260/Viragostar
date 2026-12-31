import type { Request, Response, NextFunction } from "express";
import type { DecodedIdToken } from "firebase-admin/auth";
import { getAdminAuth } from "../lib/firebase-admin.ts";

export interface FirebaseAuthRequest extends Request {
  user?: DecodedIdToken;
}

export const verifyFirebaseToken = async (token: string): Promise<DecodedIdToken | null> => {
  if (!token) return null;
  try {
    const adminAuth = await getAdminAuth();
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
};

export const requireAuth = async (
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized: Missing token" });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({ error: "Unauthorized: Empty token" });
    return;
  }

  const decoded = await verifyFirebaseToken(token);
  if (!decoded) {
    res.status(401).json({ error: "Unauthorized: Invalid token" });
    return;
  }

  req.user = decoded;
  next();
};
