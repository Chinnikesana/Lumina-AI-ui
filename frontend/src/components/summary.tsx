import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lightbulb, BookOpen, Loader, Copy, Check } from 'lucide-react';
import { AnimatedButton } from './ui/AnimatedButton';
import {summaryAPI} from '../api/summaryAPI';
import { useParams } from 'react-router-dom';
import { a } from 'framer-motion/client';
type SummaryData = {
  narrative_summary?: string;
  key_points?: string[];
};

interface SummaryPanelProps {

  summaryData: SummaryData | null;
  loading?: boolean;
}



const SummaryPanel: React.FC<SummaryPanelProps> = ({ summaryData, loading }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!summaryData) return;
    
    let summaryText = '';
    if (summaryData.narrative_summary) {
      summaryText += `Overview:\n${summaryData.narrative_summary}\n\n`;
    }
    if (summaryData.key_points && summaryData.key_points.length > 0) {
      summaryText += `Key Points:\n${summaryData.key_points.map((p, i) => `${i + 1}. ${p}`).join('\n')}`;
    }
    
    navigator.clipboard.writeText(summaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="h-full p-6 flex flex-col items-center justify-center text-gray-400">
        <Loader className="w-8 h-8 animate-spin mb-4" />
        <p className="text-sm">Generating Summary...</p>
      </div>
    );
  }

  if (!summaryData || (!summaryData.narrative_summary && !summaryData.key_points?.length)) {
    return (
        <div className="h-full p-6 flex flex-col items-center justify-center text-gray-500 text-center">
            <BookOpen className="w-12 h-12 mb-4" />
            <h4 className="font-semibold text-gray-300">Summary Not Available</h4>
            <p className="text-sm">The summary for this document hasn't been generated yet.</p>
        </div>
    );
  }

  return (
    <div className="h-full p-6 overflow-y-auto custom-scrollbar">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">Document Summary</h3>
        <AnimatedButton
          size="sm"
          variant="outline"
          onClick={handleCopy}
          className="flex items-center space-x-2"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>Copy</span>
            </>
          )}
        </AnimatedButton>
      </div>
      <div className="space-y-6">
        {/* --- KEY FIX 4: Use the correct property name --- */}
        {summaryData.narrative_summary && (
            <div className="bg-gray-800/30 rounded-lg p-4">
                <h4 className="text-blue-400 font-medium mb-2">Overview</h4>
                <p className="text-gray-300 text-sm leading-relaxed">
                    {summaryData.narrative_summary}
                </p>
            </div>
        )}

        {summaryData.key_points && summaryData.key_points.length > 0 && (
            <div className="bg-gray-800/30 rounded-lg p-4">
                <h4 className="text-purple-400 font-medium mb-3 flex items-center space-x-2">
                    <Lightbulb className="w-4 h-4" />
                    <span>Key Points</span>
                </h4>
                <ul className="space-y-2">
                    {/* --- KEY FIX 5: Use the correct property name --- */}
                    {summaryData.key_points.map((point, index) => (
                        <motion.li
                            key={index}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className="flex items-start space-x-3 text-sm text-gray-300"
                        >
                            <div className="w-2 h-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full mt-1.5 flex-shrink-0" />
                            <span>{point}</span>
                        </motion.li>
                    ))}
                </ul>
            </div>
        )}
      </div>
    </div>
  );
};

export default SummaryPanel;
