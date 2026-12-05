import PostsList from './PostsList';

export default function ContentCalendar() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Scheduled & published</h2>
        <p className="text-sm text-muted-foreground">Calendar view coming soon — for now, a list of upcoming and recent posts.</p>
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-medium text-muted-foreground">Scheduled</h3>
        <PostsList filter="scheduled" emptyText="Nothing scheduled yet." />
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-medium text-muted-foreground">Published</h3>
        <PostsList filter="published" emptyText="No posts published yet." />
      </div>
    </div>
  );
}
