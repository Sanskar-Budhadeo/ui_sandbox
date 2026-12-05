import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export default function MasterPricingCatalog() {
  const navigate = useNavigate();
  
  useEffect(() => {
    navigate('/clinic-admin/treatments?tab=pricing', { replace: true });
  }, [navigate]);

  return null;
}
