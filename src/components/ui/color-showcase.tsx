
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryCard } from "./category-card";
import { Pill, Scissors, Heart, Eye } from "lucide-react";

export const ColorShowcase = () => {
  return (
    <div className="container mx-auto px-4 py-8">
      <h2 className="text-2xl font-bold mb-6">MediKnow Color System</h2>
      
      <div className="space-y-8">
        <section>
          <h3 className="text-xl font-semibold mb-4">Category Cards</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <CategoryCard 
              category="medicine"
              title="Medicine"
              description="Light background with dark border"
              icon={Pill}
            />
            <CategoryCard 
              category="cosmetic"
              title="Cosmetic"
              description="Light background with dark border"
              icon={Scissors}
            />
            <CategoryCard 
              category="hair"
              title="Hair"
              description="Light background with dark border"
              icon={Heart}
            />
            <CategoryCard 
              category="skin"
              title="Skin"
              description="Light background with dark border"
              icon={Eye}
            />
          </div>
        </section>
        
        <section>
          <h3 className="text-xl font-semibold mb-4">Gradient Cards</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <CategoryCard 
              category="medicine"
              title="Medicine"
              description="Gradient background"
              gradient={true}
            />
            <CategoryCard 
              category="cosmetic"
              title="Cosmetic"
              description="Gradient background"
              gradient={true}
            />
            <CategoryCard 
              category="hair"
              title="Hair"
              description="Gradient background"
              gradient={true}
            />
            <CategoryCard 
              category="skin"
              title="Skin"
              description="Gradient background"
              gradient={true}
            />
          </div>
        </section>
        
        <section>
          <h3 className="text-xl font-semibold mb-4">Glass Morphism</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-cosmetic-gradient p-8 rounded-lg">
              <CategoryCard 
                category="medicine"
                title="Glass Effect Card"
                description="Transparent card with backdrop blur"
                glassEffect={true}
              >
                <p>Content inside a glass card with blurred backdrop</p>
              </CategoryCard>
            </div>
            <div className="bg-medicine-gradient p-8 rounded-lg">
              <CategoryCard 
                category="cosmetic"
                title="Glass Effect Card"
                description="Transparent card with backdrop blur"
                glassEffect={true}
              >
                <p>Content inside a glass card with blurred backdrop</p>
              </CategoryCard>
            </div>
          </div>
        </section>
        
        <section>
          <h3 className="text-xl font-semibold mb-4">Semantic Status Colors</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="status-success">
              <CardHeader>
                <CardTitle>Success</CardTitle>
              </CardHeader>
              <CardContent>
                <p>Light green background with dark green text</p>
              </CardContent>
            </Card>
            
            <Card className="status-warning">
              <CardHeader>
                <CardTitle>Warning</CardTitle>
              </CardHeader>
              <CardContent>
                <p>Light yellow background with dark yellow text</p>
              </CardContent>
            </Card>
            
            <Card className="status-error">
              <CardHeader>
                <CardTitle>Error</CardTitle>
              </CardHeader>
              <CardContent>
                <p>Light red background with dark red text</p>
              </CardContent>
            </Card>
            
            <Card className="status-info">
              <CardHeader>
                <CardTitle>Info</CardTitle>
              </CardHeader>
              <CardContent>
                <p>Light blue background with dark blue text</p>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </div>
  );
};
