import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/LanguageContext.jsx';
import { api } from '../lib/api.js';
import { exportReportPDF } from '../lib/pdf.js';
import ScoreGauge from '../components/ScoreGauge.jsx';

export default function ReportCard() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLang();
  const reportRef = useRef(null);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api.getReport(id).then(setReport).catch(console.error).finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-trace-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!report) {
    return <div className="text-center py-12 text-gray-500">Report not found</div>;
  }

  const deductions = report.deductions || {};
  const totalDed = deductions.water + deductions.electricity + deductions.fuel + deductions.waste + deductions.tanker;

  const getScoreColor = (s) => {
    if (s >= 75) return 'text-trace-500';
    if (s >= 50) return 'text-amber-500';
    return 'text-red-500';
  };

  const dedColor = (val) => val > 0 ? 'text-red-500' : 'text-gray-400';

  const handlePDF = async () => {
    if (!reportRef.current) return
    setExporting(true)
    try {
      await exportReportPDF(reportRef.current, report)
    } catch (err) {
      console.error('PDF export failed:', err)
      alert('PDF export failed. Please try again.')
    } finally {
      setExporting(false)
    }
  };

  return (
    <div ref={reportRef} className="max-w-lg mx-auto px-4 py-4 space-y-4">
      {/* Score */}
      <div className="card text-center py-6">
        <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">{t('report.score_title')}</p>
        <ScoreGauge score={report.score} size="lg" />
      </div>

      {/* Batch info */}
      <div className="card">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-gray-400 text-xs">{t('dashboard.best_batch')}</p>
            <p className="font-semibold">{report.batch_id}</p>
          </div>
          <div>
            <p className="text-gray-400 text-xs">{t('report.resource')}</p>
            <p className="font-semibold capitalize">{report.product_type}</p>
          </div>
          <div>
            <p className="text-gray-400 text-xs">{t('batch.units')}</p>
            <p className="font-semibold">{report.units?.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-gray-400 text-xs">{t('batch.raw_material')}</p>
            <p className="font-semibold">{report.primary_raw_material || 'N/A'}</p>
          </div>
          <div>
            <p className="text-gray-400 text-xs">{t('batch.start_date')}</p>
            <p className="font-semibold">{report.start_date}</p>
          </div>
          <div>
            <p className="text-gray-400 text-xs">{t('batch.status_active')}</p>
            <p className="font-semibold capitalize">{report.status}</p>
          </div>
        </div>
      </div>

      {/* Resource Metrics */}
      <div className="card">
        <h2 className="font-semibold text-[#1E293B] mb-3">{t('report.metrics')}</h2>
        <div className="space-y-2">
          {[
            { label: t('report.water'), total: `${report.total_water?.toLocaleString()} L`, per: `${report.water_per_unit} L/unit`, note: report.has_tanker ? t('report.includes_tanker') : '' },
            { label: t('report.electricity'), total: `${report.total_electricity?.toLocaleString()} kWh`, per: `${report.elec_per_unit} kWh/unit`, note: '' },
            { label: t('report.fuel'), total: report.has_fuel ? `${report.total_fuel}` : 'None', per: report.has_fuel ? `${report.fuel_per_unit}/unit` : '0', note: report.has_fuel ? 'Used' : '' },
            { label: t('report.waste'), total: `${report.total_waste?.toLocaleString()} kg`, per: `${report.waste_per_unit} kg/unit`, note: report.worst_disposal || '' },
          ].map((row, i) => (
            <div key={i} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
              <span className="text-sm font-medium w-24">{row.label}</span>
              <span className="text-sm text-gray-900 w-28 text-right">{row.total}</span>
              <span className="text-xs text-gray-500 w-24 text-right">{row.per}</span>
              {row.note && <span className="text-[10px] text-red-400 w-16 text-right">{row.note}</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Deductions */}
      <div className="card">
        <h2 className="font-semibold text-[#1E293B] mb-3">{t('report.deductions')}</h2>
        <div className="space-y-2">
          {[
            { label: t('report.water_deduction'), val: deductions.water, reason: report.water_per_unit > 50 ? t('report.water_reason', { value: report.water_per_unit }) : t('report.within_threshold') },
            { label: t('report.electricity_deduction'), val: deductions.electricity, reason: report.elec_per_unit > 2 ? t('report.elec_reason', { value: report.elec_per_unit }) : t('report.within_threshold') },
            { label: t('report.fuel_deduction'), val: deductions.fuel, reason: report.has_fuel ? t('report.fuel_reason_yes') : t('report.fuel_reason_no') },
            { label: t('report.waste_deduction'), val: deductions.waste, reason: report.worst_disposal ? t('report.waste_reason', { method: report.worst_disposal }) : t('report.no_waste') },
            { label: t('report.tanker_deduction'), val: deductions.tanker, reason: report.has_tanker ? t('report.tanker_reason_yes') : t('report.tanker_reason_no') },
          ].map((row, i) => (
            <div key={i} className="flex items-start justify-between py-1.5 border-b border-gray-50 last:border-0">
              <div className="flex-1">
                <span className="text-sm font-medium">{row.label}</span>
                <p className="text-[10px] text-gray-400">{row.reason}</p>
              </div>
              <span className={`text-sm font-bold ${dedColor(row.val)}`}>
                {row.val > 0 ? `-${row.val}` : '0'}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between pt-2 border-t border-gray-200">
            <span className="text-sm font-bold">{t('report.total_deductions')}</span>
            <span className={`text-sm font-bold ${totalDed > 0 ? 'text-red-500' : 'text-gray-400'}`}>
              -{totalDed}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">{t('report.final_score')}</span>
            <span className={`text-lg font-black ${getScoreColor(report.score)}`}>
              {report.score} / 100
            </span>
          </div>
        </div>
      </div>

      {/* Observation */}
      {report.observation && (
        <div className="card bg-amber-50 border-amber-100">
          <h2 className="font-semibold text-amber-800 text-sm mb-1">{t('report.observation')}</h2>
          <p className="text-sm text-amber-700">{report.observation}</p>
        </div>
      )}

      {/* PDF Button */}
      <button onClick={handlePDF} disabled={exporting} className="btn-amber">
        {exporting ? 'Generating PDF...' : t('report.export_pdf')}
      </button>

      {/* Back */}
      <button onClick={() => navigate(`/batches/${id}`)} className="btn-secondary">
        {t('report.back')}
      </button>
    </div>
  );
}
