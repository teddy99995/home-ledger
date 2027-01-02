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
  AED: 'ae',
  CHF: 'ch',
  CAD: 'ca',
  NZD: 'nz'
};

export const CURRENCY_UNIT_NAME = {
  JPY: '日圓',
  USD: '美元',
  EUR: '歐元',
  KRW: '韓元',
  HKD: '港幣',
  THB: '泰銖',
  GBP: '英鎊',
  AUD: '澳幣',
  CNY: '人民幣',
  SGD: '新幣',
  MYR: '馬幣',
  VND: '越南盾',
  AED: '迪拉姆',
  EGP: '埃及鎊',
  CHF: '瑞郎',
  CAD: '加幣',
  NZD: '紐幣'
};

export const getCurrencyName = (code) =>
  POPULAR_CURRENCIES.find((c) => c.code === code)?.name || code;

export const getCurrencyUnitName = (code) =>
  CURRENCY_UNIT_NAME[code] || code;

export const getCurrencyLabel = (code) => {
  if (code === 'TWD') return '台灣 (TWD)';
  const name = getCurrencyName(code);
  return name && name !== code ? `${name} (${code})` : code;
};

export const resolveCurrencyCode = (raw) => {
  const cleaned = String(raw || '').trim().toUpperCase();
  if (!cleaned) return '';
  if (/^[A-Z]{3}$/.test(cleaned)) return cleaned;
  const map = [
    ['日圓', 'JPY'],
    ['日幣', 'JPY'],
    ['日', 'JPY'],
    ['JPY', 'JPY'],
    ['美金', 'USD'],
    ['美元', 'USD'],
    ['美', 'USD'],
    ['USD', 'USD'],
    ['歐元', 'EUR'],
    ['歐', 'EUR'],
    ['EUR', 'EUR'],
    ['韓元', 'KRW'],
    ['韓幣', 'KRW'],
    ['韓', 'KRW'],
    ['KRW', 'KRW'],
    ['港幣', 'HKD'],
    ['港', 'HKD'],
    ['HKD', 'HKD'],
    ['泰銖', 'THB'],
    ['泰', 'THB'],
    ['THB', 'THB'],
    ['英鎊', 'GBP'],
    ['英', 'GBP'],
    ['GBP', 'GBP'],
    ['澳幣', 'AUD'],
    ['澳', 'AUD'],
    ['AUD', 'AUD'],
    ['人民幣', 'CNY'],
    ['中', 'CNY'],
    ['CNY', 'CNY'],
    ['新幣', 'SGD'],
    ['新', 'SGD'],
    ['SGD', 'SGD'],
    ['馬幣', 'MYR'],
    ['馬', 'MYR'],
    ['MYR', 'MYR'],
    ['越南盾', 'VND'],
    ['越', 'VND'],
    ['VND', 'VND'],
    ['埃及鎊', 'EGP'],
    ['埃', 'EGP'],
    ['EGP', 'EGP'],
    ['瑞郎', 'CHF'],
    ['瑞', 'CHF'],
    ['CHF', 'CHF'],
    ['加幣', 'CAD'],
    ['加', 'CAD'],
    ['CAD', 'CAD'],
    ['紐幣', 'NZD'],
    ['紐', 'NZD'],
    ['NZD', 'NZD']
  ];
  for (const [k, code] of map) {
    if (cleaned.includes(k)) return code;
  }
  return cleaned;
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
  themePalette: 'milktea',
  categoryBudgets: {}
};

// 四款精品低飽和莫蘭迪主題色盤
export const THEME_PALETTES = [
  { id: 'milktea', name: '經典奶茶', lightDot: '#F5A623', darkDot: '#E3B59B', previewBg: '#FBF8F3' },
  { id: 'matcha', name: '抹茶森林', lightDot: '#2F855A', darkDot: '#86C9A5', previewBg: '#F4F8F5' },
  { id: 'rose', name: '玫瑰拿鐵', lightDot: '#D95D78', darkDot: '#E8A5B5', previewBg: '#FCF6F7' },
  { id: 'ocean', name: '午夜海鹽', lightDot: '#2B6CB0', darkDot: '#8BBCE8', previewBg: '#F4F7FB' }
];

