import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import { getLocalYYYYMMDD } from '../../utils/formatters';

const EventForm = React.memo(({ onSave, t }) => {
  const today = new Date();
  const [ti, setTi] = useState('');
  const [dateStr, setDateStr] = useState(getLocalYYYYMMDD(today));
  const [displayDate, setDisplayDate] = useState(
    `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`
  );

  const handleDateType = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 8) val = val.slice(0, 8);
    let formatted = val;
    if (val.length >= 5) formatted = `${val.slice(0, 2)}/${val.slice(2, 4)}/${val.slice(4)}`;
    else if (val.length >= 3) formatted = `${val.slice(0, 2)}/${val.slice(2)}`;
    setDisplayDate(formatted);
    if (val.length === 8) {
      const d = val.slice(0, 2);
      const m = val.slice(2, 4);
      const y = val.slice(4);
      setDateStr(`${y}-${m}-${d}`);
    }
  };

  const handleDateSelect = (e) => {
    const val = e.target.value;
    setDateStr(val);
    if (val) {
      const [y, m, d] = val.split('-');
      setDisplayDate(`${d}/${m}/${y}`);
    }
  };

  return (
    <div className="space-y-5 pb-8 pt-4">
      <div className="space-y-2">
        <label className={`block text-xs font-bold ${t.textM} px-1`}>名稱</label>
        <input
          value={ti}
          onChange={(e) => setTi(e.target.value)}
          placeholder="名稱 (例如: 結婚紀念日)"
          className={`w-full p-4 rounded-xl font-bold text-base ${t.bg} border ${t.border} shadow-inner outline-none focus:ring-2 ${t.ring} transition-all`}
        />
      </div>
      <div className="space-y-2">
        <label className={`block text-xs font-bold ${t.textM} px-1`}>日期 (DD/MM/YYYY)</label>
        <div className="relative">
          <input
            type="text"
            value={displayDate}
            onChange={handleDateType}
            placeholder="DD/MM/YYYY"
            maxLength={10}
            className={`w-full p-4 pr-12 rounded-xl ${t.bg} border ${t.border} shadow-inner font-bold text-base outline-none focus:ring-2 ${t.ring} transition-all`}
          />
          <div className="absolute right-0 top-0 bottom-0 w-12 flex items-center justify-center overflow-hidden pointer-events-none">
            <Calendar className={`w-5 h-5 ${t.textM}`} />
          </div>
          <input
            type="date"
            value={dateStr}
            onChange={handleDateSelect}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </div>
      </div>
      <button
        onClick={() => onSave({ title: ti, date: dateStr, icon: '🎉' })}
        disabled={!ti || !dateStr || displayDate.length !== 10}
        className="w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg bg-pink-500/90 disabled:opacity-50 mt-4 active:scale-95 transition-all hover:bg-pink-500"
      >
        新增日子
      </button>
    </div>
  );
});

export default EventForm;
