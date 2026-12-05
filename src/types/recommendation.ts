
export interface ProductRecommendation {
  id?: string;
  name: string;
  category: string;
  matchScore: number;
  keyIngredients: string[];
  benefits: string[];
  imageUrl?: string;
  price?: string;
  description?: string;
}
