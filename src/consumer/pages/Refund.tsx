import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { LegalPageHeader } from "@/consumer/components/LegalPageHeader";

export default function Refund() {
  return (
    <div className="w-full bg-background">
      <div className="container mx-auto px-4 py-6 max-w-4xl">
        <LegalPageHeader title="Refund Policy" lastUpdated="January 2025" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card>
            <CardContent className="space-y-6 prose prose-sm max-w-none">
              <section>
                <h3 className="text-lg font-semibold mb-2">1. Refund Eligibility</h3>
                <p className="text-muted-foreground">
                  We offer refunds under the following conditions:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Request made within 7 days of subscription purchase</li>
                  <li>Technical issues preventing service use (if unresolved within 48 hours)</li>
                  <li>Duplicate charges or billing errors</li>
                  <li>Service not as described</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">2. Non-Refundable Items</h3>
                <p className="text-muted-foreground">
                  The following are not eligible for refunds:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Subscriptions after 7 days of purchase</li>
                  <li>Used analysis credits or scans</li>
                  <li>Partial subscription periods</li>
                  <li>Services rendered before cancellation</li>
                  <li>Promotional or discounted subscriptions (unless stated otherwise)</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">3. How to Request a Refund</h3>
                <p className="text-muted-foreground">To request a refund:</p>
                <ol className="text-muted-foreground space-y-2">
                  <li>
                    <strong>Email us</strong> at refunds@example.com with:
                    <ul className="ml-4 mt-1 space-y-1">
                      <li>Your account email address</li>
                      <li>Order/transaction ID</li>
                      <li>Reason for refund request</li>
                      <li>Supporting documentation (if applicable)</li>
                    </ul>
                  </li>
                  <li>
                    <strong>Wait for review</strong> - We will review your request within 3-5 business days
                  </li>
                  <li>
                    <strong>Receive decision</strong> - You will be notified via email of the decision
                  </li>
                </ol>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">4. Refund Processing Time</h3>
                <p className="text-muted-foreground">
                  Once approved, refunds will be processed within:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Credit/Debit Cards: 5-10 business days</li>
                  <li>PayPal: 3-5 business days</li>
                  <li>Other payment methods: As per provider's timeline</li>
                </ul>
                <p className="text-muted-foreground mt-2">
                  Note: The time it takes for the refund to appear in your account may vary depending on your financial institution.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">5. Subscription Cancellation</h3>
                <p className="text-muted-foreground">
                  You can cancel your subscription at any time. Upon cancellation:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>You will retain access until the end of your billing period</li>
                  <li>No prorated refunds for partial periods</li>
                  <li>No automatic refund unless within the 7-day window</li>
                  <li>Your data will be retained per our Privacy Policy</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">6. Special Circumstances</h3>
                <p className="text-muted-foreground">
                  We may consider refunds outside our standard policy in cases of:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Extended service outages</li>
                  <li>Significant feature changes affecting service value</li>
                  <li>Medical or emergency situations</li>
                </ul>
                <p className="text-muted-foreground mt-2">
                  These are evaluated on a case-by-case basis at our discretion.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">7. Dispute Resolution</h3>
                <p className="text-muted-foreground">
                  If you're not satisfied with our refund decision, you may:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Request an appeal within 14 days</li>
                  <li>Contact our customer support for escalation</li>
                  <li>File a dispute with your payment provider (as a last resort)</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">8. Contact Information</h3>
                <p className="text-muted-foreground">
                  For refund-related queries:
                </p>
                <p className="text-muted-foreground">
                  Email: refunds@example.com<br />
                  Phone: +1 (800) 123-4567<br />
                  Hours: Mon-Fri, 9AM-6PM EST
                </p>
              </section>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}