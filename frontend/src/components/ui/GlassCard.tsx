import React from 'react';
import { motion } from 'framer-motion';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  animate?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  animate = true,
}) => {
  const Card = animate ? motion.div : 'div';

  const animationProps = animate ? {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.6 },
  } : {};

  return (
    <Card
      {...animationProps}
      className={`
        bg-gray-900/40 backdrop-blur-xl border border-purple-500/30 
        rounded-2xl p-8 shadow-2xl shadow-purple-900/20
        ${className}
      `}
    >
      {children}
    </Card>
  );
};