"use client";
import { useState, useEffect } from "react";
import { supabase } from "../supabase";

const OWNER_EMAIL = process.env.NEXT_PUBLIC_OWNER_EMAIL || "";
// ⚠️ ضع رقم الواتساب والتليفون الفعلي للدعم الفني هنا
const SUPPORT_PHONE = "201211499704";
const DISPLAY_PHONE = "+20 121 149 9704";
const SUPPORTED_CURRENCIES = [
  { code: "USD", symbol: "$", name: "الدولار الأمريكي (USD)", minWithdraw: 10 },
  { code: "EUR", symbol: "€", name: "اليورو الأوروبي (EUR)", minWithdraw: 10 },
  { code: "GBP", symbol: "£", name: "الجنيه الإسترليني (GBP)", minWithdraw: 10 },
  { code: "SAR", symbol: "ر.س", name: "الريال السعودي (SAR)", minWithdraw: 50 },
  { code: "AED", symbol: "د.إ", name: "الدرهم الإماراتي (AED)", minWithdraw: 50 },
  { code: "KWD", symbol: "د.ك", name: "الدينار الكويتي (KWD)", minWithdraw: 5 },
  { code: "QAR", symbol: "ر.ق", name: "الريال القطري (QAR)", minWithdraw: 50 },
  { code: "BHD", symbol: "د.ب", name: "الدينار البحريني (BHD)", minWithdraw: 5 },
  { code: "OMR", symbol: "ر.ع", name: "الريال العماني (OMR)", minWithdraw: 5 },
  { code: "EGP", symbol: "ج.م", name: "الجنيه المصري (EGP)", minWithdraw: 250 },
];


