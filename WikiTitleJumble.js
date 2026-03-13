import React, { useState, useEffect, useCallback } from 'react';
import { Shuffle, Lightbulb, RotateCcw, Trophy, ExternalLink, Eye, EyeOff } from 'lucide-react';

const WikiTitleJumble = () => {
  // Fallback articles if Wikipedia API fails
  const fallbackArticles = [
    { title: "Tokyo", excerpt: "Tokyo is the capital and most populous city of Japan." },
    { title: "Leonardo da Vinci", excerpt: "Leonardo da Vinci was an Italian polymath of the High Renaissance." },
    { title: "Mount Fuji", excerpt: "Mount Fuji is an active stratovolcano located on the Japanese island of Honshu." },
    { title: "Einstein", excerpt: "Albert Einstein was a German-born theoretical physicist." },
    { title: "Mozart", excerpt: "Wolfgang Amadeus Mozart was a prolific and influential composer." }
  ];

  const [currentArticle, setCurrentArticle] = useState(null);
  const [jumbledTitle, setJumbledTitle] = useState('');
  const [userGuess, setUserGuess] = useState('');
  const [guesses, setGuesses] = useState([]);
  const [gameState, setGameState] = useState('playing'); // playing, won, lost
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [showCategory, setShowCategory] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [loading, setLoading] = useState(false);

  // Jumble a single word - ensures the jumbled word is different from original
  const jumbleSingleWord = (word) => {
    if (word.length <= 1) return word;

    const chars = word.split('');
    let jumbled = chars.join('');
    let attempts = 0;
    const maxAttempts = 50;

    // Keep shuffling until we get a different arrangement
    while (jumbled === word && attempts < maxAttempts) {
      for (let i = chars.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [chars[i], chars[j]] = [chars[j], chars[i]];
      }
      jumbled = chars.join('');
      attempts++;
    }

    return jumbled;
  };

  // Jumble title while preserving word boundaries
  const jumbleTitle = (title) => {
    const words = title.split(/\s+/);
    const jumbledWords = words.map(word => jumbleSingleWord(word));
    return jumbledWords.join(' ');
  };

  // Validate if title is suitable for jumbling (only letters and spaces)
  const isValidTitle = (title) => {
    // Check if title contains only letters and spaces
    const alphabetOnly = /^[a-zA-Z\s]+$/.test(title);

    // Minimum length of 4 characters
    const minLength = title.length >= 4;

    // Maximum length (too long titles are hard to jumble)
    const maxLength = title.length <= 25;

    // Not a disambiguation page
    const notDisambiguation = !title.toLowerCase().includes('disambiguation');

    // Not a list or meta page
    const notMeta = !title.toLowerCase().includes('list of') &&
                     !title.includes(':');

    return alphabetOnly && minLength && maxLength && notDisambiguation && notMeta;
  };

  // Fetch random Wikipedia article
  const fetchRandomWikipediaArticle = async () => {
    let attempts = 0;
    const maxAttempts = 20;

    while (attempts < maxAttempts) {
      try {
        // First, get a random article title
        const randomResponse = await fetch('https://en.wikipedia.org/api/rest_v1/page/random/summary');
        const randomData = await randomResponse.json();

        if (!randomData.title) {
          attempts++;
          continue;
        }

        // Validate title before proceeding
        if (!isValidTitle(randomData.title)) {
          attempts++;
          continue;
        }

        // Get article content/summary
        const summaryResponse = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(randomData.title)}`);
        const summaryData = await summaryResponse.json();

        // Ensure we have an excerpt AND an image
        if (!summaryData.extract || summaryData.extract.length < 20) {
          attempts++;
          continue;
        }

        // Check if article has a thumbnail image
        if (!summaryData.thumbnail || !summaryData.thumbnail.source) {
          attempts++;
          continue;
        }

        const article = {
          title: randomData.title,
          excerpt: summaryData.extract,
          category: summaryData.description || "Wikipedia Article",
          hint: summaryData.description_source === 'local' ? summaryData.description : `Learn about ${randomData.title}`,
          imageUrl: summaryData.thumbnail.source,
          imageWidth: summaryData.thumbnail.width,
          imageHeight: summaryData.thumbnail.height
        };

        return article;
      } catch (error) {
        console.error('Error fetching Wikipedia article:', error);
        attempts++;
      }
    }

    // If we've exhausted attempts, use fallback
    const randomFallback = fallbackArticles[Math.floor(Math.random() * fallbackArticles.length)];
    return {
      ...randomFallback,
      category: "Wikipedia Article",
      hint: `Learn about ${randomFallback.title}`,
      imageUrl: null
    };
  };

  // Calculate responsive font size based on title length
  const getFontSize = (titleLength) => {
    if (titleLength > 20) return '1.5rem';
    if (titleLength > 15) return '2rem';
    return '3rem';
  };

  const getLetterSpacing = (titleLength) => {
    if (titleLength > 20) return '0.15em';
    if (titleLength > 15) return '0.2em';
    return '0.3em';
  };

  // Generate new puzzle
  const generateNewPuzzle = useCallback(async () => {
    setLoading(true);
    const article = await fetchRandomWikipediaArticle();
    const jumbled = jumbleTitle(article.title).toUpperCase();

    // Generate structured hint
    const words = article.title.split(/\s+/);
    const wordCount = words.length;
    const firstLetter = words[0][0].toUpperCase();
    const lastLetter = words[words.length - 1][words[words.length - 1].length - 1].toUpperCase();

    const structuredHint = wordCount === 1
      ? `1 word, starts with ${firstLetter}, ends with ${lastLetter}`
      : `${wordCount} words, starts with ${firstLetter}, ends with ${lastLetter}`;

    setCurrentArticle({
      ...article,
      structuredHint
    });
    setJumbledTitle(jumbled);
    setUserGuess('');
    setGuesses([]);
    setGameState('playing');
    setShowHint(false);
    setShowCategory(false);
    setAttempts(0);
    setLoading(false);
  }, []);

  // Initialize game
  useEffect(() => {
    generateNewPuzzle();
  }, [generateNewPuzzle]);

  // Handle guess submission
  const handleGuess = () => {
    if (!userGuess.trim()) return;

    const newGuess = userGuess.trim();
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);

    // Normalize both strings for comparison (normalize spaces, case-insensitive)
    const normalizedGuess = newGuess.replace(/\s+/g, ' ').trim().toLowerCase();
    const normalizedAnswer = currentArticle.title.replace(/\s+/g, ' ').trim().toLowerCase();

    if (normalizedGuess === normalizedAnswer) {
      setGameState('won');
      const points = Math.max(100 - (newAttempts - 1) * 10, 10);
      setScore(score + points);
      setStreak(streak + 1);
    } else {
      setGuesses([...guesses, newGuess]);
      if (newAttempts >= 6) {
        setGameState('lost');
        setStreak(0);
      }
    }
    setUserGuess('');
  };

  // Handle key press
  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleGuess();
    }
  };

  // Get hint
  const toggleHint = () => {
    setShowHint(!showHint);
  };

  // Toggle category
  const toggleCategory = () => {
    setShowCategory(!showCategory);
  };

  // Start new game
  const startNewGame = () => {
    generateNewPuzzle();
  };

  // Quit game and reveal answer
  const quitGame = () => {
    setGameState('lost');
    setStreak(0);
  };

  // Skip onboarding
  const skipOnboarding = () => {
    setShowOnboarding(false);
  };

  if (showOnboarding) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-100 via-neutral-50 to-amber-50 flex items-center justify-center p-4">
        <div className="max-w-lg w-full bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-6 border border-stone-200/50">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-extralight text-stone-900 mb-2 tracking-wide">Wiki Title Jumble</h1>
            <p className="text-stone-600 italic font-light text-sm">Can you untangle the web of knowledge?</p>
          </div>

          <div className="space-y-4 text-stone-700">
            <div className="bg-gradient-to-br from-stone-50 to-neutral-100 rounded-xl p-4 border border-stone-200/50 shadow-inner">
              <h3 className="font-medium text-sm mb-2 text-stone-900">How to Play</h3>
              <div className="space-y-2 text-xs leading-relaxed font-light">
                <p><strong className="font-medium">Goal:</strong> Unscramble Wikipedia article titles</p>
                <p><strong className="font-medium">Input:</strong> Type guess and press Enter</p>
                <p><strong className="font-medium">Spaces:</strong> Shown for multi-word titles</p>
                <p><strong className="font-medium">Hints:</strong> Use category/hint buttons</p>
                <p><strong className="font-medium">Attempts:</strong> You have 6 tries</p>
              </div>
            </div>

            <div className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-xl p-4 border border-amber-200/50 shadow-inner">
              <h3 className="font-medium text-sm mb-2 text-amber-900">Scoring</h3>
              <div className="space-y-1 text-xs text-amber-800 font-light">
                <p>• Fewer attempts = higher score</p>
                <p>• Build streaks for bonus points</p>
              </div>
            </div>

            <div className="bg-gradient-to-br from-stone-100 to-neutral-100 rounded-xl p-4 border border-stone-200/50 shadow-inner">
              <h3 className="font-medium text-sm mb-2 text-stone-900">Example</h3>
              <div className="font-mono text-xs bg-white/80 backdrop-blur-sm rounded-lg p-2 border border-stone-200/50">
                <p className="text-stone-500 font-light">Jumbled: <span className="text-stone-900 font-medium">KOYOT</span></p>
                <p className="text-green-600 font-light">Answer: <span className="font-medium">TOKYO</span></p>
              </div>
            </div>
          </div>

          <button
            onClick={skipOnboarding}
            className="w-full mt-6 bg-stone-900 text-white py-3 px-6 rounded-xl hover:bg-stone-800 transition-all duration-200 font-medium shadow-lg text-sm"
          >
            Start Playing
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-100 via-neutral-50 to-amber-50 p-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <header className="text-center mb-8">
          <h1 className="text-3xl font-extralight text-stone-900 mb-2 tracking-wide">Wiki Title Jumble</h1>
          <p className="text-stone-600 italic font-light tracking-wide">Can you untangle the web of knowledge?</p>
        </header>

        {/* Game Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 text-center shadow-lg border border-stone-200/50">
            <div className="text-2xl font-extralight text-stone-900 mb-1">{score}</div>
            <div className="text-xs text-stone-500 uppercase tracking-widest font-medium">Score</div>
          </div>
          <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 text-center shadow-lg border border-stone-200/50">
            <div className="text-2xl font-extralight text-stone-900 mb-1">{streak}</div>
            <div className="text-xs text-stone-500 uppercase tracking-widest font-medium">Streak</div>
          </div>
          <div className="bg-white/80 backdrop-blur-sm rounded-xl p-4 text-center shadow-lg border border-stone-200/50">
            <div className="text-2xl font-extralight text-stone-900 mb-1">{6 - attempts}</div>
            <div className="text-xs text-stone-500 uppercase tracking-widest font-medium">Left</div>
          </div>
        </div>


        {/* Main Game Area */}
        <div className="bg-white/90 backdrop-blur-sm rounded-2xl shadow-xl p-6 mb-8 border border-stone-200/50">
          {loading ? (
            <div className="text-center py-16">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900 mx-auto mb-4"></div>
              <div className="text-stone-600 font-light">Fetching Wikipedia article...</div>
            </div>
          ) : (
            <>
              {/* Jumbled Title Display */}
              <div className="text-center mb-6">
                <div className="text-xs text-stone-400 uppercase tracking-widest mb-3 font-medium">Unscramble</div>
                <div className="bg-gradient-to-br from-stone-50 to-neutral-100 rounded-xl py-6 px-4 border border-stone-200/50 shadow-inner min-h-[100px] flex items-center justify-center">
                  <div
                    className="font-extralight text-stone-900 font-mono break-words text-center w-full px-2"
                    style={{
                      fontSize: getFontSize(jumbledTitle.length),
                      letterSpacing: getLetterSpacing(jumbledTitle.length),
                      lineHeight: '1.3',
                      wordBreak: 'break-word'
                    }}
                  >
                    {jumbledTitle}
                  </div>
                </div>
                {jumbledTitle.includes(' ') ? (
                  <div className="text-xs text-stone-400 mt-2 font-light">(Spaces shown for multi-word titles)</div>
                ) : (
                  <div className="text-xs text-stone-400 mt-2 font-light">(Single word)</div>
                )}
              </div>

              {/* Article Image */}
              {currentArticle?.imageUrl && (
                <div className="mb-6 flex justify-center">
                  <div className="bg-gradient-to-br from-stone-50 to-neutral-100 rounded-xl p-4 border border-stone-200/50 shadow-inner max-w-md">
                    <img
                      src={currentArticle.imageUrl}
                      alt="Article visual hint"
                      className="w-full h-auto rounded-lg shadow-md"
                      style={{ maxHeight: '300px', objectFit: 'contain' }}
                    />
                  </div>
                </div>
              )}

              {/* Hints Section */}
              <div className="flex flex-wrap justify-center gap-4 mb-6">
                <button
                  onClick={toggleCategory}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border-2 transition-all duration-200 font-medium text-sm ${
                    showCategory
                      ? 'bg-amber-50 border-amber-200 text-amber-800 shadow-lg'
                      : 'bg-white/50 border-stone-200 text-stone-700 hover:bg-stone-50 hover:shadow-lg'
                  }`}
                >
                  {showCategory ? <Eye size={16} /> : <EyeOff size={16} />}
                  Category
                </button>
                <button
                  onClick={toggleHint}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border-2 transition-all duration-200 font-medium text-sm ${
                    showHint
                      ? 'bg-amber-50 border-amber-200 text-amber-800 shadow-lg'
                      : 'bg-white/50 border-stone-200 text-stone-700 hover:bg-stone-50 hover:shadow-lg'
                  }`}
                >
                  <Lightbulb size={16} />
                  Hint
                </button>
              </div>

              {/* Hint Display */}
              {(showCategory || showHint) && (
                <div className="bg-gradient-to-br from-amber-50 to-yellow-50 rounded-xl p-4 mb-6 border border-amber-200/50 shadow-inner">
                  {showCategory && (
                    <div className="mb-2">
                      <span className="text-xs text-amber-600 uppercase tracking-widest font-medium">Category:</span>
                      <span className="ml-2 text-amber-900 font-medium">{currentArticle?.category}</span>
                    </div>
                  )}
                  {showHint && (
                    <div>
                      <span className="text-xs text-amber-600 uppercase tracking-widest font-medium">Hint:</span>
                      <span className="ml-2 text-amber-900">{currentArticle?.structuredHint}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Input Area */}
              {gameState === 'playing' && (
                <div className="space-y-4 mb-6">
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={userGuess}
                      onChange={(e) => setUserGuess(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder="Enter your guess..."
                      className="flex-1 px-4 py-3 border-2 border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-stone-400 focus:border-transparent bg-white/70 backdrop-blur-sm shadow-inner font-light"
                      disabled={gameState !== 'playing'}
                    />
                    <button
                      onClick={handleGuess}
                      disabled={!userGuess.trim()}
                      className="px-6 py-3 bg-stone-900 text-white rounded-lg hover:bg-stone-800 disabled:bg-stone-300 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-lg text-sm"
                    >
                      Guess
                    </button>
                  </div>

                  <div className="text-center">
                    <button
                      onClick={quitGame}
                      className="px-4 py-1 text-stone-500 hover:text-stone-700 transition-colors text-xs font-light border-b border-stone-300 hover:border-stone-500"
                    >
                      Quit Game & Show Result
                    </button>
                  </div>
                </div>
              )}

              {/* Previous Guesses */}
              {guesses.length > 0 && (
                <div className="mb-6">
                  <div className="text-xs text-stone-400 uppercase tracking-widest mb-2 font-medium">Previous Guesses</div>
                  <div className="flex flex-wrap gap-2">
                    {guesses.map((guess, index) => (
                      <div key={index} className="px-3 py-1 bg-red-50 text-red-700 rounded-lg border border-red-200/50 text-sm shadow-sm font-light">
                        {guess}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Game Result */}
              {gameState !== 'playing' && (
                <div className="text-center mb-6">
                  {gameState === 'won' ? (
                    <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-6 border border-green-200/50 shadow-inner">
                      <div className="text-2xl font-extralight text-green-800 mb-2">Correct!</div>
                      <div className="text-green-700 mb-4">
                        The answer was: <strong className="font-medium">{currentArticle?.title}</strong>
                      </div>
                      <div className="text-sm text-green-600 font-light mb-4">
                        Solved in {attempts} attempt{attempts !== 1 ? 's' : ''}
                      </div>

                      {/* Article Preview */}
                      <div className="bg-white/70 backdrop-blur-sm rounded-lg p-4 border border-green-200/30 text-left">
                        <div className="text-xs text-green-600 uppercase tracking-widest mb-2 font-medium">From Wikipedia:</div>
                        <p className="text-stone-700 text-xs leading-relaxed font-light mb-3">
                          {currentArticle?.excerpt}
                        </p>
                        <button
                          onClick={() => window.open(`https://en.wikipedia.org/wiki/${encodeURIComponent(currentArticle?.title)}`, '_blank')}
                          className="flex items-center gap-2 px-3 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-600 transition-all duration-200 font-medium text-xs shadow-lg"
                        >
                          <ExternalLink size={14} />
                          Read on Wikipedia
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-gradient-to-br from-red-50 to-rose-50 rounded-xl p-6 border border-red-200/50 shadow-inner">
                      <div className="text-2xl font-extralight text-red-800 mb-2">Game Over</div>
                      <div className="text-red-700 mb-4">
                        The answer was: <strong className="font-medium">{currentArticle?.title}</strong>
                      </div>

                      {/* Article Preview for Game Over too */}
                      <div className="bg-white/70 backdrop-blur-sm rounded-lg p-4 border border-red-200/30 text-left">
                        <div className="text-xs text-red-600 uppercase tracking-widest mb-2 font-medium">From Wikipedia:</div>
                        <p className="text-stone-700 text-xs leading-relaxed font-light mb-3">
                          {currentArticle?.excerpt}
                        </p>
                        <button
                          onClick={() => window.open(`https://en.wikipedia.org/wiki/${encodeURIComponent(currentArticle?.title)}`, '_blank')}
                          className="flex items-center gap-2 px-3 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-600 transition-all duration-200 font-medium text-xs shadow-lg"
                        >
                          <ExternalLink size={14} />
                          Read on Wikipedia
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-center">
                <button
                  onClick={startNewGame}
                  disabled={loading}
                  className="flex items-center gap-2 px-6 py-3 bg-stone-900 text-white rounded-xl hover:bg-stone-800 disabled:bg-stone-400 disabled:cursor-not-allowed transition-all duration-200 font-medium shadow-lg text-sm"
                >
                  <Shuffle size={16} />
                  {loading ? 'Loading...' : 'New Puzzle'}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Attribution Footer */}
        <footer className="text-center text-xs text-stone-500 font-light">
          Made with open Wikimedia data (Wikipedia CC BY-SA, Wikidata CC0).
        </footer>
      </div>
    </div>
  );
};

export default WikiTitleJumble;