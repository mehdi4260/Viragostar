import express, { Request, Response } from "express";
import dotenv from "dotenv";
import path from "path";
import crypto from "crypto";
import net from "net";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const ALLOWED_MODELS = new Set(["gemini-helium", "gemini-3.5-flash-lite"]);
const ALLOWED_CATEGORIES = new Set([
  "iran-tech",
  "world-tech",
  "datacenter-network",
  "management",
  "personal-growth",
  "caricature",
  "entertainment",
  "editorial",
  "editors-pick",
  "success-story",
]);
const ALLOWED_STYLES = new Set(["editorial", "literal", "executive"]);

// Authoritative server-side catalog pricing (in Tomans) so checkout totals are never trusted from client
const AUTHORITATIVE_PRICES: Record<string, { title: string; price: number }> = {
  "book-ai-strategy": { title: "معماری راهبردی هوش مصنوعی در سازمان‌ها", price: 485000 },
  "set-cultural-desk": { title: "ست فرهنگی میز مطالعه ویراگستر", price: 790000 },
  "book-datacenter-eng": { title: "مهندسی دیتاسنترهای نوین و پردازش ابری", price: 540000 },
  "book-deep-leadership": { title: "رهبری آرام در عصر شتاب دیجیتال", price: 365000 },
  "book-focus-craft": { title: "انضباط تمرکز و طراحی زیست‌کار عمیق", price: 320000 },
  "mag-viragostar-14": { title: "فصلنامه چاپی ویراگستر — شماره ۱۴ (ویژه‌نامه زیرساخت هوش)", price: 240000 },
};

const VALID_DISCOUNT_CODES: Record<string, number> = {
  VIRA10: 0.1,
  KETAB15: 0.15,
};

function isPrivateOrBlockedHostname(rawUrl: string): { ok: boolean; normalized?: string; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: "نشانی اینترنتی معتبر نیست. لطفاً یک لینک کامل با https:// وارد کنید." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "فقط نشانی‌های http و https مجاز هستند." };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    return { ok: false, error: "دسترسی به نشانی‌های داخلی یا محلی مجاز نیست." };
  }

  const ipVersion = net.isIP(host.replace(/^\[|\]$/g, ""));
  if (ipVersion === 4) {
    const parts = host.split(".").map(Number);
    const [a, b] = parts;
    const isPrivate =
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224;
    if (isPrivate) {
      return { ok: false, error: "دسترسی به آدرس‌های IP خصوصی یا رزروشده مجاز نیست." };
    }
  } else if (ipVersion === 6) {
    const clean = host.replace(/^\[|\]$/g, "");
    if (clean === "::1" || clean.startsWith("fc") || clean.startsWith("fd") || clean.startsWith("fe80")) {
      return { ok: false, error: "دسترسی به آدرس‌های IPv6 داخلی مجاز نیست." };
    }
  }

  return { ok: true, normalized: parsed.toString() };
}

function safeJsonParse(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const withoutFences = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(withoutFences);
  } catch {
    const start = withoutFences.indexOf("{");
    const end = withoutFences.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(withoutFences.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("403") || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
    return {
      status: 502,
      message: "کلید اتصال هوش مصنوعی معتبر نیست یا تنظیم نشده است. لطفاً بخش Settings > Secrets را بررسی کنید.",
    };
  }
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "سقف درخواست سرویس هوش مصنوعی موقتاً تکمیل شده است. لطفاً کمی بعد دوباره تلاش کنید.",
    };
  }
  return {
    status: 500,
    message: "در ارتباط با سرویس ترجمه هوشمند خطایی رخ داد. لطفاً نشانی یا متن ورودی را بررسی کرده و دوباره تلاش کنید.",
  };
}

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "viragostar-api" });
});

