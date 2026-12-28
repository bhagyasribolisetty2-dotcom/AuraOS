
import { Construction, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

interface PlaceholderProps {
  title: string;
  description: string;
}

export default function Placeholder({
  title,
  description,
}: PlaceholderProps) {
  return (
    <motion.div
      className="placeholder-page"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="page-heading">
        <p className="eyebrow">AURAOS WORKSPACE</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      <section className="dashboard-panel">
        <div className="empty-state placeholder-content">
          <div className="empty-icon">
            <Construction size={38} strokeWidth={1.4} />
          </div>

          <h2>{title} is under development</h2>

          <p>
            This module will be available in an upcoming
            development phase.
          </p>

          <Link to="/" className="secondary-button">
            <ArrowLeft size={18} />
            Back to Dashboard
          </Link>
        </div>
      </section>
    </motion.div>
  );
}
