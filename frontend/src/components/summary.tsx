import React from 'react';
import { motion } from 'framer-motion';
import { Lightbulb } from 'lucide-react';

type SummaryData = {
  summary: string;
  keyPoints: string[];
};

interface SummaryPanelProps {
  summaryData: SummaryData;
  loading?: boolean;
}

const SummaryPanel: React.FC<SummaryPanelProps> = ({ summaryData, loading }) => {
  return (
    <div className="h-full p-6 overflow-y-auto custom-scrollbar">
      <h3 className="text-lg font-semibold text-white mb-4">Document Summary</h3>
      {loading ? (
        <div className="space-y-4">
          <div className="h-4 w-40 bg-gray-700/50 rounded animate-pulse" />
          <div className="h-3 w-full bg-gray-700/30 rounded animate-pulse" />
          <div className="h-3 w-5/6 bg-gray-700/30 rounded animate-pulse" />
          <div className="h-3 w-2/3 bg-gray-700/30 rounded animate-pulse" />
        </div>
      ) : (
      <div className="space-y-6">
        <div className="bg-gray-800/30 rounded-lg p-4">
          <h4 className="text-blue-400 font-medium mb-2">Overview</h4>
          <p className="text-gray-300 text-sm leading-relaxed">
            {summaryData.summary}
          </p>
        </div>

        <div className="bg-gray-800/30 rounded-lg p-4">
          <h4 className="text-purple-400 font-medium mb-3 flex items-center space-x-2">
            <Lightbulb className="w-4 h-4" />
            <span>Key Points</span>
          </h4>
          <ul className="space-y-2">
            {summaryData.keyPoints.map((point, index) => (
              <motion.li
                key={index}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex items-start space-x-3 text-sm text-gray-300"
              >
                <div className="w-2 h-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full mt-2 flex-shrink-0" />
                <span>{point}</span>
              </motion.li>
            ))}
          </ul>
        </div>
      </div>
      )}
    </div>
  );
};

export default SummaryPanel;
