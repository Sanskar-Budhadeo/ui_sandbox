import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { LegalPageHeader } from "@/consumer/components/LegalPageHeader";
import { Link } from "react-router-dom";

export default function Privacy() {
  return (
    <div className="w-full bg-background">
      <div className="container mx-auto px-4 py-6 max-w-4xl">
        <LegalPageHeader title="Privacy Policy" lastUpdated="June 2026" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card>
            <CardContent className="space-y-6 prose prose-sm max-w-none">
              <section>
                <h3 className="text-lg font-semibold mb-2">1. Information We Collect</h3>
                <p className="text-muted-foreground">
                  We collect information you provide directly to us, including:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Personal information (name, email, phone number)</li>
                  <li>Health information (medical conditions, allergies)</li>
                  <li>Product scan images and analysis results</li>
                  <li>Profile photos and account preferences</li>
                  <li>Usage data and device information</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">2. How We Use Your Information</h3>
                <p className="text-muted-foreground">We use the information we collect to:</p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Provide and improve our analysis services</li>
                  <li>Generate personalized health recommendations</li>
                  <li>Communicate with you about your account and services</li>
                  <li>Ensure the security of your account</li>
                  <li>Comply with legal obligations</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">3. Information Sharing</h3>
                <p className="text-muted-foreground">
                  We do not sell your personal information. We may share your information with:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Healthcare providers (with your consent)</li>
                  <li>Service providers who assist in our operations</li>
                  <li>Legal authorities when required by law</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">4. Data Security</h3>
                <p className="text-muted-foreground">
                  We implement industry-standard security measures to protect your data, including:
                </p>
                <ul className="text-muted-foreground space-y-1">
                  <li>Encryption of data in transit and at rest</li>
                  <li>Regular security audits and updates</li>
                  <li>Access controls and authentication</li>
                  <li>HIPAA-compliant data handling practices</li>
                </ul>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">5. Your Rights</h3>
                <p className="text-muted-foreground">
                  You have full control over your personal data. You have the right to:
                </p>
                <ul className="text-muted-foreground space-y-1 mb-4">
                  <li>Access and download your personal data</li>
                  <li>Correct inaccurate or incomplete information</li>
                  <li>Request permanent deletion of your account or data</li>
                  <li>Opt-out of marketing communications</li>
                  <li>Withdraw consent for data processing at any time</li>
                </ul>
                <div className="bg-muted/40 p-4 rounded-xl space-y-3 border border-border">
                  <h4 className="text-sm font-semibold">How to request data or account deletion:</h4>
                  <p className="text-xs text-muted-foreground">
                    We provide simple and direct methods for you to request the deletion of your personal data:
                  </p>
                  <ol className="list-decimal pl-5 text-xs text-muted-foreground space-y-2">
                    <li>
                      <strong>Submit an Online Request:</strong> You can use our self-service public deletion forms:
                      <div className="flex gap-3 mt-2">
                        <Link to="/data-deletion" className="text-primary hover:underline font-medium">
                          Request Data Deletion →
                        </Link>
                        <span className="text-muted-foreground">|</span>
                        <Link to="/account-deletion" className="text-primary hover:underline font-medium">
                          Request Account Deletion →
                        </Link>
                      </div>
                    </li>
                    <li>
                      <strong>Email Us Directly:</strong> Send an email to{" "}
                      <a href="mailto:privacy@example.com" className="text-primary hover:underline font-medium">
                        privacy@example.com
                      </a>{" "}
                      from your registered email address with the subject "Data Deletion Request".
                    </li>
                  </ol>
                  <p className="text-[11px] text-muted-foreground/80 italic">
                    Note: Once verified, we will process and complete deletion or anonymization of your data within 30 days, in accordance with applicable regulations.
                  </p>
                </div>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">6. Data Retention</h3>
                <p className="text-muted-foreground">
                  We retain your personal information for as long as necessary to provide our services and comply with legal obligations. Analysis data is retained for 7 years for medical record-keeping purposes.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">7. Children's Privacy</h3>
                <p className="text-muted-foreground">
                  Our services are not intended for children under 13. We do not knowingly collect information from children under 13.
                </p>
              </section>

              <section>
                <h3 className="text-lg font-semibold mb-2">8. Contact Us</h3>
                <p className="text-muted-foreground">
                  For questions or requests regarding this Privacy Policy or your personal data, contact us at:
                </p>
                <p className="text-muted-foreground">
                  Email:{" "}
                  <a href="mailto:privacy@example.com" className="text-primary hover:underline">
                    privacy@example.com
                  </a>
                  <br />
                  Phone: +91 90000 00000
                </p>
              </section>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}