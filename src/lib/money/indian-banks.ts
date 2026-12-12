export type IndianBankCategory = 'public' | 'private' | 'payments' | 'small_finance' | 'foreign'

export interface IndianBank {
  id: string
  name: string
  shortName: string
  category: IndianBankCategory
}

export const INDIAN_BANKS: readonly IndianBank[] = [
  // Public Sector Banks
  { id: 'sbi', name: 'State Bank of India', shortName: 'SBI', category: 'public' },
  { id: 'bob', name: 'Bank of Baroda', shortName: 'BOB', category: 'public' },
  { id: 'pnb', name: 'Punjab National Bank', shortName: 'PNB', category: 'public' },
  { id: 'canara', name: 'Canara Bank', shortName: 'Canara', category: 'public' },
  { id: 'union', name: 'Union Bank of India', shortName: 'Union Bank', category: 'public' },
  { id: 'indian', name: 'Indian Bank', shortName: 'Indian Bank', category: 'public' },
  { id: 'boi', name: 'Bank of India', shortName: 'BOI', category: 'public' },
  { id: 'cbi', name: 'Central Bank of India', shortName: 'Central Bank', category: 'public' },
  { id: 'iob', name: 'Indian Overseas Bank', shortName: 'IOB', category: 'public' },
  { id: 'uco', name: 'UCO Bank', shortName: 'UCO', category: 'public' },
  { id: 'bom', name: 'Bank of Maharashtra', shortName: 'BOM', category: 'public' },
  { id: 'psb', name: 'Punjab & Sind Bank', shortName: 'PSB', category: 'public' },

  // Private Sector Banks
  { id: 'hdfc', name: 'HDFC Bank', shortName: 'HDFC', category: 'private' },
  { id: 'icici', name: 'ICICI Bank', shortName: 'ICICI', category: 'private' },
  { id: 'axis', name: 'Axis Bank', shortName: 'Axis', category: 'private' },
  { id: 'kotak', name: 'Kotak Mahindra Bank', shortName: 'Kotak', category: 'private' },
  { id: 'indusind', name: 'IndusInd Bank', shortName: 'IndusInd', category: 'private' },
  { id: 'yes', name: 'YES Bank', shortName: 'YES Bank', category: 'private' },
  { id: 'idfc', name: 'IDFC FIRST Bank', shortName: 'IDFC FIRST', category: 'private' },
  { id: 'federal', name: 'Federal Bank', shortName: 'Federal', category: 'private' },
  { id: 'rbl', name: 'RBL Bank', shortName: 'RBL', category: 'private' },
  { id: 'south-indian', name: 'South Indian Bank', shortName: 'SIB', category: 'private' },
  { id: 'kvb', name: 'Karur Vysya Bank', shortName: 'KVB', category: 'private' },
  { id: 'cub', name: 'City Union Bank', shortName: 'CUB', category: 'private' },
  { id: 'tmb', name: 'Tamilnad Mercantile Bank', shortName: 'TMB', category: 'private' },
  { id: 'bandhan', name: 'Bandhan Bank', shortName: 'Bandhan', category: 'private' },
  { id: 'idbi', name: 'IDBI Bank', shortName: 'IDBI', category: 'private' },
  { id: 'karnataka', name: 'Karnataka Bank', shortName: 'Karnataka Bank', category: 'private' },
  { id: 'dcb', name: 'DCB Bank', shortName: 'DCB', category: 'private' },
  { id: 'csb', name: 'CSB Bank', shortName: 'CSB', category: 'private' },
  { id: 'jkb', name: 'Jammu & Kashmir Bank', shortName: 'J&K Bank', category: 'private' },
  { id: 'dhanlaxmi', name: 'Dhanlaxmi Bank', shortName: 'Dhanlaxmi', category: 'private' },
  { id: 'nainital', name: 'Nainital Bank', shortName: 'Nainital Bank', category: 'private' },

  // Small Finance Banks
  { id: 'au', name: 'AU Small Finance Bank', shortName: 'AU Bank', category: 'small_finance' },
  { id: 'equitas', name: 'Equitas Small Finance Bank', shortName: 'Equitas', category: 'small_finance' },
  { id: 'ujjivan', name: 'Ujjivan Small Finance Bank', shortName: 'Ujjivan', category: 'small_finance' },
  { id: 'jana', name: 'Jana Small Finance Bank', shortName: 'Jana', category: 'small_finance' },
  { id: 'suryoday', name: 'Suryoday Small Finance Bank', shortName: 'Suryoday', category: 'small_finance' },
  { id: 'esaf', name: 'ESAF Small Finance Bank', shortName: 'ESAF', category: 'small_finance' },
  { id: 'utkarsh', name: 'Utkarsh Small Finance Bank', shortName: 'Utkarsh', category: 'small_finance' },
  { id: 'slice-nesfb', name: 'Slice Small Finance Bank (NESFB)', shortName: 'Slice SFB', category: 'small_finance' },

  // Payments Banks
  { id: 'airtel', name: 'Airtel Payments Bank', shortName: 'Airtel Payments', category: 'payments' },
  { id: 'ippb', name: 'India Post Payments Bank', shortName: 'IPPB', category: 'payments' },
  { id: 'jio', name: 'Jio Payments Bank', shortName: 'Jio Payments', category: 'payments' },
  { id: 'fino', name: 'Fino Payments Bank', shortName: 'Fino', category: 'payments' },
  { id: 'nsdl', name: 'NSDL Payments Bank', shortName: 'NSDL', category: 'payments' },

  // Major Foreign Banks in India
  { id: 'hsbc', name: 'HSBC India', shortName: 'HSBC', category: 'foreign' },
  { id: 'scb', name: 'Standard Chartered Bank', shortName: 'Standard Chartered', category: 'foreign' },
  { id: 'dbs', name: 'DBS Bank India', shortName: 'DBS', category: 'foreign' },
  { id: 'deutsche', name: 'Deutsche Bank India', shortName: 'Deutsche Bank', category: 'foreign' },
  { id: 'amex', name: 'American Express Banking Corp', shortName: 'Amex', category: 'foreign' },
]

export function searchIndianBanks(query: string, limit = 12): IndianBank[] {
  const q = query.trim().toLowerCase()
  if (!q) return INDIAN_BANKS.slice(0, limit)

  const prefixMatches: IndianBank[] = []
  const substringMatches: IndianBank[] = []

  for (const bank of INDIAN_BANKS) {
    const shortLower = bank.shortName.toLowerCase()
    const nameLower = bank.name.toLowerCase()
    if (shortLower.startsWith(q) || nameLower.startsWith(q)) {
      prefixMatches.push(bank)
    } else if (shortLower.includes(q) || nameLower.includes(q) || bank.id.includes(q)) {
      substringMatches.push(bank)
    }
  }

  return [...prefixMatches, ...substringMatches].slice(0, limit)
}
