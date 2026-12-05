/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

interface LegalPageHeaderProps {
  title: string;
  lastUpdated?: string;
}

export function LegalPageHeader({ title, lastUpdated }: LegalPageHeaderProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/profile");
    }
  };

  return (
    <div className="mb-4 flex items-start gap-3">
      <Button
        variant="ghost"
        size="sm"
        onClick={handleBack}
        className="h-9 w-9 p-0 rounded-full shrink-0 -ml-1"
        aria-label="Back"
      >
        <ArrowLeft className="h-4 w-4" />
      </Button>
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-semibold text-foreground leading-tight">{title}</h1>
        {lastUpdated && (
          <p className="text-sm text-muted-foreground mt-0.5">Last Updated: {lastUpdated}</p>
        )}
      </div>
    </div>
  );
}

export default LegalPageHeader;
