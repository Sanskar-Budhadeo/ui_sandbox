interface Branch {
  id: string;
  branch_name: string;
  branch_code: string;
}

export const getBranchName = (branchId: string | null, branches: Branch[]): string => {
  if (!branchId) return 'Ajmera branch'; // Default for legacy data
  const branch = branches.find(b => b.id === branchId);
  return branch?.branch_name || 'Unknown Branch';
};

export const getBranchColor = (branchId: string): string => {
  // Color-coded badges for different branches using semantic tokens
  const colors: Record<string, string> = {
    '6f515986-a271-427c-a73a-308081976e9b': 'bg-primary/10 text-primary',
    '0c2e1e52-aafb-47c1-8fc8-4c046e8ca742': 'bg-accent/10 text-accent',
  };
  return colors[branchId] || 'bg-muted text-muted-foreground';
};
