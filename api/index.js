let cachedApp = null;
let loadError = null;

async function getApp() {
  if (cachedApp) return cachedApp;
  if (loadError) throw loadError;
  try {
    const mod = await import("./_server.mjs");
    cachedApp = mod.default || mod.app;
    if (typeof cachedApp !== "function") {
      throw new Error("Express app export not found in api/_server.mjs");
    }
    return cachedApp;
  } catch (err) {
    loadError = err;
    throw err;
  }
}

export default async function handler(req, res) {
  try {
    const app = await getApp();
    return app(req, res);
  } catch (err) {
    console.error("Vercel API startup error:", err);
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        error: "خطای راه‌اندازی سرور بک‌اند روی ورسل.",
        detail: err instanceof Error ? err.message : String(err),
        code: err && typeof err === "object" && "code" in err ? err.code : undefined,
      })
    );
  }
}