app.post("/api/ai/translate", async (req: Request, res: Response) => {
  try {
    const {
      mode = "text",
      url = "",
      rawText = "",
      style = "editorial",
      model = "gemini-helium",
      targetCategory = "",
    } = req.body ?? {};

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: "کلید Gemini در محیط سرور پیکربندی نشده است. لطفاً آن را در Settings > Secrets تنظیم کنید.",
      });
    }

    const chosenModel = ALLOWED_MODELS.has(String(model)) ? String(model) : "gemini-helium";
    const chosenStyle = ALLOWED_STYLES.has(String(style)) ? String(style) : "editorial";
    const forcedCategory = ALLOWED_CATEGORIES.has(String(targetCategory)) ? String(targetCategory) : "";

    const styleInstructions =
      chosenStyle === "literal"
        ? "سبک ترجمه: وفادار، دقیق و تخصصی با حفظ اصطلاحات فنی کلیدی در پرانتز در صورت نیاز."
        : chosenStyle === "executive"
          ? "سبک ترجمه: تحلیلی، جدی و مدیریتی مناسب مدیران فناوری و کسب‌وکار، هم‌تراز با نشریه پیوست."
          : "سبک ترجمه: ژورنالیستی روان، دقیق، خواندنی و مدرن فارسی، هم‌تراز با نشریات دیجیاتو و زومیت.";

    const systemInstruction = `شما سردبیر ارشد و مترجم تخصصی نشریه فارسی «ویراگستر» (پوشش‌دهنده فناوری اطلاعات، دیتاسنتر، هوش مصنوعی، مدیریت کسب‌وکار و توسعه فردی) هستید.
${styleInstructions}
خروجی را صرفاً به صورت یک شیء JSON معتبر مطابق اسکیمای مشخص‌شده برگردانید. از فارسی معیار، ویرایش دقیق، نیم‌فاصله استاندارد و تیترهای حرفه‌ای استفاده کنید. اگر ورودی قابل دریافت یا کافی نیست، هیچ محتوای جعلی نسازید و در فیلد error دلیل را توضیح دهید.`;

    const responseSchema = {
      type: "object",
      properties: {
        title: { type: "string", description: "تیتر حرفه‌ای و جذاب فارسی" },
        subtitle: { type: "string", description: "روتیتر یا لید دو جمله‌ای فارسی" },
        category: {
          type: "string",
          enum: [
            "iran-tech",
            "world-tech",
            "datacenter-network",
            "management",
            "personal-growth",
            "caricature",
            "entertainment",
            "editorial",
            "editors-pick",
            "success-story",
          ],
          description: "دسته‌بندی مناسب مقاله در ویراگستر",
        },
        author: { type: "string", description: "نام نویسنده یا منبع اصلی" },
        sourceTitle: { type: "string", description: "نام نشریه یا سایت خارجی مبدأ" },
        readTime: { type: "string", description: "زمان مطالعه به فارسی، مثلا ۵ دقیقه" },
        summary: { type: "string", description: "خلاصه اجرایی ۲ تا ۳ جمله‌ای" },
        keyTakeaways: {
          type: "array",
          items: { type: "string" },
          description: "۳ تا ۴ نکته کلیدی مقاله",
        },
        content: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: { type: "string", enum: ["paragraph", "heading", "quote"] },
              text: { type: "string" },
            },
            required: ["type", "text"],
          },
          description: "بدنه ساختارمند مقاله شامل پاراگراف‌ها، تیترهای میانی و نقل‌قول کلیدی",
        },
        translationNotes: {
          type: "array",
          items: { type: "string" },
          description: "یادداشت کوتاه مترجم درباره ۲ تا ۴ معادل تخصصی فارسی",
        },
      },
      required: ["title", "subtitle", "category", "author", "sourceTitle", "readTime", "summary", "keyTakeaways", "content", "translationNotes"],
    };

    let interaction;

    if (mode === "url") {
      const check = isPrivateOrBlockedHostname(String(url));
      if (!check.ok || !check.normalized) {
        return res.status(400).json({ error: check.error || "نشانی معتبر نیست." });
      }

      const prompt = `لطفاً محتوای مقاله موجود در نشانی زیر را بررسی کرده و آن را به فارسی استاندارد برای انتشار در نشریه ویراگستر ترجمه و بازآفرینی کنید:
نشانی مقاله: ${check.normalized}
${forcedCategory ? `دسته‌بندی پیشنهادی: ${forcedCategory}` : "بهترین دسته‌بندی را میان iran-tech, world-tech, datacenter-network, management, personal-growth, caricature, entertainment, editorial, editors-pick, success-story انتخاب کنید."}`;

      interaction = await ai.interactions.create({
        model: chosenModel,
        input: prompt,
        system_instruction: systemInstruction,
        tools: [{ type: "url_context" }],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: responseSchema,
        },
        store: false,
      });

      const parsed = safeJsonParse(interaction.output_text ?? "");
      if (!parsed || typeof parsed.title !== "string" || !Array.isArray(parsed.content)) {
        return res.status(502).json({
          error: "دریافت مستقیم این نشانی یا تبدیل آن به مقاله ساختاریافته ممکن نشد. می‌توانید متن مقاله را کپی کرده و از تب «ترجمه متن» استفاده کنید.",
        });
      }

      return res.json({
        article: {
          ...parsed,
          category: forcedCategory || (ALLOWED_CATEGORIES.has(String(parsed.category)) ? parsed.category : "world-tech"),
          sourceUrl: check.normalized,
          modelUsed: chosenModel,
          styleUsed: chosenStyle,
        },
      });
    } else {
      const cleanedText = String(rawText).trim();
      if (cleanedText.length < 30) {
        return res.status(400).json({ error: "لطفاً حداقل یک پاراگراف (حداقل ۳۰ کاراکتر) از متن مقاله خارجی را وارد کنید." });
      }
      if (cleanedText.length > 35000) {
        return res.status(400).json({ error: "حجم متن ارسالی بیش از حد مجاز (۳۵٬۰۰۰ کاراکتر) است." });
      }

      const sanitizedOptionalUrl = url ? isPrivateOrBlockedHostname(String(url)) : null;

      const prompt = `متن زیر یک مقاله یا خبر خارجی است. آن را به فارسی حرفه‌ای و ساختارمند برای نشریه ویراگستر ترجمه و ویراستاری کنید:
${forcedCategory ? `دسته‌بندی پیشنهادی: ${forcedCategory}` : "بهترین دسته‌بندی را میان iran-tech, world-tech, datacenter-network, management, personal-growth, caricature, entertainment, editorial, editors-pick, success-story انتخاب کنید."}

--- متن اصلی ---
${cleanedText}`;

      interaction = await ai.interactions.create({
        model: chosenModel,
        input: prompt,
        system_instruction: systemInstruction,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: responseSchema,
        },
        store: false,
      });

      const parsed = safeJsonParse(interaction.output_text ?? "");
      if (!parsed || typeof parsed.title !== "string" || !Array.isArray(parsed.content)) {
        return res.status(502).json({
          error: "ساختار پاسخ هوش مصنوعی معتبر نبود. لطفاً دوباره تلاش کنید.",
        });
      }

      return res.json({
        article: {
          ...parsed,
          category: forcedCategory || (ALLOWED_CATEGORIES.has(String(parsed.category)) ? parsed.category : "world-tech"),
          sourceUrl: sanitizedOptionalUrl?.ok ? sanitizedOptionalUrl.normalized : "",
          modelUsed: chosenModel,
          styleUsed: chosenStyle,
        },
      });
    }
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error("Translate API error:", err);
    return res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post("/api/ai/summarize", async (req: Request, res: Response) => {
  try {
    const { title = "", body = "" } = req.body ?? {};
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: "کلید Gemini در محیط سرور پیکربندی نشده است.",
      });
    }
    const cleanTitle = String(title).trim().slice(0, 300);
    const cleanBody = String(body).trim().slice(0, 20000);
    if (cleanBody.length < 40) {
      return res.status(400).json({ error: "محتوای مقاله برای خلاصه‌سازی کافی نیست." });
    }

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: `تیتر: ${cleanTitle}\n\nمتن مقاله:\n${cleanBody}`,
      system_instruction:
        "شما دبیر تحریریه ویراگستر هستید. خلاصه اجرایی کوتاه و کاربردی این مقاله فارسی را در یک پاراگراف حداکثر سه جمله‌ای به همراه دقیقاً سه نکته کلیدی (در JSON) برگردانید.",
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            executiveSummary: { type: "string" },
            keyPoints: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: ["executiveSummary", "keyPoints"],
        },
      },
      store: false,
    });

    const parsed = safeJsonParse(interaction.output_text ?? "");
    if (!parsed || typeof parsed.executiveSummary !== "string") {
      return res.status(502).json({ error: "تولید خلاصه با خطا مواجه شد." });
    }
    return res.json(parsed);
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.error("Summarize API error:", err);
    return res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post("/api/orders/checkout", (req: Request, res: Response) => {
  const { items, customer, discountCode = "", shippingMethod = "express", gateway = "zarinpal" } = req.body ?? {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "سبد خرید خالی است." });
  }

  const fullName = String(customer?.fullName ?? "").trim();
  const phone = String(customer?.phone ?? "").trim();
  const city = String(customer?.city ?? "").trim();
  const address = String(customer?.address ?? "").trim();
  const postalCode = String(customer?.postalCode ?? "").trim();

  if (fullName.length < 2 || phone.length < 10 || city.length < 2 || address.length < 8) {
    return res.status(400).json({ error: "لطفاً اطلاعات ارسال (نام، شماره تماس، شهر و نشانی دقیق) را کامل وارد کنید." });
  }

  let subtotal = 0;
  const verifiedItems: Array<{ id: string; title: string; unitPrice: number; quantity: number; lineTotal: number }> = [];

  for (const item of items) {
    const id = String(item?.id ?? "");
    const qty = Math.floor(Number(item?.quantity));
    const catalogEntry = AUTHORITATIVE_PRICES[id];
    if (!catalogEntry || !Number.isFinite(qty) || qty < 1 || qty > 25) {
      return res.status(400).json({ error: "یکی از کالاهای سبد خرید یا تعداد آن نامعتبر است." });
    }
    const lineTotal = catalogEntry.price * qty;
    subtotal += lineTotal;
    verifiedItems.push({
      id,
      title: catalogEntry.title,
      unitPrice: catalogEntry.price,
      quantity: qty,
      lineTotal,
    });
  }

  const cleanCode = String(discountCode).trim().toUpperCase();
  const discountRate = VALID_DISCOUNT_CODES[cleanCode] ?? 0;
  const discountAmount = Math.round(subtotal * discountRate);
  const freeShippingThreshold = 1200000;
  const shippingCost =
    subtotal - discountAmount >= freeShippingThreshold
      ? 0
      : shippingMethod === "courier"
        ? 85000
        : 55000;
  const totalAmount = Math.max(0, subtotal - discountAmount + shippingCost);

  const allowedGateways = new Set(["zarinpal", "mellat", "saman"]);
  const selectedGateway = allowedGateways.has(String(gateway)) ? String(gateway) : "zarinpal";

  const orderId = `VRG-${crypto.randomInt(100000, 999999)}`;
  const refId = `${crypto.randomInt(10000000, 99999999)}`;

  return res.json({
    orderId,
    refId,
    gateway: selectedGateway,
    sandbox: true,
    status: "awaiting_payment",
    subtotal,
    discountCode: discountRate > 0 ? cleanCode : "",
    discountAmount,
    shippingCost,
    shippingMethod: shippingMethod === "courier" ? "courier" : "express",
    totalAmount,
    items: verifiedItems,
    customer: {
      fullName: fullName.slice(0, 100),
      phone: phone.slice(0, 20),
      city: city.slice(0, 60),
      address: address.slice(0, 300),
      postalCode: postalCode.slice(0, 20),
    },
    createdAt: new Date().toISOString(),
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Viragostar server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
