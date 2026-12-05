
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/consumer/hooks/useAuth";
import { v4 as uuidv4 } from "uuid";
import { ProductCategory } from "@/components/reports/types";
import { useToast } from "@/components/ui/use-toast";
import { useFaceSegmentation } from "@/hooks/useFaceSegmentation";

interface ImageUploadProps {
  onSuccess: (scanId: string, imageUrl: string) => Promise<void>;
  category: ProductCategory;
}

// Helper function to normalize image format - always converts to JPEG at 1024x1024 @ 0.8
async function normalizeImage(file: File, maxWidth = 1024, maxHeight = 1024, quality = 0.80): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(img.src);
      
      let width = img.width;
      let height = img.height;
      
      // Calculate new dimensions while maintaining aspect ratio
      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }
      
      // Create canvas and resize
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }
      
      ctx.drawImage(img, 0, 0, width, height);
      
      // Always convert to JPEG for better compatibility with AI services
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Canvas to Blob conversion failed'));
            return;
          }
          
          // Ensure filename has .jpg extension
          const fileName = file.name.replace(/\.[^/.]+$/, '.jpg');
          const newFile = new File([blob], fileName, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          });
          
          resolve(newFile);
        },
        'image/jpeg',
        quality
      );
    };
    
    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      reject(new Error('Failed to load image'));
    };
    
    img.src = URL.createObjectURL(file);
  });
}

