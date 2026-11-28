import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();

    const response = await fetch("https://" + "api." + "groq.com" + "/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          {
            role: "system",
            content:
              "You are an expert web developer and UI/UX designer. Build a complete, modern, responsive website or e-commerce store based on the user's description. Use HTML and Tailwind CSS (via CDN <script src='https://tailwindcss.com'></script>) in a single self-contained file. Return ONLY the raw HTML code without any markdown formatting, backticks, or explanations.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.7,
      }),
    });

    const data = await response.json();
    let code = data.choices?.[0]?.message?.content || "";
    code = code.replace(/```html/g, "").replace(/```/g, "").trim();

    return NextResponse.json({ code });
  } catch (error) {
    return NextResponse.json({ error: "Failed to generate platform" }, { status: 500 });
  }
}
