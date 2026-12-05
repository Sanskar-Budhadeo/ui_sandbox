
export type Scan = {
  id: string;
  user_id: string;
  product_name: string;
  product_category: "medicine" | "cosmetic" | "hair" | "skin" | "neutral" | "hair_product";
  image_url: string | null;
  created_at: string;
};
