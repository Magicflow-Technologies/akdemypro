export default function CoachLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-3 w-28 bg-slate-200 rounded-full" />
          <div className="h-7 w-44 bg-slate-200 rounded-xl" />
        </div>
        <div className="h-10 w-24 bg-slate-200 rounded-xl" />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="h-20 bg-white border border-slate-200 rounded-2xl" />
        <div className="h-20 bg-white border border-slate-200 rounded-2xl" />
        <div className="h-20 bg-white border border-slate-200 rounded-2xl" />
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl p-5 space-y-3">
        <div className="h-4 w-40 bg-slate-200 rounded-lg" />
        <div className="h-14 bg-slate-100 rounded-2xl" />
        <div className="h-14 bg-slate-100 rounded-2xl" />
        <div className="h-14 bg-slate-100 rounded-2xl" />
      </div>
    </div>
  );
}
