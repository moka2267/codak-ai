import { NextResponse } from "next/server";
import { supabase } from "../../../supabase";

export async function POST(req: Request) {
  try {
    const { prompt, currentCode, autoReply } = await req.json();

    if (!prompt) {
      return NextResponse.json({ error: "يرجى كتابة وصف الموقع أولاً" }, { status: 400 });
    }

    const systemPrompt = `You are an expert e-commerce web developer and UI/UX designer. 
Build a complete, modern, responsive online store or website based on the user's description. 
CRITICAL RULES:
1. Use HTML and Tailwind CSS via CDN: <script src="https://cdn.tailwindcss.com"></script>
2. If the user's prompt is in Arabic, set <html lang="ar" dir="rtl"> and import 'Cairo' font from Google Fonts.
3. E-COMMERCE CHECKOUT INTEGRATION: Every product MUST have a functional "اطلب الآن / Buy Now" button. When clicked, open a clean checkout modal asking for Customer Name, Phone, and Address, and upon submission call:
   window.parent.postMessage({ type: 'CODAK_ORDER', amount: PRODUCT_PRICE_NUMBER, productName: 'PRODUCT_NAME' }, '*');
   and show a success confirmation message to the customer.
4. AUTO-REPLY CHAT WIDGET: Add a floating chat button at the bottom-right corner that opens a simple chat box greeting the visitor with: "${autoReply || "أهلاً بك! كيف يمكنني مساعدتك اليوم؟"}".
5. Return ONLY the raw HTML code without markdown backticks or explanations.`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...(currentCode
        ? [
            { role: "assistant", content: currentCode },
            { role: "user", content: `Modify the previous code based on this request and return the full updated HTML: ${prompt}` },
          ]
        : [{ role: "user", content: prompt }]),
    ];

    const modelsRes = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    });
    const modelsData = await modelsRes.json();
    const availableModels = Array.isArray(modelsData.data)
      ? modelsData.data.map((m: { id: string }) => m.id).filter((id: string) => !id.includes("whisper") && !id.includes("guard"))
      : [];

    const selectedModel =
      availableModels.find((id: string) => id.includes("70b") || id.includes("120b") || id.includes("qwen") || id.includes("llama")) ||
      availableModels.at(0) ||
      "llama-3.3-70b-versatile";

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: selectedModel,
        messages,
        temperature: 0.7,
      }),
    });

    const rawText = await response.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      console.error("Groq Raw Response:", response.status, rawText);
      return NextResponse.json(
        { error: `رد غير متوقع من Groq (كود ${response.status})` },
        { status: 500 }
      );
    }

    if (!response.ok) {
      return NextResponse.json(
        { error: data.error?.message || "حدث خطأ من Groq" },
        { status: 500 }
      );
    }

    const firstChoice = Array.isArray(data.choices) ? data.choices.at(0) : null;
    let code = firstChoice?.message?.content || "";
    code = code.replace(/```html/gi, "").replace(/```/g, "").trim();

    if (code) {
      try {
        await supabase.from("generated_sites").insert([
          {
            prompt,
            generated_code: code,
          },
        ]);
      } catch (dbError) {
        console.error("Supabase Insert Warning:", dbError);
      }
    }

    return NextResponse.json({ code });
  } catch (error) {
    console.error("Server Error:", error);
    return NextResponse.json({ error: "حدث خطأ داخلي في السيرفر" }, { status: 500 });
  }
}
