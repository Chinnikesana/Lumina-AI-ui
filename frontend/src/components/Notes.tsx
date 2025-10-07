import React from 'react';
import { motion } from 'framer-motion';
import { AnimatedButton } from '../components/ui/AnimatedButton';
import { Bold, Italic, Underline, List, Download } from 'lucide-react';

interface NotesPanelProps {
  open: boolean;
  onClose: () => void;
  noticeContent: string;
  setNoticeContent: (v: string) => void;
  onDownload: () => void;
}

const NotesPanel: React.FC<NotesPanelProps> = ({ open, onClose, noticeContent, setNoticeContent, onDownload }) => {
  if (!open) return null;
  return (
    <motion.div
      initial={{ x: 400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 400, opacity: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="w-80 bg-gray-900/95 backdrop-blur-xl border-l border-purple-500/30 flex flex-col"
    >
      <div className="p-4 border-b border-purple-500/30">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">Notes</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">✕</button>
        </div>
        <div className="flex items-center space-x-2 mb-4">
          <button className="p-2 text-gray-400 hover:text-white hover:bg-gray-800/50 rounded transition-colors">
            <Bold className="w-4 h-4" />
          </button>
          <button className="p-2 text-gray-400 hover:text-white hover:bg-gray-800/50 rounded transition-colors">
            <Italic className="w-4 h-4" />
          </button>
          <button className="p-2 text-gray-400 hover:text-white hover:bg-gray-800/50 rounded transition-colors">
            <Underline className="w-4 h-4" />
          </button>
          <button className="p-2 text-gray-400 hover:text-white hover:bg-gray-800/50 rounded transition-colors">
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 p-4">
        <textarea
          value={noticeContent}
          onChange={(e) => setNoticeContent(e.target.value)}
          placeholder="Take notes about the document..."
          className="w-full h-full p-4 bg-gray-800/30 border border-purple-500/30 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none resize-none text-sm"
        />
      </div>

      <div className="p-4 border-t border-purple-500/30">
        <AnimatedButton variant="outline" size="sm" className="w-full flex items-center space-x-2" onClick={onDownload}>
          <Download className="w-4 h-4" />
          <span>Download Notes</span>
        </AnimatedButton>
      </div>
    </motion.div>
  );
};

export default NotesPanel;
