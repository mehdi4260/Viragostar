import fs from "fs";
import path from "path";
import type { Auth } from "firebase-admin/auth";

let cachedAdminAuth: Auth | null = null;

function readProjectId(): string | undefined {
  const fromEnv = (process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || "").trim();
  if (fromEnv) return fromEnv;
  try {
    const configPath = path.resolve(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, "utf8")) as { projectId?: string };
      return parsed.projectId || undefined;
    }
  } catch {
    // Ignore missing/unreadable config in serverless environments
  }
  return undefined;
}

export async function getAdminAuth(): Promise<Auth> {
  if (cachedAdminAuth) return cachedAdminAuth;
  const [{ initializeApp, getApps, getApp }, { getAuth }] = await Promise.all([
    import("firebase-admin/app"),
    import("firebase-admin/auth"),
  ]);
  const projectId = readProjectId();
  const adminApp = getApps().length ? getApp() : initializeApp(projectId ? { projectId } : {});
  cachedAdminAuth = getAuth(adminApp);
  return cachedAdminAuth;
}
