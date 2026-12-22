import React, { useState, useRef } from 'react';
import {
  ChevronLeft,
  DownloadCloud,
  UploadCloud,
  FileJson,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import {
  exportFullBackupJSON,
  validateBackupJSON,
  exportTransactionsToCSV,
  parseCSVTransactions
} from '../../utils/backup';

const BackupRestoreModal = React.memo(
  ({ data, settings, onRestoreJSON, onImportCSV, onBack, showToast, t }) => {
    const [jsonPreview, setJsonPreview] = useState(null);
    const [csvPreview, setCsvPreview] = useState(null);
    const [isWorking, setIsWorking] = useState(false);

    const jsonInputRef = useRef(null);
    const csvInputRef = useRef(null);

    const handleExportJSON = () => {
      exportFullBackupJSON(data, settings);
      showToast('完整 JSON 備份檔已下載！');
    };

    const handleExportCSV = () => {
      if (!data.tx || data.tx.length === 0) {
        return showToast('目前沒有交易紀錄可以匯出喔！', 'error');
      }
      exportTransactionsToCSV(data.tx, data.accounts);
      showToast('CSV 匯出成功！可直接匯入 Google Sheets');
    };

    const handleSelectJSON = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const result = validateBackupJSON(text);
        setJsonPreview({ ...result, fileName: file.name });
        setCsvPreview(null);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        e.target.value = '';
      }
    };

    const handleSelectCSV = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const result = parseCSVTransactions(text, data.accounts, data.categories);
        setCsvPreview({ ...result, fileName: file.name });
        setJsonPreview(null);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        e.target.value = '';
      }
    };

    const handleConfirmRestoreJSON = async () => {
      if (!jsonPreview) return;
      setIsWorking(true);
      try {
        await onRestoreJSON(jsonPreview.backup);
        setJsonPreview(null);
      } finally {
        setIsWorking(false);
      }
    };

    const handleConfirmImportCSV = async () => {
      if (!csvPreview || csvPreview.records.length === 0) return;
      setIsWorking(true);
      try {
        await onImportCSV(csvPreview.records);
        setCsvPreview(null);
      } finally {
        setIsWorking(false);
      }
    };

    return (
      <div className="space-y-5 pb-8 pt-2">
        <button
          onClick={onBack}
          className={`text-sm font-bold ${t.textM} flex items-center gap-1.5 hover:text-indigo-500 transition-colors`}
        >
          <ChevronLeft className="w-4 h-4" /> 返回設定
        </button>

        {/* 完整 JSON 備份與還原 */}
        <div className={`p-5 rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm space-y-4`}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-500">
              <FileJson className="w-6 h-6" />
            </div>
            <div>
              <h4 className={`font-black text-base ${t.text}`}>完整系統備份與還原 (JSON)</h4>
              <p className={`text-xs font-bold ${t.textM}`}>
                包含所有明細、帳戶、帳單、存錢計畫、記事、目標與設定
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleExportJSON}
              className={`py-3.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 ${t.primary} ${t.primaryBtnText} shadow-md active:scale-95 transition-all`}
            >
              <DownloadCloud className="w-4 h-4" /> 下載完整備份
            </button>
            <button
              onClick={() => jsonInputRef.current?.click()}
              disabled={isWorking}
              className={`py-3.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 ${t.bg} border ${t.border} ${t.text} shadow-sm active:scale-95 transition-all hover:border-sky-500/40`}
            >
              <UploadCloud className="w-4 h-4 text-sky-500" /> 選擇備份還原
            </button>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleSelectJSON}
            />
          </div>

          {jsonPreview && (
            <div className={`p-4 rounded-2xl border border-sky-500/30 bg-sky-500/5 space-y-3`}>
              <div className="flex items-center gap-2 text-sky-500 font-black text-sm">
                <CheckCircle2 className="w-4 h-4" /> 已解析備份檔：{jsonPreview.fileName}
              </div>
              <p className={`text-xs font-bold ${t.textM}`}>
                備份時間：{jsonPreview.summary.exportedAt ? new Date(jsonPreview.summary.exportedAt).toLocaleString() : '未知'}
                <br />
                共 {jsonPreview.summary.totalDocs} 筆資料（交易 {jsonPreview.summary.colCounts.shared_ledger || 0} 筆、帳戶 {jsonPreview.summary.colCounts.shared_accounts || 0} 筆、帳單 {jsonPreview.summary.colCounts.shared_bills || 0} 筆）
              </p>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-500">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                還原將合併/覆寫相同 ID 的資料，現有不同 ID 的資料會保留。
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setJsonPreview(null)}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-xs ${t.bg} border ${t.border}`}
                >
                  取消
                </button>
                <button
                  onClick={handleConfirmRestoreJSON}
                  disabled={isWorking}
                  className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-sky-500 text-white shadow-md flex items-center justify-center gap-1.5 active:scale-95"
                >
                  {isWorking && <Loader2 className="w-3.5 h-3.5 animate-spin" />} 確認執行還原
                </button>
              </div>
            </div>
          )}
        </div>

        {/* CSV 匯出與匯入 */}
        <div className={`p-5 rounded-[1.5rem] border ${t.border} ${t.cardInner} shadow-sm space-y-4`}>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h4 className={`font-black text-base ${t.text}`}>試算表 CSV 匯出 / 匯入</h4>
              <p className={`text-xs font-bold ${t.textM}`}>
                相容 Google Sheets 與 Excel，支援標準格式批次匯入交易明細
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleExportCSV}
              className="py-3.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 bg-emerald-500 text-white shadow-md active:scale-95 transition-all"
            >
              <DownloadCloud className="w-4 h-4" /> 匯出 CSV 明細
            </button>
            <button
              onClick={() => csvInputRef.current?.click()}
              disabled={isWorking}
              className={`py-3.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 ${t.bg} border ${t.border} ${t.text} shadow-sm active:scale-95 transition-all hover:border-emerald-500/40`}
            >
              <UploadCloud className="w-4 h-4 text-emerald-500" /> 匯入 CSV 明細
            </button>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleSelectCSV}
            />
          </div>

          {csvPreview && (
            <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 space-y-3">
              <div className="flex items-center gap-2 text-emerald-500 font-black text-sm">
                <CheckCircle2 className="w-4 h-4" /> 已解析 CSV：{csvPreview.fileName}
              </div>
              <p className={`text-xs font-bold ${t.textM}`}>
                可匯入 {csvPreview.records.length} 筆有效交易
                {csvPreview.errors.length > 0 && `（略過 ${csvPreview.errors.length} 筆格式異常列）`}
              </p>
              {csvPreview.records.slice(0, 3).map((r, i) => (
                <div
                  key={i}
                  className={`text-[11px] font-bold flex justify-between px-3 py-1.5 rounded-lg ${t.bg} border ${t.border}`}
                >
                  <span>
                    {r.date} · {r.category || '轉帳'} {r.note && `(${r.note})`}
                  </span>
                  <span className={r.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}>
                    ${r.amount.toLocaleString()}
                  </span>
                </div>
              ))}
              <div className="flex gap-2">
                <button
                  onClick={() => setCsvPreview(null)}
                  className={`flex-1 py-2.5 rounded-xl font-bold text-xs ${t.bg} border ${t.border}`}
                >
                  取消
                </button>
                <button
                  onClick={handleConfirmImportCSV}
                  disabled={isWorking || csvPreview.records.length === 0}
                  className="flex-1 py-2.5 rounded-xl font-bold text-xs bg-emerald-500 text-white shadow-md flex items-center justify-center gap-1.5 active:scale-95 disabled:opacity-50"
                >
                  {isWorking && <Loader2 className="w-3.5 h-3.5 animate-spin" />} 確認匯入 ({csvPreview.records.length} 筆)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
);

export default BackupRestoreModal;
