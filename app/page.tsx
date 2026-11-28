"use client";
import { useState } from "react";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [generatedCode, setGeneratedCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [lang, setLang] = useState<"en" | "ar">("en");

  const t = {
    en: {
      title: "Codak AI",
      subtitle: "Describe any website, SaaS, or online store — our AI builds it in seconds.",
      placeholder: "Example: Build a luxury watch e-commerce store with a dark and gold theme, product cards, and a checkout button...",
      button: "Build Platform Now 🚀",
      loading: "Building your platform...",
      preview: "Live Platform Preview",
      copy: "Copy Code",
      download: "Download HTML",
      feeNote: "Powered by Codak AI • 10% platform commission applies on store sales",
      switchBtn: "العربية",
    },
    ar: {
      title: "منصة كودك AI",
      subtitle: "اكتب وصف أي موقع أو متجر إلكتروني — وسيقوم الذكاء الاصطناعي ببرمجته في ثوانٍ.",
      placeholder: "مثال: أريد متجر إلكتروني لبيع الساعات الفاخرة باللون الأسود والذهبي مع بطاقات منتجات وزر شراء...",
      button: "اصنع المنصة الآن 🚀",
      loading: "جاري بناء منصتك...",
      preview: "معاينة حية للمنصة المُنشأة",
      copy: "نسخ الكود",
      download: "تحميل الملف",
      feeNote: "مدعوم بواسطة كودك AI • تطبق عمولة 10% على مبيعات المتاجر",
      switchBtn: "English",
    },
  }[lang];

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (data.code) {
        setGeneratedCode(data.code);
      } else {
        alert(lang === "en" ? "Error generating code. Check your API Key." : "حدث خطأ. تأكد من مفتاح API.");
      }
    } catch {
      alert(lang === "en" ? "Connection error" : "خطأ في الاتصال");
    }
    setLoading(false);
  };

  const handleDownload = () => {
    const blob = new Blob([generatedCode], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "my-platform.html";
    a.click();
  };

  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-screen bg-slate-950 text-white font-sans">
      {/* Navbar */}
      <nav className="border-b border-slate-800 px-6 py-4 flex justify-between items-center max-w-6xl mx-auto">
        <div className="text-2xl font-extrabold bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
          {t.title}
        </div>
        <button
          onClick={() => setLang(lang === "en" ? "ar" : "en")}
          className="bg-slate-800 hover:bg-slate-700 px-4 py-1.5 rounded-lg text-sm font-medium border border-slate-700 transition"
        >
          🌐 {t.switchBtn}
        </button>
      </nav>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-12">
        <div className="text-center mb-10">
          <h1 className="text-4xl md:text-5xl font-bold mb-4">{t.title}</h1>
          <p className="text-slate-400 text-lg max-w-2xl mx-auto">{t.subtitle}</p>
        </div>

        {/* Prompt Input Box */}
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-2xl mb-10">
          <textarea
            className="w-full p-4 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition"
            rows={4}
            placeholder={t.placeholder}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <div className="flex flex-col sm:flex-row justify-between items-center mt-4 gap-4">
            <span className="text-xs text-slate-500">{t.feeNote}</span>
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 rounded-xl font-bold text-base shadow-lg transition disabled:opacity-50"
            >
              {loading ? t.loading : t.button}
            </button>
          </div>
        </div>

        {/* Live Preview Section */}
        {generatedCode && (
          <div className="bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-700">
            <div className="bg-slate-800 px-4 py-3 text-sm text-slate-200 flex flex-wrap justify-between items-center gap-2">
              <span className="font-semibold">✨ {t.preview}</span>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(generatedCode);
                    alert(lang === "en" ? "Copied!" : "تم النسخ!");
                  }}
                  className="bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg text-white text-xs font-medium transition"
                >
                  {t.copy}
                </button>
                <button
                  onClick={handleDownload}
                  className="bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 rounded-lg text-white text-xs font-medium transition"
                >
                  {t.download}
                </button>
              </div>
            </div>
            <iframe
              srcDoc={generatedCode}
              className="w-full h-[650px] border-0 bg-white"
              title="Live Preview"
            />
          </div>
        )}
      </main>
    </div>
  );
}
