import { motion } from "framer-motion";
import { Shield, Lock, Building2 } from "lucide-react";

export const TrustBadges = () => {
  const badges = [
    { icon: Shield, title: "HIPAA Compliant", description: "Your data is protected by healthcare-grade security standards" },
    { icon: Lock, title: "End-to-End Encryption", description: "All scans and analysis are fully encrypted" },
    { icon: Building2, title: "FDA Registered", description: "Compliant with medical device regulations" }
  ];

  return (
    <div className="py-8 bg-white">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {badges.map((badge, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="flex flex-col items-center text-center p-6 bg-neutral-50 rounded-lg border border-neutral-200 shadow-sm"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center mb-4">
                <badge.icon className="w-6 h-6 text-emerald-600" />
              </div>
              <h3 className="text-lg font-semibold mb-2 text-neutral-900">{badge.title}</h3>
              <p className="text-neutral-600 text-sm">{badge.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};
