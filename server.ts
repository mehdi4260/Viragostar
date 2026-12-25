import express, { Request, Response } from "express";
import dotenv from "dotenv";
import path from "path";
import crypto from "crypto";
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
    message: "در ارتباط با سرویس هوشمند خطایی رخ داد. لطفاً کمی بعد دوباره تلاش کنید.",
  };
}

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "viragostar-api" });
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
