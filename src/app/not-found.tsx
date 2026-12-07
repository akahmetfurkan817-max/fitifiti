import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F7FB] p-6 text-center">
      <h1 className="text-3xl font-extrabold text-[#0D47A1]">404</h1>
      <p className="mt-2 text-sm text-slate-600">Aradığınız sayfa bulunamadı.</p>
      <Link
        href="/"
        className="mt-4 rounded-xl bg-[#0D47A1] px-5 py-2.5 text-xs font-bold text-white"
      >
        Ana Sayfaya Dön
      </Link>
    </div>
  );
}
