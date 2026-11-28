"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../../supabase";

export default function PublicSitePage() {
  const params = useParams();
  const [project, setProject] = useState<{ code: string; title: string } | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!params?.id) return;
    supabase
      .from("projects")
      .select("code, title")
      .eq("id", params.id)
      .single()
      .then(({ data }) => {
        if (data) setProject(data);
        else setNotFound(true);
      });
  }, [params?.id]);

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
    <iframe
      srcDoc={project.code}
      className="w-screen h-screen border-0 m-0 p-0 block"
      title={project.title}
      sandbox="allow-scripts allow-forms allow-modals"
    />
  );
}
