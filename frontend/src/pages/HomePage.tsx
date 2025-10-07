import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Plus, FileText, Clock, Play, Trash2 } from 'lucide-react';
import { Navbar } from '../components/ui/Navbar';
import { AnimatedButton } from '../components/ui/AnimatedButton';
import { Session } from '../types';
import { documentsAPI, Document } from '../api/documentsAPI';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);

  // Load user documents on component mount
  useEffect(() => {
    const loadDocuments = async () => {
      try {
        const userDocuments = await documentsAPI.getUserDocuments();
        setDocuments(userDocuments);
        console.log(userDocuments);
      } catch (error) {
        console.error('Failed to load documents:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDocuments();
  }, []);

  const getStatusColor = (status: Document['status']) => {
    switch (status) {
      case 'completed': return 'text-green-400';
      case 'processing': return 'text-yellow-400';
      case 'pending': return 'text-blue-400';
      default: return 'text-gray-400';
    }
  };

  const getStatusText = (status: Document['status']) => {
    switch (status) {
      case 'completed': return 'Ready to play';
      case 'processing': return 'Processing...';
      case 'pending': return 'Pending';
      default: return 'Unknown';
    }
  };

  const handlePlayDocument = (documentId: string) => {
    navigate(`/home/playback/${documentId}`);
  };

  const handleDisplayDocument = (documentId: string) => {
    
    navigate(`/home/playback/${documentId}`)
    documentsAPI.getDocument(documentId);
    
  };

  const handleDeleteDocument = async (documentId: string) => {
    try {
      await documentsAPI.deleteDocument(documentId);
      setDocuments(documents.filter(doc => doc.id !== documentId));
    } catch (error) {
      console.error('Failed to delete document:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900">
      <Navbar />
      
      <div className="pt-24 px-6 pb-12">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-12"
          >
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-4">
              Your Learning Sessions
            </h1>
            <p className="text-lg text-gray-400 max-w-2xl">
              Transform your documents into interactive learning experiences with AI-powered guidance.
            </p>
          </motion.div>

          {/* Create New Session Button */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mb-12"
          >
            <motion.div
              className="relative group cursor-pointer"
              whileHover={{ scale: 1.02 }}
              onClick={() => navigate('/home/upload')}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-purple-600/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-all duration-500" />
              
              <div className="relative bg-gray-900/40 backdrop-blur-xl border-2 border-dashed border-purple-500/50 rounded-2xl p-12 text-center group-hover:border-purple-500 group-hover:bg-purple-500/10 transition-all duration-300">
                <motion.div
                  className="w-16 h-16 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-6"
                  animate={{ 
                    boxShadow: [
                      '0 0 20px rgba(139, 92, 246, 0.3)',
                      '0 0 30px rgba(59, 130, 246, 0.4)',
                      '0 0 20px rgba(139, 92, 246, 0.3)',
                    ]
                  }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Plus className="w-8 h-8 text-white" />
                </motion.div>
                
                <h2 className="text-2xl font-bold text-white mb-3 group-hover:text-blue-300 transition-colors">
                  Create New Session
                </h2>
                <p className="text-gray-400 group-hover:text-gray-300 transition-colors">
                  Upload a document and let AI transform it into an interactive learning experience
                </p>
              </div>
            </motion.div>
          </motion.div>

          {loading ? (
            <div className="text-center py-12">
              <div className="text-gray-400">Loading your documents...</div>
            </div>
          ) : documents.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-gray-400">No documents yet. Create your first session!</div>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {documents.map((document, index) => (
              <motion.div
                key={document.id}
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 * index }}
                whileHover={{ 
                  scale: 1.05, 
                  rotateY: 5,
                  transition: { duration: 0.3 } 
                }}
                className="group relative"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-purple-600/10 rounded-xl blur-xl opacity-0 group-hover:opacity-100 transition-all duration-500" />
                
                <div className="relative bg-gray-900/60 backdrop-blur-xl border border-purple-500/30 rounded-xl overflow-hidden">
                  {/* Thumbnail */}
                  <div className="h-28 bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center">
                    <FileText className="w-12 h-12 text-purple-400 opacity-50" />
                  </div>
                  
                  {/* Content */}
                  <div className="p-6 hover:cursor-pointer" >
                    <h3 className="text-lg font-semibold text-white mb-2 truncate group-hover:text-blue-300 transition-colors">
                      {(document as any).title || (document as any).resource_url?.split('/').pop() || 'Document'}
                    </h3>
                    
                    <div className="flex items-center space-x-4 text-sm text-gray-400 mb-4">
                      <div className="flex items-center space-x-1">
                        <Clock className="w-4 h-4" />
                        <span>{new Date((document as any).created_at || Date.now()).toLocaleDateString()}</span>
                      </div>
                      <span className={`${getStatusColor(document.status)} font-medium`}>
                        {getStatusText(document.status)}
                      </span>
                    </div>
                    
                    {/* Actions */}
                    <div className="flex items-center justify-between">
                      {document.status === 'completed' ? (
                        <AnimatedButton
                          size="sm"
                          onClick={() => handlePlayDocument(document.id)}
                          className="flex items-center space-x-2"
                        >
                          <Play className="w-4 h-4" />
                          <span>Play</span>
                        </AnimatedButton>
                      ) : (
                        <div className="text-yellow-400 text-sm flex items-center space-x-2">
                          <motion.div
                            className="w-2 h-2 bg-yellow-400 rounded-full"
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                          />
                          <span>Processing...</span>
                        </div>
                      )}
                      
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => handleDeleteDocument(document.id)}
                        className="p-2 text-gray-400 hover:text-red-400 transition-colors"
                        title="Delete Document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </motion.button>
                    </div>
                  </div>
                  
                  <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-purple-500 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                </div>
              </motion.div>
            ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};