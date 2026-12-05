import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, User, Mail, Phone, Clock, CheckCircle } from 'lucide-react';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { EnhancedCard, EnhancedCardContent } from '@/components/ui/enhanced-card';

interface Patient {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  age?: number;
  has_relationship: boolean;
  patient_type?: 'existing' | 'linkable' | 'new' | 'newly_registered' | 'newly_linked';
  search_term?: string;
}

interface KioskPatientRegistrationProps {
  patients: Patient[];
  isSearching: boolean;
  onSearch: (query: string) => void;
  onSelectPatient: (patient: Patient) => void;
  onConfirmPatient: (patient: Patient) => void;
  onRegisterPatient: (patientData: any, actionType: 'register_new' | 'link_existing') => void;
  selectedPatient?: Patient | null;
  searchQuery: string;
}

export const KioskPatientRegistration: React.FC<KioskPatientRegistrationProps> = ({
  patients,
  isSearching,
  onSearch,
  onSelectPatient,
  onConfirmPatient,
  onRegisterPatient,
  selectedPatient,
  searchQuery
}) => {
  const [inputValue, setInputValue] = useState(searchQuery);

  const handleSearch = () => {
    if (inputValue.trim()) {
      onSearch(inputValue.trim());
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  if (selectedPatient) {
    return (
      <motion.div
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="max-w-md mx-auto p-8"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
            <User className="h-8 w-8 text-primary" />
          </div>
          
          <h3 className="text-heading-md font-bold text-foreground mb-2">
            Confirm Your Identity
          </h3>
          
          <p className="text-body-sm text-muted-foreground">
            Is this you? Please confirm to proceed with the consultation.
          </p>
        </div>

        <EnhancedCard className="mb-6">
          <EnhancedCardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                <User className="h-6 w-6 text-muted-foreground" />
              </div>
              
              <div className="flex-1">
                <h4 className="font-semibold text-foreground">{selectedPatient.full_name}</h4>
                <p className="text-body-sm text-muted-foreground">{selectedPatient.email}</p>
                {selectedPatient.phone && (
                  <p className="text-body-sm text-muted-foreground">{selectedPatient.phone}</p>
                )}
                {selectedPatient.age && (
                  <p className="text-body-sm text-muted-foreground">Age: {selectedPatient.age}</p>
                )}
              </div>
            </div>
          </EnhancedCardContent>
        </EnhancedCard>

        <div className="space-y-4">
          <EnhancedButton
            onClick={() => onConfirmPatient(selectedPatient)}
            className="w-full"
            size="lg"
          >
            Yes, this is me
          </EnhancedButton>
          
          <EnhancedButton
            variant="outline"
            onClick={() => onSelectPatient(null as any)}
            className="w-full"
            size="lg"
          >
            No, go back
          </EnhancedButton>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="max-w-2xl mx-auto p-8"
    >
      <div className="text-center mb-8">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
          <Search className="h-8 w-8 text-primary" />
        </div>
        
        <h3 className="text-heading-md font-bold text-foreground mb-2">
          Find Your Profile
        </h3>
        
        <p className="text-body-lg text-muted-foreground">
          Search by your name, email, or phone number
        </p>
      </div>

      <div className="mb-8">
        <div className="flex gap-3">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Enter your name, email, or phone number"
            className="flex-1 h-14 px-4 text-lg border-2 border-border rounded-lg focus:border-primary focus:outline-none"
          />
          
          <EnhancedButton
            onClick={handleSearch}
            disabled={!inputValue.trim() || isSearching}
            size="lg"
            className="px-8"
          >
            {isSearching ? 'Searching...' : 'Search'}
          </EnhancedButton>
        </div>
      </div>

      <AnimatePresence>
        {patients.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-3"
          >
            <h4 className="text-heading-sm font-semibold text-foreground mb-4">
              Select Your Profile ({patients.length} found)
            </h4>
            
            {patients.map((patient, index) => (
              <motion.div
                key={patient.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <EnhancedCard 
                  variant="interactive"
                  className="cursor-pointer hover:ring-2 hover:ring-primary/20"
                  onClick={() => onSelectPatient(patient)}
                >
                  <EnhancedCardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                        <User className="h-6 w-6 text-muted-foreground" />
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-foreground">{patient.full_name}</h4>
                          {patient.has_relationship && (
                            <span className="px-2 py-1 text-xs bg-scoring-excellent/10 text-scoring-excellent rounded-full">
                              Registered Patient
                            </span>
                          )}
                        </div>
                        
                        <div className="flex flex-wrap gap-4 mt-1">
                          <div className="flex items-center gap-1 text-body-sm text-muted-foreground">
                            <Mail className="h-4 w-4" />
                            {patient.email}
                          </div>
                          
                          {patient.phone && (
                            <div className="flex items-center gap-1 text-body-sm text-muted-foreground">
                              <Phone className="h-4 w-4" />
                              {patient.phone}
                            </div>
                          )}
                          
                          {patient.age && (
                            <span className="text-body-sm text-muted-foreground">
                              Age: {patient.age}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="text-primary">
                        <Search className="h-5 w-5" />
                      </div>
                    </div>
                  </EnhancedCardContent>
                </EnhancedCard>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {searchQuery && patients.length === 0 && !isSearching && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center py-8"
        >
          <p className="text-body-lg text-muted-foreground">
            No patients found for "{searchQuery}". Please try a different search term or speak to the AI assistant for help.
          </p>
        </motion.div>
      )}
    </motion.div>
  );
};