import PostsList from './PostsList';

export default function MarketingApprovals() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Posts awaiting approval</h2>
        <p className="text-sm text-muted-foreground">Medical-claim or before/after posts must be approved before publishing.</p>
      </div>
      <PostsList filter="pending_approval" emptyText="No posts awaiting approval." />
    </div>
  );
}
