// Apple Wallet 風格精品金屬卡面色系定義與銀行智慧配色
export const WALLET_CARD_STYLES = [
  { id: 'auto', name: '智慧配色', swatch: '#D4AF37' },
  {
    id: 'esun',
    name: '翡翠深綠',
    swatch: '#10B981',
    gradient: 'linear-gradient(135deg, #115E48 0%, #0A3A2D 52%, #06211A 100%)',
    accent: '#34D399',
    chip: '#E9D18A',
    keywords: ['玉山', 'esun']
  },
  {
    id: 'ctbc',
    name: '深海青綠',
    swatch: '#14B8A6',
    gradient: 'linear-gradient(135deg, #0D5C63 0%, #083C42 52%, #052328 100%)',
    accent: '#2DD4BF',
    chip: '#E6D5A7',
    keywords: ['中信', '中國信託', 'ctbc', 'line pay']
  },
  {
    id: 'fubon',
    name: '皇家海藍',
    swatch: '#0EA5E9',
    gradient: 'linear-gradient(135deg, #124882 0%, #0B2E57 52%, #071C36 100%)',
    accent: '#38BDF8',
    chip: '#DCE7F5',
    keywords: ['富邦', '好市多', 'costco', 'fubon']
  },
  {
    id: 'tcb',
    name: '典雅琥珀',
    swatch: '#F59E0B',
    gradient: 'linear-gradient(135deg, #5A4219 0%, #3B2B10 52%, #221809 100%)',
    accent: '#FBBF24',
    chip: '#F5DC93',
    keywords: ['合作', '合庫', 'tcb', '第一', '彰銀']
  },
  {
    id: 'cathay',
    name: '森林松綠',
    swatch: '#22C55E',
    gradient: 'linear-gradient(135deg, #155336 0%, #0E3824 52%, #082216 100%)',
    accent: '#4ADE80',
    chip: '#E9D594',
    keywords: ['國泰', 'cube', 'cathay']
  },
  {
    id: 'taishin',
    name: '酒紅絲絨',
    swatch: '#F43F5E',
    gradient: 'linear-gradient(135deg, #6A1B2C 0%, #44111D 52%, #280911 100%)',
    accent: '#FB7185',
    chip: '#F0D5A8',
    keywords: ['台新', 'richart', 'flygo', '玫瑰', '黑狗', '新光']
  },
  {
    id: 'obsidian',
    name: '暮光黑金',
    swatch: '#D4AF37',
    gradient: 'linear-gradient(135deg, #2B2F3B 0%, #191C24 52%, #0E1016 100%)',
    accent: '#D4AF37',
    chip: '#E6C674',
    keywords: ['永豐', '聯邦', '星展', '匯豐', '花旗', '黑卡', '大戶']
  },
  {
    id: 'rosegold',
    name: '香檳玫瑰',
    swatch: '#E8A598',
    gradient: 'linear-gradient(135deg, #633D3B 0%, #422828 52%, #281718 100%)',
    accent: '#F5B7B1',
    chip: '#F3D6CE',
    keywords: []
  },
  {
    id: 'titanium',
    name: '鈦金石板',
    swatch: '#94A3B8',
    gradient: 'linear-gradient(135deg, #3A4659 0%, #242E3D 52%, #151B25 100%)',
    accent: '#CBD5E1',
    chip: '#E2E8F0',
    keywords: []
  }
];

const CONCRETE_STYLES = WALLET_CARD_STYLES.filter((s) => s.id !== 'auto');
const FALLBACK_IDS = ['obsidian', 'titanium', 'rosegold', 'esun', 'fubon'];

const hashString = (str) => {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
};

export const resolveWalletCardStyle = (account) => {
  const explicitId = account?.cardTheme;
  if (explicitId && explicitId !== 'auto') {
    return (
      CONCRETE_STYLES.find((s) => s.id === explicitId) ||
      CONCRETE_STYLES.find((s) => s.id === 'obsidian')
    );
  }

  const nameLower = String(account?.name || '').toLowerCase();
  if (nameLower) {
    const matched = CONCRETE_STYLES.find((s) =>
      s.keywords.some((kw) => nameLower.includes(kw))
    );
    if (matched) return matched;
  }

  if (account?.isUntouchable) {
    return CONCRETE_STYLES.find((s) => s.id === 'esun');
  }

  const seed = String(account?.id || account?.name || 'default');
  const fallbackId = FALLBACK_IDS[hashString(seed) % FALLBACK_IDS.length];
  return (
    CONCRETE_STYLES.find((s) => s.id === fallbackId) ||
    CONCRETE_STYLES.find((s) => s.id === 'obsidian')
  );
};
