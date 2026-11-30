"use client";
import { useEffect, useState } from "react";
import { supabase } from "../../../supabase";

export default function PublicSitePage() {
  const [project, setProject] = useState<{ code: string; title: string } | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const id = window.location.pathname.split("/").pop();
    if (!id) {
      setNotFound(true);
      return;
    }

    supabase
      .from("projects")
      .select("code, title")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        if (data) setProject(data);
        else setNotFound(true);
      });
  }, []);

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
