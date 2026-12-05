export type InboxInbound = {
  id: string;
  conversation_id: string;
  created_at: string;
  text_content: string | null;
};

// Independent of the open thread and its scroll/poll state.
export class InboxAlertTracker {
  private initialized = false;
  private latest = -Infinity;
  private boundaryIds = new Set<string>();

  consume(messages: InboxInbound[]): InboxInbound[] {
    const fresh = messages.filter(message => {
      const time = Date.parse(message.created_at);
      return time > this.latest || (time === this.latest && !this.boundaryIds.has(message.id));
    });
    const alerts = this.initialized ? fresh : [];
    this.initialized = true;
    for (const message of fresh) {
      const time = Date.parse(message.created_at);
      if (time > this.latest) {
        this.latest = time;
        this.boundaryIds.clear();
      }
      if (time === this.latest) this.boundaryIds.add(message.id);
    }
    return alerts;
  }
}