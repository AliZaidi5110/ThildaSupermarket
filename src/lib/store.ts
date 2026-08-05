export const STORE = {
  name: "Thilda Supermarket",
  /** Companies House / FSA trading identity — keep site name as public brand */
  legalName: "Thilda African Food Limited",
  alsoKnownAs: [
    "Thilda African Food Supermarket",
    "Thilda African Food",
    "Thilda African Foods",
  ] as const,
  tagline: "African, Caribbean & international groceries in Aberdeen",
  description:
    "Family-run African and Caribbean grocery store in Torry, Aberdeen — rice, garri, palm oil, spices, frozen fish, drinks, hair products and more. Collect in-store or order for UK delivery.",
  address: {
    street: "229 Victoria Rd",
    locality: "Torry",
    city: "Aberdeen",
    postcode: "AB11 9NQ",
    country: "United Kingdom",
    countryCode: "GB",
    full: "229 Victoria Rd, Torry, Aberdeen AB11 9NQ, United Kingdom",
  },
  phone: "+44 7843 354719",
  phoneHref: "tel:+447843354719",
  email: "hello@thildasupermarket.co.uk",
  /** Approximate coordinates for 229 Victoria Rd, Torry, Aberdeen */
  geo: {
    lat: 57.1355,
    lng: -2.0865,
  },
  mapEmbedUrl:
    "https://maps.google.com/maps?q=229+Victoria+Rd,+Torry,+Aberdeen+AB11+9NQ&z=16&output=embed",
  currency: "GBP",
  currencySymbol: "£",
  timezone: "Europe/London",
  /** Opening hours in local (Europe/London) time. Sunday closed. */
  openingHours: [
    { day: "Monday", open: "11:00", close: "20:00", closed: false },
    { day: "Tuesday", open: "11:00", close: "20:00", closed: false },
    { day: "Wednesday", open: "11:00", close: "21:00", closed: false },
    { day: "Thursday", open: "11:00", close: "20:00", closed: false },
    { day: "Friday", open: "11:00", close: "20:00", closed: false },
    { day: "Saturday", open: "11:00", close: "20:00", closed: false },
    { day: "Sunday", open: null, close: null, closed: true },
  ] as const,
  deliveryFee: 3.99,
  freeDeliveryThreshold: 40,
  lowStockThreshold: 10,
} as const;

export const CATEGORIES = [
  "Rice & Grains",
  "Swallow & Flours",
  "Oils",
  "Spices & Seasoning",
  "Frozen Fish & Meat",
  "Fresh Produce",
  "Drinks & Beverages",
  "Hair & Beauty",
  "Snacks",
  "Baby & Dairy",
  "Tinned & Packaged Goods",
  "Tea & Hot Drinks",
] as const;

export type Category = (typeof CATEGORIES)[number];

