import React, { useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { Whiteboard } from './components/Whiteboard';
import { RPSGame } from './components/RPSGame';

function App() {
  const [currentPage, setCurrentPage] = useState<'HOME' | 'WHITEBOARD' | 'RPS'>('HOME');

  return (
    <div className="w-screen h-screen overflow-hidden">
      {currentPage === 'HOME' && <LandingPage onNavigate={setCurrentPage} />}
      {currentPage === 'WHITEBOARD' && <Whiteboard onBack={() => setCurrentPage('HOME')} />}
      {currentPage === 'RPS' && <RPSGame onBack={() => setCurrentPage('HOME')} />}
    </div>
  );
}

export default App;
