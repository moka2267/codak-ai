"use client";
import { useEffect, useState } from "react";
import { supabase } from "../../../supabase";

export default function PublicSitePage() {
  const [project, setProject] = useState<{
    id: string;
    code: string;
    title: string;
    user_email: string;
    prompt?: string;
  } | null>(null);
  const [notFound, setNotFound] = useState(false);

  // استخراج العملة من وصف المشروع (افتراضي USD)
  const detectCurrency = (text: string = "") => {
    const currencies = ["EGP", "SAR", "AED", "KWD", "QAR", "BHD", "OMR", "EUR", "GBP", "USD"];
    for (const curr of currencies) {
      if (text.includes(curr)) return curr;
    }
    return "USD";
  };

  useEffect(() => {
    const id = window.location.pathname.split("/").pop();
    if (!id) {
      setNotFound(true);
      return;
    }

    supabase
      .from("projects")
      .select("id, code, title, user_email, prompt")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        if (data) setProject(data);
        else setNotFound(true);
      });
  }, []);

  // الاستماع لعمليات الشراء القادمة من داخل متجر التاجر وحساب الـ 10% تلقائياً
  useEffect(() => {
    const handleOrderMessage = async (event: MessageEvent) => {
      if (event.data?.type === "CODAK_ORDER" && project) {
        const totalAmount = Number(event.data.amount) || 0;
        if (totalAmount <= 0) return;

        const ownerFee = Number((totalAmount * 0.10).toFixed(2)); // 10% عمولتك
        const sellerNet = Number((totalAmount * 0.90).toFixed(2)); // 90% للتاجر
        const currency = detectCurrency(project.prompt);

        await supabase.from("sales").insert([
          {
            project_id: project.id,
            seller_email: project.user_email,
            currency,
            total_amount: totalAmount,
            owner_fee: ownerFee,
            seller_net: sellerNet,
          },
        ]);
      }
    };

    window.addEventListener("message", handleOrderMessage);
    return () => window.removeEventListener("message", handleOrderMessage);
  }, [project]);

  if (notFound) {
    return (
      <div dir="rtl" className="h-screen flex items-center justify-center bg-gray-950 text-white">
        عذراً، هذا الموقع غير موجود أو لم يتم نشره بعد.
      </div>
    );
  }

  if (!project) {
    return (
      <div dir="rtl" className="h-screen flex items-center justify-center bg-gray-950 text-white">
        جاري تحميل الموقع...
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      <iframe
        srcDoc={project.code}
        className="w-full h-full border-0 m-0 p-0 block"
        title={project.title}
        sandbox="allow-scripts allow-forms allow-modals allow-same-origin"
      />

      {/* شريط تسويقي صغير يجذب لك تجار جدد من كل متجر */}
      <a
        href="/"
        target="_blank"
        dir="rtl"
        className="fixed bottom-3 left-3 z-50 bg-gray-950/90 hover:bg-gray-900 text-white border border-gray-700 px-3 py-1.5 rounded-full text-[11px] font-medium shadow-lg backdrop-blur-sm flex items-center gap-1.5 transition"
      >
        <span className="text-emerald-400">⚡</span>
        <span>تم البناء بواسطة <strong>Codak AI</strong></span>
      </a>
    </div>
  );
}
