import { NextResponse } from "next/server";
import { supabase } from "../../../supabase";

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();

    const response = await fetch("https://groq.com", {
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

    if (!response.ok) {
      return NextResponse.json({ error: data.error?.message || "Groq API Error" }, { status: 500 });
    }

    let code = data.choices?.[0]?.message?.content || "";
    code = code.replace(/```html/g, "").replace(/```/g, "").trim();

    if (code) {
      await supabase.from("generated_sites").insert([
        {
          prompt: prompt,
          generated_code: code,
        },
      ]);
    }

    return NextResponse.json({ code });
  } catch (error) {
    return NextResponse.json({ error: "Failed to generate platform" }, { status: 500 });
  }
}
