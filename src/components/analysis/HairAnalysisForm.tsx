
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { HairAnalysis } from "@/components/reports/types";

type FormValues = {
  hair_type: string;
  health_status: string;
  porosity: string;
  density: string;
  elasticity: string;
  scalp_condition: string;
  hair_length: string;
  chemical_treatment: string;
  protection_level: string;
  strand_thickness: string;
  curl_pattern: string;
  microscopic_analysis: string;
  breakage_rate: number;
  growth_rate: number;
  surface_quality: string;
  recommended_treatments: string[];
  care_tips: string[];
  overall_health_score: number;
};

export const HairAnalysisForm = () => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<FormValues>({
    defaultValues: {
      hair_type: "",
      health_status: "",
      porosity: "",
      density: "",
      elasticity: "",
      scalp_condition: "",
      hair_length: "",
      chemical_treatment: "",
      protection_level: "",
      strand_thickness: "",
      curl_pattern: "",
      microscopic_analysis: "",
      overall_health_score: 0,
      breakage_rate: 0,
      growth_rate: 0,
      surface_quality: "",
      recommended_treatments: [],
      care_tips: [],
    },
  });

  const onSubmit = async (values: FormValues) => {
    try {
      setIsSubmitting(true);
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No user found");

      const hairAnalysisData = {
        ...values,
        user_id: user.id,
        hair_diameter: { average: 75, variation: 10 },
        regional_density: { crown: "medium", sides: "medium", back: "medium" },
        growth_phase_distribution: { anagen: "85%", catagen: "5%", telogen: "10%" },
        surface_analysis: { cuticle_health: "good", texture: "smooth", shine: "medium" },
      };

      const { error } = await supabase
        .from("hair_analysis")
        .insert(hairAnalysisData);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Hair analysis has been saved successfully.",
      });

      form.reset();
    } catch (error) {
      console.error("Error saving hair analysis:", error);
      toast({
        title: "Error",
        description: "Failed to save hair analysis. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Hair Analysis Form</CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="hair_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hair Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select hair type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="straight">Straight</SelectItem>
                        <SelectItem value="wavy">Wavy</SelectItem>
                        <SelectItem value="curly">Curly</SelectItem>
                        <SelectItem value="coily">Coily</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="porosity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Porosity</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select porosity level" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="density"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Density</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select hair density" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="elasticity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Elasticity</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select elasticity level" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="scalp_condition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Scalp Condition</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select scalp condition" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="dry">Dry</SelectItem>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="oily">Oily</SelectItem>
                        <SelectItem value="itchy">Itchy</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="chemical_treatment"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Chemical Treatment</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select chemical treatment" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="none">None</SelectItem>
                        <SelectItem value="colored">Colored</SelectItem>
                        <SelectItem value="permed">Permed</SelectItem>
                        <SelectItem value="relaxed">Relaxed</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="curl_pattern"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Curl Pattern</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select curl pattern" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="1">Type 1 (Straight)</SelectItem>
                        <SelectItem value="2A">Type 2A (Wavy)</SelectItem>
                        <SelectItem value="2B">Type 2B (Wavy)</SelectItem>
                        <SelectItem value="2C">Type 2C (Wavy)</SelectItem>
                        <SelectItem value="3A">Type 3A (Curly)</SelectItem>
                        <SelectItem value="3B">Type 3B (Curly)</SelectItem>
                        <SelectItem value="3C">Type 3C (Curly)</SelectItem>
                        <SelectItem value="4A">Type 4A (Coily)</SelectItem>
                        <SelectItem value="4B">Type 4B (Coily)</SelectItem>
                        <SelectItem value="4C">Type 4C (Coily)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="microscopic_analysis"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes from Microscopic Analysis</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter any observations from microscopic analysis" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save Hair Analysis"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};