export default function Home() {
  const [user, setUser] = useState<any>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [selectedCurrency, setSelectedCurrency] = useState("USD");
  const [projects, setProjects] = useState<any[]>([]);
  const [userBalances, setUserBalances] = useState<Record<string, number>>({});
  const [ownerProfits, setOwnerProfits] = useState<Record<string, number>>({});

  const [prompt, setPrompt] = useState("");
  const [autoReply, setAutoReply] = useState("أهلاً بك! كيف يمكنني مساعدتك اليوم؟");
  const [code, setCode] = useState("");
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"preview" | "code">("preview");

  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState("InstaPay / Vodafone Cash");
  const [payoutDetails, setPayoutDetails] = useState("");

  const isOwner = user?.email && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
  const currentCurrencyObj =
    SUPPORTED_CURRENCIES.find((c) => c.code === selectedCurrency) || SUPPORTED_CURRENCIES.at(0)!;

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser?.email) loadUserData(currentUser.email);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      if (currentUser?.email) loadUserData(currentUser.email);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const loadUserData = async (userEmail: string) => {
    const { data: userProjects } = await supabase
      .from("projects")
      .select("*")
      .eq("user_email", userEmail)
      .order("created_at", { ascending: false });
    if (userProjects) setProjects(userProjects);

    const { data: userSales } = await supabase
      .from("sales")
      .select("currency, seller_net")
      .eq("seller_email", userEmail);

    if (userSales) {
      const balances: Record<string, number> = {};
      userSales.forEach((s) => {
        balances[s.currency] = (balances[s.currency] || 0) + Number(s.seller_net || 0);
      });
      setUserBalances(balances);
    }

    if (userEmail.toLowerCase() === OWNER_EMAIL.toLowerCase()) {
      const { data: allSales } = await supabase.from("sales").select("currency, owner_fee");
      if (allSales) {
        const profits: Record<string, number> = {};
        allSales.forEach((s) => {
          profits[s.currency] = (profits[s.currency] || 0) + Number(s.owner_fee || 0);
        });
        setOwnerProfits(profits);
      }
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      if (authMode === "register") {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error && error.message.toLowerCase().includes("already")) {
          const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({ email, password });
          if (loginErr) alert("خطأ في الدخول: " + loginErr.message);
          else if (loginData.user) setUser(loginData.user);
        } else if (error) {
          alert("خطأ: " + error.message);
        } else if (data.user) {
          setUser(data.user);
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) alert("خطأ في الدخول: " + error.message);
        else if (data.user) setUser(data.user);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleWithdrawRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const available = userBalances[selectedCurrency] || 0;

    if (available < currentCurrencyObj.minWithdraw) {
      alert(
        `الحد الأدنى للسحب بعملة ${currentCurrencyObj.code} هو ${currentCurrencyObj.minWithdraw} ${currentCurrencyObj.symbol}`
      );
      return;
    }

    const { error } = await supabase.from("withdrawal_requests").insert([
      {
        user_email: user.email,
        currency: selectedCurrency,
        amount: available,
        payout_method: payoutMethod,
        payout_details: payoutDetails,
      },
    ]);

    if (!error) {
      alert(`تم إرسال طلب سحب بقيمة ${available.toFixed(2)} ${selectedCurrency} بنجاح!`);
      setShowWithdrawModal(false);
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `${prompt} (استخدم عملة ${currentCurrencyObj.name} في الأسعار)`,
          currentCode: code,
          autoReply,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        alert(data.error || "خطأ في التوليد");
      } else {
        setCode(data.code);
        const { data: saved } = await supabase
          .from("projects")
          .insert([
            {
              user_email: user.email,
              title: prompt.slice(0, 40),
              prompt,
              code: data.code,
              auto_reply: autoReply,
            },
          ])
          .select()
          .single();

        if (saved) {
          setActiveProjectId(saved.id);
          loadUserData(user.email);
        }
        setPrompt("");
        setActiveTab("preview");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "codak-ai-site.html";
    a.click();
  };
  if (!user) {
    return (
      <div dir="rtl" className="min-h-screen bg-gray-950 text-white font-sans flex flex-col justify-between">
        
        {/* الشريط العلوي */}
        <header className="border-b border-gray-800/80 bg-gray-900/60 backdrop-blur-md sticky top-0 z-50">
          <div className="px-6 py-4 flex justify-between items-center max-w-7xl mx-auto w-full">
            <div className="flex items-center gap-3">
              <span className="text-2xl font-extrabold bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">
                كودك AI • Codak AI
              </span>
              <span className="hidden sm:inline-block text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
                منصة مؤمّنة 100%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <a
                href={`https://wa.me/201211499704`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-block text-xs text-gray-300 hover:text-emerald-400 transition"
              >
                الدعم الفني
              </a>
              <button
                type="button"
                onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
                className="text-sm bg-gray-800 hover:bg-gray-700 border border-gray-700 px-4 py-2 rounded-lg font-medium transition"
              >
                {authMode === "login" ? "إنشاء حساب جديد" : "تسجيل الدخول"}
              </button>
            </div>
          </div>
        </header>

        {/* القسم الرئيسي ونموذج التسجيل */}
        <main className="max-w-7xl mx-auto px-6 py-12 w-full">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            
            {/* النصوص التسويقية وعوامل الثقة */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex flex-wrap items-center gap-2 bg-blue-950/60 text-blue-300 border border-blue-800/60 text-xs px-3.5 py-1.5 rounded-full">
                <span>🌍 يدعم العملات العالمية والمحلية:</span>
                <span className="font-bold text-white">EGP • SAR • AED • KWD • USD • EUR • GBP</span>
              </div>

              <h1 className="text-4xl md:text-5xl font-extrabold leading-tight">
                ابنِ موقعك بالذكاء الاصطناعي <br />
                <span className="text-blue-400">وبِع بأي عملة في العالم</span>
              </h1>

              <p className="text-gray-300 text-lg leading-relaxed">
                منصة سحابية متكاملة لبناء المواقع والمتاجر الإلكترونية في دقائق مع ردود آلية ذكية. 
                <strong className="text-emerald-400"> ابدأ مجاناً بدون أي اشتراك شهري </strong> 
                واسحب أرباحك بعملتك المحلية أو الدولية (عمولة المنصة 10% فقط عند إتمام البيع).
              </p>

              {/* شارات الثقة السريعة */}
              <div className="grid grid-cols-3 gap-4 pt-2 border-t border-gray-800/80 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-gray-300">
                  <span className="text-emerald-400 text-lg">✓</span>
                  <span>تأسيس مجاني 100%</span>
                </div>
                <div className="flex items-center gap-2 text-gray-300">
                  <span className="text-emerald-400 text-lg">✓</span>
                  <span>سحب أرباح مضمون</span>
                </div>
                <div className="flex items-center gap-2 text-gray-300">
                  <span className="text-emerald-400 text-lg">✓</span>
                  <span>دعم واتساب مباشر</span>
                </div>
              </div>
            </div>

            {/* نموذج التسجيل والدخول */}
            <div className="lg:col-span-5">
              <form onSubmit={handleAuth} className="bg-gray-900 border border-gray-800 p-8 rounded-2xl shadow-2xl space-y-5">
                <div>
                  <h2 className="text-2xl font-bold text-white">
                    {authMode === "register" ? "إنشاء حساب تاجر مجاني" : "تسجيل الدخول لحسابك"}
                  </h2>
                  <p className="text-xs text-gray-400 mt-1">
                    {authMode === "register" 
                      ? "ابدأ بناء متجرك الآن في أقل من دقيقة بدون بطاقة بنكية" 
                      : "أهلاً بعودتك إلى لوحة تحكم متجرك"}
                  </p>
                </div>

                <div className="space-y-3">
                  <input
                    type="email"
                    required
                    placeholder="البريد الإلكتروني"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 focus:border-blue-500 rounded-xl p-3.5 text-sm outline-none transition"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="كلمة المرور (6 أحرف على الأقل)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-gray-800 border border-gray-700 focus:border-blue-500 rounded-xl p-3.5 text-sm outline-none transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 py-3.5 rounded-xl font-bold text-base shadow-lg shadow-blue-600/20 transition"
                >
                  {authLoading ? "جاري التحميل..." : authMode === "register" ? "ابدأ الآن مجاناً 🚀" : "دخول للمنصة"}
                </button>

                <p className="text-center text-xs text-gray-400">
                  {authMode === "register" ? "لديك حساب بالفعل؟ " : "ليس لديك حساب؟ "}
                  <button
                    type="button"
                    onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
                    className="text-blue-400 hover:underline font-semibold"
                  >
                    {authMode === "register" ? "سجل الدخول من هنا" : "أنشئ حساباً مجانياً"}
                  </button>
                </p>
              </form>
            </div>
          </div>

          {/* قسم بناء الثقة والأمان للتجار */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20">
            <div className="bg-gray-900/60 border border-gray-800 p-6 rounded-2xl">
              <div className="text-2xl mb-3">🛡️</div>
              <h3 className="text-lg font-bold text-white mb-2">بدون أي مخاطرة مالية</h3>
              <p className="text-sm text-gray-400 leading-relaxed">
                لا توجد اشتراكات شهرية أو رسوم مخفية. المنصة مجانية بالكامل، وتُخصم عمولة 10% فقط عند نجاح عمليات البيع الفعلية في متجرك.
              </p>
            </div>

            <div className="bg-gray-900/60 border border-gray-800 p-6 rounded-2xl">
              <div className="text-2xl mb-3">💳</div>
              <h3 className="text-lg font-bold text-white mb-2">حماية المدفوعات وسحب الأرباح</h3>
              <p className="text-sm text-gray-400 leading-relaxed">
                لوحة تحكم مالية شفافة توضح أرباحك الصافية لحظة بلحظة مع إمكانية سحب الرصيد عبر إنستا باي، فودافون كاش، أو التحويل البنكي بكل أمان.
              </p>
            </div>

            <div className="bg-gray-900/60 border border-gray-800 p-6 rounded-2xl">
              <div className="text-2xl mb-3">⚡</div>
              <h3 className="text-lg font-bold text-white mb-2">دعم فني مباشر عبر الواتساب</h3>
              <p className="text-sm text-gray-400 leading-relaxed">
                فريق الدعم الفني متاح للرد على استفسارات التجار ومساعدتك في تجهيز متجرك وتشغيله بأعلى كفاءة.
              </p>
            </div>
          </div>
        </main>

        {/* الفوتر السفلي ورقم التواصل */}
        <footer className="bg-gray-900 border-t border-gray-800 mt-12">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center text-center md:text-right">
              
              <div>
                <h4 className="text-lg font-bold text-white">كودك AI • Codak AI</h4>
                <p className="text-xs text-gray-400 mt-1">
                  منصة سحابية موثوقة لبناء المتاجر الإلكترونية بالذكاء الاصطناعي.
                </p>
              </div>

              <div className="flex justify-center gap-4 text-xs text-gray-400">
                <button
                  type="button"
                  onClick={() => alert("سياسة العمولات: المنصة مجانية 100% ولا يتم فرض أي اشتراكات شهرية. تحصل المنصة على 10% فقط من صافي قيمة المبيعات الناجحة.")}
                  className="hover:text-white transition"
                >
                  سياسة العمولات (10%)
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={() => alert("سياسة الخصوصية والأمان: جميع بيانات التجار والعملاء مشفرة ومحمية بالكامل، ويمكنك سحب أرباحك في أي وقت عند الوصول للحد الأدنى.")}
                  className="hover:text-white transition"
                >
                  الأمان والخصوصية
                </button>
              </div>

                           <div className="md:text-left">
                <p className="text-xs text-gray-400 mb-1">للدعم الفني وتواصل التجار (واتساب / اتصال):</p>
                <a
                  href={`https://wa.me/201211499704`}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="inline-flex items-center gap-2 text-base font-bold text-emerald-400 hover:text-emerald-300 transition"
                >
                  <span>📞 {DISPLAY_PHONE}</span>
                </a>
              </div>
            </div>

            <div className="border-t border-gray-800 mt-6 pt-4 text-center text-xs text-gray-500">
              Codak AI Global Multi-Currency Platform © 2026 • جميع الحقوق محفوظة
            </div>
          </div>
        </footer>

      </div>
    );
  }

  return (
    <div dir="rtl" className="flex flex-col h-screen bg-gray-950 text-white font-sans">
      {isOwner && (
        <div className="bg-amber-500/15 border-b border-amber-500/40 px-6 py-2 flex flex-wrap justify-between items-center text-xs gap-2">
          <div className="flex items-center gap-2 text-amber-300 font-bold flex-wrap">
            <span>👑 أرباح المالك الصافية (10%):</span>
            {Object.keys(ownerProfits).length === 0 ? (
              <span className="bg-amber-500/20 px-2 py-0.5 rounded">$0.00 USD</span>
            ) : (
              Object.entries(ownerProfits).map(([curr, val]) => (
                <span key={curr} className="bg-amber-500/20 px-2.5 py-0.5 rounded text-amber-200">
                  {val.toFixed(2)} {curr}
                </span>
              ))
            )}
          </div>
          <span className="text-amber-400/80">لوحة المالك الخاصة</span>
        </div>
      )}

      <header className="h-14 bg-gray-900 border-b border-gray-800 px-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="text-xl font-extrabold text-blue-400">كودك AI</span>
          <div className="flex gap-1 bg-gray-800 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`px-3 py-1 rounded text-xs ${activeTab === "preview" ? "bg-blue-600" : "text-gray-400"}`}
            >
              معاينة
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("code")}
              className={`px-3 py-1 rounded text-xs ${activeTab === "code" ? "bg-blue-600" : "text-gray-400"}`}
            >
              الكود
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-gray-800 border border-gray-700 px-2.5 py-1 rounded-lg flex items-center gap-2 text-xs">
            <select
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              className="bg-gray-900 text-white border border-gray-700 rounded px-2 py-1 text-xs outline-none"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>

            <span className="font-bold text-emerald-400">
              {(userBalances[selectedCurrency] || 0).toFixed(2)} {currentCurrencyObj.symbol}
            </span>

            <button
              type="button"
              onClick={() => setShowWithdrawModal(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded text-[11px] font-bold"
            >
              سحب
            </button>
          </div>

          {code && (
            <button
              type="button"
              onClick={handleDownload}
              className="bg-gray-800 hover:bg-gray-700 border border-gray-700 px-3 py-1.5 rounded-lg text-xs"
            >
              تحميل HTML ⬇️
            </button>
          )}

          {activeProjectId && (
            <a
              href={`/site/${activeProjectId}`}
              target="_blank"
              className="bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded-lg text-xs font-bold"
            >
              رابط الموقع 🌐
            </a>
          )}

          <a
            href={`https://wa.me/201211499704`}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 px-2.5 py-1.5 rounded-lg text-xs"
          >
            الدعم 💬
          </a>

          <button
            type="button"
            onClick={async () => {
              await supabase.auth.signOut();
              setUser(null);
            }}
            className="text-xs text-red-400 hover:underline mr-2"
          >
            خروج
          </button>
        </div>
      </header>
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-80 bg-gray-900 border-l border-gray-800 p-4 flex flex-col justify-between overflow-y-auto">
          <div>
            <label className="block text-xs text-gray-300 mb-1">
              {code ? "اطلب تعديلاً على الموقع:" : `اوصف الموقع أو المتجر (بـ ${currentCurrencyObj.code}):`}
            </label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="مثال: متجر إلكتروني لبيع الساعات الفاخرة..."
              className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2.5 text-sm mb-3 outline-none"
            />

            <label className="block text-xs text-gray-300 mb-1">توجيهات الرد الآلي لزبائن الموقع:</label>
            <textarea
              rows={2}
              value={autoReply}
              onChange={(e) => setAutoReply(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2 text-xs text-gray-300 mb-3 outline-none"
            />

            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || !prompt.trim()}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 py-2.5 rounded-lg text-sm font-bold"
            >
              {loading ? "جاري البناء..." : code ? "تعديل وحفظ الموقع ✨" : "اصنع وانشر الموقع 🚀"}
            </button>

            {code && (
              <button
                type="button"
                onClick={() => {
                  setCode("");
                  setActiveProjectId(null);
                }}
                className="w-full mt-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs py-2 rounded-lg"
              >
                + مشروع جديد من الصفر
              </button>
            )}

            <div className="mt-6 pt-4 border-t border-gray-800">
              <h3 className="text-xs font-bold text-gray-400 mb-2">مشاريعك المحفوظة ({projects.length})</h3>
              <div className="space-y-2">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      setCode(p.code);
                      setActiveProjectId(p.id);
                    }}
                    className="p-2.5 bg-gray-800 hover:bg-gray-750 border border-gray-700 rounded-lg cursor-pointer text-xs"
                  >
                    <p className="font-medium truncate">{p.title}</p>
                    <a
                      href={`/site/${p.id}`}
                      target="_blank"
                      onClick={(e) => e.stopPropagation()}
                      className="text-emerald-400 text-[11px] hover:underline mt-1 inline-block"
                    >
                      فتح الموقع المنشور ↗
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="text-[11px] text-gray-500 text-center pt-3 border-t border-gray-800">
            Codak AI • Global Multi-Currency
          </div>
        </aside>

        <main className="flex-1 bg-gray-950">
          {!code ? (
            <div className="h-full flex items-center justify-center text-gray-500 text-sm">
              اختر العملة واكتب فكرة مشروعك على اليمين للبدء
            </div>
          ) : activeTab === "preview" ? (
            <iframe srcDoc={code} className="w-full h-full bg-white border-0" sandbox="allow-scripts allow-forms allow-modals allow-same-origin" />
          ) : (
            <pre dir="ltr" className="p-6 text-xs text-green-400 overflow-auto h-full font-mono">
              {code}
            </pre>
          )}
        </main>
      </div>

      {showWithdrawModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleWithdrawRequest} className="bg-gray-900 border border-gray-700 p-6 rounded-2xl w-full max-w-md space-y-4">
            <h3 className="text-lg font-bold">سحب الأرباح ({currentCurrencyObj.name})</h3>
            <p className="text-xs text-gray-400">
              الرصيد المتاح:{" "}
              <strong className="text-emerald-400">
                {(userBalances[selectedCurrency] || 0).toFixed(2)} {currentCurrencyObj.symbol}
              </strong>{" "}
              (الحد الأدنى: {currentCurrencyObj.minWithdraw} {currentCurrencyObj.symbol})
            </p>
            <div>
              <label className="block text-xs text-gray-400 mb-1">وسيلة الاستلام:</label>
              <select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2.5 text-sm"
              >
                <option value="InstaPay / Vodafone Cash">إنستا باي / فودافون كاش (لمصر)</option>
                <option value="Bank Transfer / IBAN">تحويل بنكي دولي أو محلي (IBAN)</option>
                <option value="PayPal">PayPal</option>
                <option value="Payoneer">Payoneer</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">بيانات الحساب (IBAN / إيميل PayPal / رقم المحفظة):</label>
              <input
                type="text"
                required
                value={payoutDetails}
                onChange={(e) => setPayoutDetails(e.target.value)}
                placeholder="أدخل تفاصيل حساب الاستلام بدقة"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-2.5 text-sm"
              />
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                className="px-4 py-2 text-xs text-gray-400 hover:text-white"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 px-4 py-2 rounded-lg text-xs font-bold"
              >
                تأكيد طلب السحب
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
