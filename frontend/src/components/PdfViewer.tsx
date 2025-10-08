import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import useResizeObserver from 'use-resize-observer';


// Configure worker from pdfjs-dist CDN with error handling
try {
  pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
} catch (error) {
  console.warn('Failed to set PDF worker, falling back to legacy worker:', error);
  pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js`;
} 


export interface Coordinate {
  x: number;
  y: number;
  width: number;
  height: number;
  page: number;
}

interface PdfViewerProps {
  resource_url: string;
  highlightBoxes: Coordinate[];
  scrollToId: string;
  pageNumber: number; // kept for API parity if parent filters highlights by page
  bboxIndex: Record<string, Coordinate>;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({
  resource_url,
  highlightBoxes,
  scrollToId,
  bboxIndex,
}) => {
  // Refs for the main scrollable container and the pages
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  // Document Metadata States
  const [numPages, setNumPages] = useState<number>(0);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);

  // Use Resize Observer to get the width of the viewer container for dynamic rendering
  const { width: containerWidth = 0 } = useResizeObserver({ ref: scrollContainerRef });

  // The scale at which the PDF page renders relative to its natural size
  const scale = useMemo(() => {
    if (!naturalSize || !containerWidth) return 1.0;
    // Calculate scale based on container width and natural PDF width
    return containerWidth / naturalSize.width;
  }, [naturalSize, containerWidth]);


  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
  }, []);

  const onPageLoadSuccess = useCallback((page: any) => {
    // Capture the natural size from the first page load (assuming all pages are same size)
    if (!naturalSize) {
      try {
        const vp = page.getViewport({ scale: 1 });
        setNaturalSize({ width: vp.width, height: vp.height });
      } catch (e) {
        console.error('Could not get page viewport', e);
      }
    }
  }, [naturalSize]);

  // --- Scrolling Logic ---

  useEffect(() => {
    if (!scrollToId || !scrollContainerRef.current || !naturalSize || numPages === 0 || !scale) return;

    const coord = bboxIndex[scrollToId];
    if (!coord || !pageRefs.current[coord.page]) return;

    const targetPage = coord.page;

    // 1. Calculate the Y-position of the target highlight within its page (scaled)
    const targetYpxOnPage = coord.y * scale;
    console.log("innside overview page")

    // 2. Calculate the cumulative height of all preceding pages
    let precedingPageHeight = 0;
    for (let p = 1; p < targetPage; p++) {
      const pageElement = pageRefs.current[p];
      if (pageElement) {
        precedingPageHeight += pageElement.offsetHeight;
      }
    }

    // 3. Calculate final scroll position
    const finalScrollPosition = precedingPageHeight + targetYpxOnPage;

    // 4. Execute smooth scroll, subtracting a small offset (80px) to show context above the highlight
    scrollContainerRef.current.scrollTo({
      top: Math.max(0, finalScrollPosition - 80),
      behavior: 'smooth',
    });
  }, [scrollToId, bboxIndex, naturalSize, numPages, scale]);

  // --- Rendering ---

  return (
    <div ref={scrollContainerRef} className="w-full h-full overflow-y-auto bg-gray-100 relative">
      <div style={{ minWidth: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Document
          file={resource_url}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={(error) => {
            console.error('PDF load error:', error);
            // Handle worker errors that cause the sendWithPromise issue
            if (error.message?.includes('sendWithPromise') || error.message?.includes('Worker')) {
              console.warn('PDF worker error detected, attempting to reinitialize...');
              // Try to reinitialize the worker
              try {
                pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js`;
              } catch (e) {
                console.error('Failed to reinitialize PDF worker:', e);
              }
            }
          }}
          scale={1.5} 
          rotate={0}
        >
          {Array.from(new Array(numPages), (el, index) => {
            const pageIndex = index + 1;
            // Filter highlights for the current page
            const pageHighlights = highlightBoxes.filter((b) => b.page === pageIndex);

            return (
              <div
                key={`page_${pageIndex}`}
                ref={(el) => (pageRefs.current[pageIndex] = el)}
                className="relative shadow-xl mb-4 border border-gray-300 bg-white"
                style={{ width: containerWidth ? `${containerWidth}px` : '100%', maxWidth: '800px' }}
              >
                <Page
                  pageNumber={pageIndex}
                  scale={1.0}
                  width={containerWidth || undefined}
                  onLoadSuccess={onPageLoadSuccess}
                  renderAnnotationLayer={false}
                  renderTextLayer={false}
                />

                {/* Highlights Overlay (Positioned absolutely over each page) */}
                {naturalSize && containerWidth && pageHighlights.length > 0 && (
                  <div className="pointer-events-none absolute inset-0">
                    {pageHighlights.map((b, idx) => (
                      <div
                        key={idx}
                        className="absolute bg-purple-400/50 border border-purple-600/70 rounded-sm transition-all duration-300 shadow-lg"
                        style={{
                          left: b.x * scale,
                          top: b.y * scale,
                          width: Math.max(2, b.width * scale),
                          height: Math.max(2, b.height * scale),
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </Document>
      </div>
    </div>
  );
};

export default PdfViewer;
