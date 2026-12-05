import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { LegalPageHeader } from "@/consumer/components/LegalPageHeader";

export default function Terms() {
  return (
    <div className="w-full bg-background">
      <div className="container mx-auto px-4 py-6 max-w-4xl">
        <LegalPageHeader title="Terms & Conditions" lastUpdated="January 2025" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card>
            <CardContent className="space-y-6 prose prose-sm max-w-none">
              <section>
                <h3 className="text-lg font-semibold mb-2">1. Acceptance of Terms</h3>
                <p className="text-muted-foreground">
                  By accessing and using Medikno services, you agree to be bound by these Terms and Conditions. If you do not agree to these terms, please do not use our services.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">2. Description of Service</h3>
                <p className="text-muted-foreground">
                  Medikno provides AI-powered analysis services for medicines, cosmetics, skin, and hair. Our service includes:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Product scanning and ingredient analysis</li>
                  <li>Personalized health recommendations</li>
                  <li>Skin and hair condition assessments</li>
                  <li>Report generation and storage</li>
                </ul>
                <p className="text-muted-foreground mt-2">
                  <strong>Important:</strong> Our service is for informational purposes only and does not replace professional medical advice.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">3. User Responsibilities</h3>
                <p className="text-muted-foreground">You agree to:</p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Provide accurate and complete information</li>
                  <li>Maintain the security of your account credentials</li>
                  <li>Use the service in compliance with all applicable laws</li>
                  <li>Not misuse or attempt to manipulate the analysis results</li>
                  <li>Consult healthcare professionals for medical decisions</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">4. Medical Disclaimer</h3>
                <p className="text-muted-foreground">
                  Medikno is NOT a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of your physician or qualified healthcare provider with any questions regarding a medical condition. Never disregard professional medical advice or delay seeking it because of information provided by Medikno.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">5. Subscription and Payment</h3>
                <ul className="text-muted-foreground space-y-1">
                  <li>Subscriptions are billed in advance on a recurring basis</li>
                  <li>You authorize automatic charges to your payment method</li>
                  <li>Prices are subject to change with 30 days notice</li>
                  <li>You may cancel your subscription at any time</li>
                  <li>Refunds are provided according to our Refund Policy</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">6. Intellectual Property</h3>
                <p className="text-muted-foreground">
                  All content, features, and functionality of Medikno are owned by us and protected by copyright, trademark, and other intellectual property laws. You may not copy, modify, or distribute our content without permission.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">7. Limitation of Liability</h3>
                <p className="text-muted-foreground">
                  To the fullest extent permitted by law, Medikno shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use of our services.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">8. Account Termination</h3>
                <p className="text-muted-foreground">
                  We reserve the right to suspend or terminate your account if you violate these terms or engage in fraudulent, abusive, or illegal activities.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">9. Changes to Terms</h3>
                <p className="text-muted-foreground">
                  We may update these Terms from time to time. We will notify you of significant changes via email or through the service. Continued use after changes constitutes acceptance of the new terms.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">10. Contact Information</h3>
                <p className="text-muted-foreground">
                  For questions about these Terms, contact us at:
                </p>
                <p className="text-muted-foreground">
                  Email: legal@example.com<br />
                  Phone: +1 (800) 123-4567
                </p>
              </section>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}