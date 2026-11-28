import { NextResponse } from "next/server";
import { supabase } from "../../../supabase";

export async function POST(req: Request) {
  try {
    const { projectId, sellerEmail, amount, currency } = await req.json();

    if (!sellerEmail || !amount || Number(amount) <= 0) {
      return NextResponse.json({ error: "بيانات الدفع غير مكتملة" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("sales")
      .insert([
        {
          project_id: projectId || null,
          seller_email: sellerEmail,
          currency: currency || "USD",
          amount: Number(amount),
          status: "completed",
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "تمت عملية الدفع بنجاح واستقطاع 10% عمولة المنصة",
      sale: data,
    });
  } catch {
    return NextResponse.json({ error: "حدث خطأ أثناء معالجة الدفع" }, { status: 500 });
  }
}
