import React, { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Upload, FileText, Film, X } from 'lucide-react';

interface FileUploadProps {
  onFileSelect: (file: File | null) => void;
  selectedFile: File | null;
}

export const FileUpload: React.FC<FileUploadProps> = ({
  onFileSelect,
  selectedFile,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    const file = files[0];
    
    if (file && (
      file.type === 'application/pdf' ||
      file.type.includes('document') ||
      file.type.includes('presentation') ||
      file.type.includes('video')
    )) {
      onFileSelect(file);
    }
  }, [onFileSelect]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
  };

  const getFileIcon = (file: File) => {
    if (file.type.includes('video')) return Film;
    return FileText;
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      className="w-full max-w-2xl mx-auto"
    >
      {!selectedFile ? (
        <motion.div
          className={`
            relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-300
            ${isDragOver 
              ? 'border-blue-500 bg-blue-500/10 shadow-lg shadow-blue-500/20' 
              : 'border-purple-500/50 bg-purple-500/5 hover:border-purple-500 hover:bg-purple-500/10'
            }
          `}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          whileHover={{ scale: 1.02 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            animate={{ y: isDragOver ? -5 : 0 }}
            transition={{ duration: 0.2 }}
          >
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
              <Upload className="w-8 h-8 text-white" />
            </motion.div>
            
            <h3 className="text-xl font-semibold text-white mb-2">
              Upload Your Document
            </h3>
            <p className="text-gray-400 mb-6">
              Drag and drop your PDF, DOC, PPT, or video file here
            </p>
            
            <input
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.mp4,.mov,.avi"
              onChange={handleFileSelect}
              className="hidden"
              id="file-upload"
            />
            <label
              htmlFor="file-upload"
              className="inline-block bg-gradient-to-r from-blue-500 to-purple-600 text-white px-6 py-3 rounded-xl cursor-pointer hover:shadow-lg hover:shadow-blue-500/25 transition-all duration-300"
            >
              Choose File
            </label>
          </motion.div>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gray-900/60 backdrop-blur-xl border border-purple-500/30 rounded-xl p-6 flex items-center justify-between"
        >
          <div className="flex items-center space-x-4">
            {React.createElement(getFileIcon(selectedFile), {
              className: "w-8 h-8 text-blue-400"
            })}
            <div>
              <p className="text-white font-medium">{selectedFile.name}</p>
              <p className="text-gray-400 text-sm">
                {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
          </div>
          
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => onFileSelect(null)}
            className="p-2 text-gray-400 hover:text-red-400 transition-colors"
          >
            <X className="w-5 h-5" />
          </motion.button>
        </motion.div>
      )}
    </motion.div>
  );
};