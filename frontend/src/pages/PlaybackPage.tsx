import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { 
  ArrowLeft, 
  Play, 
  Pause, 
  SkipForward, 
  MessageSquare, 
  FileText,
 
  StickyNote,
  BookOpen,
 
} from 'lucide-react';
import { AnimatedButton } from '../components/ui/AnimatedButton';
import SummaryPanel from '../components/summary';
import QAPanel from '../components/QA';
import NotesPanel from '../components/Notes';

import { streamingAPI, SSEMessage } from '../api/streamingAPI';
import PdfViewer, { Coordinate } from '../components/PdfViewer';
import { documentsAPI, Document as DocRecord } from '../api/documentsAPI';
import { narrationAPI, Narration } from '../api/narrationAPI';
import summaryAPI from '../api/summaryAPI';
import chatAPI, { ChatTurn } from '../api/chatAPI';
import knowledgetestAPI, { MCQ } from '../api/knowledgetestAPI';
import notesAPI from '../api/notesAPI';
import { toast } from 'react-hot-toast';

export type NarrationSegment = {
  id: string;
  transcript_text: string;
  highlight_ids: string[];
  highlight_bboxes: Array<{ id?: string; bbox?: { x: number; y: number; width: number; height: number; page_no?: number } } | Coordinate>;
  scroll_to_id: string | null;
};