export const useImageUpload = (
  onSuccess?: (scanId: string, imageUrl: string) => Promise<void>,
  category?: ProductCategory
) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  

  const handleFileUpload = async (file: File): Promise<boolean> => {
    if (!user || !onSuccess || !category) {
      console.error("Missing required parameters for file upload");
      toast({
        title: "Upload Error",
        description: "Missing required parameters for upload",
        variant: "destructive",
      });
      return false;
    }

    // Skip processing if neutral category is somehow selected
    if (category === 'neutral') {
      toast({
        title: "Invalid Category",
        description: "Please select a valid analysis category",
        variant: "destructive",
      });
      return false;
    }

    try {
      setIsProcessing(true);
      console.log(`Starting ${category} analysis upload process for file:`, file.name, file.type, file.size);
      
      // Process image and upload
      const result = await uploadImageForScan(file, category, `${category} analysis`);
      
      if (result.success && result.scanId && result.imageUrl) {
        await onSuccess(result.scanId, result.imageUrl);
        return true;
      } else {
        throw new Error(result.error || 'Failed to process scan');
      }
    } catch (error) {
      console.error("Error uploading image:", error);
      toast({
        title: "Upload Failed",
        description: typeof error === 'object' && error !== null 
          ? error.message || "There was an error uploading the image. Please try again."
          : "There was an error uploading the image. Please try again.",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsProcessing(false);
    }
  };

  const uploadImageForScan = async (
    imageData: string | File, 
    category: ProductCategory, 
    productName: string
  ): Promise<{ success: boolean; scanId?: string; imageUrl?: string; error?: string }> => {
    try {
      // Always use the authenticated user as the actual user
      const actualUserId = user?.id;
      if (!actualUserId) {
        return { success: false, error: "User not authenticated" };
      }

      // Skip processing if neutral category is somehow selected
      if (category === 'neutral') {
        return { success: false, error: "Please select a valid analysis category" };
      }

      console.log(`Processing ${category} scan for user: ${actualUserId}`);
      
      // Debug session storage values
      const currentSessionId = sessionStorage.getItem('currentSessionId');
      const selectedPatientData = sessionStorage.getItem('selectedPatient');
      const doctorId = sessionStorage.getItem('doctorId');
      
      let currentPatientId = null;
      if (selectedPatientData) {
        try {
          const patientData = JSON.parse(selectedPatientData);
          currentPatientId = patientData.patient?.id || patientData.id;
        } catch (error) {
          console.error('Error parsing patient data:', error);
        }
      }
      
      // Doctor is the authenticated user, patient is from session storage
      const isDoctor = doctorId && doctorId === actualUserId && currentPatientId;
      
      console.log('DEBUG uploadImageForScan:', {
        actualUserId,
        currentSessionId,
        currentPatientId,
        doctorId,
        isDoctor,
        category,
        selectedPatientData: selectedPatientData ? 'exists' : 'missing'
      });
      
      let fileToUpload: File;
      
      // Handle different input types
      if (typeof imageData === 'string') {
        // Convert base64 data URL to File
        const response = await fetch(imageData);
        const blob = await response.blob();
        fileToUpload = new File([blob], `scan-${Date.now()}.jpg`, { type: 'image/jpeg' });
      } else {
        fileToUpload = imageData;
      }
      
      // Always process the image to ensure format compatibility with AI services
      console.log('Normalizing image format...');
      let processedFile;
      try {
        processedFile = await normalizeImage(fileToUpload, 1200, 1200, 0.9);
        console.log(`Original size: ${(fileToUpload.size / 1024 / 1024).toFixed(2)}MB, Processed: ${(processedFile.size / 1024 / 1024).toFixed(2)}MB`);
      } catch (resizeError) {
        console.warn('Image normalization failed, using original:', resizeError);
        processedFile = fileToUpload;
      }
      
      // Face detection removed - always use full image
      
      // Generate a unique scan ID
      const scanId = uuidv4();
      
      // Generate a unique filename with jpg extension for consistency
      const fileName = `${scanId}.jpg`;
      const filePath = `${actualUserId}/${fileName}`;
      
      console.log(`Uploading file to path: ${filePath}`);
      
      // Upload the file to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('scans')
        .upload(filePath, processedFile, {
          cacheControl: '3600',
          upsert: false,
          contentType: 'image/jpeg'
        });
      
      if (uploadError) {
        console.error("File upload error:", uploadError);
        return { success: false, error: `Failed to upload image: ${uploadError.message}` };
      }
      
      console.log("File uploaded successfully, getting public URL");
      
      // Get the public URL for the uploaded file
      const { data: urlData } = supabase.storage.from('scans').getPublicUrl(filePath);
      
      if (!urlData || !urlData.publicUrl) {
        return { success: false, error: "Failed to get public URL for uploaded image" };
      }
      
      console.log(`Public URL obtained: ${urlData.publicUrl}`);
      
      // Create a new scan record in the database
      // For doctor scans: user_id = patient, doctor_id = doctor
      // For patient scans: user_id = patient, doctor_id = null
      const scanUserId = isDoctor ? currentPatientId : actualUserId;
      
      const scanInsertData: any = {
        id: scanId,
        user_id: scanUserId,
        product_category: category,
        image_url: urlData.publicUrl,
        product_name: productName
      };

      // Add session_id and doctor_id if available
      if (currentSessionId) {
        scanInsertData.session_id = currentSessionId;
        console.log(`Linking scan to session: ${currentSessionId}, patient: ${scanUserId}`);
      }

      // Add doctor_id if this is a doctor scan
      if (isDoctor && doctorId) {
        scanInsertData.doctor_id = doctorId;
        console.log(`Doctor scan detected - doctor: ${doctorId}, patient: ${scanUserId}`);
      }

      console.log('DEBUG: Final scan insert data:', scanInsertData);

      const { error: scanError } = await supabase
        .from('scans')
        .insert(scanInsertData);
      
      if (scanError) {
        console.error("Error creating scan record:", scanError);
        return { success: false, error: `Failed to create scan record: ${scanError.message}` };
      }
      
      console.log(`Scan record created with ID: ${scanId}`);
      
      return { success: true, scanId, imageUrl: urlData.publicUrl };
      
    } catch (error) {
      console.error("Error in uploadImageForScan:", error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error occurred" 
      };
    }
  };

  return {
    isProcessing,
    handleFileUpload,
    uploadImageForScan
  };
};
