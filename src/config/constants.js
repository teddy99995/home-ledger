// 全球常用貨幣與國家對照表
export const POPULAR_CURRENCIES = [
  { code: 'JPY', name: '日本' },
  { code: 'USD', name: '美國' },
  { code: 'EUR', name: '歐洲' },
  { code: 'KRW', name: '韓國' },
  { code: 'HKD', name: '香港' },
  { code: 'THB', name: '泰國' },
  { code: 'GBP', name: '英國' },
  { code: 'AUD', name: '澳洲' },
  { code: 'CNY', name: '中國' },
  { code: 'SGD', name: '新加坡' },
  { code: 'MYR', name: '馬來西亞' },
  { code: 'VND', name: '越南' },
  { code: 'AED', name: '阿聯酋' },
  { code: 'EGP', name: '埃及' }
];

export const CURRENCY_COUNTRY_CODE = {
  USD: 'us',
  EGP: 'eg',
  JPY: 'jp',
  KRW: 'kr',
  EUR: 'eu',
  THB: 'th',
  HKD: 'hk',
  GBP: 'gb',
  AUD: 'au',
  CNY: 'cn',
  SGD: 'sg',
  MYR: 'my',
  VND: 'vn',
  AED: 'ae'
};

export const getCurrencyName = (code) =>
  POPULAR_CURRENCIES.find((c) => c.code === code)?.name || code;

export const getCurrencyLabel = (code) => {
  if (code === 'TWD') return '台灣 (TWD)';
  const name = getCurrencyName(code);
  return name && name !== code ? `${name} (${code})` : code;
};

// 預設家庭帳本分類設定
export const DEFAULT_CATEGORIES = {
  expense: [
    { name: '餐飲', icon: '🍽️', color: '#D4A373' },
    { name: '飲料', icon: '🧋', color: '#E9C46A' },
    { name: '購物', icon: '🛍️', color: '#F4A261' },
    { name: '電話費', icon: '📱', color: '#2A9D8F' },
    { name: '居家', icon: '🏠', color: '#CCD5AE' },
    { name: '娛樂', icon: '🍿', color: '#E76F51' },
    { name: '交通', icon: '🚗', color: '#A3B18A' },
    { name: '教育', icon: '📚', color: '#264653' },
    { name: '醫療', icon: '💊', color: '#E07A5F' },
    { name: '其他', icon: '✨', color: '#EAE0D5' }
  ],
  income: [
    { name: '薪資', icon: '💰', color: '#A3B18A' },
    { name: '投資', icon: '📈', color: '#D4A373' },
    { name: '獎金', icon: '🎁', color: '#F4A261' },
    { name: '其他', icon: '✨', color: '#EAE0D5' }
  ]
};

export const DEFAULT_SETTINGS = {
  monthlyBudget: 50000,
  husbandBarcode: '',
  wifeBarcode: '',
  enableRollover: true,
  notifyLargeExpense: true,
  largeExpenseThreshold: 3000,
  notifyBillDue: true,
  notifyEvents: true,
  notifyAdvanceDays: 3,
  travelMode: false,
  travelTitle: '',
  travelBudget: 0,
  travelCurrencies: [],
  travelStartDate: '',
  travelEndDate: '',
  uiFontSize: 'md',
  categoryBudgets: {}
};

// 日夜與旅遊四態主題引擎
export const getTheme = (isDark, travelMode = false) => {
  let theme = isDark
    ? {
        bg: 'bg-[#14171F]',
        cardInner: 'bg-[#1E2230]',
        text: 'text-[#F5F3EF]',
        textM: 'text-[#A3ADBF]',
        primary: 'bg-[#E3B59B]',
        primaryText: 'text-[#EBC2A9]',
        primaryBtnText: 'text-[#161925]',
        border: 'border-[#2B3142]',
        input: 'bg-[#14171F] text-white',
        ring: 'focus:ring-[#E3B59B]',
        isDark: true
      }
    : {
        bg: 'bg-[#FBF8F3]',
        cardInner: 'bg-[#FFFFFF]',
        text: 'text-[#3A2F25]',
        textM: 'text-[#857C72]',
        primary: 'bg-[#F5A623]',
        primaryText: 'text-[#C96F05]',
        primaryBtnText: 'text-white',
        border: 'border-[#EFE8DC]',
        input: 'bg-[#FBF8F3] text-[#3A2F25]',
        ring: 'focus:ring-[#F5A623]',
        isDark: false
      };

  if (travelMode) {
    theme = {
      ...theme,
      bg: isDark ? 'bg-[#0B101E]' : 'bg-[#E0F2FE]',
      cardInner: isDark ? 'bg-[#172033]' : 'bg-[#FFFFFF]',
      primary: isDark ? 'bg-[#0EA5E9]' : 'bg-[#0284C7]',
      primaryText: isDark ? 'text-[#0EA5E9]' : 'text-[#0284C7]',
      primaryBtnText: 'text-white',
      border: isDark ? 'border-[#1E293B]' : 'border-[#BAE6FD]'
    };
  }

  return theme;
};
