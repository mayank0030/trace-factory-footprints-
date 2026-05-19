export default function ScoreGauge({ score, size = 'lg' }) {
  const pct = Math.min(score, 100);
  const textSize = size === 'lg' ? 'text-6xl' : 'text-4xl';
  const barHeight = size === 'lg' ? 'h-4' : 'h-3';

  const getColor = () => {
    if (score >= 75) return 'bg-trace-500';
    if (score >= 50) return 'bg-amber-500';
    return 'bg-red-500';
  };

  const getTextColor = () => {
    if (score >= 75) return 'text-trace-500';
    if (score >= 50) return 'text-amber-500';
    return 'text-red-500';
  };

  return (
    <div className="flex flex-col items-center">
      <div className={`font-black ${textSize} ${getTextColor()} tracking-tight`}>
        {score}
        <span className="text-2xl text-gray-400 font-normal">/100</span>
      </div>
      <div className="w-full max-w-xs mt-2">
        <div className={`w-full bg-gray-100 rounded-full ${barHeight} overflow-hidden`}>
          <div
            className={`${barHeight} ${getColor()} rounded-full transition-all duration-1000 ease-out`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-gray-400 mt-1 px-0.5">
          <span>Poor</span>
          <span>Fair</span>
          <span>Good</span>
          <span>Excellent</span>
        </div>
      </div>
    </div>
  );
}
