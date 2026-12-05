
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { useState, useEffect } from 'react';

interface StorageItem {
  key: string;
  value: any;
  timestamp: number;
}

export const useNativeStorage = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    initStorage();
  }, []);

  const initStorage = async () => {
    try {
      if (Capacitor.isNativePlatform()) {
        // Ensure the storage directory exists
        await Filesystem.mkdir({
          path: 'medikno_data',
          directory: Directory.Data,
          recursive: true
        });
      }
      setIsReady(true);
    } catch (error) {
      console.error('Error initializing storage:', error);
      setIsReady(true); // Continue with fallback
    }
  };

  const saveData = async (key: string, data: any): Promise<boolean> => {
    try {
      const storageItem: StorageItem = {
        key,
        value: data,
        timestamp: Date.now()
      };

      if (Capacitor.isNativePlatform()) {
        await Filesystem.writeFile({
          path: `medikno_data/${key}.json`,
          data: JSON.stringify(storageItem),
          directory: Directory.Data,
          encoding: Encoding.UTF8
        });
      } else {
        // Fallback to localStorage for web
        localStorage.setItem(`medikno_${key}`, JSON.stringify(storageItem));
      }
      
      return true;
    } catch (error) {
      console.error('Error saving data:', error);
      return false;
    }
  };

  const loadData = async (key: string): Promise<any | null> => {
    try {
      let fileContent: string;

      if (Capacitor.isNativePlatform()) {
        const file = await Filesystem.readFile({
          path: `medikno_data/${key}.json`,
          directory: Directory.Data,
          encoding: Encoding.UTF8
        });
        fileContent = file.data as string;
      } else {
        // Fallback to localStorage for web
        const data = localStorage.getItem(`medikno_${key}`);
        if (!data) return null;
        fileContent = data;
      }

      const storageItem: StorageItem = JSON.parse(fileContent);
      return storageItem.value;
    } catch (error) {
      console.error('Error loading data:', error);
      return null;
    }
  };

  const deleteData = async (key: string): Promise<boolean> => {
    try {
      if (Capacitor.isNativePlatform()) {
        await Filesystem.deleteFile({
          path: `medikno_data/${key}.json`,
          directory: Directory.Data
        });
      } else {
        localStorage.removeItem(`medikno_${key}`);
      }
      
      return true;
    } catch (error) {
      console.error('Error deleting data:', error);
      return false;
    }
  };

  const listStoredItems = async (): Promise<string[]> => {
    try {
      if (Capacitor.isNativePlatform()) {
        const result = await Filesystem.readdir({
          path: 'medikno_data',
          directory: Directory.Data
        });
        return result.files.map(file => file.name.replace('.json', ''));
      } else {
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key?.startsWith('medikno_')) {
            keys.push(key.replace('medikno_', ''));
          }
        }
        return keys;
      }
    } catch (error) {
      console.error('Error listing stored items:', error);
      return [];
    }
  };

  return {
    isReady,
    saveData,
    loadData,
    deleteData,
    listStoredItems
  };
};
