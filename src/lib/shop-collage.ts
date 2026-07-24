import meta from "../../public/images/shop-collage/meta.json";

export type ShopCollageKey =
  | "noodles-malt"
  | "breakfast"
  | "fufu"
  | "africomfort"
  | "rice-van";

const ALTS: Record<ShopCollageKey, string> = {
  "noodles-malt": "Stacks of Indomie noodles and Vita Malt drinks",
  breakfast:
    "Blue Band, Nestlé Milo, Checkers custard and Bird's custard powder",
  fufu: "Freshly wrapped fufu balls ready for the shelf",
  africomfort:
    "African grocery favourites — Peak milk, Milo, Golden Morn, palm oil and more",
  "rice-van": "Delivery van packed with President Golden Sella basmati rice",
};

export const SHOP_COLLAGE = (
  Object.keys(ALTS) as ShopCollageKey[]
).reduce(
  (acc, key) => {
    acc[key] = {
      src: `/images/shop-collage/${key}.webp`,
      alt: ALTS[key],
      blur: meta[key].blur,
      width: meta[key].width,
      height: meta[key].height,
    };
    return acc;
  },
  {} as Record<
    ShopCollageKey,
    { src: string; alt: string; blur: string; width: number; height: number }
  >
);
