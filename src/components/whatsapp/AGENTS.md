# Live inquiries
- Subscribe only to the clinic-scoped, RLS-protected inquiry signal; fetch private lead/chat content through the member-checked clinic bot service, so realtime cannot leak patient messages.
- Calendar and Reception reuse the same paginated inquiry badge and existing inbox takeover/reply flow; opening a chat never takes ownership or sends a message implicitly.