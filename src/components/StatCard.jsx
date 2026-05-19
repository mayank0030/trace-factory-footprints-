export default function StatCard({ label, value, icon, color = 'text-trace-500', bg = 'bg-trace-50' }) {
  return (
    <div className="card flex items-center gap-3">
      <div className={`w-10 h-10 ${bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
        <span className={`text-lg ${color}`}>{icon}</span>
      </div>
      <div className="min-w-0">
        <p className="text-xs text-gray-500 truncate">{label}</p>
        <p className="text-lg font-bold text-[#1E293B] truncate">{value}</p>
      </div>
    </div>
  );
}
