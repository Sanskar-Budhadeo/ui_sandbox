import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import { Shield, Lock, FileCheck, AlertCircle } from "lucide-react";
import { LegalPageHeader } from "@/consumer/components/LegalPageHeader";

export default function Compliance() {
  return (
    <div className="w-full bg-background">
      <div className="container mx-auto px-4 py-6 max-w-4xl">
        <LegalPageHeader title="Compliance & Certifications" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <Card>
            <CardContent className="space-y-6">
              <div className="grid gap-4">
                <Card className="border-2">
                  <CardContent className="flex items-start gap-4 p-4">
                    <Shield className="h-8 w-8 text-primary mt-1 flex-shrink-0" />
                    <div>
                      <h4 className="font-semibold text-lg">HIPAA Compliance</h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        Medikno is compliant with the Health Insurance Portability and Accountability Act (HIPAA). We implement comprehensive administrative, physical, and technical safeguards to protect your health information.
                      </p>
                      <ul className="text-sm text-muted-foreground mt-2 space-y-1 list-disc list-inside">
                        <li>End-to-end encryption of all health data</li>
                        <li>Regular security audits and risk assessments</li>
                        <li>Strict access controls and authentication</li>
                        <li>Business Associate Agreements (BAAs) with partners</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="flex items-start gap-4 p-4">
                    <Lock className="h-8 w-8 text-primary mt-1 flex-shrink-0" />
                    <div>
                      <h4 className="font-semibold text-lg">GDPR Compliance</h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        We comply with the General Data Protection Regulation (GDPR) for all users in the European Economic Area (EEA).
                      </p>
                      <ul className="text-sm text-muted-foreground mt-2 space-y-1 list-disc list-inside">
                        <li>Right to access your personal data</li>
                        <li>Right to rectification of inaccurate data</li>
                        <li>Right to erasure ("right to be forgotten")</li>
                        <li>Right to data portability</li>
                        <li>Right to object to processing</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="flex items-start gap-4 p-4">
                    <FileCheck className="h-8 w-8 text-primary mt-1 flex-shrink-0" />
                    <div>
                      <h4 className="font-semibold text-lg">ISO 27001 Certification</h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        Our information security management system is certified to ISO/IEC 27001:2013 standards.
                      </p>
                      <ul className="text-sm text-muted-foreground mt-2 space-y-1 list-disc list-inside">
                        <li>Systematic approach to managing sensitive data</li>
                        <li>Regular third-party audits</li>
                        <li>Continuous improvement processes</li>
                        <li>Industry-recognized security practices</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-2">
                  <CardContent className="flex items-start gap-4 p-4">
                    <AlertCircle className="h-8 w-8 text-primary mt-1 flex-shrink-0" />
                    <div>
                      <h4 className="font-semibold text-lg">FDA Guidelines</h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        While Medikno is an informational service and not a medical device, we follow FDA guidelines for digital health applications.
                      </p>
                      <ul className="text-sm text-muted-foreground mt-2 space-y-1 list-disc list-inside">
                        <li>Clear disclosure that we provide information, not diagnosis</li>
                        <li>Transparency in AI algorithms and limitations</li>
                        <li>Evidence-based recommendations</li>
                        <li>Quality management system</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <section className="space-y-4 pt-4 border-t">
                <h3 className="text-lg font-semibold">Data Security Measures</h3>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p><strong>Encryption:</strong> All data is encrypted in transit (TLS 1.3) and at rest (AES-256)</p>
                  <p><strong>Access Controls:</strong> Role-based access control (RBAC) and multi-factor authentication</p>
                  <p><strong>Monitoring:</strong> 24/7 security monitoring and incident response</p>
                  <p><strong>Backups:</strong> Regular encrypted backups with disaster recovery protocols</p>
                  <p><strong>Auditing:</strong> Comprehensive audit logs of all data access</p>
                </div>
              </section>

              <section className="space-y-4 pt-4 border-t">
                <h3 className="text-lg font-semibold">Third-Party Audits</h3>
                <p className="text-sm text-muted-foreground">
                  We undergo regular third-party security audits and penetration testing to ensure our systems meet the highest security standards. All audit reports are available upon request for enterprise customers.
                </p>
              </section>

              <section className="space-y-4 pt-4 border-t">
                <h3 className="text-lg font-semibold">Incident Response</h3>
                <p className="text-sm text-muted-foreground">
                  In the unlikely event of a data breach, we have a comprehensive incident response plan that includes:
                </p>
                <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Immediate containment and assessment</li>
                  <li>Notification to affected users within 72 hours</li>
                  <li>Notification to relevant authorities as required</li>
                  <li>Remediation and preventive measures</li>
                </ul>
              </section>

              <section className="space-y-4 pt-4 border-t">
                <h3 className="text-lg font-semibold">Compliance Documentation</h3>
                <p className="text-sm text-muted-foreground">
                  For detailed compliance documentation, including BAAs, DPAs, or compliance certificates, please contact:
                </p>
                <p className="text-sm text-muted-foreground">
                  Email: compliance@example.com<br />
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