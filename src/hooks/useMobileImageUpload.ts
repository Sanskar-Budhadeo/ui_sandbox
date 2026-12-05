
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";
import { v4 as uuidv4 } from "uuid";
import { ProductCategory } from "@/components/reports/types";
import { useToast } from "@/hooks/use-toast";
import { useFaceSegmentation } from "@/hooks/useFaceSegmentation";

interface MobileImageUploadProps {
  onSuccess: (scanId: string, imageUrl: string) => Promise<void>;
  category: ProductCategory;
}

// Helper function to convert data URL to File
function dataURLtoFile(dataURL: string, filename: string): File {
  const arr = dataURL.split(',');
  const mime = arr[0].match(/:(.*?);/)![1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  
  while(n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  
  return new File([u8arr], filename, { type: 'image/jpeg' });
}

// Helper function to convert any image to JPEG
async function convertToJpeg(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((jpegBlob) => {
          if (jpegBlob) {
            const jpegFile = new File([jpegBlob], file.name.replace(/\.[^/.]+$/, '.jpg'), {
              type: 'image/jpeg',
              lastModified: Date.now()
            });
            resolve(jpegFile);
          } else {
            reject(new Error('Failed to convert to JPEG'));
          }
        }, 'image/jpeg', 0.9);
      } else {
        reject(new Error('Failed to get canvas context'));
      }
    };
    
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// Network connectivity check
function isOnline(): boolean {
  return navigator.onLine;
}

// Enhanced retry logic with exponential backoff
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      if (attempt === maxRetries) {
        throw lastError;
      }
      
      // Exponential backoff with jitter
      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
      console.log(`Upload attempt ${attempt + 1} failed, retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError!;
}

// Enhanced error message helper
function getDetailedErrorMessage(error: any): { title: string; description: string } {
  const errorMessage = error?.message || '';
  
  if (!isOnline()) {
    return {
      title: "📶 No Internet Connection",
      description: "Please check your internet connection and try again"
    };
  }
  
  if (errorMessage.includes('Failed to fetch')) {
    return {
      title: "🔄 Network Error",
      description: "Upload failed due to network issues. We'll retry automatically."
    };
  }
  
  if (errorMessage.includes('401') || errorMessage.includes('Unauthorized')) {
    return {
      title: "🔐 Authentication Error",
      description: "Please log out and log back in, then try again"
    };
  }
  
  if (errorMessage.includes('413') || errorMessage.includes('too large')) {
    return {
      title: "📏 File Too Large",
      description: "Please try capturing a smaller image or reduce image quality"
    };
  }
  
  if (errorMessage.includes('storage')) {
    return {
      title: "💾 Storage Error",
      description: "There was an issue with file storage. Please try again."
    };
  }
  
  return {
    title: "❌ Upload Failed",
    description: errorMessage || "An unexpected error occurred. Please try again."
  };
}

export const useMobileImageUpload = (
  onSuccess: (scanId: string, imageUrl: string) => Promise<void>,
  category: ProductCategory
) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const { user } = useAuth();
  const { toast } = useToast();
  

  const validateSession = async (): Promise<boolean> => {
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error || !session) {
        console.error("Session validation failed:", error);
        return false;
      }
      return true;
    } catch (error) {
      console.error("Session validation error:", error);
      return false;
    }
  };

  const uploadFileWithRetry = async (file: File, filePath: string) => {
    return retryWithBackoff(async () => {
      console.log(`Attempting upload to: ${filePath}`);
      
      const { error: uploadError, data: uploadData } = await supabase.storage
        .from('scans')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: 'image/jpeg'
        });
      
      if (uploadError) {
        console.error("Upload error:", uploadError);
        throw new Error(`Upload failed: ${uploadError.message}`);
      }
      
      return uploadData;
    }, 3, 1000);
  };

  const createScanRecord = async (scanId: string, imageUrl: string) => {
    // Filter out neutral category and ensure we have a valid database category
    if (category === 'neutral') {
      throw new Error('Invalid category: neutral is not allowed for database operations');
    }

    // Type assertion to ensure TypeScript knows this is a valid database category
    const validCategory = category as "medicine" | "cosmetic" | "hair" | "skin";

    return retryWithBackoff(async () => {
      const { error: scanError, data: scanData } = await supabase
        .from('scans')
        .insert({
          id: scanId,
          user_id: user!.id,
          product_category: validCategory,
          image_url: imageUrl,
          product_name: validCategory === "skin" ? "Skin Analysis" : 
                      validCategory === "hair" ? "Hair Analysis" : 
                      validCategory === "medicine" ? "Medicine Analysis" :
                      validCategory === "cosmetic" ? "Cosmetic Analysis" : "Unknown Product"
        })
        .select()
        .single();
      
      if (scanError) {
        console.error("Scan record creation error:", scanError);
        throw new Error(`Failed to create scan record: ${scanError.message}`);
      }
      
      return scanData;
    }, 2, 500);
  };

  const handleMobileImageUpload = async (dataUrl: string) => {
    if (!user) {
      console.error("User not authenticated");
      toast({
        title: "🔐 Authentication Error",
        description: "You must be logged in to upload images",
        variant: "destructive",
      });
      return;
    }

    // Skip processing if neutral category is somehow selected
    if (category === 'neutral') {
      toast({
        title: "⚠️ Invalid Category",
        description: "Please select a valid analysis category",
        variant: "destructive",
      });
      return;
    }

    // Check network connectivity
    if (!isOnline()) {
      toast({
        title: "📶 No Internet Connection",
        description: "Please check your internet connection and try again",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsProcessing(true);
      setUploadProgress(10);
      
      console.log(`Starting mobile ${category} upload process`);
      
      // Validate session first
      const sessionValid = await validateSession();
      if (!sessionValid) {
        toast({
          title: "🔐 Session Expired",
          description: "Please log out and log back in, then try again",
          variant: "destructive",
        });
        return;
      }
      
      setUploadProgress(20);
      
      // Generate a unique scan ID
      const scanId = uuidv4();
      
      // Convert data URL to File
      const fileName = `${scanId}.jpg`;
      let file = dataURLtoFile(dataUrl, fileName);
      
      // Convert to JPEG format if not already
      let jpegFile = await convertToJpeg(file);
      
      console.log(`Converting data URL to file: ${fileName}, size: ${(jpegFile.size / 1024 / 1024).toFixed(2)}MB`);
      
      setUploadProgress(30);
      
      // Face detection removed - always use full image
      
      setUploadProgress(40);
      
      // Generate file path
      const filePath = `${user.id}/${fileName}`;
      
      console.log(`Uploading file to path: ${filePath}`);
      
      // Upload the file with retry logic
      const uploadData = await uploadFileWithRetry(jpegFile, filePath);
      
      setUploadProgress(60);
      console.log("File uploaded successfully, getting public URL");
      
      // Get the public URL for the uploaded file
      const { data: urlData } = supabase.storage.from('scans').getPublicUrl(filePath);
      
      if (!urlData || !urlData.publicUrl) {
        throw new Error("Failed to get public URL for uploaded image");
      }
      
      console.log(`Public URL obtained: ${urlData.publicUrl}`);
      setUploadProgress(80);
      
      // Create a new scan record with retry logic
      const scanData = await createScanRecord(scanId, urlData.publicUrl);
      
      console.log(`Scan record created with ID: ${scanId}`, scanData);
      setUploadProgress(90);
      
      // Show success message
      toast({
        title: "📸 Upload Successful",
        description: `${category.charAt(0).toUpperCase() + category.slice(1)} image uploaded successfully`,
      });
      
      setUploadProgress(100);
      
      // Call the onSuccess callback with the scan ID and image URL
      await onSuccess(scanId, urlData.publicUrl);
      
    } catch (error) {
      console.error("Error uploading mobile image:", error);
      const { title, description } = getDetailedErrorMessage(error);
      
      toast({
        title,
        description,
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
      setUploadProgress(0);
    }
  };

  return {
    isProcessing,
    uploadProgress,
    handleMobileImageUpload
  };
};
