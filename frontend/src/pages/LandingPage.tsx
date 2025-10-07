import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  Brain, 
  FileText, 
  MessageSquare, 
  Zap, 
  ArrowRight,
  Sparkles,
  Play
} from 'lucide-react';
import { AnimatedButton } from '../components/ui/AnimatedButton';
import { FeatureCard } from '../components/ui/FeatureCard';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute inset-0" style={{
          backgroundImage: `radial-gradient(circle at 25% 25%, rgba(139, 92, 246, 0.1) 0%, transparent 50%),
                           radial-gradient(circle at 75% 75%, rgba(59, 130, 246, 0.1) 0%, transparent 50%)`
        }} />
      </div>

      {/* Navigation */}
      <motion.nav
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="relative z-10 p-6"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <motion.div
            className="flex items-center space-x-3"
            whileHover={{ scale: 1.05 }}
          >
            <motion.div
              className="w-10 h-10 bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center"
              animate={{ 
                boxShadow: [
                  '0 0 20px rgba(139, 92, 246, 0.5)',
                  '0 0 30px rgba(59, 130, 246, 0.6)',
                  '0 0 20px rgba(139, 92, 246, 0.5)',
                ]
              }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            >
              <Brain className="w-6 h-6 text-white" />
            </motion.div>
            <span className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              Lumina
            </span>
          </motion.div>

          <AnimatedButton
            variant="outline"
            onClick={() => navigate('/login')}
          >
            Sign In
          </AnimatedButton>
        </div>
      </motion.nav>

      {/* Hero Section */}
      <section className="relative z-10 pt-20 pb-32 px-6">
        <div className="max-w-6xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="mb-8"
          >
            <motion.div
              className="inline-flex items-center space-x-2 bg-purple-500/20 border border-purple-500/30 rounded-full px-4 py-2 mb-6"
              animate={{ boxShadow: '0 0 20px rgba(139, 92, 246, 0.3)' }}
            >
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span className="text-purple-300 text-sm">AI-Powered Learning</span>
            </motion.div>
            
            <h1 className="text-6xl md:text-8xl font-bold text-white mb-6 tracking-tight">
              <span className="bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                Lumina
              </span>
            </h1>
            
            <p className="text-xl md:text-2xl text-gray-300 max-w-3xl mx-auto leading-relaxed">
              Turn any PDF, DOC, or PPT into a guided lesson with voice and visuals. 
              Your AI tutor makes complex documents simple to understand.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16"
          >
            <AnimatedButton
              size="lg"
              onClick={() => navigate('/login')}
              className="group"
            >
              Get Started
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </AnimatedButton>
            
            <AnimatedButton
              variant="outline"
              size="lg"
              className="flex items-center space-x-2"
            >
              <Play className="w-5 h-5" />
              Watch Demo
            </AnimatedButton>
          </motion.div>

          {/* Demo Preview */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.6 }}
            className="relative max-w-4xl mx-auto"
          >
            <div className="relative bg-gray-900/60 backdrop-blur-xl border border-purple-500/30 rounded-2xl p-2 shadow-2xl">
              <div className="bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl p-8 text-center">
                <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Brain className="w-10 h-10 text-white" />
                </div>
                <p className="text-gray-400">Interactive Document Player Preview</p>
              </div>
            </div>
            <div className="absolute -inset-4 bg-gradient-to-r from-blue-500/20 to-purple-600/20 rounded-2xl blur-2xl -z-10" />
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative z-10 py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
              Powerful AI Features
            </h2>
            <p className="text-xl text-gray-400 max-w-3xl mx-auto">
              Experience the future of learning with our AI-powered features designed to make any document interactive and engaging.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            <FeatureCard
              icon={Brain}
              title="Virtual Tutor"
              description="AI explains documents like a personal teacher, breaking down complex concepts step by step."
              delay={0.1}
            />
            <FeatureCard
              icon={FileText}
              title="Diagram Explainer"
              description="Interactive visual breakdown of charts, diagrams, and complex imagery with guided explanations."
              delay={0.2}
            />
            <FeatureCard
              icon={MessageSquare}
              title="Interactive Q&A"
              description="Ask questions anytime during playback and get instant, context-aware responses."
              delay={0.3}
            />
            <FeatureCard
              icon={Zap}
              title="Knowledge Check"
              description="Auto-generated quizzes and tests to reinforce learning and track progress."
              delay={0.4}
            />
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative z-10 py-24 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
            className="bg-gradient-to-r from-blue-500/10 to-purple-600/10 backdrop-blur-xl border border-purple-500/30 rounded-3xl p-12"
          >
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
              Ready to Transform Your Learning?
            </h2>
            <p className="text-xl text-gray-400 mb-8 max-w-2xl mx-auto">
              Join thousands of learners who are already using Lumina to master complex documents with AI-powered guidance.
            </p>
            <AnimatedButton
              size="lg"
              onClick={() => navigate('/signup')}
              className="group"
            >
              Start Learning Now
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </AnimatedButton>
          </motion.div>
        </div>
      </section>
    </div>
  );
};