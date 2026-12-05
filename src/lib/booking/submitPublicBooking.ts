export async function submitPublicBooking(client: { functions: { invoke: (name: string, options: { body: unknown }) => Promise<{ data: any; error: any }> } }, data: Record<string, unknown>) {
  const { data: result, error } = await client.functions.invoke('public-book-appointment', { body: data });
  if (error) {
    let message = 'Could not book appointment. Please check the details and try again.';
    try {
      const response = error.context;
      if (response instanceof Response) message = (await response.clone().json()).error || message;
    } catch { /* Keep a safe retry message for network failures. */ }
    throw new Error(message);
  }
  if (!result?.success || !result?.appointmentId) throw new Error(result?.error || 'Could not book appointment');
  return result.appointmentId as string;
}