export const PlaybackPage: React.FC = () => {
  const { doc_id } = useParams<{ doc_id: string }>();
  const navigate = useNavigate();
  const location = useLocation() as any;
  // const { user, logout } = useAuth();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeTab, setActiveTab] = useState<'transcript' | 'summary' | 'qa'>('transcript');
  const [showNoticeEditor, setShowNoticeEditor] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{id: string, type: 'user' | 'ai', message: string}>>([]);
  const [noticeContent, setNoticeContent] = useState('');
  const [docMeta, setDocMeta] = useState<DocRecord | null>(null);
  const [narration, setNarration] = useState<Narration | null>(null);
  const [narrationSegments, setNarrationSegments] = useState<NarrationSegment[]>([]);
  const [overview, setOverview] = useState<{ transcript_text: string; duration: number } | null>(null);
  const [resource_url, setresource_url] = useState<string | null>(null);
  const [sse, setSse] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Summary state
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryDataState, setSummaryDataState] = useState<{ narrative_summary?: string; key_points?: string[] } | null>(null);

  // Chat state
  const [chatHistoryLoaded, setChatHistoryLoaded] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatHistoryLoading, setChatHistoryLoading] = useState(false);

  // Notes state
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesLoaded, setNotesLoaded] = useState(false);

  // Knowledge test state
  const [testLoading, setTestLoading] = useState(false);
  const [testQuestions, setTestQuestions] = useState<MCQ[] | null>(null);

  // Sync state for PDF highlighting/scrolling
  const [currentBBoxIndex, setCurrentBBoxIndex] = useState<Record<string, Coordinate>>({});
  const [activeHighlightIDs, setActiveHighlightIDs] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [currentScrollTargetID, setCurrentScrollTargetID] = useState<string>('');
  const overviewQueuedRef = React.useRef<boolean>(false);
  const [currentSpeakingId, setCurrentSpeakingId] = useState<string>("");
  const activeTranscriptRef = React.useRef<HTMLDivElement>(null);

  // Initialize from navigation state (overview + resource_url), fetch PDF URL if needed. SSE only for fresh uploads.
  useEffect(() => {
    if (!doc_id) return;
    // Prime from navigation state if present
    const state = location?.state || {};
    const fromUpload = Boolean(state.overview);
    
    if (fromUpload) {
      toast('Generating detailed explanations... this might take around 2 minutes.', {
        icon: '⏳',
        duration: 8000,
        position: 'top-right',
      });
    }

    if (state.overview) {
      setOverview(state.overview);
      const overviewSegment: NarrationSegment = {
        id: 'overview-0',
        transcript_text: state.overview.transcript_text,
        highlight_ids: [],
        highlight_bboxes: [],
        scroll_to_id: null
      };
      setNarrationSegments([overviewSegment]);
      if (!overviewQueuedRef.current) {
        bufferItem(overviewSegment);
        overviewQueuedRef.current = true;
      }
    }
    if (state.resource_url) {
      // Prefer the signed URL from upload response to render immediately
      setresource_url(state.resource_url);
      setLoading(false);
    }

    // If resource_url is not available (page reload), try to fetch the document to get resource_url
    const ensureresource_url = async () => {
      if (state.resource_url) return; // we already have a signed URL from navigation state
      try {
        const doc = await documentsAPI.getDocument(doc_id);
        if ((doc as any)?.resource_url) setresource_url((doc as any).resource_url);
        if ((doc as any)?.resource_url) setLoading(false);
        // If backend returns narration in the document payload, hydrate UI
        const narr = (doc as any)?.narration;
        if (narr) {
          const allSegments: NarrationSegment[] = [];
          const bboxMap: Record<string, Coordinate> = {};

          // Overview (first in list)
          const ov = narr?.overview;
          if (ov?.transcript_text) {
            setOverview({ transcript_text: ov.transcript_text, duration: ov.duration || 0 });
            const overviewSegment: NarrationSegment = {
              id: 'overview-0',
              transcript_text: ov.transcript_text,
              highlight_ids: [],
              highlight_bboxes: [],
              scroll_to_id: null,
            };
            allSegments.push(overviewSegment);
          }

          // All narrated chunks -> flattened list
          const chunks: any[] = Array.isArray(narr?.narrations) ? narr.narrations : [];
          for (const chunk of chunks) {
            const segs: any[] = Array.isArray(chunk?.narration_segments) ? chunk.narration_segments : [];
            segs.forEach((seg, index) => {
              const newSeg: NarrationSegment = {
                id: `chunk-${chunk.chunk_no}-seg-${index}`,
                transcript_text: seg.transcript_text,
                highlight_ids: seg.highlight_ids || [],
                highlight_bboxes: seg.highlight_bboxes || [],
                scroll_to_id: seg.scroll_to_id || null,
              };
              allSegments.push(newSeg);

              // Populate bbox index
              const ids: string[] = newSeg.highlight_ids || [];
              const boxes: any[] = newSeg.highlight_bboxes || [];
              for (let i = 0; i < Math.min(ids.length, boxes.length); i++) {
                const bid = ids[i];
                const raw = boxes[i];
                const bbx = (raw && (raw.bbox || raw)) || null;
                if (bid && bbx) {
                  bboxMap[bid] = {
                    x: bbx.x,
                    y: bbx.y,
                    width: bbx.width,
                    height: bbx.height,
                    page: (bbx.page ?? bbx.page_no ?? 1) as number,
                  } as Coordinate;
                }
              }
            });
          }

          // Commit state and queue for playback
          if (allSegments.length) {
            setNarrationSegments(allSegments);
            setCurrentBBoxIndex(bboxMap);
            // seed pending queue so Play starts immediately
            allSegments.forEach((s) => pendingRef.current.push(s));
            // Try to prefetch existing summary for existing doc
            try {
              const resp = await summaryAPI.getSummary(doc_id);
              console.log("summary response raw", resp.summary);
              if (resp?.summary && (resp.summary.narrative_summary || resp.summary.key_points)) {
                setSummaryDataState(resp.summary);
                console.log("Summary data loaded successfully");
              } else {
                console.log("No existing summary found");
              }
            } catch (e) {
              console.log("Failed to fetch existing summary:", e);
            }
          }
        }
      } catch (e) {
        console.warn('Could not fetch document to resolve resource_url:', e);
      }
    };
    ensureresource_url();

    // Start SSE only if we came from an upload flow
    let stream: any = null;
    if (fromUpload) {
      stream = streamingAPI.startStream(
        doc_id,
        (msg: SSEMessage | any) => {
          const t = (msg as any).type;
          if (t === 'narration_chunk') {
            const narrationChunk = (msg as any).chunk;
            const segments: any[] = narrationChunk?.narration_segments || [];
            if (Array.isArray(segments) && segments.length) {
              // Map to enriched NarrationSegment objects with stable IDs
              const newNarrationSegments: NarrationSegment[] = segments.map((seg, index) => ({
                id: `chunk-${narrationChunk.chunk_no}-seg-${index}`,
                transcript_text: seg.transcript_text,
                highlight_ids: seg.highlight_ids || [],
                highlight_bboxes: seg.highlight_bboxes || [],
                scroll_to_id: seg.scroll_to_id || null
              }));

              // Update bbox index using highlight_ids + highlight_bboxes (entries may be full segment with bbox property)
              for (const seg of newNarrationSegments) {
                const ids = seg.highlight_ids || [];
                const boxes: any[] = seg.highlight_bboxes || [];
                if (ids.length && boxes.length) {
                  setCurrentBBoxIndex((prev) => {
                    const next = { ...prev } as Record<string, Coordinate>;
                    for (let i = 0; i < Math.min(ids.length, boxes.length); i++) {
                      const bid = ids[i];
                      const raw = boxes[i];
                      const bbx = (raw && (raw.bbox || raw)) || null;
                      if (bid && bbx) {
                        next[bid] = {
                          x: bbx.x,
                          y: bbx.y,
                          width: bbx.width,
                          height: bbx.height,
                          page: bbx.page_no || 1
                        } as Coordinate;
                      }
                    }
                    return next;
                  });
                }
              }

              // Add to state and queue for playback
              setNarrationSegments(prev => [...prev, ...newNarrationSegments]);
              newNarrationSegments.forEach(seg => bufferItem(seg));
            }
          }
        },
        (err: Error) => {
          console.error('SSE error', err);
        },
        () => {
          // complete
        }
      );
      setSse(stream);
    }

    return () => {
      if (stream) stream.stop();
      if (state.resource_url) URL.revokeObjectURL(state.resource_url);
      // stop any ongoing speech on unmount
      try { window.speechSynthesis.cancel(); } catch {}
    };
  }, [doc_id]);

  // Turn off loading when we have a signed URL
  useEffect(() => {
    if (resource_url) setLoading(false);
  }, [resource_url]);

  // Auto-scroll active transcript item into view whenever the speaking ID changes
  useEffect(() => {
    if (activeTranscriptRef.current) {
      activeTranscriptRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentSpeakingId]);

  // Simple TTS queue with sync metadata using enriched segments
  const ttsQueueRef = React.useRef<Array<NarrationSegment>>([]);
  const pendingRef = React.useRef<Array<NarrationSegment>>([]);
  const speakingRef = React.useRef<boolean>(false);
  const speakNext = React.useCallback(() => {
    if (speakingRef.current) return;
    const nextItem = ttsQueueRef.current.shift();
    if (!nextItem) return;
    speakingRef.current = true;
    setCurrentSpeakingId(nextItem.id);
    // 1) Trigger PDF sync
    const first = nextItem.highlight_ids?.[0];
    const firstCoord = first ? currentBBoxIndex[first] : undefined;
    if (firstCoord) {
      setCurrentPage(firstCoord.page || 1);
      setCurrentScrollTargetID(nextItem.scroll_to_id || '');
    }
    setActiveHighlightIDs(nextItem.highlight_ids || []);
    // 2) Start speech
    const utter = new SpeechSynthesisUtterance(nextItem.transcript_text);
    utter.onend = () => {
      speakingRef.current = false;
      setCurrentSpeakingId("");
      speakNext();
    };
    window.speechSynthesis.speak(utter);
  }, [currentBBoxIndex]);
  const enqueueTTS = (segment: NarrationSegment) => {
    if (!segment || !segment.transcript_text) return;
    ttsQueueRef.current.push(segment);
    if (!speakingRef.current) speakNext();
  };
  const bufferItem = (segment: NarrationSegment) => {
    if (!segment || !segment.transcript_text) return;
    if (isPlaying) {
      enqueueTTS(segment);
    } else {
      pendingRef.current.push(segment);
    }
  };

  // Transcript list now driven directly from narrationSegments in JSX

  
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(() => {
        setCurrentTime(prev => {
          const newTime = prev + 0.1; // fixed speed
          return Math.min(newTime, 25);
        });
      }, 100);
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  // When Summary tab is opened, fetch existing summary first, then generate if needed
  useEffect(() => {
    if (summaryDataState==null && !summaryLoading && doc_id) {
      setSummaryLoading(true);
      
      // First, try to GET existing summary
      summaryAPI.getSummary(doc_id)
        .then((resp) => {
          console.log("Summary tab - GET response:", resp.summary);
          if (resp.summary && (resp.summary.narrative_summary || resp.summary.key_points)) {
            // Summary exists, use it
            setSummaryDataState(resp.summary);
            console.log("Using existing summary");
          } else {
            // No summary exists, generate new one
            console.log("No existing summary, generating new one...");
            return summaryAPI.generateSummary(doc_id);
          }
        })
        .then((resp) => {
          // This runs only if we generated a new summary
          if (resp && resp.summary) {
            setSummaryDataState(resp.summary);
            console.log("New summary generated and set");
          }
        })
        .catch((err) => {
          console.error('Summary error:', err);
        })
        .finally(() => setSummaryLoading(false));
    }
  }, [activeTab, doc_id, summaryDataState, summaryLoading]);

  // When QA tab is opened, fetch chat history once
  useEffect(() => {
    if (activeTab === 'qa' && !chatHistoryLoaded && doc_id) {
      setChatHistoryLoading(true);
      chatAPI.getHistory(doc_id)
        .then((resp) => {
          const hist = resp?.chat_session || [];
          const mapped: Array<{ id: string; type: 'user' | 'ai'; message: string }> = hist.map((t: ChatTurn, idx: number) => ({ id: String(idx), type: (t.role === 'user' ? 'user' : 'ai') as 'user' | 'ai', message: t.content }));
          if (mapped.length) setChatMessages(mapped);
          setChatHistoryLoaded(true);
        })
        .catch(() => setChatHistoryLoaded(true))
        .finally(() => setChatHistoryLoading(false));
    }
  }, [activeTab, doc_id, chatHistoryLoaded]);

  // Load notes when notes panel is opened
  useEffect(() => {
    if (showNoticeEditor && !notesLoaded && doc_id) {
      notesAPI.getNote(doc_id)
        .then((resp) => {
          setNoticeContent(resp.note_content || '');
          setNotesLoaded(true);
        })
        .catch((err) => {
          console.error('Failed to load notes:', err);
          setNotesLoaded(true);
        });
    }
  }, [showNoticeEditor, doc_id, notesLoaded]);

  const handleSaveNotes = async () => {
    if (!doc_id || !noticeContent.trim()) return;
    
    setNotesSaving(true);
    try {
      await notesAPI.saveNote(doc_id, noticeContent);
      // Show success toast (you can add a toast library later)
      console.log('Notes saved successfully!');
    } catch (err) {
      console.error('Failed to save notes:', err);
      alert('Failed to save notes. Please try again.');
    } finally {
      setNotesSaving(false);
    }
  };

  const handlePlayPause = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    if (next) {
      // Flush buffered items into the TTS queue and start speaking
      while (pendingRef.current.length) {
        const item = pendingRef.current.shift()!;
        ttsQueueRef.current.push(item);
      }
      if (!speakingRef.current) {
        speakNext();
      }
    } else {
      // Pausing: cancel current speech and reset speaking state
      try { window.speechSynthesis.cancel(); } catch {}
      speakingRef.current = false;
      setCurrentSpeakingId("");
      setActiveHighlightIDs([]);
    }
  };

  const handleSkip = () => {
    setCurrentTime(prev => Math.min(prev + 5, 25));
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim() || !doc_id || chatLoading) return;
    
    const pendingId = Date.now().toString();
    const userMessage = { id: pendingId, type: 'user' as const, message: chatInput };
    
    // Build history from current messages (not including the new user message yet)
    const historyForApi: ChatTurn[] = chatMessages.map(m => ({ role: m.type, content: m.message }));
    
    // Optimistically add user message to UI
    setChatMessages(prev => [...prev, userMessage]);
    const toSend = chatInput;
    setChatInput('');
    setChatLoading(true);
    
    try {
      const resp = await chatAPI.send(doc_id, toSend, historyForApi);
      
      // Update with complete chat session from backend
      const mapped: Array<{ id: string; type: 'user' | 'ai'; message: string }> = resp.chat_session.map((t: ChatTurn, idx: number) => ({ 
        id: String(idx), 
        type: (t.role === 'user' ? 'user' : 'ai') as 'user' | 'ai', 
        message: t.content 
      }));
      setChatMessages(mapped);
      
      // Store in localStorage for persistence
      localStorage.setItem(`chat_history_${doc_id}`, JSON.stringify(resp.chat_session));
    } catch (e) {
      console.error('Chat error:', e);
      // Add error message to chat
      const errorMessage = { 
        id: Date.now().toString(), 
        type: 'ai' as const, 
        message: 'Sorry, I encountered an error. Please try again.' 
      };
      setChatMessages(prev => [...prev, errorMessage]);
    } finally {
      setChatLoading(false);
    }
  };





  const handleGenerateTest = async () => {
    if (!doc_id) return;
    setTestLoading(true);
    try {  ///knowledge_test/:id
      navigate('/knowledge-test/' + doc_id);
    } catch (e) {
      // navigate('/knowledge-test', { state: doc_id });
      alert('Failed to generate knowledge test');
    } finally {
      setTestLoading(false);
    }
  };

  const handleDownloadNotes = () => {
    const blob = new Blob([noticeContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${(location as any)?.state?.filename || 'document'}-notes.txt`;
    window.document.body.appendChild(a);
    a.click();
    window.document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Removed unused formatTime helper

  const tabs = [
    { id: 'transcript', label: 'Transcript', icon: FileText },
    { id: 'summary', label: 'Summary', icon: BookOpen },
    { id: 'qa', label: 'Q&A', icon: MessageSquare }
  ];


  // When Summary tab is opened, fetch existing summary first, then generate if needed
  // useEffect(() => {
  //   if (activeTab === 'summary' && !summaryDataState && !summaryLoading && doc_id) {
  //     setSummaryLoading(true);
  //     console.log("reading sumamry from useeffect")
      
  //     // First, try to GET existing summary
      
  //     // const resp = await summaryAPI.getSummary(doc_id);
  //     // if (resp?.summary) setSummaryDataState(resp.summary);
  //     summaryAPI.getSummary(doc_id)
  //       .then((resp) => {
  //         if (resp.summary && (resp.summary.narrative_summary || resp.summary.key_points)) {
  //           // Summary exists, use it
  //           setSummaryDataState(resp.summary);
  //         } else {
  //           // No summary exists, generate new one
  //           return summaryAPI.generateSummary(doc_id);
  //         }
  //       })
  //       .then((resp) => {
  //         // This runs only if we generated a new summary
  //         if (resp) {
  //           setSummaryDataState(resp.summary || null);
  //           console.log("summary fetched:",resp.summary)
  //         }
  //       })
  //       .catch((err) => {
  //         console.error('Summary error:', err);
  //       })
  //       .finally(() => setSummaryLoading(false));
  //   }
  // }, [activeTab, doc_id, summaryDataState, summaryLoading]);

  const summaryChecking=async()=>{
    if (activeTab === 'summary' && !summaryDataState && !summaryLoading && doc_id) {
      setSummaryLoading(true);
      console.log("reading sumamry from useeffect")
          
      const resp = await summaryAPI.getSummary(doc_id);
      if (resp?.summary) setSummaryDataState(resp.summary);
      // summaryAPI.getSummary(doc_id)
      //   .then((resp) => {
      //     if (resp.summary && (resp.summary.narrative_summary || resp.summary.key_points)) {
      //       // Summary exists, use it
      //       setSummaryDataState(resp.summary);
      //     } else {
            // No summary exists, generate new one
      else{
        const generateResp = await summaryAPI.generateSummary(doc_id);
        if (generateResp?.summary) setSummaryDataState(generateResp.summary);
      }
          
    }
  }


  return (
    <div className="h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 flex flex-col">
      {/* Compact Navbar */}
      <motion.nav
        initial={{ y: -50 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="bg-gray-900/80 backdrop-blur-xl border-b border-purple-500/30 px-6 py-1 flex items-center justify-between"
      >
        <div className="flex items-center space-x-3">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate('/home')}
            className="flex items-center space-x-2 text-gray-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </motion.button>
          
          <div className="h-2 w-px bg-purple-500/30" />
          
          <h1 className="text-lg font-semibold text-white truncate max-w-md">
            {location?.state?.filename || 'Document Playback'}
          </h1>
        </div>
        
        <div className="flex items-center space-x-3">
          <AnimatedButton
            variant="outline"
            size="sm"
            onClick={() => setShowNoticeEditor(!showNoticeEditor)}
            className={`flex items-center space-x-2 ${showNoticeEditor ? 'bg-purple-500/20' : ''}`}
          >
            <StickyNote className="w-4 h-4" />
            <span className="hidden sm:block">Notes</span>
          </AnimatedButton>
          
          {/* <div className="flex items-center space-x-2 text-gray-300">
            <User className="w-4 h-4" />
            <span className="hidden sm:block text-sm">{user?.email}</span>
          </div> */}
          
          {/* <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={logout}
            className="p-2 text-gray-400 hover:text-red-400 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </motion.button> */}
               <div className=" flex items-center justify-between">
                    <AnimatedButton size="sm" variant="outline" onClick={handleGenerateTest}>
                      {testLoading ? 'Generating…' : 'Generate Knowledge Test'}
                    </AnimatedButton>
                  </div>
        </div>
      </motion.nav>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Document Viewer */}
        <div className="flex-1 p-2">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8 }}
            className="relative bg-white rounded-2xl shadow-2xl h-full overflow-hidden"
          >
            {/* Document Content: PdfViewer with highlights */}
            <div className="h-full bg-gray-50">
             
             {resource_url ? (
                <PdfViewer
                  resource_url={resource_url}
                  pageNumber={currentPage}
                  highlightBoxes={activeHighlightIDs.map((id) => currentBBoxIndex[id]).filter(Boolean) as Coordinate[]}
                  scrollToId={currentScrollTargetID}
                  bboxIndex={currentBBoxIndex}
                />
              ) : (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center p-12">
                    <FileText className="w-24 h-24 text-gray-400 mx-auto mb-6" />
                    <h2 className="text-2xl font-bold text-gray-800 mb-4">
                      {location?.state?.filename || 'Document'}
                    </h2>
                    <p className="text-gray-600 max-w-md">Waiting for document URL...</p>
                  </div>
                </div>
              )}
            </div>
          
          </motion.div>
        </div>

        {/* Right Sidebar with Tabs */}
        <div className="w-96 border-l border-purple-500/30 bg-gray-900/60 backdrop-blur-xl flex flex-col">
          {/* Tab Headers */}
          <div className="flex border-b border-purple-500/30">
            {tabs.map((tab) => (
              <motion.button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 flex items-center justify-center space-x-2 py-4 px-3 text-sm font-medium transition-all duration-300 ${
                  activeTab === tab.id
                    ? 'text-blue-400 bg-blue-500/10 border-b-2 border-blue-500'
                    : 'text-gray-400 hover:text-gray-300 hover:bg-purple-500/5'
                }`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <tab.icon className="w-4 h-4" />
                <span className="hidden lg:block">{tab.label}</span>
              </motion.button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-hidden">
            <AnimatePresence mode="wait">
              {activeTab === 'transcript' && (
                <motion.div
                  key="transcript"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                  className="h-full p-6"
                >
                  <h3 className="text-lg font-semibold text-white mb-2">Live Transcript</h3>
              
                  <div className="space-y-3 h-full overflow-y-auto custom-scrollbar">
                    {narrationSegments.map((seg) => {
                      const isActive = seg.id === currentSpeakingId;
                      return (
                        <motion.div
                          key={seg.id}
                          ref={isActive ? activeTranscriptRef : null}
                          className={`p-3 rounded-lg transition-all duration-300 ${
                            isActive
                              ? 'bg-blue-500/20 border border-blue-500/30 shadow-lg shadow-blue-500/20'
                              : 'bg-gray-800/30'
                          }`}
                          animate={isActive ? { scale: 1.02 } : { scale: 1 }}
                        >
                          <p className={`text-sm mt-1 ${
                            isActive ? 'text-white font-medium' : 'text-gray-300'
                          }`}>
                            {seg.transcript_text}
                          </p>
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {activeTab === 'summary' && (
                <motion.div
                  key="summary"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                  className="h-full"
                  onClick={summaryChecking}
                >
                  <SummaryPanel summaryData={summaryDataState} loading={summaryLoading} />
                </motion.div>
              )}

              {activeTab === 'qa' && (
                <motion.div
                  key="qa"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                  className="h-full flex flex-col"
                >
             
                  <QAPanel 
                    chatMessages={chatMessages}
                    chatInput={chatInput}
                    setChatInput={setChatInput}
                    onSend={handleSendMessage}
                    loading={chatLoading}
                    historyLoading={chatHistoryLoading}
                  />
                  {testQuestions && (
                    <div className="px-6 pb-6 space-y-3 overflow-y-auto custom-scrollbar">
                      {testQuestions.map((q) => (
                        <div key={q.id} className="bg-gray-800/30 rounded-lg p-4 border border-purple-500/20">
                          <p className="text-sm text-white mb-2">{q.question}</p>
                          <ol className="list-decimal pl-5 text-gray-300 text-sm space-y-1">
                            {q.options.map((opt, idx) => (
                              <li key={idx}>{opt}</li>
                            ))}
                          </ol>
                          <p className="text-xs text-green-400 mt-2">Answer: option {q.correctAnswer + 1}</p>
                          <p className="text-xs text-gray-400">{q.explanation}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Notice Editor Sidebar */}
        <AnimatePresence>
          <NotesPanel 
            open={showNoticeEditor}
            onClose={() => setShowNoticeEditor(false)}
            noticeContent={noticeContent}
            setNoticeContent={setNoticeContent}
            onDownload={handleDownloadNotes}
            onSave={handleSaveNotes}
            saving={notesSaving}
          />
        </AnimatePresence>
      </div>

      {/* Compact Controls: only Play/Pause and 5s Skip, left-aligned */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        className="bg-gray-900/80 backdrop-blur-xl border-t border-purple-500/30 px-2 py-1 "
      >
        <div className="flex items-center max-w-6xl mx-auto">
          <div className="flex items-center space-x-3">
            <AnimatedButton
              variant="primary"
              onClick={handlePlayPause}
              className="w-10 h-10 rounded-full flex items-center justify-center"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </AnimatedButton>
            <AnimatedButton
              variant="outline"
              size="sm"
              onClick={handleSkip}
            >
              <SkipForward className="w-4 h-4" />
            </AnimatedButton>
          </div>
        </div>
      </motion.div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(139, 92, 246, 0.1);
          border-radius: 2px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(139, 92, 246, 0.5);
          border-radius: 2px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(139, 92, 246, 0.7);
        }
      `}</style>
    </div>
  );
};






