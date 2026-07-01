import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { Navbar } from '../components/ui/Navbar';
import { FileUpload } from '../components/ui/FileUpload';
import { AnimatedButton } from '../components/ui/AnimatedButton';
import { GlassCard } from '../components/ui/GlassCard';
import { documentsAPI, UploadResponseInit } from '../api/documentsAPI';
import { streamingAPI, SSEMessage } from '../api/streamingAPI';
import { toast } from 'react-hot-toast';

export const UploadPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extraInput, setExtraInput] = useState('');
  const [type, setType] = useState<'simple' | 'medium' | 'detail'>('simple');
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [processingStream, setProcessingStream] = useState<any>(null);
  const [overview, setOverview] = useState<{ transcript_text: string; duration: number } | null>(null);
  const [transcripts, setTranscripts] = useState<string[]>([]);

  // Simple TTS queue using Web Speech API
  const ttsQueueRef = React.useRef<string[]>([]);
  const speakingRef = React.useRef<boolean>(false);

  const speakNext = React.useCallback(() => {
    if (speakingRef.current) return;
    const next = ttsQueueRef.current.shift();
    if (!next) return;
    speakingRef.current = true;
    const utter = new SpeechSynthesisUtterance(next);
    utter.onend = () => {
      speakingRef.current = false;
      speakNext();
    };
    window.speechSynthesis.speak(utter);
  }, []);

  const enqueueTTS = (text: string) => {
    if (!text) return;
    ttsQueueRef.current.push(text);
    if (!speakingRef.current) {
      speakNext();
    }
  };

  const handleUploadDocument = async () => {
    if (!selectedFile) return;
    
    setIsProcessing(true);
    setProcessingStatus('Uploading and generating overview...');
    
    try {
      // 1) Upload and get initial overview + document_id
      const init: UploadResponseInit = await documentsAPI.uploadDocument({
        file: selectedFile,
        type,
        extra_input: extraInput,
      });

      // Route to playback with initial overview; PlaybackPage will fetch a signed URL
      navigate(`/home/playback/${init.document_id}`, {
        state: {
          overview: init.overview,
          filename: selectedFile.name,
          resource_url: init.resource_url,
          documentId: init.document_id,
        }
      });
      return;
      
    } catch (error: any) {
      console.error('Failed to start document processing:', error);
      let errorMsg = 'Unknown error occurred.';
      if (error?.response?.data?.detail) {
          errorMsg = error.response.data.detail;
      } else if (error instanceof Error) {
          errorMsg = error.message;
      }
      
      toast.error(errorMsg, {
        duration: 5000,
        position: 'top-center',
        style: {
          background: '#333',
          color: '#fff',
        }
      });
      setProcessingStatus('');
      setIsProcessing(false);
    }
  };

  // Cleanup stream on component unmount
  React.useEffect(() => {
    return () => {
      if (processingStream) {
        processingStream.stop();
      }
    };
  }, [processingStream]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900">
      <Navbar />
      
      <div className="pt-24 px-6 pb-12">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-12"
          >
            <button
              onClick={() => navigate('/home')}
              className="flex items-center space-x-2 text-gray-400 hover:text-white mb-6 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Back to Dashboard</span>
            </button>
            
            <div className="flex items-center space-x-3 mb-4">
              <motion.div
                className="w-12 h-12 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center"
                animate={{ 
                  boxShadow: [
                    '0 0 20px rgba(139, 92, 246, 0.3)',
                    '0 0 30px rgba(59, 130, 246, 0.4)',
                    '0 0 20px rgba(139, 92, 246, 0.3)',
                  ]
                }}
                transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              >
                <Sparkles className="w-6 h-6 text-white" />
              </motion.div>
              <h1 className="text-4xl md:text-5xl font-bold text-white">
                Start New Session
              </h1>
            </div>
            
            <p className="text-xl text-gray-400">
              Upload your document and let AI transform it into an interactive learning experience.
            </p>
          </motion.div>

          <div className="space-y-8">
            {/* File Upload */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <h2 className="text-2xl font-semibold text-white mb-4">
                Choose Your Document
              </h2>
              <FileUpload
                onFileSelect={setSelectedFile}
                selectedFile={selectedFile}
              />
            </motion.div>

            {/* Type Selection */}
            {selectedFile && (
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 }}
              >
                <GlassCard>
                  <h2 className="text-2xl font-semibold text-white mb-4">
                    Narration Type
                  </h2>
                  <p className="text-gray-400 mb-6">
                    Choose how detailed you want the AI explanation to be.
                  </p>
                  
                  <div className="flex flex-col sm:flex-row gap-4">
                    {[
                      { value: 'simple', label: 'Simple', description: 'Quick overview and key points' },
                      { value: 'medium', label: 'Medium', description: 'Balanced explanation with examples' },
                      { value: 'detail', label: 'Detailed', description: 'Comprehensive analysis and deep insights' }
                    ].map((option) => (
                      <motion.label
                        key={option.value}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className={`flex-1 cursor-pointer p-4 rounded-xl border-2 transition-all ${
                          type === option.value
                            ? 'border-blue-500 bg-blue-500/10'
                            : 'border-purple-500/30 bg-gray-800/30 hover:border-purple-500/50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="type"
                          value={option.value}
                          checked={type === option.value}
                          onChange={(e) => setType(e.target.value as 'simple' | 'medium' | 'detail')}
                          className="sr-only"
                        />
                        <div className="text-center">
                          <h3 className="text-lg font-semibold text-white mb-2">
                            {option.label}
                          </h3>
                          <p className="text-sm text-gray-400">
                            {option.description}
                          </p>
                        </div>
                      </motion.label>
                    ))}
                  </div>
                </GlassCard>
              </motion.div>
            )}

            {/* Extra Input */}
            {selectedFile && (
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
              >
                <GlassCard>
                  <h2 className="text-2xl font-semibold text-white mb-4">
                    Learning Preferences (Optional)
                  </h2>
                  <p className="text-gray-400 mb-4">
                    Add any specific instructions or focus areas for your AI tutor.
                  </p>
                  
                  <textarea
                    value={extraInput}
                    onChange={(e) => setExtraInput(e.target.value)}
                    placeholder="E.g., Focus on the technical concepts, explain diagrams in detail, create practice questions..."
                    className="w-full h-32 p-4 bg-gray-800/50 border border-purple-500/30 rounded-xl text-white placeholder-gray-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all resize-none"
                  />
                </GlassCard>
              </motion.div>
            )}

            {/* Start Button */}
            {selectedFile && (
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
                className="text-center"
              >
                <AnimatedButton
                  size="lg"
                  onClick={handleUploadDocument}
                  isLoading={isProcessing}
                  disabled={isProcessing}
                  className="px-12"
                >
                  {isProcessing ? 'Uploading Document...' : 'Upload & Process Document'}
                </AnimatedButton>
                
                {isProcessing && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-gray-400 mt-4"
                  >
                    {processingStatus || 'Our AI is analyzing your document and preparing the interactive experience...'}
                  </motion.p>
                )}
                
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};