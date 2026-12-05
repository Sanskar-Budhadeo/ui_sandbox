import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { LegalPageHeader } from "@/consumer/components/LegalPageHeader";

export default function Cancellation() {
  return (
    <div className="w-full bg-background">
      <div className="container mx-auto px-4 py-6 max-w-4xl">
        <LegalPageHeader title="Cancellation Policy" lastUpdated="January 2025" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card>
            <CardContent className="space-y-6 prose prose-sm max-w-none">
              <section>
                <h3 className="text-lg font-semibold mb-2">1. Subscription Cancellation</h3>
                <p className="text-muted-foreground">
                  You have the right to cancel your Medikno subscription at any time. There are no cancellation fees or penalties.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">2. How to Cancel</h3>
                <p className="text-muted-foreground">You can cancel your subscription through:</p>
                <ul className="text-muted-foreground space-y-2">
                  <li>
                    <strong>Via Your Account:</strong>
                    <ol className="ml-4 mt-1 space-y-1">
                      <li>Log in to your Medikno account</li>
                      <li>Navigate to Profile → Plans section</li>
                      <li>Click "Cancel Subscription"</li>
                      <li>Follow the confirmation steps</li>
                    </ol>
                  </li>
                  <li>
                    <strong>Via Email:</strong> Send a cancellation request to support@example.com with your account email
                  </li>
                  <li>
                    <strong>Via Phone:</strong> Call +1 (800) 123-4567 (Mon-Fri, 9AM-6PM EST)
                  </li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">3. What Happens After Cancellation</h3>
                <p className="text-muted-foreground">When you cancel your subscription:</p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Your subscription remains active until the end of the current billing period</li>
                  <li>You will continue to have full access to all features until that date</li>
                  <li>No refund for the remaining subscription period (see Refund Policy)</li>
                  <li>No future charges will be made to your payment method</li>
                  <li>You will receive a confirmation email of your cancellation</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">4. Access After Cancellation</h3>
                <p className="text-muted-foreground">After your subscription expires:</p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Your account will revert to the Free plan</li>
                  <li>You will retain access to:
                    <ul className="ml-4 mt-1">
                      <li>Your profile and basic account settings</li>
                      <li>Previously generated reports (view only)</li>
                      <li>3 scans per month (Free plan limit)</li>
                    </ul>
                  </li>
                  <li>You will lose access to:
                    <ul className="ml-4 mt-1">
                      <li>Unlimited scans</li>
                      <li>Advanced analysis features</li>
                      <li>Doctor consultations</li>
                      <li>Priority support</li>
                    </ul>
                  </li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">5. Data Retention</h3>
                <p className="text-muted-foreground">
                  After cancellation:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Your profile data remains stored and accessible</li>
                  <li>Analysis reports remain viewable</li>
                  <li>Health information is retained per HIPAA requirements (7 years)</li>
                  <li>You can download your data at any time</li>
                  <li>You can request complete data deletion (see Account Deletion)</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">6. Reactivating Your Subscription</h3>
                <p className="text-muted-foreground">
                  You can reactivate your subscription at any time:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>All your previous data will be immediately accessible</li>
                  <li>You can choose any available plan</li>
                  <li>Billing starts immediately upon reactivation</li>
                  <li>No penalties or fees for reactivating</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">7. Account Deletion</h3>
                <p className="text-muted-foreground">
                  If you wish to permanently delete your account:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Contact support@example.com with your request</li>
                  <li>Provide verification of your identity</li>
                  <li>All data will be permanently deleted within 30 days</li>
                  <li>This action cannot be undone</li>
                  <li>Exception: Medical records retained for legal compliance (7 years)</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">8. Trial Period Cancellation</h3>
                <p className="text-muted-foreground">
                  If you're on a trial period:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Cancel anytime during the trial at no charge</li>
                  <li>Access ends immediately upon cancellation during trial</li>
                  <li>No billing occurs if canceled before trial ends</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">9. Involuntary Cancellation</h3>
                <p className="text-muted-foreground">
                  Medikno reserves the right to cancel accounts for:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Violation of Terms of Service</li>
                  <li>Fraudulent activity</li>
                  <li>Payment failures (after multiple retry attempts)</li>
                  <li>Abuse of service or features</li>
                </ul>
                <p className="text-muted-foreground mt-2">
                  You will be notified via email before involuntary cancellation (except in cases of fraud or abuse).
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">10. Contact for Cancellation Support</h3>
                <p className="text-muted-foreground">
                  Need help with cancellation?
                </p>
                <p className="text-muted-foreground">
                  Email: support@example.com<br />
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