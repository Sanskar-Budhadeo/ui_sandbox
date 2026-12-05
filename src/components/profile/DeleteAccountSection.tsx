import { DeleteAccountFlow } from "@/components/privacy/DeleteAccountFlow";

export const DeleteAccountSection = () => {
  return (
    <div className="pt-4 border-t border-destructive/20">
      <DeleteAccountFlow variant="consumer" redirectTo="/login" />
    </div>
  );
};
