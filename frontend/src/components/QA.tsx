import React from 'react';
import { motion } from 'framer-motion';
import { AnimatedButton } from '../components/ui/AnimatedButton';
import { Send } from 'lucide-react';

export interface ChatMessage {
  id: string;
  type: 'user' | 'ai';
  message: string;
}

interface QAPanelProps {
  chatMessages: ChatMessage[];
  chatInput: string;
  setChatInput: (v: string) => void;
  onSend: () => void;
}

const QAPanel: React.FC<QAPanelProps> = ({ chatMessages, chatInput, setChatInput, onSend }) => {
  return (
    <div className="h-full p-6 flex flex-col">
      <h3 className="text-lg font-semibold text-white mb-4">Ask Questions</h3>
      <div className="flex-1 space-y-4 mb-4 overflow-y-auto custom-scrollbar">
        {chatMessages.length === 0 ? (
          <div className="p-4 bg-gray-800/30 rounded-lg">
            <p className="text-sm text-gray-300">
              💡 <strong>AI Tutor:</strong> Feel free to ask me any questions about the content.
              I can explain concepts in different ways, provide examples, or clarify any confusion you might have!
            </p>
          </div>
        ) : (
          chatMessages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-xs p-3 rounded-lg ${
                  message.type === 'user'
                    ? 'bg-blue-500/20 border border-blue-500/30 text-blue-100'
                    : 'bg-purple-500/20 border border-purple-500/30 text-purple-100'
                }`}
              >
                <p className="text-sm">{message.message}</p>
              </div>
            </motion.div>
          ))
        )}
      </div>

      <div className="flex space-x-2">
        <input
          type="text"
          value={chatInput}
          onChange={(e) => setChatInput(e.target.value)}
          placeholder="Ask a question..."
          className="flex-1 px-4 py-3 bg-gray-800/50 border border-purple-500/30 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none text-sm"
          onKeyPress={(e) => {
            if (e.key === 'Enter') onSend();
          }}
        />
        <AnimatedButton size="sm" className="px-4" onClick={onSend}>
          <Send className="w-4 h-4" />
        </AnimatedButton>
      </div>
    </div>
  );
};

export default QAPanel;
