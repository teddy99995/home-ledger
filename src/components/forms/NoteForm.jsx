import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';

const NoteForm = React.memo(({ data, onSave, onDelete, t }) => {
  const [ti, setTi] = useState(data?.title || '');
  const [c, setC] = useState(data?.content || '');

  return (
    <div className={`space-y-4 flex flex-col h-full ${t.bg} p-6 rounded-[2rem] border ${t.border} shadow-inner mb-8 mt-4`}>
      <div className={`flex justify-between items-center mb-2 border-b ${t.border} pb-4`}>
        <input
          value={ti}
          onChange={(e) => setTi(e.target.value)}
          placeholder="標題..."
          className={`w-full p-2 font-black text-2xl bg-transparent border-none focus:outline-none ${t.text}`}
        />
        {data && (
          <Trash2
            onClick={() => onDelete(data.id)}
            className={`${t.textM} hover:text-red-500 cursor-pointer w-5 h-5 shrink-0 transition-colors`}
          />
        )}
      </div>
      <textarea
        value={c}
        onChange={(e) => setC(e.target.value)}
        placeholder="內容..."
        className={`flex-1 w-full p-2 resize-none min-h-[260px] font-bold text-base bg-transparent border-none focus:outline-none ${t.textM} leading-relaxed`}
      />
      <button
        onClick={() => onSave({ id: data?.id, title: ti, content: c })}
        disabled={!ti && !c}
        className={`w-full py-5 rounded-[1.5rem] font-bold text-lg text-white shadow-lg ${t.primary} disabled:opacity-50 mt-4 active:scale-95 transition-all hover:brightness-110`}
      >
        儲存筆記
      </button>
    </div>
  );
});

export default NoteForm;
