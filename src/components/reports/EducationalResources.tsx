
import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, Video, FileText, MousePointerClick, ExternalLink, Loader2, RefreshCcw, AlertCircle } from "lucide-react";
import { Resource, ResourceType } from './types/reportTypes';
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface EducationalResourcesProps {
  resources: Resource[];
  medicationName: string;
  isLoading?: boolean;
  reportId?: string;
}

export const EducationalResources: React.FC<EducationalResourcesProps> = ({ 
  resources: initialResources, 
  medicationName,
  isLoading: initialLoading = false,
  reportId
}) => {
  const [resources, setResources] = useState<Resource[]>(initialResources);
  const [isLoading, setIsLoading] = useState<boolean>(initialLoading);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const { toast } = useToast();

  // Helper to get icon based on resource type
  const getResourceIcon = (type: ResourceType) => {
    switch (type) {
      case 'article':
        return <BookOpen className="h-4 w-4 text-blue-500" />;
      case 'video':
        return <Video className="h-4 w-4 text-red-500" />;
      case 'guide':
        return <FileText className="h-4 w-4 text-green-500" />;
      case 'tool':
        return <MousePointerClick className="h-4 w-4 text-purple-500" />;
      default:
        return <FileText className="h-4 w-4 text-gray-500" />;
    }
  };

  // Helper to get color based on resource type
  const getResourceColor = (type: ResourceType) => {
    switch (type) {
      case 'article':
        return 'bg-blue-50 border-blue-100 hover:bg-blue-100';
      case 'video':
        return 'bg-red-50 border-red-100 hover:bg-red-100';
      case 'guide':
        return 'bg-green-50 border-green-100 hover:bg-green-100';
      case 'tool':
        return 'bg-purple-50 border-purple-100 hover:bg-purple-100';
      default:
        return 'bg-gray-50 border-gray-100 hover:bg-gray-100';
    }
  };

  // Function to validate and convert resource type to ResourceType
  const validateResourceType = (type: string): ResourceType => {
    if (type === 'article' || type === 'video' || type === 'guide' || type === 'tool') {
      return type as ResourceType;
    }
    return 'article'; // Default to article if invalid type
  };

  // Function to fetch resources from the edge function
  const fetchResources = async () => {
    if (!medicationName) {
      toast({
        title: "Error",
        description: "Medication name is required to fetch resources",
        variant: "destructive",
      });
      return;
    }

    setIsRefreshing(true);
    
    try {
      console.log('Fetching resources for:', medicationName);
      const { data, error } = await supabase.functions.invoke('search-educational-resources', {
        body: { medicationName },
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data?.resources && Array.isArray(data.resources)) {
        // Convert data to match Resource type and filter out invalid URLs
        const typedResources: Resource[] = data.resources
          .filter((resource: any) => {
            const url = resource.url?.toLowerCase() || '';
            const isValid = url.startsWith('http') && 
                           !url.includes('example.com') && 
                           !url.includes('placeholder') &&
                           !url.includes('dummy');
            return isValid;
          })
          .map((resource: any) => ({
            id: resource.id || `resource-${Math.random().toString(36).substr(2, 9)}`,
            title: resource.title,
            description: resource.description,
            url: resource.url,
            type: validateResourceType(resource.type)
          }));
        
        setResources(typedResources);
        setHasSearched(true);
        
        // If we have a reportId, store these resources in the database
        if (reportId && typedResources.length > 0) {
          await storeResourcesInDatabase(typedResources);
        }
        
        toast({
          title: "Success",
          description: `Found ${typedResources.length} educational resources for ${medicationName}`,
        });
      } else {
        setHasSearched(true);
        throw new Error("No valid resources found");
      }
    } catch (error) {
      console.error("Error fetching resources:", error);
      setHasSearched(true);
      toast({
        title: "Search Complete",
        description: `Searched for resources about ${medicationName}. Some general medical resources are available below.`,
        variant: "default",
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  // Function to store resources in the database
  const storeResourcesInDatabase = async (newResources: Resource[]) => {
    if (!reportId) return;

    try {
      // First delete existing resources for this report
      await supabase
        .from('educational_resources')
        .delete()
        .eq('report_id', reportId);

      // Then insert the new resources
      const resourcesWithReportId = newResources.map(resource => ({
        report_id: reportId,
        title: resource.title,
        description: resource.description,
        url: resource.url,
        type: resource.type
      }));

      const { error } = await supabase
        .from('educational_resources')
        .insert(resourcesWithReportId);

      if (error) {
        console.error("Error storing resources in database:", error);
      }
    } catch (dbError) {
      console.error("Database operation failed:", dbError);
    }
  };

  // Load resources from the database on component mount if we have a reportId
  useEffect(() => {
    const loadResourcesFromDatabase = async () => {
      if (!reportId) return;

      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from('educational_resources')
          .select('*')
          .eq('report_id', reportId);

        if (error) {
          throw error;
        }

        if (data && data.length > 0) {
          // Convert the database resources to match Resource type
          const typedResources: Resource[] = data.map(item => ({
            id: item.id,
            title: item.title,
            description: item.description,
            url: item.url,
            type: validateResourceType(item.type)
          }));
          
          setResources(typedResources);
          setHasSearched(true);
        } else if (initialResources.length === 0) {
          // If no resources in DB and no initial resources, fetch new ones
          await fetchResources();
        }
      } catch (error) {
        console.error("Error loading resources from database:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadResourcesFromDatabase();
  }, [reportId]);

  return (
    <Card className="mt-8 overflow-hidden border-medicine-dark/10">
      <CardHeader className="bg-medicine-light pb-2 flex flex-row items-center justify-between">
        <CardTitle className="text-base flex items-center">
          <BookOpen className="mr-2 h-4 w-4" /> Educational Resources
        </CardTitle>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={fetchResources} 
          disabled={isRefreshing}
          className="h-8 px-2"
        >
          {isRefreshing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCcw className="h-4 w-4" />
          )}
          <span className="sr-only">Refresh resources</span>
        </Button>
      </CardHeader>
      <CardContent className="pt-4">
        {isLoading ? (
          <div className="flex justify-center items-center py-8">
            <Loader2 className="h-8 w-8 text-medicine-primary animate-spin" />
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-600 mb-4">
              Learn more about {medicationName} with these trusted resources:
            </p>
            
            {resources.length > 0 ? (
              <div className="space-y-3">
                {resources.map((resource, index) => (
                  <a
                    key={resource.id || index}
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`block p-3 rounded-lg border transition-colors ${getResourceColor(resource.type)}`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center">
                        {getResourceIcon(resource.type)}
                        <span className="text-xs text-gray-500 ml-1 capitalize">{resource.type}</span>
                      </div>
                      <ExternalLink className="h-3 w-3 text-gray-400" />
                    </div>
                    <h4 className="text-sm font-medium text-gray-900 mb-1">{resource.title}</h4>
                    <p className="text-xs text-gray-600">{resource.description}</p>
                  </a>
                ))}
              </div>
            ) : (
              <div className="text-center py-6">
                {hasSearched ? (
                  <div className="space-y-3">
                    <AlertCircle className="h-8 w-8 text-amber-500 mx-auto" />
                    <p className="text-sm text-gray-500 mb-3">
                      Unable to find specific resources for this medication at the moment.
                    </p>
                    <p className="text-xs text-gray-400 mb-4">
                      Try searching for general medication information using the links below or refresh to try again.
                    </p>
                    
                    {/* Fallback general resources */}
                    <div className="space-y-2 text-left">
                      <a
                        href="https://medlineplus.gov/druginformation.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3 rounded-lg border bg-blue-50 border-blue-100 hover:bg-blue-100 transition-colors"
                      >
                        <div className="flex justify-between items-center mb-1">
                          <div className="flex items-center">
                            <FileText className="h-4 w-4 text-blue-500" />
                            <span className="text-xs text-gray-500 ml-1">Guide</span>
                          </div>
                          <ExternalLink className="h-3 w-3 text-gray-400" />
                        </div>
                        <h4 className="text-sm font-medium text-gray-900 mb-1">MedlinePlus Drug Information</h4>
                        <p className="text-xs text-gray-600">Comprehensive drug information from the National Library of Medicine</p>
                      </a>
                      
                      <a
                        href="https://www.fda.gov/drugs/drug-safety-and-availability"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3 rounded-lg border bg-green-50 border-green-100 hover:bg-green-100 transition-colors"
                      >
                        <div className="flex justify-between items-center mb-1">
                          <div className="flex items-center">
                            <BookOpen className="h-4 w-4 text-green-500" />
                            <span className="text-xs text-gray-500 ml-1">Article</span>
                          </div>
                          <ExternalLink className="h-3 w-3 text-gray-400" />
                        </div>
                        <h4 className="text-sm font-medium text-gray-900 mb-1">FDA Drug Safety Information</h4>
                        <p className="text-xs text-gray-600">Official safety information and updates from the FDA</p>
                      </a>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm text-gray-500 mb-3">No resources found for this medication.</p>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={fetchResources}
                      disabled={isRefreshing}
                    >
                      {isRefreshing ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <RefreshCcw className="h-4 w-4 mr-2" />
                      )}
                      Search for resources
                    </Button>
                  </div>
                )}
              </div>
            )}
            
            <div className="mt-4 text-xs text-gray-500">
              <p>These resources are for educational purposes only. Always consult your healthcare provider for medical advice.</p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};