// 日夜、色盤與旅遊多態主題引擎
export const getTheme = (isDark, travelMode = false, palette = 'milktea') => {
  const palettes = {
    milktea: {
      dark: {
        bg: 'bg-[#14171F]',
        cardInner: 'bg-[#1E2230]',
        text: 'text-[#F5F3EF]',
        textM: 'text-[#A3ADBF]',
        primary: 'bg-[#E3B59B]',
        primaryText: 'text-[#EBC2A9]',
        hoverPrimaryText: 'hover:text-[#EBC2A9]',
        groupHoverPrimaryText: 'group-hover:text-[#EBC2A9]',
        primaryBtnText: 'text-[#14171F]',
        border: 'border-[#2B3142]',
        input: 'bg-[#14171F] text-white',
        ring: 'focus:ring-[#E3B59B]',
        bgHex: '#14171F',
        cardHex: '#1E2230',
        accentHex: '#E3B59B',
        borderHex: '#2B3142',
        isDark: true
      },
      light: {
        bg: 'bg-[#FBF8F3]',
        cardInner: 'bg-[#FFFFFF]',
        text: 'text-[#3A2F25]',
        textM: 'text-[#857C72]',
        primary: 'bg-[#F5A623]',
        primaryText: 'text-[#C96F05]',
        hoverPrimaryText: 'hover:text-[#C96F05]',
        groupHoverPrimaryText: 'group-hover:text-[#C96F05]',
        primaryBtnText: 'text-white',
        border: 'border-[#EFE8DC]',
        input: 'bg-[#FBF8F3] text-[#3A2F25]',
        ring: 'focus:ring-[#F5A623]',
        bgHex: '#FBF8F3',
        cardHex: '#FFFFFF',
        accentHex: '#F5A623',
        borderHex: '#EFE8DC',
        isDark: false
      }
    },
    matcha: {
      dark: {
        bg: 'bg-[#121916]',
        cardInner: 'bg-[#1B2521]',
        text: 'text-[#F1F6F3]',
        textM: 'text-[#9BB0A5]',
        primary: 'bg-[#86C9A5]',
        primaryText: 'text-[#86C9A5]',
        hoverPrimaryText: 'hover:text-[#86C9A5]',
        groupHoverPrimaryText: 'group-hover:text-[#86C9A5]',
        primaryBtnText: 'text-[#121916]',
        border: 'border-[#283630]',
        input: 'bg-[#121916] text-white',
        ring: 'focus:ring-[#86C9A5]',
        bgHex: '#121916',
        cardHex: '#1B2521',
        accentHex: '#86C9A5',
        borderHex: '#283630',
        isDark: true
      },
      light: {
        bg: 'bg-[#F4F8F5]',
        cardInner: 'bg-[#FFFFFF]',
        text: 'text-[#24352C]',
        textM: 'text-[#6D8075]',
        primary: 'bg-[#2F855A]',
        primaryText: 'text-[#276E4A]',
        hoverPrimaryText: 'hover:text-[#276E4A]',
        groupHoverPrimaryText: 'group-hover:text-[#276E4A]',
        primaryBtnText: 'text-white',
        border: 'border-[#E2ECE5]',
        input: 'bg-[#F4F8F5] text-[#24352C]',
        ring: 'focus:ring-[#2F855A]',
        bgHex: '#F4F8F5',
        cardHex: '#FFFFFF',
        accentHex: '#2F855A',
        borderHex: '#E2ECE5',
        isDark: false
      }
    },
    rose: {
      dark: {
        bg: 'bg-[#1A1418]',
        cardInner: 'bg-[#261E24]',
        text: 'text-[#F9F2F5]',
        textM: 'text-[#B5A0AB]',
        primary: 'bg-[#E8A5B5]',
        primaryText: 'text-[#EFAFC0]',
        hoverPrimaryText: 'hover:text-[#EFAFC0]',
        groupHoverPrimaryText: 'group-hover:text-[#EFAFC0]',
        primaryBtnText: 'text-[#1A1418]',
        border: 'border-[#382B34]',
        input: 'bg-[#1A1418] text-white',
        ring: 'focus:ring-[#E8A5B5]',
        bgHex: '#1A1418',
        cardHex: '#261E24',
        accentHex: '#E8A5B5',
        borderHex: '#382B34',
        isDark: true
      },
      light: {
        bg: 'bg-[#FCF6F7]',
        cardInner: 'bg-[#FFFFFF]',
        text: 'text-[#3F2830]',
        textM: 'text-[#8E757E]',
        primary: 'bg-[#D95D78]',
        primaryText: 'text-[#C24763]',
        hoverPrimaryText: 'hover:text-[#C24763]',
        groupHoverPrimaryText: 'group-hover:text-[#C24763]',
        primaryBtnText: 'text-white',
        border: 'border-[#F2E2E6]',
        input: 'bg-[#FCF6F7] text-[#3F2830]',
        ring: 'focus:ring-[#D95D78]',
        bgHex: '#FCF6F7',
        cardHex: '#FFFFFF',
        accentHex: '#D95D78',
        borderHex: '#F2E2E6',
        isDark: false
      }
    },
    ocean: {
      dark: {
        bg: 'bg-[#111722]',
        cardInner: 'bg-[#1A2232]',
        text: 'text-[#F1F5FA]',
        textM: 'text-[#96A7BF]',
        primary: 'bg-[#8BBCE8]',
        primaryText: 'text-[#9AC6EE]',
        hoverPrimaryText: 'hover:text-[#9AC6EE]',
        groupHoverPrimaryText: 'group-hover:text-[#9AC6EE]',
        primaryBtnText: 'text-[#111722]',
        border: 'border-[#273349]',
        input: 'bg-[#111722] text-white',
        ring: 'focus:ring-[#8BBCE8]',
        bgHex: '#111722',
        cardHex: '#1A2232',
        accentHex: '#8BBCE8',
        borderHex: '#273349',
        isDark: true
      },
      light: {
        bg: 'bg-[#F4F7FB]',
        cardInner: 'bg-[#FFFFFF]',
        text: 'text-[#1E2E42]',
        textM: 'text-[#6B7E96]',
        primary: 'bg-[#2B6CB0]',
        primaryText: 'text-[#245C96]',
        hoverPrimaryText: 'hover:text-[#245C96]',
        groupHoverPrimaryText: 'group-hover:text-[#245C96]',
        primaryBtnText: 'text-white',
        border: 'border-[#E1E8F2]',
        input: 'bg-[#F4F7FB] text-[#1E2E42]',
        ring: 'focus:ring-[#2B6CB0]',
        bgHex: '#F4F7FB',
        cardHex: '#FFFFFF',
        accentHex: '#2B6CB0',
        borderHex: '#E1E8F2',
        isDark: false
      }
    }
  };

  const chosen = palettes[palette] || palettes.milktea;
  let theme = isDark ? chosen.dark : chosen.light;

  if (travelMode) {
    theme = {
      ...theme,
      bg: isDark ? 'bg-[#0E1522]' : 'bg-[#F0F7FC]',
      cardInner: isDark ? 'bg-[#162032]' : 'bg-[#FFFFFF]',
      primary: isDark ? 'bg-[#0EA5E9]' : 'bg-[#0284C7]',
      primaryText: isDark ? 'text-[#38BDF8]' : 'text-[#0284C7]',
      hoverPrimaryText: isDark ? 'hover:text-[#38BDF8]' : 'hover:text-[#0284C7]',
      groupHoverPrimaryText: isDark ? 'group-hover:text-[#38BDF8]' : 'group-hover:text-[#0284C7]',
      primaryBtnText: 'text-white',
      border: isDark ? 'border-[#23324A]' : 'border-[#D5E8F6]',
      bgHex: isDark ? '#0E1522' : '#F0F7FC',
      cardHex: isDark ? '#162032' : '#FFFFFF',
      accentHex: isDark ? '#0EA5E9' : '#0284C7',
      borderHex: isDark ? '#23324A' : '#D5E8F6'
    };
  }

  return theme;
};