const RULES: { category: Category; keywords: string[] }[] = [
  {
    category: "Rice & Grains",
    keywords: [
      "RICE",
      "BASMATI",
      "JASMINE",
      "OFADA",
      "PARBOILED",
      "COUSCOUS",
      "QUINOA",
    ],
  },
  {
    category: "Swallow & Flours",
    keywords: [
      "GARI",
      "GARRI",
      "POUNDO",
      "SEMOLINA",
      "SEMOVITA",
      "FUFU",
      "YAM FLOUR",
      "PLANTAIN FLOUR",
      "CASSAVA",
      "AMALA",
      "WHEAT",
      "FLOUR",
      "BANKU",
      "KENKEY",
    ],
  },
  {
    category: "Oils",
    keywords: ["PALM OIL", "GROUNDNUT OIL", "VEGETABLE OIL", " OIL", "OIL "],
  },
  {
    category: "Spices & Seasoning",
    keywords: [
      "SEASONING",
      "CURRY",
      "PEPPER SOUP",
      "MAGGI",
      "KNORR",
      "SPICE",
      "PEPPER",
      "SUYA",
      "THYME",
      "BAY LEAF",
      "STOCK CUBE",
      "SEASON",
      "OGIRI",
      "IRU",
      "LOCUST",
      "DAWA",
      "CRAYFISH",
    ],
  },
  {
    category: "Frozen Fish & Meat",
    keywords: [
      "FISH",
      "PRAWN",
      "TILAPIA",
      "CRAYFISH",
      "MACKEREL",
      "CROAKER",
      "CAT FISH",
      "CATFISH",
      "PANGASIUS",
      "HAKE",
      "BEEF",
      "CHICKEN",
      "TURKEY",
      "GOAT",
      "COW",
      "PONMO",
      "LIVER",
      "GIZZARD",
      "WINGS",
      "DRUMSTICK",
      "MEAT",
      "HENKO",
      "SMOKE",
      "ASSORTED",
    ],
  },
  {
    category: "Fresh Produce",
    keywords: [
      "PLANTAIN",
      "YAM",
      "COCOYAM",
      "OKRA",
      "TOMATO",
      "ONION",
      "PEPPER",
      "LEAF",
      "LEAVES",
      "UGWU",
      "BITTER",
      "EWEDU",
      "WATERLEAF",
      "SHOKO",
      "SCENT",
      "OHA",
      "UZIZA",
      "UTAZI",
      "AVOCADO",
      "COCONUT",
      "GINGER",
      "GARLIC",
      "SWEET POTATO",
      "CORN",
      "KOLA",
      "FRUIT",
      "VEGETABLE",
      "BAWA",
      "TATASHE",
      "SHOMBO",
      "MOIMOI",
      "TETE",
      "UBE",
    ],
  },
  {
    category: "Drinks & Beverages",
    keywords: [
      "TEA",
      "MILO",
      "OVALTINE",
      "COCACOLA",
      "COCA COLA",
      "COKE",
      "SCHWEPPES",
      "MALTA",
      "MALT",
      "JUICE",
      "DRINK",
      "SODA",
      "FANTA",
      "SPRITE",
      "WATER",
      "BEVERAGE",
      "CHIVITA",
      "FIVE ALIVE",
      "HOLLANDIA",
      "YOGHURT",
      "YOGURT",
    ],
  },
  {
    category: "Hair & Beauty",
    keywords: [
      "BRAID",
      "RELAXER",
      "SOAP",
      "HAIR",
      "CREAM",
      "LOTION",
      "SHAMPOO",
      "CONDITIONER",
      "POMADE",
      "SHEA",
      "BLACK SOAP",
      "BEAUTY",
      "WEAVE",
      "EXTENSION",
    ],
  },
  {
    category: "Snacks",
    keywords: [
      "CHIN CHIN",
      "CHINCHIN",
      "PLANTAIN CHIPS",
      "PEANUT",
      "GROUNDNUT",
      "BISCUIT",
      "COOKIE",
      "SNACK",
      "CHIPS",
      "CRISPS",
      "PUFF",
      "CAKE",
    ],
  },
  {
    category: "Baby & Dairy",
    keywords: [
      "CUSTARD",
      "CERELAC",
      "NIDO",
      "MILK",
      "BABY",
      "INFANT",
      "NAN ",
      "SMA ",
      "FORMULA",
      "EGG",
      "BUTTER",
      "CHEESE",
    ],
  },
  {
    category: "Tea & Hot Drinks",
    keywords: ["TEA", "COFFEE", "HOT CHOCOLATE", "COCOA"],
  },
  {
    category: "Tinned & Packaged Goods",
    keywords: [
      "TIN",
      "CANNED",
      "BEANS",
      "NOODLE",
      "PASTA",
      "SAUCE",
      "TOMATO PASTE",
      "SARDINE",
      "CORNED",
      "PACK",
    ],
  },
];

export function categorizeProduct(
  name: string,
  fallback = "Tinned & Packaged Goods"
): string {
  const upper = name.toUpperCase();
  for (const rule of RULES) {
    if (rule.keywords.some((kw) => upper.includes(kw))) {
      return rule.category;
    }
  }
  return fallback;
}

export function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

/** EAN-13 check digit */
export function ean13CheckDigit(digits12: string): string {
  const digits = digits12.split("").map(Number);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += digits[i] * (i % 2 === 0 ? 1 : 3);
  }
  return String((10 - (sum % 10)) % 10);
}

/** Generate a unique in-store EAN-13 from an index (prefix 200 = internal). */
export function generateBarcode(index: number): string {
  const body = `200${String(index).padStart(9, "0")}`;
  return body + ean13CheckDigit(body);
}

export function formatPrice(amount: number | string): string {
  const n = typeof amount === "string" ? parseFloat(amount) : amount;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(n);
}
