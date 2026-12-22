import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const DatePickerModal = React.memo(({ currentDate, onSelect, t }) => {
  const [year, setYear] = useState(currentDate.getFullYear());
  const selectedMonth = currentDate.getMonth();
  const isSameYear = year === currentDate.getFullYear();

  return (
    <div className="space-y-5 pb-8 pt-2">
      <div className={`flex items-center justify-between p-3 rounded-2xl border ${t.border} ${t.bg}`}>
        <button
          onClick={() => setYear((y) => y - 1)}
          className={`p-2 rounded-xl ${t.cardInner} border ${t.border} active:scale-95`}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="font-black text-xl tracking-wider">{year} 年</span>
        <button
          onClick={() => setYear((y) => y + 1)}
          className={`p-2 rounded-xl ${t.cardInner} border ${t.border} active:scale-95`}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: 12 }).map((_, i) => (
          <button
            key={i}
            onClick={() => onSelect(new Date(year, i, 1))}
            className={`py-4 rounded-2xl font-bold border text-lg active:scale-95 transition-all ${
              isSameYear && selectedMonth === i
                ? `${t.primary} ${t.primaryBtnText} border-transparent shadow-md`
                : `${t.bg} ${t.border} hover:border-[#E3B59B]/40`
            }`}
          >
            {i + 1}月
          </button>
        ))}
      </div>
    </div>
  );
});

export default DatePickerModal;
