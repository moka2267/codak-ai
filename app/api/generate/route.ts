import { NextResponse } from "next/server";
import { supabase } from "../../../supabase";

export async function POST(req: Request) {
  try {
    const { prompt, currentCode } = await req.json();

    if (!prompt) {
      return NextResponse.json({ error: "يرجى كتابة وصف الموقع أولاً" }, { status: 400 });
    }

    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({ error: "مفتاح GROQ_API_KEY غير موجود في Vercel" }, { status: 500 });
    }

    const tailwindCdn = String.fromCharCode(
      104,116,116,112,115,58,47,47,99,100,110,46,116,97,105,108,119,105,110,100,99,115,115,46,99,111,109
    );

    const systemPrompt = `You are an expert e-commerce web designer. Build a complete, vibrant, modern, responsive HTML online store based on the user's request.
Rules:
1. Include <script src="${tailwindCdn}"></script> in the <head>.
2. If Arabic, use <html lang="ar" dir="rtl"> and Google Fonts 'Cairo'.
3. Show 3 to 4 realistic products with clear prices, and a button on every product with: onclick="openCodakCheckout('PRODUCT_NAME', PRICE_NUMBER)"
4. Return ONLY valid HTML starting with <!DOCTYPE html> and ending with </html>. No markdown backticks.`;

    const messages = [
      { role: "system", content: systemPrompt },
      ...(currentCode
        ? [
            { role: "assistant", content: currentCode },
            { role: "user", content: `Modify this store based on: ${prompt}. Return full valid HTML.` },
          ]
        : [{ role: "user", content: prompt }]),
    ];

    const groqUrl = String.fromCharCode(
      104,116,116,112,115,58,47,47,97,112,105,46,103,114,111,113,46,99,111,109,47,111,112,101,110,97,105,47,118,49,47,99,104,97,116,47,99,111,109,112,108,101,116,105,111,110,115
    );

        const modelsUrl = String.fromCharCode(
      104,116,116,112,115,58,47,47,97,112,105,46,103,114,111,113,46,99,111,109,47,111,112,101,110,97,105,47,118,49,47,109,111,100,101,108,115
    );
    const modelsRes = await fetch(modelsUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const modelsData = await modelsRes.json();
    const availableModels = Array.isArray(modelsData.data)
      ? modelsData.data
          .map((m: { id: string }) => m.id)
          .filter((id: string) => !id.includes("whisper") && !id.includes("guard") && !id.includes("tts"))
      : [];

    const selectedModel =
      availableModels.find((id: string) => id.includes("70b") || id.includes("qwen") || id.includes("llama") || id.includes("gpt")) ||
      availableModels.at(0) ||
      "llama-3.1-8b-instant";

    const response = await fetch(groqUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: selectedModel,
        messages,
        temperature: 0.6,
      }),
    });
    

    const rawText = await response.text();
    if (!response.ok) {
      return NextResponse.json(
        { error: `رد Groq (${response.status}): ${rawText.slice(0, 150)}` },
        { status: 500 }
      );
    }

    const data = JSON.parse(rawText);
    const firstChoice = Array.isArray(data.choices) ? data.choices.at(0) : null;
    let code = firstChoice?.message?.content || "";
    code = code.replace(/```html/gi, "").replace(/```/g, "").trim();

    const injectedScripts = `
    <div id="codak-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:9999;align-items:center;justify-content:center;padding:16px;font-family:sans-serif;">
      <div style="background:#111827;color:white;padding:24px;border-radius:16px;max-width:400px;width:100%;border:1px solid #374151;direction:rtl;">
        <h3 style="font-size:18px;font-weight:bold;margin-bottom:8px;">إتمام الطلب: <span id="codak-prod-name" style="color:#34d399;"></span></h3>
        <p style="font-size:14px;color:#9ca3af;margin-bottom:16px;">المبلغ المطلوب: <strong id="codak-prod-price" style="color:white;"></strong></p>
        <input id="codak-cust-name" type="text" placeholder="الاسم بالكامل" style="width:100%;padding:10px;margin-bottom:10px;border-radius:8px;background:#1f2937;border:1px solid #374151;color:white;" />
        <input id="codak-cust-phone" type="text" placeholder="رقم الهاتف / الواتساب" style="width:100%;padding:10px;margin-bottom:16px;border-radius:8px;background:#1f2937;border:1px solid #374151;color:white;" />
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button onclick="document.getElementById('codak-modal').style.display='none'" style="padding:8px 16px;background:#374151;color:white;border:none;border-radius:8px;cursor:pointer;">إلغاء</button>
          <button onclick="submitCodakOrder()" style="padding:8px 16px;background:#10b981;color:white;font-weight:bold;border:none;border-radius:8px;cursor:pointer;">تأكيد الشراء ✅</button>
        </div>
      </div>
    </div>
    <script>
      let currentAmount = 0;
      let currentProd = '';
      function openCodakCheckout(name, price) {
        currentProd = name;
        currentAmount = Number(price) || 0;
        document.getElementById('codak-prod-name').innerText = name;
        document.getElementById('codak-prod-price').innerText = currentAmount;
        document.getElementById('codak-modal').style.display = 'flex';
      }
      function submitCodakOrder() {
        const name = document.getElementById('codak-cust-name').value;
        if(!name) { alert('يرجى إدخال الاسم'); return; }
        window.parent.postMessage({ type: 'CODAK_ORDER', amount: currentAmount, productName: currentProd }, '*');
        document.getElementById('codak-modal').style.display = 'none';
        alert('تم استلام طلبك بنجاح! شكراً لتسوقك معنا.');
      }
    </script>
    </body>`;

    if (code.includes("</body>")) {
      code = code.replace("</body>", injectedScripts);
    } else {
      code += injectedScripts;
    }

    if (code) {
      await supabase.from("generated_sites").insert([{ prompt, generated_code: code }]);
    }

    return NextResponse.json({ code });
  } catch (error: any) {
    return NextResponse.json({ error: "خطأ السيرفر: " + (error?.message || "غير معروف") }, { status: 500 });
  }
}
