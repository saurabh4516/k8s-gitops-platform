import { LoaderCircle } from "lucide-react";

export function Loading({ label = "Loading your CloudCart..." }: { label?: string }) {
  return <div className="flex min-h-[220px] items-center justify-center gap-3 text-sm text-ink/60"><LoaderCircle className="animate-spin text-forest" size={19} />{label}</div>;
}

export function ErrorMessage({ message, retry }: { message: string; retry?: () => void }) {
  return <div role="alert" className="my-8 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-800">{message}{retry && <button className="ml-3 font-semibold underline" onClick={retry}>Try again</button>}</div>;
}
