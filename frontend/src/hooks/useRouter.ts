import { useState } from 'react';

export type Page = 'landing' | 'login' | 'signup' | 'home' | 'upload' | 'playback' | 'knowledge-test';

export const useRouter = () => {
  const [currentPage, setCurrentPage] = useState<Page>('landing');
  const [sessionData, setSessionData] = useState<any>(null);

  const navigate = (page: Page, data?: any) => {
    setCurrentPage(page);
    if (data) setSessionData(data);
  };

  return {
    currentPage,
    navigate,
    sessionData,
  };
};